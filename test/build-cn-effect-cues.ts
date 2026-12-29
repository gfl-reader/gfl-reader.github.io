/**
 * Build src/data/cn-effect-cues.json.
 *
 * Two sources feed the CN cue dataset:
 * 1. EN effect annotations relocated onto CN compiled physical lines using
 *    structural EN -> CN alignment.
 * 2. CN-only stories that exist in the raw US AVTXT corpus but have no EN
 *    mirror: their native effect tags are parsed directly from the raw script
 *    and mapped to the CN compiled mirror lines, without needing an EN line.
 *    CN-only stories with no raw US source remain explicitly classified and
 *    never receive fabricated cues.
 *
 * Run: pnpm exec vite-node test/build-cn-effect-cues.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { injectBackgroundMoveTags } from '../src/story/backgroundMoves';
import { injectCgEffectTags, parseCgEffectDirectives } from '../src/story/cgEffects';
import {
  injectGlobalVisualEffectTags,
  visualDirectiveForCue,
  WHITE_MASK_CLIPS,
  type VisualCue,
  type WhiteMaskTag,
} from '../src/story/globalVisualEffects';
import {
  GLOBAL_AVG_TAG_META,
  injectGlobalAvgEffectTags,
  type GlobalAvgTag,
} from '../src/story/globalAvgMotionCues';
import { injectCgDelayTags, parseCgDelayEffect } from '../src/story/cgDelayCues';
import { EYE_OPEN_RAW_TAG } from '../src/story/eyeOpenEffect';
import {
  alignCompiledStories,
  dialogueLengthCorrelation,
  parseCompiledStory,
  type AlignedPair,
} from '../src/story/cnLineAlignment';

interface CueEntry {
  delay?: string[];
  avg?: string[];
  cg?: string[];
  bg?: number[];
}

interface StoryCueEntry {
  lines: Record<string, CueEntry>;
  lineMap: Record<string, number>;
  rawLineMap?: Record<string, number>;
  source?: 'en-alignment' | 'raw-us';
  unmapped: { enLine: number; tokens: string[]; reason: string }[];
}

function walkStories(root: string, base = root, out: string[] = []): string[] {
  fs.readdirSync(root, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      walkStories(full, base, out);
    } else if (entry.name.endsWith('.txt')) {
      out.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  });
  return out;
}

function extractAnnotations(source: string, rel: string): Record<number, CueEntry> {
  let annotated = injectBackgroundMoveTags(source, rel);
  annotated = injectCgEffectTags(annotated, rel);
  annotated = injectGlobalVisualEffectTags(annotated, rel);
  annotated = injectGlobalAvgEffectTags(annotated, rel);
  annotated = injectCgDelayTags(annotated, rel);
  const sourceLines = source.split('\n');
  const annotatedLines = annotated.split('\n');
  if (sourceLines.length !== annotatedLines.length) {
    throw new Error(`annotation changed line count: ${rel}`);
  }
  const result: Record<number, CueEntry> = {};
  sourceLines.forEach((sourceLine, index) => {
    let rest = annotatedLines[index];
    const entry: CueEntry = {};
    for (;;) {
      let match = /^:cg_delay\[([^\]]*)\] /.exec(rest);
      if (match) {
        entry.delay = [...(entry.delay ?? []), ...match[1].split(';').filter(Boolean)];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      match = /^:avg_anim\[([^\]]*)\] /.exec(rest);
      if (match) {
        entry.avg = [...(entry.avg ?? []), ...match[1].split(';').filter(Boolean)];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      match = /^:cg_effect\[([^\]]*)\] /.exec(rest);
      if (match) {
        entry.cg = [...(entry.cg ?? []), ...match[1].split(';').filter(Boolean)];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      match = /^:bg_move\[(\d+)\] /.exec(rest);
      if (match) {
        entry.bg = [...(entry.bg ?? []), Number(match[1])];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      break;
    }
    // injectCgEffectTags strips inert legacy chapter-43 tags; accept that
    // documented cleanup without treating it as an annotation change.
    const cleanedSourceLine = sourceLine.replace(/<\/?(?:下雪|火焰销毁)>/g, '');
    if (rest !== cleanedSourceLine) {
      throw new Error(`unexpected annotation content change: ${rel}:${index + 1}`);
    }
    if (entry.delay || entry.avg || entry.cg || entry.bg) {
      result[index + 1] = entry;
    }
  });
  return result;
}

function tokenList(entry: CueEntry): string[] {
  return [
    ...(entry.delay ?? []).map((value) => `delay:${value}`),
    ...(entry.avg ?? []).map((value) => `avg:${value}`),
    ...(entry.cg ?? []).map((value) => `cg:${value}`),
    ...(entry.bg ?? []).map((value) => `bg:${value}`),
  ];
}

function familyOfToken(token: string): string {
  if (token.startsWith('delay:')) return 'cg_delay';
  if (token.startsWith('bg:')) return 'bg_move';
  if (token.startsWith('avg:')) return `avg:${token.slice(4).split(',')[0]}`;
  const value = token.slice(3);
  if (value.startsWith('visual:')) return `visual:${value.split(':')[1]}`;
  if (value.startsWith('video:')) return `video:${value.split(':')[2]}`;
  if (value.startsWith('common_fx:')) return 'common_fx';
  if (value.startsWith('sfx_drop:')) return 'sfx_drop';
  if (value.startsWith('tips:')) return 'tips';
  if (value.startsWith('se:')) return 'se-secondary';
  if (value.startsWith('clip:')) return `clip:${value.split(':')[1]}`;
  if (value.startsWith('frame-start,') || value.startsWith('frame-stop,')) return value.split(',')[0];
  if (value.startsWith('spark-')) return value.split(',')[0];
  return value.split(',')[0];
}

/* ------------------------------------------------------------------------- */
/* Raw US script parsing for raw-backed CN-only stories                       */
/* ------------------------------------------------------------------------- */

interface RawLineParts {
  narratorString: string;
  effectString: string;
  content: string;
}

function decodeRawScript(text: string): string[] {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

/** Same line split as the project's StoryTranspiler. */
function splitRawLine(rawLine: string): RawLineParts | null {
  let line = rawLine.trim();
  if (line === '') return null;
  line = line.replace(/：/g, ': ');
  const idx = line.indexOf(':');
  if (idx < 0) return null;
  const metadata = line.slice(0, idx);
  const content = line.slice(idx + 1);
  if (!metadata.includes('||')) return null;
  const sep = metadata.indexOf('||');
  return {
    narratorString: metadata.slice(0, sep),
    effectString: metadata.slice(sep + 2),
    content,
  };
}

/** Same tag extraction (first body between opening/closing) as StoryTranspiler. */
function parseTagMap(text: string): Map<string, string> {
  const tags: string[] = [];
  const seen = new Set<string>();
  const tagPattern = /<\/?([^<>]+)>/g;
  let tagMatch = tagPattern.exec(text);
  while (tagMatch !== null) {
    const tag = tagMatch[1];
    if (!seen.has(tag)) {
      seen.add(tag);
      tags.push(tag);
    }
    tagMatch = tagPattern.exec(text);
  }
  const result = new Map<string, string>();
  tags.forEach((tag) => {
    const opening = `<${tag}>`;
    const closing = `</${tag}>`;
    let value = '';
    if (text.includes(closing)) {
      const start = text.indexOf(opening);
      const end = text.indexOf(closing);
      if (start >= 0 && end >= 0) {
        value = text.slice(start + opening.length, end);
      }
    }
    result.set(tag.toLowerCase(), value);
  });
  return result;
}

function convertRawContentLine(rawLine: string): string {
  let line = Array.from(rawLine).map((ch) => {
    const code = ch.charCodeAt(0);
    return (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) ? ' ' : ch;
  }).join('');
  line = line.replace(/<color=(#\w+)>/gi, (_m, color: string) => `<span style="color: ${color}">`);
  line = line.replace(/<size=(\d+)>/gi, (_m, n: string) => {
    const v = Number(n) / 50;
    const s = Number.isInteger(v) ? `${v}.0` : String(v);
    return `<span style="font-size: ${s}em">`;
  });
  return line.replace(/<\/size>|<\/color>/gi, '</span>');
}

function convertRawContent(content: string, tags: string | null): string[] {
  const prefix = tags === null ? '' : `${tags} `;
  return content.split('+').map((line) => `${prefix}<p>${convertRawContentLine(line)}</p>`);
}

interface RawSprite {
  character: string;
  sprite: number;
  attrs: Map<string, string>;
}

function processRawSprites(
  narratorString: string,
  previousRemote: ReadonlySet<string>,
): {
    speaker: string;
    spriteString: string;
    remoteString: string;
    remoteNarrators: Set<string>;
  } {
  const sprites: RawSprite[] = [];
  const speakers: string[] = [];
  narratorString.split(';').forEach((rawNarrator) => {
    let narrator = rawNarrator;
    const speakerMatch = /<speaker>(.*)<\/speaker>/i.exec(narrator);
    if (speakerMatch) {
      speakers.push(speakerMatch[1]);
      narrator = narrator.replace(/<speaker>(.*)<\/speaker>/gi, '');
    }
    const spriteMatch = /^([^()<>]*)\((\d*)\)/.exec(narrator);
    if (!spriteMatch) return;
    if (spriteMatch[1] === '' || spriteMatch[2] === '') {
      sprites.push({ character: '', sprite: 0, attrs: new Map<string, string>() });
      return;
    }
    const attrs = parseTagMap(narrator);
    let name = spriteMatch[1];
    if (name.includes('#')) {
      const [namePrefix, spriteEffect] = name.split('#');
      name = namePrefix;
      if (spriteEffect !== '隐身') {
        throw new Error(`unknown raw sprite effect: ${spriteEffect}`);
      }
      attrs.set('stealth', '');
    }
    sprites.push({ character: name, sprite: Number(spriteMatch[2]), attrs });
  });
  const remoteNarrators = new Set<string>();
  sprites.forEach(({ character, attrs }) => {
    if (attrs.has('通讯框') || previousRemote.has(character)) {
      remoteNarrators.add(character);
    }
  });
  const spriteString = sprites
    .map(({ character, sprite, attrs }) => `${character}/${sprite}/${[...attrs.keys()].join(',')}`)
    .join('|');
  const remoteString = sprites
    .filter(({ character }) => remoteNarrators.has(character))
    .map(({ character, sprite }) => `${character}/${sprite}`)
    .join('|');
  return {
    speaker: speakers.length > 0 ? speakers[speakers.length - 1] : '',
    spriteString,
    remoteString,
    remoteNarrators,
  };
}

interface SkeletonEntry {
  rawLine: number;
  text: string;
  paragraph: boolean;
  option: boolean;
}

function compileRawSkeleton(rawText: string): {
  markdown: string;
  rawFirstLine: Record<number, number>;
  rawLastParagraphLine: Record<number, number>;
} {
  const entries: SkeletonEntry[] = [];
  const classes = new Set<string>();
  let remoteNarrators = new Set<string>();
  const rawLines = decodeRawScript(rawText);
  const push = (rawLine: number, text: string, paragraph = false, option = false) => {
    entries.push({
      rawLine, text, paragraph, option,
    });
  };
  const updateClass = (updates: Set<string>, name: string, state: boolean) => {
    if (state) {
      classes.add(name);
      updates.add(name);
    } else if (classes.has(name)) {
      classes.delete(name);
      updates.add(`!${name}`);
    }
  };
  rawLines.forEach((rawLineText, rawIndex) => {
    const rawLine = rawIndex + 1;
    const parts = splitRawLine(rawLineText);
    if (!parts) return;
    const updates = new Set<string>();
    const effects = parseTagMap(parts.effectString);
    const bgLine = (bg: string): string => {
      updateClass(updates, 'night', effects.has('night'));
      const night = effects.has('night') ? 'night' : '!night';
      return `:background[] :classes[${night}] /images/background/${bg}.png`;
    };
    if (effects.has('bin')) {
      updateClass(updates, 'blank', false);
      push(rawLine, bgLine(effects.get('bin') ?? ''));
    }
    if (effects.has('bgm')) {
      push(rawLine, `:audio[] /audio/bgm/${effects.get('bgm') ?? ''}.m4a`);
    }
    if (effects.has('se') || effects.has('se1') || effects.has('se2') || effects.has('se3')) {
      const rawName = effects.get('se') || effects.get('se1') || effects.get('se2')
        || effects.get('se3') || '';
      push(rawLine, `:se[] /audio/se/${rawName}.m4a`);
    }
    if (effects.has('cg')) {
      updateClass(updates, 'blank', false);
      let index = 0;
      const cgList = (effects.get('cg') ?? '').split(',');
      cgList.forEach((cgRaw) => {
        index += 1;
        const cg = cgRaw.trim();
        if (cg === '') return;
        push(rawLine, bgLine(cg));
        push(rawLine, '……'.repeat(index));
      });
    }
    if (effects.has('回忆')) updateClass(updates, 'memories', true);
    if (effects.has('关闭蒙版')) {
      updateClass(updates, 'memories', false);
      updateClass(updates, 'night', false);
    }
    if (effects.has('黑屏1') || effects.has('黑点1')) updateClass(updates, 'blank', true);
    if (effects.has('黑屏2') || effects.has('黑点2')) {
      updateClass(updates, 'blank', false);
      updateClass(updates, 'fade-in', true);
    } else {
      updateClass(updates, 'fade-in', false);
    }
    const spriteInfo = processRawSprites(parts.narratorString, remoteNarrators);
    remoteNarrators = spriteInfo.remoteNarrators;
    let { content } = parts;
    let options: string[] = [];
    let optionType = '';
    let branchPrefix = '';
    if (content.includes('<cg>')) {
      [content] = content.split('<cg>');
      push(rawLine, '`branch = 0`');
    } else if (content.includes('<c>')) {
      options = content.split('<c>');
      content = options.shift() ?? '';
      optionType = 'c';
    } else if (content.includes('<r>')) {
      options = content.split('<r>');
      content = options.shift() ?? '';
      optionType = 'r';
    } else if (content.includes('<t>')) {
      options = content.split('<t>');
      content = options.shift() ?? '';
      optionType = 't';
    }
    if (effects.has('分支')) {
      branchPrefix = `\`branch == 0 or branch == ${effects.get('分支')}\` `;
    }
    const classesString = updates.size === 0 ? '' : `:classes[${[...updates].join(' ')}] `;
    const tags = `${branchPrefix}${classesString}:sprites[${spriteInfo.spriteString}] :remote[${spriteInfo.remoteString}] :narrator[${spriteInfo.speaker}] :color[#fff]`;
    convertRawContent(content, tags).forEach((text) => push(rawLine, text, true));
    if (options.length !== 0) {
      options.forEach((option, index) => {
        const branchIndex = index + 1;
        const text = `- ${convertRawContent(option, null).join('')}\n\n  \`branch = ${branchIndex}\``;
        push(rawLine, text, true, true);
      });
      if (optionType === 't') push(rawLine, '`branch = 0`');
    }
  });
  const header = '```lua global\nextern.defineCharacters("[]")\nextern.preloadResources("[]")\n```\n\n';
  const rawFirstLine: Record<number, number> = {};
  const rawLastParagraphLine: Record<number, number> = {};
  let lineNo = 6;
  entries.forEach((entry) => {
    if (rawFirstLine[entry.rawLine] === undefined) {
      rawFirstLine[entry.rawLine] = lineNo;
    }
    if (entry.paragraph && !entry.option) {
      rawLastParagraphLine[entry.rawLine] = lineNo;
    }
    lineNo += entry.text.split('\n').length + 1;
  });
  return {
    markdown: header + entries.map((entry) => entry.text).join('\n\n'),
    rawFirstLine,
    rawLastParagraphLine,
  };
}

interface MappedRawLine {
  line: number | null;
  reason?: string;
}

function rawStoryLineMapping(
  rawText: string,
  cnText: string,
): {
    first: Map<number, MappedRawLine>;
    lastParagraph: Map<number, MappedRawLine>;
    rawFirstSynth: Record<number, number>;
  } {
  const skeleton = compileRawSkeleton(rawText);
  const synthRecords = parseCompiledStory(skeleton.markdown);
  const cnRecords = parseCompiledStory(cnText);
  const pairs = alignCompiledStories(synthRecords, cnRecords);
  const pairBySynth = new Map<number, AlignedPair>();
  pairs.forEach((pair) => {
    if (!pairBySynth.has(pair.en.physical)) {
      pairBySynth.set(pair.en.physical, pair);
    }
  });
  const mapSynthLine = (synthLine: number | undefined): MappedRawLine => {
    if (synthLine === undefined) return { line: null, reason: 'no-compiled-output' };
    const pair = pairBySynth.get(synthLine);
    if (!pair) return { line: null, reason: 'no-corresponding-cn-line' };
    if (pair.en.kind === 'directive') {
      if (pair.cn.kind !== 'directive' || pair.cn.dirType !== pair.en.dirType) {
        return { line: null, reason: 'target-kind-mismatch' };
      }
      return { line: pair.cn.physical };
    }
    if (pair.en.kind === 'dialogue') {
      if (pair.cn.kind !== 'dialogue') {
        return { line: null, reason: 'target-kind-mismatch' };
      }
      if (pair.score < 18) {
        return { line: null, reason: 'low-confidence-alignment' };
      }
      return { line: pair.cn.physical };
    }
    return { line: null, reason: 'unsupported-line-kind' };
  };
  const first = new Map<number, MappedRawLine>();
  Object.entries(skeleton.rawFirstLine).forEach(([rawLine, synthLine]) => {
    first.set(Number(rawLine), mapSynthLine(synthLine));
  });
  const lastParagraph = new Map<number, MappedRawLine>();
  Object.entries(skeleton.rawLastParagraphLine).forEach(([rawLine, synthLine]) => {
    lastParagraph.set(Number(rawLine), mapSynthLine(synthLine));
  });
  return { first, lastParagraph, rawFirstSynth: skeleton.rawFirstLine };
}

function parseRawNumber(value: string): number {
  const number = Number(value.trim());
  return Number.isFinite(number) ? number : 0;
}

function parseAvgRawTokens(effectSegment: string): { tokens: string[]; tags: GlobalAvgTag[] } {
  const tags = (Object.keys(GLOBAL_AVG_TAG_META) as GlobalAvgTag[])
    .filter((tag) => effectSegment.includes(`<${tag}>`))
    .sort((a, b) => GLOBAL_AVG_TAG_META[a].decodeOrder - GLOBAL_AVG_TAG_META[b].decodeOrder);
  const tokens = tags.map((tag) => {
    const opening = `<${tag}>`;
    const closing = `</${tag}>`;
    const start = effectSegment.indexOf(opening);
    const end = start >= 0 ? effectSegment.indexOf(closing, start + opening.length) : -1;
    const body = end >= 0 ? effectSegment.slice(start + opening.length, end).trim() : '';
    let delay = 0;
    let speed = 0;
    if (body !== '') {
      if (body.includes(',')) {
        const [a, b] = body.split(',');
        delay = parseRawNumber(a);
        speed = parseRawNumber(b ?? '0');
      } else {
        const value = parseRawNumber(body);
        if (GLOBAL_AVG_TAG_META[tag].isDelayOrSpeed) {
          delay = value;
        } else {
          speed = value;
        }
      }
    }
    const effectiveSpeed = speed !== 0 ? speed : 1;
    return `${GLOBAL_AVG_TAG_META[tag].clip},${effectiveSpeed},${delay}`;
  });
  return { tokens, tags };
}

function parseVisualRawTokens(effectSegment: string): { tokens: string[]; hasWhite1: boolean } {
  const tokens: string[] = [];
  const seen = new Set<string>();
  let hasWhite1 = false;
  const whitePattern = /<(白屏[1-4])>(.*?)<\/\1>|<(白屏[1-4])>/g;
  let match = whitePattern.exec(effectSegment);
  while (match !== null) {
    const tag = (match[1] ?? match[3]) as WhiteMaskTag;
    if (!seen.has(tag)) {
      seen.add(tag);
      if (tag === '白屏1') hasWhite1 = true;
      const inner = (match[2] ?? '').trim();
      const meta = WHITE_MASK_CLIPS[tag];
      let delay = 0;
      let speed = 0;
      if (inner !== '') {
        if (inner.includes(',')) {
          const [a, b] = inner.split(',');
          delay = parseRawNumber(a);
          speed = parseRawNumber(b ?? '0');
        } else {
          const value = parseRawNumber(inner);
          if (meta.isDelayOrSpeed) delay = value;
          else speed = value;
        }
      }
      const effectiveSpeed = speed !== 0 ? speed : 1;
      const kindMap: Record<WhiteMaskTag, VisualCue['kind']> = {
        白屏1: 'white-in',
        白屏2: 'white-out',
        白屏3: 'white-pulse-3',
        白屏4: 'white-pulse-4',
      };
      const cue = {
        kind: kindMap[tag],
        delaySeconds: delay,
        speed: effectiveSpeed,
        durationSeconds: meta.clipSeconds / effectiveSpeed,
      } as VisualCue;
      tokens.push(visualDirectiveForCue(cue));
    }
    match = whitePattern.exec(effectSegment);
  }
  if (!seen.has('闪屏')) {
    const flashMatch = /<闪屏>(.*?)<\/闪屏>/s.exec(effectSegment);
    if (flashMatch) {
      const inner = flashMatch[1];
      const intTag = (name: string): number => {
        const found = new RegExp(`<${name}>\\s*(-?\\d+)\\s*</${name}>`).exec(inner);
        return found ? Number(found[1]) : 0;
      };
      const durationFrames = intTag('duration');
      const rateFrames = intTag('rate');
      const delayFrames = intTag('delay');
      const cgMatch = /<CG>\s*([^<]*)<\/CG>/.exec(inner);
      const cgList = cgMatch
        ? (cgMatch[1].match(/-?\d+/g) ?? []).map(Number)
        : [];
      let picGroups = 0;
      const picPattern = /<Pic>(.*?)<\/Pic>/gs;
      let picMatch = picPattern.exec(inner);
      while (picMatch !== null) {
        const groupText = picMatch[1].trim();
        const brackets = groupText.match(/\[([^\]]*)\]/g) ?? [];
        if (brackets.length > 0 || groupText !== '') picGroups += 1;
        picMatch = picPattern.exec(inner);
      }
      const cycles = Math.max(cgList.length, picGroups, 1);
      const cue = {
        kind: 'flicker',
        delayFrames,
        durationFrames,
        rateFrames,
        cycles,
      } as VisualCue;
      tokens.push(visualDirectiveForCue(cue));
    }
  }
  return { tokens, hasWhite1 };
}

function parseCgDelayRawTokens(effectSegment: string): string[] {
  const tokens: string[] = [];
  const pattern = /<CGDelay>([\s\S]*?)<\/CGDelay>/g;
  let match = pattern.exec(effectSegment);
  while (match !== null) {
    const parsed = parseCgDelayEffect(match[1]);
    if (parsed) tokens.push(String(parsed.delaySeconds));
    match = pattern.exec(effectSegment);
  }
  return tokens;
}

function parseCgCoreRawTokens(effectSegment: string): { tokens: string[]; hasFrame: boolean } {
  const tokens: string[] = [];
  let hasFrame = false;
  parseCgEffectDirectives(effectSegment).forEach((directive) => {
    if (directive.kind === 'frame-start' || directive.kind === 'frame-stop') {
      hasFrame = true;
      return;
    }
    if (directive.kind === 'spark-start' || directive.kind === 'spark-stop') {
      tokens.push(`${directive.kind},${directive.delaySeconds}`);
      return;
    }
    tokens.push(directive.kind);
  });
  if (effectSegment.includes(EYE_OPEN_RAW_TAG)) {
    tokens.push('eye-open');
  }
  return { tokens, hasFrame };
}

interface RawAnalysisLine {
  rawLine: number;
  effectSegment: string;
  delay: string[];
  avg: string[];
  cgCore: string[];
  visual: string[];
  hasFrame: boolean;
  needsBoxGone: boolean;
  frameToken?: 'frame-start' | 'frame-stop';
}

function analyzeRawStory(rawText: string): {
  rawLines: string[];
  lines: Map<number, RawAnalysisLine>;
  hasCue: boolean;
} {
  const rawLines = decodeRawScript(rawText);
  const lines = new Map<number, RawAnalysisLine>();
  let hasCue = false;
  rawLines.forEach((rawLineText, rawIndex) => {
    const rawLine = rawIndex + 1;
    const parts = splitRawLine(rawLineText);
    if (!parts) return;
    const effectSegment = parts.effectString;
    const avg = parseAvgRawTokens(effectSegment);
    const visual = parseVisualRawTokens(effectSegment);
    const delay = parseCgDelayRawTokens(effectSegment);
    const cg = parseCgCoreRawTokens(effectSegment);
    const needsBoxGone = avg.tags.some((tag) => (
      GLOBAL_AVG_TAG_META[tag].phase === 'dialogueBoxDisappear'
    )) || visual.hasWhite1 || delay.length > 0;
    const entry: RawAnalysisLine = {
      rawLine,
      effectSegment,
      delay,
      avg: avg.tokens,
      cgCore: cg.tokens,
      visual: visual.tokens,
      hasFrame: cg.hasFrame,
      needsBoxGone,
    };
    lines.set(rawLine, entry);
    if (entry.delay.length > 0 || entry.avg.length > 0 || entry.cgCore.length > 0
      || entry.visual.length > 0 || entry.hasFrame || entry.needsBoxGone) {
      hasCue = true;
    }
  });
  const frameLines = [...lines.values()].filter((line) => line.hasFrame);
  if (frameLines.length > 0) {
    let frameOn = false;
    const ordered = [...lines.values()].sort((a, b) => a.rawLine - b.rawLine);
    ordered.forEach((item) => {
      const line = lines.get(item.rawLine);
      if (!line) return;
      if (line.hasFrame) {
        if (!frameOn) {
          line.frameToken = 'frame-start';
          frameOn = true;
        }
      } else if (frameOn) {
        line.frameToken = 'frame-stop';
        frameOn = false;
      }
    });
  }
  return { rawLines, lines, hasCue };
}

function addCueToken(
  entry: CueEntry,
  kind: 'delay' | 'avg' | 'cg',
  token: string,
): CueEntry {
  return { ...entry, [kind]: [...(entry[kind] ?? []), token] };
}

// Manually verified high-confidence anchors in wholesale-divergent stories
// where the remaining line alignment is too noisy to trust globally. Each
// target was checked against matching background/audio/dialogue beat context.
const MANUAL_EXTREME_RELOCATIONS: Record<string, Record<number, number>> = {
  '-38-6-1first.txt': {
    6: 6, 10: 10, 162: 82, 164: 84, 286: 114, 288: 116, 290: 118, 454: 276,
  },
  '-38-5-1end.txt': {
    6: 6, 10: 10, 12: 12, 100: 204, 102: 206, 108: 214,
  },
  '-38-5-1first.txt': { 166: 204 },
  '-38-6-1end.txt': { 98: 96 },
  '-72-a-28.txt': { 122: 114 },
  'skin/3801.txt': { 260: 260 },
};

function main() {
  const enFiles = walkStories('public/stories').sort();
  const cnFiles = new Set(walkStories('public/stories-cn'));
  const enSet = new Set(enFiles);
  const stories: Record<string, StoryCueEntry> = {};
  const divergentStories: {
    story: string;
    enDialogues: number;
    cnDialogues: number;
    correlation: number | null;
  }[] = [];
  const familyCounts: Record<string, { total: number; mapped: number; unmapped: number }> = {};
  const rawByFamily: Record<string, { total: number; mapped: number; unmapped: number }> = {};
  const reasons: Record<string, number> = {};
  const rawReasons: Record<string, number> = {};
  const counts = {
    enStories: enFiles.length,
    cnStories: cnFiles.size,
    commonStories: enFiles.filter((rel) => cnFiles.has(rel)).length,
    enOnlyStories: enFiles.filter((rel) => !cnFiles.has(rel)).length,
    cnOnlyStories: [...cnFiles].filter((rel) => !enSet.has(rel)).length,
    enCueStories: 0,
    cnCueStoriesWithLines: 0,
    enCueLines: 0,
    mappedCueLines: 0,
    unmappedCueLines: 0,
    cueOccurrences: 0,
    mappedOccurrences: 0,
    unmappedOccurrences: 0,
    cnOnlyRawStories: 0,
    cnOnlyNoRawStories: 0,
    cnOnlyRawCueStories: 0,
    cnOnlyRawNoCueStories: 0,
    cnOnlyRawCueLines: 0,
    cnOnlyRawOccurrences: 0,
    cnOnlyRawMappedOccurrences: 0,
    cnOnlyRawUnmappedOccurrences: 0,
  };
  enFiles.forEach((rel) => {
    const source = fs.readFileSync(`public/stories/${rel}`, 'utf8');
    const annotations = extractAnnotations(source, rel);
    const enLines = Object.keys(annotations).map(Number).sort((a, b) => a - b);
    if (enLines.length === 0) {
      return;
    }
    counts.enCueStories += 1;
    const totalTokens = enLines.flatMap((line) => tokenList(annotations[line]));
    totalTokens.forEach((token) => {
      const family = familyOfToken(token);
      familyCounts[family] ??= { total: 0, mapped: 0, unmapped: 0 };
      familyCounts[family].total += 1;
      counts.cueOccurrences += 1;
    });
    counts.enCueLines += enLines.length;
    const cnPath = `public/stories-cn/${rel}`;
    if (!fs.existsSync(cnPath)) {
      counts.unmappedCueLines += enLines.length;
      counts.unmappedOccurrences += totalTokens.length;
      totalTokens.forEach((token) => {
        const family = familyOfToken(token);
        familyCounts[family].unmapped += 1;
        reasons['no-cn-counterpart-story'] = (reasons['no-cn-counterpart-story'] ?? 0) + 1;
      });
      stories[rel] = {
        lines: {},
        lineMap: {},
        unmapped: enLines.map((enLine) => ({
          enLine, tokens: tokenList(annotations[enLine]), reason: 'no-cn-counterpart-story',
        })),
      };
      return;
    }
    const cnSource = fs.readFileSync(cnPath, 'utf8');
    const enRecords = parseCompiledStory(source);
    const cnRecords = parseCompiledStory(cnSource);
    const pairs = alignCompiledStories(enRecords, cnRecords);
    const enDialogueCount = enRecords.filter((record) => record.kind === 'dialogue').length;
    const cnDialogueCount = cnRecords.filter((record) => record.kind === 'dialogue').length;
    const correlation = dialogueLengthCorrelation(pairs);
    const dialoguePairs = pairs.filter((pair) => pair.en.kind === 'dialogue' && pair.cn.kind === 'dialogue');
    const ratio = enDialogueCount > 0 ? cnDialogueCount / enDialogueCount : 1;
    // Group-aware alignment remains reliable for moderate splits/merges
    // (within a 0.5..2 dialogue-count ratio and correlation >= 0.55). Only
    // truly incompatible counterparts (e.g. -44-t2-2-ex with 1 CN line or
    // -38-5-1end with 5x CN lines) are rejected wholesale; every mapped
    // pair still passes the per-line payload/score checks below.
    const divergent = (enDialogueCount >= 5 && (ratio < 0.5 || ratio > 2))
      || (dialoguePairs.length >= 20 && correlation !== null && correlation < 0.55);
    if (divergent) {
      divergentStories.push({
        story: rel, enDialogues: enDialogueCount, cnDialogues: cnDialogueCount, correlation,
      });
    }
    const pairByEn = new Map<number, typeof pairs[number]>();
    pairs.forEach((pair) => {
      if (!pairByEn.has(pair.en.physical)) {
        pairByEn.set(pair.en.physical, pair);
      }
    });
    const entry: StoryCueEntry = { lines: {}, lineMap: {}, unmapped: [] };
    enLines.forEach((enLine) => {
      const tokens = tokenList(annotations[enLine]);
      const pair = pairByEn.get(enLine);
      let reason: string | null = null;
      let cnLine: number | null = null;
      const manualCn = MANUAL_EXTREME_RELOCATIONS[rel]?.[enLine];
      if (manualCn !== undefined) {
        cnLine = manualCn;
      } else if (divergent) {
        reason = 'divergent-cn-counterpart';
      } else if (!pair) {
        reason = 'no-corresponding-cn-line';
      } else if (pair.en.kind === 'directive') {
        if (pair.cn.kind !== 'directive' || pair.cn.dirType !== pair.en.dirType) {
          reason = 'target-kind-mismatch';
        } else if (pair.cn.payload !== pair.en.payload && pair.en.physical !== pair.cn.physical) {
          reason = 'directive-payload-mismatch';
        } else {
          cnLine = pair.cn.physical;
        }
      } else if (pair.en.kind === 'dialogue') {
        if (pair.cn.kind !== 'dialogue') {
          reason = 'target-kind-mismatch';
        } else if (pair.score < 18 && pair.en.physical !== pair.cn.physical) {
          reason = 'low-confidence-alignment';
        } else {
          cnLine = pair.cn.physical;
        }
      } else {
        reason = 'unsupported-line-kind';
      }
      if (cnLine === null) {
        const finalReason = reason ?? 'unmapped';
        counts.unmappedCueLines += 1;
        counts.unmappedOccurrences += tokens.length;
        tokens.forEach((token) => {
          const family = familyOfToken(token);
          familyCounts[family].unmapped += 1;
          reasons[finalReason] = (reasons[finalReason] ?? 0) + 1;
        });
        entry.unmapped.push({ enLine, tokens, reason: finalReason });
        return;
      }
      counts.mappedCueLines += 1;
      counts.mappedOccurrences += tokens.length;
      tokens.forEach((token) => {
        const family = familyOfToken(token);
        familyCounts[family].mapped += 1;
      });
      entry.lineMap[String(enLine)] = cnLine;
      const target = entry.lines[String(cnLine)] ?? {};
      const annotation = annotations[enLine];
      if (annotation.delay) target.delay = [...(target.delay ?? []), ...annotation.delay];
      if (annotation.avg) target.avg = [...(target.avg ?? []), ...annotation.avg];
      if (annotation.cg) target.cg = [...(target.cg ?? []), ...annotation.cg];
      if (annotation.bg) target.bg = [...(target.bg ?? []), ...annotation.bg];
      entry.lines[String(cnLine)] = target;
    });
    if (Object.keys(entry.lines).length > 0) {
      counts.cnCueStoriesWithLines += 1;
    }
    stories[rel] = entry;
  });

  // Raw-backed CN-only stories: parse raw US effect tags directly and map
  // raw nodes to CN compiled physical lines through syntactic alignment.
  const rawRoot = '.scratch/gf-data-us-raw/asset/avgtxt';
  const rawFiles = new Set(fs.existsSync(rawRoot) ? walkStories(rawRoot) : []);
  const cnOnlyFiles = [...cnFiles].filter((rel) => !enSet.has(rel)).sort();
  const rawBacked = cnOnlyFiles.filter((rel) => rawFiles.has(rel));
  counts.cnOnlyRawStories = rawBacked.length;
  counts.cnOnlyNoRawStories = cnOnlyFiles.length - rawBacked.length;
  rawBacked.forEach((rel) => {
    const rawText = fs.readFileSync(path.join(rawRoot, rel), 'utf8');
    const cnText = fs.readFileSync(`public/stories-cn/${rel}`, 'utf8');
    const analysis = analyzeRawStory(rawText);
    if (!analysis.hasCue) return;
    const mapping = rawStoryLineMapping(rawText, cnText);
    const entry: StoryCueEntry = {
      lines: {},
      lineMap: {},
      rawLineMap: {},
      source: 'raw-us',
      unmapped: [],
    };
    let storyHasCue = false;
    const unresolvedRawLines = new Set<number>();
    const pushToken = (
      rawLine: number,
      target: MappedRawLine,
      kind: 'delay' | 'avg' | 'cg',
      token: string,
    ) => {
      const family = familyOfToken(`${
        kind === 'cg' ? 'cg' : kind
      }:${token}`);
      familyCounts[family] ??= { total: 0, mapped: 0, unmapped: 0 };
      familyCounts[family].total += 1;
      rawByFamily[family] ??= { total: 0, mapped: 0, unmapped: 0 };
      rawByFamily[family].total += 1;
      counts.cueOccurrences += 1;
      counts.cnOnlyRawOccurrences += 1;
      if (target.line === null) {
        const reason = target.reason ?? 'unmapped';
        familyCounts[family].unmapped += 1;
        rawByFamily[family].unmapped += 1;
        counts.unmappedOccurrences += 1;
        counts.cnOnlyRawUnmappedOccurrences += 1;
        rawReasons[reason] = (rawReasons[reason] ?? 0) + 1;
        if (!unresolvedRawLines.has(rawLine)) {
          unresolvedRawLines.add(rawLine);
          entry.unmapped.push({
            enLine: rawLine,
            tokens: [],
            reason,
          });
        }
        entry.unmapped[entry.unmapped.length - 1].tokens.push(`${
          kind === 'cg' ? 'cg' : kind
        }:${token}`);
        return;
      }
      familyCounts[family].mapped += 1;
      rawByFamily[family].mapped += 1;
      counts.mappedOccurrences += 1;
      counts.cnOnlyRawMappedOccurrences += 1;
      const lineKey = String(target.line);
      const lineEntry = entry.lines[lineKey] ?? {};
      entry.lines[lineKey] = addCueToken(lineEntry, kind, token);
      storyHasCue = true;
    };
    const orderedLines = [...analysis.lines.values()].sort((a, b) => a.rawLine - b.rawLine);
    orderedLines.forEach((line) => {
      const firstTarget = mapping.first.get(line.rawLine) ?? {
        line: null, reason: 'no-compiled-output',
      };
      if (firstTarget.line !== null) {
        entry.rawLineMap![String(line.rawLine)] = firstTarget.line;
      }
      line.delay.forEach((token) => pushToken(line.rawLine, firstTarget, 'delay', token));
      line.avg.forEach((token) => pushToken(line.rawLine, firstTarget, 'avg', token));
      if (line.frameToken) pushToken(line.rawLine, firstTarget, 'cg', line.frameToken);
      line.cgCore.forEach((token) => pushToken(line.rawLine, firstTarget, 'cg', token));
      const lastTarget = mapping.lastParagraph.get(line.rawLine) ?? firstTarget;
      const boxGoneSameLine = line.needsBoxGone
        && lastTarget.line !== null && lastTarget.line === firstTarget.line;
      if (boxGoneSameLine) {
        pushToken(line.rawLine, firstTarget, 'cg', 'box-gone-last');
      }
      line.visual.forEach((token) => pushToken(line.rawLine, firstTarget, 'cg', token));
      if (line.needsBoxGone && !boxGoneSameLine) {
        pushToken(line.rawLine, lastTarget, 'cg', 'box-gone-last');
      }
    });
    if (storyHasCue) {
      counts.cnOnlyRawCueStories += 1;
      counts.cnCueStoriesWithLines += 1;
    }
    if (entry.unmapped.length > 0) {
      // Keep entry for diagnostics; no lines means injection remains untouched.
    }
    if (storyHasCue || entry.unmapped.length > 0) {
      stories[rel] = entry;
    }
  });
  counts.cnOnlyRawCueLines = Object.values(stories).reduce((total, entry) => {
    if (entry.source === 'raw-us' && Object.keys(entry.lines).length > 0) {
      return total + Object.keys(entry.lines).length;
    }
    return total;
  }, 0);
  counts.mappedCueLines += counts.cnOnlyRawCueLines;
  counts.cnOnlyRawNoCueStories = rawBacked.length - counts.cnOnlyRawCueStories;
  const data = {
    schemaVersion: 1,
    source: 'Generated by test/build-cn-effect-cues.ts from EN injector output + structural EN->CN line alignment, plus raw US AVTXT effect tags directly parsed and syntactically mapped for raw-backed CN-only stories.',
    counts: {
      ...counts,
      byFamily: familyCounts,
      cnOnlyRawByFamily: rawByFamily,
      unmappedReasons: reasons,
      cnOnlyRawUnmappedReasons: rawReasons,
      divergentStories,
      cnOnlyNote: `${counts.cnOnlyStories} CN-only scripts: ${counts.cnOnlyRawStories} have a raw US AVTXT source (${counts.cnOnlyRawCueStories} carry parsed native cues, ${counts.cnOnlyRawNoCueStories} have no effect cues); ${counts.cnOnlyNoRawStories} have no raw US source and no cues are fabricated for them.`,
    },
    stories,
  };
  fs.writeFileSync('src/data/cn-effect-cues.json', JSON.stringify(data));
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({
    ...counts,
    divergent: divergentStories.length,
    reasons,
    rawReasons,
    familyCounts,
    rawByFamily,
  }, null, 1));
}

main();
