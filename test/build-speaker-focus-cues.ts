/**
 * Bake reader-only `:speaker_sprite[<Name>/<variant>]` directives onto EN and
 * CN compiled dialogue lines that show multiple visible portraits.
 *
 * Raw US AVG scripts (`.scratch/gf-data-us-raw/asset/avgtxt`) bind the active
 * speaker label to one portrait segment through `<Speaker>...</Speaker>` tags
 * in the semicolon-separated sprite prefix. The last `<Speaker>` tag selects
 * the explicit sprite; a placeholder segment, an empty label, or a line with
 * fewer than two visible portraits produces no cue.
 *
 * Raw lines are compiled with the same skeleton compiler as
 * `test/build-cn-effect-cues.ts`, then structurally aligned to the mirrored
 * compiled scripts (`parseCompiledStory` / `alignCompiledStories`). EN cues are
 * relocated onto CN through structural EN -> CN alignment; raw-backed CN-only
 * stories map raw lines directly to CN.
 *
 * Run: pnpm exec vite-node test/build-speaker-focus-cues.ts [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  alignCompiledStories,
  dialogueLengthCorrelation,
  parseCompiledStory,
  type AlignedPair,
  type StoryRecord,
} from '../src/story/cnLineAlignment';

const RAW_ROOT = '.scratch/gf-data-us-raw/asset/avgtxt';
const EN_ROOT = 'public/stories';
const CN_ROOT = 'public/stories-cn';
const SPEAKER_SPRITE_DIRECTIVE = 'speaker_sprite';
const SAMPLE_LIMIT = 20;

interface SkipSample {
  story: string;
  sourceLine: number;
  target: string;
  line?: number;
  reason: string;
  detail?: string;
}

interface ConflictSample {
  story: string;
  line: number;
  targets: string[];
  sources: string[];
}

interface RawAnalysis {
  line: number;
  targetId: string | null;
  speakerLabel: string;
  visibleCount: number;
  speakerTagCount: number;
  skipReason: string | null;
}

function walkStories(root: string, base = root, out: string[] = []): string[] {
  if (!fs.existsSync(root)) return out;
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

function decodeRawScript(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * A raw continuation line starting with `+` and without `||` continues the
 * previous raw line's dialogue content (and inherits its sprinte/speaker
 * prefix). Keep the array length so later raw line numbers stay unchanged.
 */
function mergeRawContinuationLines(lines: string[]): string[] {
  const result = [...lines];
  let lastLogical = -1;
  for (let index = 0; index < result.length; index += 1) {
    const line = result[index];
    const trimmed = line.trim();
    if (trimmed.startsWith('+') && !line.includes('||') && lastLogical >= 0) {
      result[lastLogical] += line;
      result[index] = '';
      continue; // eslint-disable-line no-continue
    }
    if (trimmed !== '') lastLogical = index;
  }
  return result;
}

function decodeRawScriptLines(text: string): string[] {
  return mergeRawContinuationLines(decodeRawScript(text).split('\n'));
}

interface RawLineParts {
  narratorString: string;
  effectString: string;
  content: string;
}

/** Same line split as the project's StoryTranspiler. */
function splitRawLine(rawLine: string): RawLineParts | null {
  let line = rawLine.trim();
  if (line === '') return null;
  line = line.replace(/\uff1a/g, ': ');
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

/* ------------------------------------------------------------------------- */
/* Raw speaker-prefix parsing                                                */
/* ------------------------------------------------------------------------- */

interface RawSpriteSegment {
  raw: string;
  name: string | null;
  variant: string | null;
  visible: boolean;
  speakerLabels: string[];
  /** Full compiled-style token (`Name/variant/effects`) for uniqueness. */
  token: string;
  /** `Name/variant` id for matching compiled sprite tokens. */
  id: string;
}

function parseRawSpriteSegments(narratorString: string): RawSpriteSegment[] {
  return narratorString.split(';').map((rawSegment) => {
    const speakerLabels: string[] = [];
    const withoutSpeaker = rawSegment.replace(
      /<speaker>([\s\S]*?)(?:<\/speaker>?|\/speaker>)/gi,
      (_match, label: string) => {
        speakerLabels.push(label);
        return '';
      },
    );
    const spriteMatch = /^([^()<>]*)\((\d*)\)/.exec(withoutSpeaker);
    if (!spriteMatch) {
      return {
        raw: rawSegment,
        name: null,
        variant: null,
        visible: false,
        speakerLabels,
        token: '',
        id: '',
      };
    }
    let name = spriteMatch[1];
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    const attrs = parseTagMap(withoutSpeaker);
    if (name.includes('#')) {
      const [namePrefix, spriteEffect] = name.split('#');
      name = namePrefix;
      if (spriteEffect === '隐身') attrs.set('stealth', '');
    }
    const variant = spriteMatch[2];
    const visible = name !== '' && variant !== '';
    if (!visible) {
      return {
        raw: rawSegment,
        name,
        variant,
        visible,
        speakerLabels,
        token: '/0/',
        id: '',
      };
    }
    const normalizedVariant = String(Number(variant));
    return {
      raw: rawSegment,
      name,
      variant: normalizedVariant,
      visible,
      speakerLabels,
      token: `${name}/${normalizedVariant}/${[...attrs.keys()].join(',')}`,
      id: `${name}/${normalizedVariant}`,
    };
  });
}

interface RawAnalysis {
  line: number;
  targetId: string | null;
  targetIndex: number;
  visibleIds: string[];
  speakerLabel: string;
  visibleCount: number;
  speakerTagCount: number;
  skipReason: string | null;
}

function analyzeRawLine(narratorString: string, line: number): RawAnalysis {
  const segments = parseRawSpriteSegments(narratorString);
  const uniqueVisible: RawSpriteSegment[] = [];
  const seenTokens = new Set<string>();
  segments.forEach((segment) => {
    if (!segment.visible || seenTokens.has(segment.token)) return;
    seenTokens.add(segment.token);
    uniqueVisible.push(segment);
  });
  const visibleCount = uniqueVisible.length;
  const visibleIds = uniqueVisible.map((segment) => segment.id);
  const speakerSegments = segments.filter((segment) => segment.speakerLabels.length > 0);
  const speakerTagCount = segments.reduce(
    (total, segment) => total + segment.speakerLabels.length,
    0,
  );
  const emptyResult = {
    line,
    targetId: null,
    targetIndex: -1,
    visibleIds,
    speakerLabel: '',
    visibleCount,
    speakerTagCount,
    skipReason: 'no-speaker-tag',
  };
  if (speakerSegments.length === 0) return emptyResult;
  const lastSegment = speakerSegments[speakerSegments.length - 1];
  const rawLabel = lastSegment.speakerLabels[lastSegment.speakerLabels.length - 1] ?? '';
  const speakerLabel = rawLabel.trim();
  if (speakerLabel === '') {
    return { ...emptyResult, speakerLabel, skipReason: 'empty-speaker-label' };
  }
  if (!lastSegment.visible || lastSegment.name === null || lastSegment.variant === null) {
    return { ...emptyResult, speakerLabel, skipReason: 'speaker-target-not-named-sprite' };
  }
  const targetIndex = uniqueVisible.findIndex((segment) => segment.token === lastSegment.token);
  return {
    line,
    targetId: lastSegment.id,
    targetIndex,
    visibleIds,
    speakerLabel,
    visibleCount,
    speakerTagCount,
    skipReason: null,
  };
}

/* ------------------------------------------------------------------------- */
/* Raw skeleton compiler (same output shape as test/build-cn-effect-cues.ts) */
/* ------------------------------------------------------------------------- */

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

interface CompiledSkeleton {
  markdown: string;
  rawDialogueLines: Map<number, number[]>;
  lineMeta: Map<number, { rawLine: number; dialogueParagraph: boolean }>;
}

function compileRawSkeleton(rawText: string): CompiledSkeleton {
  const entries: SkeletonEntry[] = [];
  const classes = new Set<string>();
  let remoteNarrators = new Set<string>();
  const rawLines = decodeRawScriptLines(rawText);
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
  const rawDialogueLines = new Map<number, number[]>();
  const lineMeta = new Map<number, { rawLine: number; dialogueParagraph: boolean }>();
  let lineNo = 6;
  entries.forEach((entry) => {
    const lines = entry.text.split('\n').length;
    const dialogueParagraph = entry.paragraph && !entry.option && entry.text.includes('<p>');
    lineMeta.set(lineNo, { rawLine: entry.rawLine, dialogueParagraph });
    if (dialogueParagraph) {
      const list = rawDialogueLines.get(entry.rawLine) ?? [];
      list.push(lineNo);
      rawDialogueLines.set(entry.rawLine, list);
    }
    lineNo += lines + 1;
  });
  return {
    markdown: header + entries.map((entry) => entry.text).join('\n\n'),
    rawDialogueLines,
    lineMeta,
  };
}

/* ------------------------------------------------------------------------- */
/* Compiled line validation / alignment helpers                              */
/* ------------------------------------------------------------------------- */

function indexRecordsByPhysical(records: readonly StoryRecord[]): Map<number, number> {
  const index = new Map<number, number>();
  records.forEach((record, position) => {
    index.set(record.physical, position);
  });
  return index;
}

function spriteTokens(sprites: string): string[] {
  return sprites.split('|').filter((token) => token !== '');
}

function uniqueSpriteTokens(sprites: string): string[] {
  return [...new Set(spriteTokens(sprites))];
}

function uniqueVisibleSpriteTokens(sprites: string): string[] {
  return uniqueSpriteTokens(sprites).filter((token) => {
    const [name, variant] = token.split('/');
    return Boolean(name) && Boolean(variant);
  });
}

function spriteIdFromToken(token: string): string {
  const [name, variant] = token.split('/');
  return `${name}/${variant}`;
}

function spriteNameFromToken(token: string): string {
  return token.split('/')[0] ?? '';
}

function hasExactSpriteToken(sprites: string, targetId: string): boolean {
  return uniqueSpriteTokens(sprites).some((token) => token.startsWith(`${targetId}/`));
}

function visibleSpriteCount(sprites: string): number {
  return uniqueVisibleSpriteTokens(sprites).length;
}

function validateTargetRecord(
  record: StoryRecord,
  targetId: string,
): { ok: boolean; reason?: string } {
  if (record.kind !== 'dialogue') {
    return { ok: false, reason: 'target-not-dialogue' };
  }
  if (visibleSpriteCount(record.sprites) < 2) {
    return { ok: false, reason: 'fewer-than-2-visible-sprites' };
  }
  if (!hasExactSpriteToken(record.sprites, targetId)) {
    return { ok: false, reason: 'missing-exact-sprite-token' };
  }
  return { ok: true };
}

/**
 * CN compiled scripts may rename a raw sprite (sprite overrides) or change its
 * variant id. Exact raw id wins; otherwise accept the CN token at the same
 * visible sprite index when the visible count/order of all other sprites
 * matches the raw line exactly.
 */
function resolveCnTargetRecord(
  record: StoryRecord,
  targetId: string,
  rawInfo?: RawAnalysis | null,
): { ok: boolean; resolvedId?: string; viaIndex?: boolean; reason?: string } {
  if (record.kind !== 'dialogue') {
    return { ok: false, reason: 'target-not-dialogue' };
  }
  const visible = uniqueVisibleSpriteTokens(record.sprites);
  if (visible.length < 2) {
    return { ok: false, reason: 'fewer-than-2-visible-sprites' };
  }
  if (hasExactSpriteToken(record.sprites, targetId)) {
    return { ok: true, resolvedId: targetId };
  }
  if (rawInfo
    && rawInfo.visibleIds.length === visible.length
    && rawInfo.targetIndex >= 0
    && rawInfo.targetIndex < visible.length) {
    const visibleIds = visible.map((token) => spriteIdFromToken(token));
    let othersMatch = true;
    for (let index = 0; index < visibleIds.length; index += 1) {
      if (index === rawInfo.targetIndex) continue; // eslint-disable-line no-continue
      if (rawInfo.visibleIds[index] !== visibleIds[index]) {
        othersMatch = false;
        break;
      }
    }
    if (othersMatch) {
      const candidate = visibleIds[rawInfo.targetIndex];
      if (candidate) return { ok: true, resolvedId: candidate, viaIndex: true };
    }
  }
  return { ok: false, reason: 'missing-exact-sprite-token' };
}

interface NarratorEvidence {
  prefixes: Set<string>;
  ids: Set<string>;
}

function normalizeNarratorLabel(label: string): string {
  return label.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

function rememberNarratorEvidence(
  evidence: Map<string, NarratorEvidence>,
  narrator: string,
  token: string,
): void {
  if (narrator.trim() === '' || token === '') return;
  const key = normalizeNarratorLabel(narrator);
  if (key === '') return;
  const entry = evidence.get(key) ?? { prefixes: new Set<string>(), ids: new Set<string>() };
  entry.prefixes.add(spriteNameFromToken(token));
  entry.ids.add(spriteIdFromToken(token));
  evidence.set(key, entry);
}

function buildNarratorEvidence(
  records: readonly StoryRecord[],
  sets: ReadonlyMap<number, Set<string>>,
): Map<string, NarratorEvidence> {
  const evidence = new Map<string, NarratorEvidence>();
  records.forEach((record) => {
    if (record.kind !== 'dialogue' || record.narrator.trim() === '') return;
    const visible = uniqueVisibleSpriteTokens(record.sprites);
    if (visible.length === 1) {
      rememberNarratorEvidence(evidence, record.narrator, visible[0]);
    }
    const targets = sets.get(record.physical);
    if (targets && targets.size === 1) {
      const targetId = [...targets][0];
      const targetName = targetId.split('/')[0];
      const matching = visible.find((token) => spriteIdFromToken(token) === targetId)
        ?? visible.find((token) => spriteNameFromToken(token) === targetName);
      if (matching) rememberNarratorEvidence(evidence, record.narrator, matching);
    }
  });
  return evidence;
}

function matchNarratorEvidence(
  record: StoryRecord,
  evidence: ReadonlyMap<string, NarratorEvidence>,
): string | null {
  const key = normalizeNarratorLabel(record.narrator);
  const entry = evidence.get(key);
  if (!entry) return null;
  const visible = uniqueVisibleSpriteTokens(record.sprites);
  const candidates = visible.filter((token) => (
    entry.prefixes.has(spriteNameFromToken(token))
    || entry.ids.has(spriteIdFromToken(token))
  ));
  if (candidates.length === 1) return spriteIdFromToken(candidates[0]);
  if (candidates.length > 1) {
    const byId = visible.filter((token) => entry.ids.has(spriteIdFromToken(token)));
    if (byId.length === 1) return spriteIdFromToken(byId[0]);
  }
  return null;
}

function applyLocalNarratorEvidence(
  records: readonly StoryRecord[],
  sets: Map<number, Set<string>>,
  sources: Map<number, string[]>,
): { healed: number; resolvedConflicts: number } {
  const evidence = buildNarratorEvidence(records, sets);
  let healed = 0;
  let resolvedConflicts = 0;
  records.forEach((record) => {
    if (record.kind !== 'dialogue' || record.narrator.trim() === '') return;
    if (uniqueVisibleSpriteTokens(record.sprites).length < 2) return;
    const existing = sets.get(record.physical);
    if (existing && existing.size === 1) return;
    const matched = matchNarratorEvidence(record, evidence);
    if (!matched) return;
    if (existing && existing.size > 1 && !existing.has(matched)) return;
    sets.set(record.physical, new Set<string>([matched]));
    const sourceList = sources.get(record.physical) ?? [];
    sourceList.push('local:narrator-evidence');
    sources.set(record.physical, sourceList);
    if (existing && existing.size > 1) resolvedConflicts += 1;
    else healed += 1;
  });
  return { healed, resolvedConflicts };
}

function expandPairGroup(
  pair: AlignedPair,
  secondRecords: readonly StoryRecord[],
  index: ReadonlyMap<number, number>,
): StoryRecord[] | null {
  if (pair.op !== 'split') {
    return [pair.cn];
  }
  const start = index.get(pair.cn.physical);
  if (start === undefined) return null;
  const group = secondRecords.slice(start, start + pair.groupSize);
  if (group.length !== pair.groupSize) return null;
  if (!group.every((record) => record.kind === 'dialogue')) return null;
  return [...group];
}

function isDivergentAlignment(
  enRecords: readonly StoryRecord[],
  cnRecords: readonly StoryRecord[],
  pairs: readonly AlignedPair[],
): boolean {
  const enDialogues = enRecords.filter((record) => record.kind === 'dialogue').length;
  const cnDialogues = cnRecords.filter((record) => record.kind === 'dialogue').length;
  const correlation = dialogueLengthCorrelation(pairs);
  const dialoguePairs = pairs.filter(
    (pair) => pair.en.kind === 'dialogue' && pair.cn.kind === 'dialogue',
  );
  const ratio = enDialogues > 0 ? cnDialogues / enDialogues : 1;
  return (enDialogues >= 5 && (ratio < 0.5 || ratio > 2))
    || (dialoguePairs.length >= 20 && correlation !== null && correlation < 0.55);
}

function addLineTarget(
  sets: Map<number, Set<string>>,
  sources: Map<number, string[]>,
  line: number,
  targetId: string,
  source: string,
): void {
  const targets = sets.get(line) ?? new Set<string>();
  targets.add(targetId);
  sets.set(line, targets);
  const list = sources.get(line) ?? [];
  if (!list.includes(source)) list.push(source);
  sources.set(line, list);
}

function finalizeLinePlan(
  sets: ReadonlyMap<number, Set<string>>,
  sources: ReadonlyMap<number, string[]>,
  story: string,
  conflicts: ConflictSample[],
): Map<number, string> {
  const plan = new Map<number, string>();
  const entries = [...sets.entries()].sort((a, b) => a[0] - b[0]);
  entries.forEach(([line, targets]) => {
    if (targets.size === 1) {
      plan.set(line, [...targets][0]);
    } else {
      conflicts.push({
        story,
        line,
        targets: [...targets].sort(),
        sources: [...(sources.get(line) ?? [])].sort(),
      });
    }
  });
  return plan;
}

function pushCapped<T>(list: T[], item: T, limit = SAMPLE_LIMIT): void {
  if (list.length < limit) list.push(item);
}

/* ------------------------------------------------------------------------- */
/* Baked directive apply / strip (idempotent)                                */
/* ------------------------------------------------------------------------- */

function stripLeadingSpeakerSprite(line: string): string {
  if (!line.includes(`:${SPEAKER_SPRITE_DIRECTIVE}[`)) return line;
  let pos = 0;
  let kept = '';
  let removed = false;
  while (pos < line.length) {
    const match = /^:([a-zA-Z_]+)\[([^\]]*)\] ?/.exec(line.slice(pos));
    if (!match) break;
    if (match[1] === SPEAKER_SPRITE_DIRECTIVE) {
      removed = true;
    } else {
      kept += match[0];
    }
    pos += match[0].length;
  }
  if (!removed) return line;
  return kept + line.slice(pos);
}

function applySpeakerSpritePlan(text: string, plan: ReadonlyMap<number, string>): string {
  const hasBom = text.startsWith('\uFEFF');
  let body = hasBom ? text.slice(1) : text;
  let eol = '\n';
  if (body.includes('\r\n')) {
    eol = '\r\n';
    body = body.replace(/\r\n/g, '\n');
  }
  const lines = body.split('\n');
  let changed = false;
  for (let index = 0; index < lines.length; index += 1) {
    const original = lines[index];
    const stripped = stripLeadingSpeakerSprite(original);
    const target = plan.get(index + 1);
    const next = target === undefined
      ? stripped
      : `:${SPEAKER_SPRITE_DIRECTIVE}[${target}] ${stripped}`;
    if (next !== original) {
      lines[index] = next;
      changed = true;
    }
  }
  if (!changed) return text;
  return `${hasBom ? '\uFEFF' : ''}${lines.join(eol)}`;
}

/* ------------------------------------------------------------------------- */
/* Generator                                                                 */
/* ------------------------------------------------------------------------- */

interface LineTargetResult {
  raw: RawAnalysis;
  targetId: string;
}

function main() {
  const check = process.argv.includes('--check');
  const rawFiles = walkStories(RAW_ROOT).sort();
  const rawStats = {
    files: rawFiles.length,
    storiesWithEn: 0,
    storiesWithCn: 0,
    storiesWithoutCompiled: 0,
    multiVisibleLines: 0,
    multiVisibleSpeakerTagLines: 0,
    multiVisibleMultipleSpeakerTagLines: 0,
    multiVisibleNoSpeakerTagLines: 0,
    multiVisibleEmptySpeakerLabelLines: 0,
    multiVisibleSpeakerPlaceholderTargetLines: 0,
    eligibleTargetLines: 0,
  };
  const enStats = {
    candidateRawLines: 0,
    mappedRawLines: 0,
    unmappedRawLines: 0,
    partiallyMappedRawLines: 0,
    validatedTargetLines: 0,
    cueLines: 0,
    storiesWithCues: 0,
    unmappedRawReasons: {} as Record<string, number>,
    lineSkipReasons: {} as Record<string, number>,
    conflicts: [] as ConflictSample[],
    skippedSamples: [] as SkipSample[],
    localEvidenceHealed: 0,
    localEvidenceResolvedConflicts: 0,
  };
  const cnStats = {
    rawCandidates: 0,
    rawMapped: 0,
    rawUnmapped: 0,
    enSecondaryCandidates: 0,
    enSecondaryRecovered: 0,
    enSecondaryDivergentSkips: 0,
    enCueLinesWithoutCn: 0,
    cueLines: 0,
    storiesWithCues: 0,
    splitMembersApplied: 0,
    splitMembersWithoutToken: 0,
    splitGroupMemberSkips: {} as Record<string, number>,
    unmappedSourceReasons: {} as Record<string, number>,
    unmappedCases: {} as Record<string, number>,
    conflicts: [] as ConflictSample[],
    skippedSamples: [] as SkipSample[],
    indexFallbackMapped: 0,
    localEvidenceHealed: 0,
    localEvidenceResolvedConflicts: 0,
  };
  const fileStats = {
    checkedEn: 0,
    checkedCn: 0,
    changedEn: 0,
    changedCn: 0,
    changedTotal: 0,
    wouldChange: false,
  };

  const bump = (bucket: Record<string, number>, key: string) => {
    // eslint-disable-next-line no-param-reassign
    bucket[key] = (bucket[key] ?? 0) + 1;
  };

  const processFile = (
    filePath: string,
    currentText: string,
    plan: ReadonlyMap<number, string>,
    language: 'en' | 'cn',
  ) => {
    if (language === 'en') fileStats.checkedEn += 1;
    else fileStats.checkedCn += 1;
    if (plan.size === 0 && !currentText.includes(`:${SPEAKER_SPRITE_DIRECTIVE}[`)) {
      return;
    }
    const expected = applySpeakerSpritePlan(currentText, plan);
    if (expected === currentText) return;
    fileStats.changedTotal += 1;
    fileStats.wouldChange = true;
    if (language === 'en') fileStats.changedEn += 1;
    else fileStats.changedCn += 1;
    if (!check) {
      fs.writeFileSync(filePath, expected, 'utf8');
    }
  };

  rawFiles.forEach((story) => {
    const rawText = decodeRawScript(fs.readFileSync(path.join(RAW_ROOT, story), 'utf8'));
    const rawLines = mergeRawContinuationLines(rawText.split('\n'));
    const targets = new Map<number, RawAnalysis>();
    rawLines.forEach((rawLineText, rawIndex) => {
      const parts = splitRawLine(rawLineText);
      if (!parts) return;
      const analysis = analyzeRawLine(parts.narratorString, rawIndex + 1);
      if (analysis.visibleCount >= 2) {
        rawStats.multiVisibleLines += 1;
        if (analysis.speakerTagCount === 0) {
          rawStats.multiVisibleNoSpeakerTagLines += 1;
        } else {
          rawStats.multiVisibleSpeakerTagLines += 1;
          if (analysis.speakerTagCount > 1) {
            rawStats.multiVisibleMultipleSpeakerTagLines += 1;
          }
          if (analysis.skipReason === 'empty-speaker-label') {
            rawStats.multiVisibleEmptySpeakerLabelLines += 1;
          } else if (analysis.skipReason === 'speaker-target-not-named-sprite') {
            rawStats.multiVisibleSpeakerPlaceholderTargetLines += 1;
          } else if (analysis.targetId !== null) {
            rawStats.eligibleTargetLines += 1;
            targets.set(analysis.line, analysis);
          }
        }
      }
    });

    const enPath = path.join(EN_ROOT, story);
    const cnPath = path.join(CN_ROOT, story);
    const enExists = fs.existsSync(enPath);
    const cnExists = fs.existsSync(cnPath);
    if (enExists) rawStats.storiesWithEn += 1;
    if (cnExists) rawStats.storiesWithCn += 1;
    if (!enExists && !cnExists) {
      rawStats.storiesWithoutCompiled += 1;
      return;
    }
    const enText = enExists ? fs.readFileSync(enPath, 'utf8') : null;
    const cnText = cnExists ? fs.readFileSync(cnPath, 'utf8') : null;

    const targetList: LineTargetResult[] = [...targets.values()]
      .sort((a, b) => a.line - b.line)
      .map((analysis) => ({
        raw: analysis,
        targetId: analysis.targetId as string,
      }));

    let skeleton: CompiledSkeleton | null = null;
    const getSkeleton = (): CompiledSkeleton => {
      if (skeleton === null) skeleton = compileRawSkeleton(rawText);
      return skeleton;
    };

    let enRecords: StoryRecord[] | null = null;
    let enPlan = new Map<number, string>();
    const enLineRawTargets = new Map<number, Map<number, string>>();

    if (enText !== null) {
      const enRecordList = parseCompiledStory(enText);
      enRecords = enRecordList;
      const enSets = new Map<number, Set<string>>();
      const enSources = new Map<number, string[]>();
      const compiledSkeleton = targetList.length > 0 ? getSkeleton() : null;
      const synthRecords = compiledSkeleton
        ? parseCompiledStory(compiledSkeleton.markdown)
        : [];
      const pairs = compiledSkeleton
        ? alignCompiledStories(synthRecords, enRecordList)
        : [];
      const pairBySynth = new Map<number, AlignedPair>();
      pairs.forEach((pair) => {
        if (!pairBySynth.has(pair.en.physical)) pairBySynth.set(pair.en.physical, pair);
      });
      const enIndex = indexRecordsByPhysical(enRecordList);
      targetList.forEach(({ raw, targetId }) => {
        enStats.candidateRawLines += 1;
        const synthLines = compiledSkeleton?.rawDialogueLines.get(raw.line) ?? [];
        const failures: string[] = [];
        let successes = 0;
        if (synthLines.length === 0) {
          failures.push('no-compiled-dialogue-output');
          bump(enStats.lineSkipReasons, 'no-compiled-dialogue-output');
          pushCapped(enStats.skippedSamples, {
            story, sourceLine: raw.line, target: targetId, reason: 'no-compiled-dialogue-output',
          });
        }
        synthLines.forEach((synthPhysical) => {
          const pair = pairBySynth.get(synthPhysical);
          if (!pair) {
            failures.push('no-corresponding-en-line');
            bump(enStats.lineSkipReasons, 'no-corresponding-en-line');
            pushCapped(enStats.skippedSamples, {
              story, sourceLine: raw.line, target: targetId, reason: 'no-corresponding-en-line',
            });
            return;
          }
          if (pair.en.kind !== 'dialogue' || pair.cn.kind !== 'dialogue') {
            failures.push('target-kind-mismatch');
            bump(enStats.lineSkipReasons, 'target-kind-mismatch');
            pushCapped(enStats.skippedSamples, {
              story,
              sourceLine: raw.line,
              target: targetId,
              line: pair.cn.physical,
              reason: 'target-kind-mismatch',
            });
            return;
          }
          if (pair.score < 18 && pair.en.physical !== pair.cn.physical) {
            failures.push('low-confidence-alignment');
            bump(enStats.lineSkipReasons, 'low-confidence-alignment');
            pushCapped(enStats.skippedSamples, {
              story,
              sourceLine: raw.line,
              target: targetId,
              line: pair.cn.physical,
              reason: 'low-confidence-alignment',
              detail: `score=${pair.score.toFixed(1)}`,
            });
            return;
          }
          const group = expandPairGroup(pair, enRecordList, enIndex);
          if (!group) {
            failures.push('split-group-shape-mismatch');
            bump(enStats.lineSkipReasons, 'split-group-shape-mismatch');
            pushCapped(enStats.skippedSamples, {
              story,
              sourceLine: raw.line,
              target: targetId,
              line: pair.cn.physical,
              reason: 'split-group-shape-mismatch',
            });
            return;
          }
          group.forEach((record) => {
            const validation = validateTargetRecord(record, targetId);
            if (!validation.ok) {
              const reason = validation.reason ?? 'invalid-target-line';
              failures.push(reason);
              bump(enStats.lineSkipReasons, reason);
              pushCapped(enStats.skippedSamples, {
                story,
                sourceLine: raw.line,
                target: targetId,
                line: record.physical,
                reason,
                detail: `sprites=${record.sprites.slice(0, 160)}`,
              });
              return;
            }
            addLineTarget(enSets, enSources, record.physical, targetId, `raw:${raw.line}`);
            const lineRawTargets = enLineRawTargets.get(record.physical)
              ?? new Map<number, string>();
            lineRawTargets.set(raw.line, targetId);
            enLineRawTargets.set(record.physical, lineRawTargets);
            enStats.validatedTargetLines += 1;
            successes += 1;
          });
        });
        if (successes > 0) {
          enStats.mappedRawLines += 1;
          if (failures.length > 0) enStats.partiallyMappedRawLines += 1;
        } else {
          enStats.unmappedRawLines += 1;
          const reason = failures[0] ?? 'no-valid-target-line';
          bump(enStats.unmappedRawReasons, reason);
        }
      });
      const enEvidence = applyLocalNarratorEvidence(enRecordList, enSets, enSources);
      enStats.localEvidenceHealed += enEvidence.healed;
      enStats.localEvidenceResolvedConflicts += enEvidence.resolvedConflicts;
      enPlan = finalizeLinePlan(enSets, enSources, story, enStats.conflicts);
      enStats.cueLines += enPlan.size;
      if (enPlan.size > 0) enStats.storiesWithCues += 1;
    }

    let cnPlan = new Map<number, string>();

    if (cnText !== null) {
      const cnRecords = parseCompiledStory(cnText);
      const cnIndex = indexRecordsByPhysical(cnRecords);
      const cnSets = new Map<number, Set<string>>();
      const cnSources = new Map<number, string[]>();

      const applyCnGroup = (
        sourceLine: number,
        group: StoryRecord[] | null,
        targetId: string,
        sourceKey: string,
        rawInfo?: RawAnalysis | null,
      ): { applied: number; reason: string | null } => {
        if (!group) return { applied: 0, reason: 'split-group-shape-mismatch' };
        let applied = 0;
        let firstReason: string | null = null;
        group.forEach((record) => {
          const resolution = resolveCnTargetRecord(record, targetId, rawInfo);
          if (group.length > 1 && resolution.reason === 'missing-exact-sprite-token') {
            cnStats.splitMembersWithoutToken += 1;
            return;
          }
          if (!resolution.ok || !resolution.resolvedId) {
            const reason = resolution.reason ?? 'invalid-target-line';
            if (firstReason === null) firstReason = reason;
            if (group.length > 1) {
              bump(cnStats.splitGroupMemberSkips, reason);
              pushCapped(cnStats.skippedSamples, {
                story,
                sourceLine,
                target: targetId,
                line: record.physical,
                reason,
                detail: `sprites=${record.sprites.slice(0, 160)}`,
              });
            }
            return;
          }
          if (resolution.viaIndex) cnStats.indexFallbackMapped += 1;
          addLineTarget(cnSets, cnSources, record.physical, resolution.resolvedId, sourceKey);
          applied += 1;
          if (group.length > 1) cnStats.splitMembersApplied += 1;
        });
        if (applied > 0) return { applied, reason: null };
        return { applied: 0, reason: firstReason ?? 'split-group-no-target-token' };
      };

      let rawToCnCache: {
        pairBySynth: Map<number, AlignedPair>;
        compiledSkeleton: CompiledSkeleton;
      } | null = null;
      const getRawToCn = () => {
        if (rawToCnCache === null) {
          const compiledSkeleton = getSkeleton();
          const synthRecords = parseCompiledStory(compiledSkeleton.markdown);
          const pairs = alignCompiledStories(synthRecords, cnRecords);
          const pairBySynth = new Map<number, AlignedPair>();
          pairs.forEach((pair) => {
            if (!pairBySynth.has(pair.en.physical)) pairBySynth.set(pair.en.physical, pair);
          });
          rawToCnCache = { pairBySynth, compiledSkeleton };
        }
        return rawToCnCache;
      };

      const recordCnUnmapped = (
        sourceLine: number,
        targetId: string,
        reason: string,
        detail?: string,
      ) => {
        bump(cnStats.unmappedSourceReasons, reason);
        bump(cnStats.unmappedCases, `${story} | ${targetId} | ${reason}`);
        pushCapped(cnStats.skippedSamples, {
          story, sourceLine, target: targetId, reason, detail,
        });
      };

      const mapRawToCn = (
        sourceLine: number,
        targetId: string,
        sourceKey: string,
        rawInfo?: RawAnalysis | null,
      ): { applied: number; reason: string | null } => {
        const { pairBySynth, compiledSkeleton } = getRawToCn();
        const synthLines = compiledSkeleton.rawDialogueLines.get(sourceLine) ?? [];
        if (synthLines.length === 0) {
          return { applied: 0, reason: 'no-compiled-dialogue-output' };
        }
        let applied = 0;
        let firstReason: string | null = null;
        synthLines.forEach((synthPhysical) => {
          const pair = pairBySynth.get(synthPhysical);
          if (!pair) {
            if (firstReason === null) firstReason = 'no-corresponding-cn-line';
            return;
          }
          if (pair.en.kind !== 'dialogue' || pair.cn.kind !== 'dialogue') {
            if (firstReason === null) firstReason = 'target-kind-mismatch';
            return;
          }
          if (pair.score < 18) {
            if (firstReason === null) firstReason = 'low-confidence-alignment';
            return;
          }
          const group = expandPairGroup(pair, cnRecords, cnIndex);
          const result = applyCnGroup(sourceLine, group, targetId, sourceKey, rawInfo);
          if (result.applied > 0) {
            applied += result.applied;
          } else if (firstReason === null && result.reason !== null) {
            firstReason = result.reason;
          }
        });
        if (applied > 0) return { applied, reason: null };
        return { applied: 0, reason: firstReason ?? 'no-valid-cn-target-line' };
      };

      const rawInfoByLine = new Map(targetList.map((item) => [item.raw.line, item.raw]));
      let enSecondaryCache: {
        pairByEn: Map<number, AlignedPair>;
        divergent: boolean;
      } | null = null;
      const tryEnSecondary = (
        rawLine: number,
        targetId: string,
      ): { applied: number; reason: string | null } => {
        if (enText === null || enPlan.size === 0) return { applied: 0, reason: null };
        if (enSecondaryCache === null) {
          const records = enRecords ?? parseCompiledStory(enText);
          enRecords = records;
          const enCnPairs = alignCompiledStories(records, cnRecords);
          const pairByEn = new Map<number, AlignedPair>();
          enCnPairs.forEach((pair) => {
            if (!pairByEn.has(pair.en.physical)) pairByEn.set(pair.en.physical, pair);
          });
          enSecondaryCache = {
            pairByEn,
            divergent: isDivergentAlignment(records, cnRecords, enCnPairs),
          };
        }
        if (enSecondaryCache.divergent) {
          cnStats.enSecondaryDivergentSkips += 1;
          return { applied: 0, reason: 'divergent-cn-counterpart' };
        }
        let applied = 0;
        let firstReason: string | null = null;
        [...enPlan.entries()].sort((a, b) => a[0] - b[0]).forEach(([enLine, enTarget]) => {
          const sourceTargets = enLineRawTargets.get(enLine);
          if (!sourceTargets || sourceTargets.get(rawLine) !== targetId) return;
          if (enTarget !== targetId) return;
          const pair = enSecondaryCache!.pairByEn.get(enLine);
          if (!pair) {
            if (firstReason === null) firstReason = 'no-corresponding-cn-line';
            return;
          }
          if (pair.en.kind !== 'dialogue' || pair.cn.kind !== 'dialogue') {
            if (firstReason === null) firstReason = 'target-kind-mismatch';
            return;
          }
          if (pair.score < 18 && pair.en.physical !== pair.cn.physical) {
            if (firstReason === null) firstReason = 'low-confidence-alignment';
            return;
          }
          const group = expandPairGroup(pair, cnRecords, cnIndex);
          const result = applyCnGroup(
            enLine,
            group,
            targetId,
            `en:${enLine}:secondary`,
            rawInfoByLine.get(rawLine),
          );
          if (result.applied > 0) {
            applied += result.applied;
          } else if (firstReason === null && result.reason !== null) {
            firstReason = result.reason;
          }
        });
        if (applied > 0) return { applied, reason: null };
        return { applied: 0, reason: firstReason };
      };

      targetList.forEach(({ raw, targetId }) => {
        cnStats.rawCandidates += 1;
        const primary = mapRawToCn(raw.line, targetId, `raw:${raw.line}`, raw);
        if (primary.applied > 0) {
          cnStats.rawMapped += 1;
          return;
        }
        cnStats.enSecondaryCandidates += 1;
        const secondary = tryEnSecondary(raw.line, targetId);
        if (secondary.applied > 0) {
          cnStats.enSecondaryRecovered += 1;
          return;
        }
        cnStats.rawUnmapped += 1;
        const reason = primary.reason ?? secondary.reason ?? 'unmapped';
        recordCnUnmapped(
          raw.line,
          targetId,
          reason,
          secondary.reason ? `enSecondary=${secondary.reason}` : undefined,
        );
      });

      const cnEvidence = applyLocalNarratorEvidence(cnRecords, cnSets, cnSources);
      cnStats.localEvidenceHealed += cnEvidence.healed;
      cnStats.localEvidenceResolvedConflicts += cnEvidence.resolvedConflicts;

      cnPlan = finalizeLinePlan(cnSets, cnSources, story, cnStats.conflicts);
      cnStats.cueLines += cnPlan.size;
      if (cnPlan.size > 0) cnStats.storiesWithCues += 1;
    } else if (enPlan.size > 0) {
      enPlan.forEach(() => {
        cnStats.enCueLinesWithoutCn += 1;
        bump(cnStats.unmappedSourceReasons, 'no-cn-counterpart-story');
      });
    }

    if (enText !== null) processFile(enPath, enText, enPlan, 'en');
    if (cnText !== null) processFile(cnPath, cnText, cnPlan, 'cn');
  });

  const summary = {
    mode: check ? 'check' : 'write',
    raw: rawStats,
    en: {
      candidateRawLines: enStats.candidateRawLines,
      mappedRawLines: enStats.mappedRawLines,
      unmappedRawLines: enStats.unmappedRawLines,
      partiallyMappedRawLines: enStats.partiallyMappedRawLines,
      validatedTargetLines: enStats.validatedTargetLines,
      cueLines: enStats.cueLines,
      storiesWithCues: enStats.storiesWithCues,
      unmappedRawReasons: enStats.unmappedRawReasons,
      lineSkipReasons: enStats.lineSkipReasons,
      conflicts: enStats.conflicts.length,
      conflictSamples: enStats.conflicts.slice(0, 10),
      skippedSamples: enStats.skippedSamples,
      localEvidenceHealed: enStats.localEvidenceHealed,
      localEvidenceResolvedConflicts: enStats.localEvidenceResolvedConflicts,
    },
    cn: {
      rawCandidates: cnStats.rawCandidates,
      rawMapped: cnStats.rawMapped,
      rawUnmapped: cnStats.rawUnmapped,
      enSecondaryCandidates: cnStats.enSecondaryCandidates,
      enSecondaryRecovered: cnStats.enSecondaryRecovered,
      enSecondaryDivergentSkips: cnStats.enSecondaryDivergentSkips,
      enCueLinesWithoutCn: cnStats.enCueLinesWithoutCn,
      cueLines: cnStats.cueLines,
      storiesWithCues: cnStats.storiesWithCues,
      splitMembersApplied: cnStats.splitMembersApplied,
      splitMembersWithoutToken: cnStats.splitMembersWithoutToken,
      splitGroupMemberSkips: cnStats.splitGroupMemberSkips,
      unmappedSourceReasons: cnStats.unmappedSourceReasons,
      unmappedCases: cnStats.unmappedCases,
      conflicts: cnStats.conflicts.length,
      conflictSamples: cnStats.conflicts.slice(0, 10),
      skippedSamples: cnStats.skippedSamples,
      indexFallbackMapped: cnStats.indexFallbackMapped,
      localEvidenceHealed: cnStats.localEvidenceHealed,
      localEvidenceResolvedConflicts: cnStats.localEvidenceResolvedConflicts,
    },
    files: fileStats,
  };
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(summary, null, 1));
  if (check && fileStats.wouldChange) {
    process.exitCode = 1;
  }
}

main();
