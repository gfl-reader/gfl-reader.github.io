/**
 * Chinese-backend effect injection.
 *
 * The EN reader injects recovered native effect cues (CG scratch/spark/frame/
 * pan, background moves, global AVG masks/motion, white masks/flicker, common
 * effects, PV videos, dropped SFX, eye-open, CGDelay) at EN compiled physical
 * lines. CN scripts are translations with independent compiled line numbers,
 * so `src/data/cn-effect-cues.json` stores those same directive tokens already
 * relocated onto CN physical lines by the structural alignment in
 * `cnLineAlignment.ts` / `test/build-cn-effect-cues.ts`. Raw-backed CN-only
 * stories with no EN mirror have their native raw effect tags parsed directly
 * and mapped syntactically onto CN compiled lines by the same generator.
 *
 * Runtime injection is pure and idempotent: repeated calls merge tokens into
 * the same canonical prefixes without duplicating directives.
 */
import cueData from '../data/cn-effect-cues.json';

export interface CnCueEntry {
  delay?: string[];
  avg?: string[];
  cg?: string[];
  bg?: number[];
}

export interface CnUnmappedCue {
  enLine: number;
  tokens: string[];
  reason: string;
}

export interface CnStoryCueData {
  lines: Record<string, CnCueEntry>;
  /** EN physical line -> CN physical line for every mapped cue line. */
  lineMap: Record<string, number>;
  /** Raw US line -> CN physical line for raw-backed CN-only story cues. */
  rawLineMap?: Record<string, number>;
  /** Where the cue data came from: EN alignment or direct raw US parsing. */
  source?: 'en-alignment' | 'raw-us';
  unmapped: CnUnmappedCue[];
}

export interface CnEffectFamilyCounts {
  total: number;
  mapped: number;
  unmapped: number;
}

export interface CnEffectCounts {
  enStories: number;
  cnStories: number;
  commonStories: number;
  enOnlyStories: number;
  cnOnlyStories: number;
  enCueStories: number;
  cnCueStoriesWithLines: number;
  enCueLines: number;
  mappedCueLines: number;
  unmappedCueLines: number;
  cueOccurrences: number;
  mappedOccurrences: number;
  unmappedOccurrences: number;
  byFamily: Record<string, CnEffectFamilyCounts>;
  /** CN-only scripts with a raw US AVTXT source (227 of the 614 CN-only). */
  cnOnlyRawStories: number;
  /** CN-only scripts without any raw US source; no cues are fabricated. */
  cnOnlyNoRawStories: number;
  cnOnlyRawCueStories: number;
  cnOnlyRawNoCueStories: number;
  cnOnlyRawCueLines: number;
  cnOnlyRawOccurrences: number;
  cnOnlyRawMappedOccurrences: number;
  cnOnlyRawUnmappedOccurrences: number;
  cnOnlyRawByFamily: Record<string, CnEffectFamilyCounts>;
  cnOnlyRawUnmappedReasons: Record<string, number>;
  unmappedReasons: Record<string, number>;
  divergentStories: {
    story: string;
    enDialogues: number;
    cnDialogues: number;
    correlation: number | null;
  }[];
  cnOnlyNote: string;
}

interface CnEffectFile {
  schemaVersion: number;
  source: string;
  counts: CnEffectCounts;
  stories: Record<string, CnStoryCueData>;
}

const data = cueData as unknown as CnEffectFile;

export const CN_EFFECT_DATA = data;
export const CN_EFFECT_COUNTS: CnEffectCounts = data.counts;
export const CN_EFFECT_STORIES: Readonly<Record<string, CnStoryCueData>> = data.stories;

/** Normalize a story key to the dataset's `path/file.txt` form. */
export function normalizeCnEffectStoryKey(storyKey: string): string {
  let key = storyKey.trim().replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  while (key.startsWith('public/stories-cn/') || key.startsWith('public/stories/')
    || key.startsWith('stories-cn/') || key.startsWith('stories/')) {
    key = key.slice(key.indexOf('/') + 1);
  }
  return key.endsWith('.txt') ? key : `${key}.txt`;
}

/** Relocated CN cue entry for a story, or undefined when it has no cues. */
export function getCnEffectStory(storyKey: string): CnStoryCueData | undefined {
  return data.stories[normalizeCnEffectStoryKey(storyKey)];
}

/** EN physical line -> CN physical line for a story's mapped cue lines. */
export function getCnLineMap(storyKey: string): Readonly<Record<string, number>> {
  return getCnEffectStory(storyKey)?.lineMap ?? {};
}

/** Relocated CN directives at one 1-based CN physical line. */
export function getCnEffectCuesAtLine(storyKey: string, cnLine: number): CnCueEntry | undefined {
  return getCnEffectStory(storyKey)?.lines[String(cnLine)];
}

function pushUnique(target: string[], values: readonly string[]) {
  values.forEach((value) => {
    if (value !== '' && !target.includes(value)) {
      target.push(value);
    }
  });
}

interface ExistingPrefixes {
  delay: string[];
  avg: string[];
  cg: string[];
  bg: number[];
  base: string;
}

function stripManagedPrefixes(line: string): ExistingPrefixes {
  const result: ExistingPrefixes = {
    delay: [], avg: [], cg: [], bg: [], base: line,
  };
  let rest = line;
  for (;;) {
    let match = /^:cg_delay\[([^\]]*)\]\s?/.exec(rest);
    if (match) {
      pushUnique(result.delay, match[1].split(';'));
      rest = rest.slice(match[0].length);
      continue; // eslint-disable-line no-continue
    }
    match = /^:avg_anim\[([^\]]*)\]\s?/.exec(rest);
    if (match) {
      pushUnique(result.avg, match[1].split(';'));
      rest = rest.slice(match[0].length);
      continue; // eslint-disable-line no-continue
    }
    match = /^:cg_effect\[([^\]]*)\]\s?/.exec(rest);
    if (match) {
      pushUnique(result.cg, match[1].split(';'));
      rest = rest.slice(match[0].length);
      continue; // eslint-disable-line no-continue
    }
    match = /^:bg_move\[(\d+)\]\s?/.exec(rest);
    if (match) {
      const occurrence = Number(match[1]);
      if (!result.bg.includes(occurrence)) {
        result.bg.push(occurrence);
      }
      rest = rest.slice(match[0].length);
      continue; // eslint-disable-line no-continue
    }
    break;
  }
  result.base = rest;
  return result;
}

/**
 * Apply the CN relocated annotations to compiled CN markdown. Source line
 * count/order is unchanged; stories without CN cues are returned untouched.
 */
export function injectCnEffectTags(markdown: string, storyKey: string): string {
  const story = getCnEffectStory(storyKey);
  if (!story || Object.keys(story.lines).length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  Object.entries(story.lines).forEach(([lineNumber, entry]) => {
    const index = Number(lineNumber) - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const existing = stripManagedPrefixes(lines[index]);
    const delay = [...existing.delay];
    const avg = [...existing.avg];
    const cg = [...existing.cg];
    const bg = [...existing.bg];
    pushUnique(delay, entry.delay ?? []);
    pushUnique(avg, entry.avg ?? []);
    pushUnique(cg, entry.cg ?? []);
    (entry.bg ?? []).forEach((occurrence) => {
      if (!bg.includes(occurrence)) {
        bg.push(occurrence);
      }
    });
    let prefix = '';
    if (delay.length > 0) {
      prefix += `:cg_delay[${delay.join(';')}] `;
    }
    if (avg.length > 0) {
      prefix += `:avg_anim[${avg.join(';')}] `;
    }
    if (cg.length > 0) {
      prefix += `:cg_effect[${cg.join(';')}] `;
    }
    if (bg.length > 0) {
      prefix += `:bg_move[${bg[0]}] `;
    }
    lines[index] = `${prefix}${existing.base}`;
  });
  return lines.join('\n');
}
