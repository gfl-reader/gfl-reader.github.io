/**
 * In-chapter credits sequences recovered from the installed game.
 *
 * AVG scripts never contain a literal credits video. A raw line carries the
 * `<名单>` ("credits roll") opcode with no argument; the native
 * `AVGCreditsController` resolves the current mission ID to a scrolling text
 * block in `Language_AVG_US` (the old interpreter snapshot documents the same
 * lookup). The transpiler dropped the opcode from the mirrored scripts, so the
 * lines where it belonged are recorded in `story-credits.json` together with
 * the mission IDs taken from the interpreter's `chapterDatabase.json`
 * (Single mission `10087` = Singularity Endgame, `10252` = Isomer Ending,
 * `10473` = Polarized Light Ending, `10579` = Dual Randomness Ending,
 * `10741` = Mirror Stage Chaos' Abyss III).
 *
 * The cue is injected into the compiled script as a normal `:cg_effect[...]`
 * token at the physical line where the game starts the roll, so the reader
 * plays the credits exactly in-chapter instead of exposing them as a
 * homescreen event-media link.
 */
import CREDITS_DATA from '../data/story-credits.json';
import type { Chapter } from '../types/assets';

export interface CreditsSpan {
  text: string;
  color?: string;
  /** Native AVG font size unit (45 = body text, 100 = event title). */
  size?: number;
  bold?: boolean;
}

export interface CreditsLine {
  spans: CreditsSpan[];
}

export interface CreditsSequence {
  id: string;
  label: string;
  chapter?: string;
  /** Native BGM path already active when the credits roll starts. */
  bgm?: string;
  /** Duration of the credit song in seconds; the roll spans this whole time. */
  bgmDurationSeconds?: number;
  raw: string;
  lines: CreditsLine[];
}

export interface StoryCreditsCue {
  /** 1-based physical line in the mirrored EN/CN script. */
  line: number;
  missionId: string;
  /** CN physical line when the mirrored CN layout differs from EN. */
  cnLine?: number;
  /**
   * Native Credits2 ending presented as a virtual timeline `Credits` node.
   * `missionId` is `native:<id>` and is never injected as a text-roll tag.
   */
  nativeEndingId?: string;
  /** Mirrored script that physically carries the native Credits2 cue. */
  cueStory?: string;
  rawLine?: number;
}

interface StoryCreditsData {
  schemaVersion: number;
  source: string;
  language: string;
  sequences: Record<string, {
    label: string;
    chapter?: string;
    bgm?: string;
    bgmDurationSeconds?: number;
    raw: string;
  }>;
  cues: Record<string, StoryCreditsCue[]>;
}

const data = CREDITS_DATA as unknown as StoryCreditsData;

/** Match the key normalization used by `injectCgEffectTags`. */
export function normalizeCreditsStoryKey(storyKey: string): string {
  let key = storyKey.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  while (key.startsWith('public/stories-cn/') || key.startsWith('public/stories/')
    || key.startsWith('stories-cn/') || key.startsWith('stories/')) {
    key = key.slice(key.indexOf('/') + 1);
  }
  return key.endsWith('.txt') ? key : `${key}.txt`;
}

export function getStoryCreditsCues(storyKey: string): readonly StoryCreditsCue[] {
  return data.cues[normalizeCreditsStoryKey(storyKey)] ?? [];
}

export function isNativeCreditsCue(cue: StoryCreditsCue): boolean {
  return cue.missionId.startsWith('native:');
}

/** Stable backend-like link to one credits roll on a chapter's home card. */
export interface ChapterCreditsLink {
  key: string;
  label: string;
  storyKey: string;
  index: number;
  cue: StoryCreditsCue;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * Convert the game's credits markup (`//n` hard breaks, nested `<color>`,
 * `<size>` and `<b>` tags) into styled spans. Unknown tags are not rendered;
 * the plain text is always kept.
 */
export function parseCreditsLines(raw: string): CreditsLine[] {
  const lines: CreditsLine[] = [];
  let spans: CreditsSpan[] = [];
  let color: string | undefined;
  let size: number | undefined;
  let bold = false;
  let text = '';
  const pushText = () => {
    if (text === '') {
      return;
    }
    spans.push({
      text: decodeEntities(text),
      ...(color ? { color } : {}),
      ...(size !== undefined ? { size } : {}),
      ...(bold ? { bold } : {}),
    });
    text = '';
  };
  const pushLine = () => {
    pushText();
    lines.push({ spans });
    spans = [];
  };
  let cursor = 0;
  while (cursor < raw.length) {
    if (raw.startsWith('//n', cursor)) {
      pushLine();
      cursor += 3;
      continue; // eslint-disable-line no-continue
    }
    if (raw[cursor] === '<') {
      const end = raw.indexOf('>', cursor);
      const match = end >= 0
        ? /^<(\/?)([a-zA-Z]+)(?:=([^>]*))?>$/.exec(raw.slice(cursor, end + 1))
        : null;
      if (match) {
        pushText();
        const closing = match[1] === '/';
        const tag = match[2].toLowerCase();
        const value = match[3];
        if (tag === 'color') {
          // Color tags can span several `//n` lines (e.g. the gray lyric
          // block), so the tag state persists until its closing tag.
          color = closing ? undefined : value?.trim();
        } else if (tag === 'size') {
          const parsed = closing ? undefined : Number(value);
          size = Number.isFinite(parsed) ? parsed : undefined;
        } else if (tag === 'b') {
          bold = !closing;
        }
        cursor = end + 1;
        continue; // eslint-disable-line no-continue
      }
    }
    text += raw[cursor];
    cursor += 1;
  }
  pushLine();
  return lines;
}

const sequenceCache = new Map<string, CreditsSequence | undefined>();

/** Scrolling credits block for one mission ID, or undefined when absent. */
export function getCreditsSequence(missionId: string): CreditsSequence | undefined {
  if (sequenceCache.has(missionId)) {
    return sequenceCache.get(missionId);
  }
  const record = data.sequences[missionId];
  const sequence: CreditsSequence | undefined = record ? {
    id: missionId,
    label: record.label,
    ...(record.chapter ? { chapter: record.chapter } : {}),
    ...(record.bgm ? { bgm: record.bgm } : {}),
    ...(record.bgmDurationSeconds !== undefined
      ? { bgmDurationSeconds: record.bgmDurationSeconds } : {}),
    raw: record.raw,
    lines: parseCreditsLines(record.raw),
  } : undefined;
  sequenceCache.set(missionId, sequence);
  return sequence;
}

/** Every credits sequence, in mission-ID order. */
export function allCreditsSequences(): CreditsSequence[] {
  return Object.keys(data.sequences)
    .map((missionId) => getCreditsSequence(missionId))
    .filter((sequence): sequence is CreditsSequence => sequence !== undefined);
}

/**
 * Add `credits:<missionId>` tokens to the `:cg_effect[...]` prefixes of the
 * physical lines where the game starts each credits roll. Pure and idempotent;
 * works for both EN and CN compiled scripts because the mirrored line layout
 * matches at these cue positions.
 */
export function injectStoryCreditsTags(
  markdown: string,
  storyKey: string,
  language: 'en' | 'zh' = 'en',
): string {
  // Native Credits2 endings are separate timeline `Credits` nodes, not the
  // AVGCreditsController scrolling-text roll. They are never injected here.
  const cues = getStoryCreditsCues(storyKey).filter((cue) => !isNativeCreditsCue(cue));
  if (cues.length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  const byLine = new Map<number, string[]>();
  cues.forEach((cue) => {
    const line = language === 'zh' ? (cue.cnLine ?? cue.line) : cue.line;
    const directives = byLine.get(line) ?? [];
    const directive = `credits:${cue.missionId}`;
    if (!directives.includes(directive)) {
      directives.push(directive);
    }
    byLine.set(line, directives);
  });
  byLine.forEach((directives, line) => {
    const index = line - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const existing = /^:cg_effect\[([^\]]*)\]\s?/.exec(lines[index]);
    const merged = existing ? existing[1].split(';').filter(Boolean) : [];
    directives.forEach((directive) => {
      if (!merged.includes(directive)) {
        merged.push(directive);
      }
    });
    lines[index] = `:cg_effect[${merged.join(';')}] `
      + `${lines[index].replace(/^:cg_effect\[[^\]]*\]\s?/, '')}`;
  });
  return lines.join('\n');
}

/** Stable timeline key for a credits node attached to one story part. */
export function creditsTimelineKey(storyKey: string, index: number): string {
  return `credits-cue:${storyKey}:${index}`;
}

export function parseCreditsTimelineKey(key: string): {
  storyKey: string;
  index: number;
  cue: StoryCreditsCue;
} | undefined {
  if (!key.startsWith('credits-cue:')) {
    return undefined;
  }
  const rest = key.slice('credits-cue:'.length);
  const split = rest.lastIndexOf(':');
  if (split < 0) {
    return undefined;
  }
  const storyKey = rest.slice(0, split);
  const index = Number(rest.slice(split + 1));
  const cue = getStoryCreditsCues(storyKey)[index];
  return cue && Number.isInteger(index) ? { storyKey, index, cue } : undefined;
}

/** Credits rolls available in a chapter, in catalog story order. */
export function chapterCreditsLinks(chapter: Chapter): ChapterCreditsLink[] {
  const links: ChapterCreditsLink[] = [];
  const seen = new Set<string>();
  chapter.stories.forEach((story) => {
    story.files.forEach((file) => {
      const storyKey = typeof file === 'string' ? file : file[0];
      getStoryCreditsCues(storyKey).forEach((cue, index) => {
        const key = creditsTimelineKey(storyKey, index);
        if (seen.has(key)) {
          return;
        }
        seen.add(key);
        links.push({
          key,
          label: 'Credits',
          storyKey,
          index,
          cue,
        });
      });
    });
  });
  return links;
}
