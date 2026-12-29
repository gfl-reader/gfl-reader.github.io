/**
 * Global native AVG `<common_effect>` cues for every raw US script occurrence,
 * mapped onto physical lines of the mirrored EN stories.
 *
 * Raw grammar observed in all 3713 US raw scripts:
 *   `<common_effect>%%code=NAME%%</common_effect>`
 *   `<common_effect>%%code=NAME%%wait=1%%</common_effect>` (or `wait=0`).
 * There are 343 occurrences in 191 stories and 89 distinct codes. The AVG
 * effect parser stores the payload key/values (`code`, optional `wait`, and
 * any other key=value parameters); `wait=1` means the controller waits for the
 * effect to finish before advancing. The installed prefab bundle maps each
 * code to its native effect prefab (PV/video codes are documented in pvCues).
 *
 * `firstCompiledLine` is the first physical line emitted for the raw line
 * (possibly a background/audio/SE staging chunk). `textLine` is the first
 * emitted dialogue `<p>` chunk; it is non-null for all 343 occurrences in the
 * current corpus. `occurrence` is the 1-based ordinal of the raw
 * `<common_effect>` tag within its story. `pvHandled` marks the 34 cues whose
 * story/rawLine/code also exists in `src/data/pv-cues.json`; they remain in
 * this table for completeness.
 *
 * Pure data + lookups only. No DOM, timers, asset I/O, or runtime changes.
 */
import commonEffectData from '../data/global-common-effect-cues.json';
import npcNewsClearData from '../data/npc-news-clear-cues.json';

export interface GlobalCommonEffectCue {
  readonly story: string;
  /** 1-based first physical line emitted for the raw line in the EN mirror. */
  readonly firstCompiledLine: number;
  /** 1-based first emitted dialogue `<p>` chunk, or null when none was emitted. */
  readonly textLine: number | null;
  /** 1-based physical line in the raw US avgtxt script. */
  readonly rawLine: number;
  /** `code=NAME` payload value; also the native effect prefab lookup key. */
  readonly code: string;
  /** True when the payload's optional `wait=1` flag was set. */
  readonly wait: boolean;
  /** Other payload key=value pairs besides `code` and `wait` (empty in current data). */
  readonly params: Readonly<Record<string, string>>;
  /** 1-based ordinal of the `<common_effect>` tag within the story. */
  readonly occurrence: number;
  /** True when pvCues already represents this exact story/rawLine/code cue. */
  readonly pvHandled: boolean;
  /** Raw wait value (`"0"` or `"1"`) when the optional flag was present. */
  readonly waitRaw?: string;
}

export interface GlobalCommonEffectCounts {
  readonly rawOccurrences: number;
  readonly rawStories: number;
  readonly distinctCodes: number;
  readonly mappedOccurrences: number;
  readonly mappedStories: number;
  readonly noEnMirrorOccurrences: number;
  readonly textLineResolved: number;
  readonly textLineNull: number;
  readonly waitFlagPresent: number;
  readonly waitTrue: number;
  readonly waitFalseExplicit: number;
  readonly pvHandled: number;
  readonly nonPvHandled: number;
  readonly pvHandledRules: number;
  readonly mappingMethods: Readonly<Record<string, number>>;
}

export interface GlobalCommonEffectCodeStats {
  readonly count: number;
  readonly stories: number;
  readonly waitTrue: number;
  readonly pvHandled: number;
}

interface CommonEffectFile {
  readonly schemaVersion: number;
  readonly source: string;
  readonly counts: GlobalCommonEffectCounts;
  readonly pvHandledCodes: readonly string[];
  readonly codes: Readonly<Record<string, GlobalCommonEffectCodeStats>>;
  readonly cues: readonly GlobalCommonEffectCue[];
}

const data = commonEffectData as unknown as CommonEffectFile;

export const GLOBAL_COMMON_EFFECT_DATA = data;
export const GLOBAL_COMMON_EFFECT_CUES: readonly GlobalCommonEffectCue[] = data.cues;
export const GLOBAL_COMMON_EFFECT_COUNTS: GlobalCommonEffectCounts = data.counts;
export const GLOBAL_COMMON_EFFECT_CODE_STATS: Readonly<
Record<string, GlobalCommonEffectCodeStats>
> = data.codes;
/** Sorted names of all 89 distinct raw effect codes. */
export const GLOBAL_COMMON_EFFECT_CODES: readonly string[] = Object.freeze(
  Object.keys(data.codes),
);
export const GLOBAL_COMMON_EFFECT_PV_HANDLED_CODES: readonly string[] = data.pvHandledCodes;

interface NpcNewsClearFile {
  readonly counts: { readonly stories: number; readonly occurrences: number };
  readonly stories: Readonly<Record<string, readonly number[]>>;
}
const npcNewsClear = npcNewsClearData as unknown as NpcNewsClearFile;
export const NPC_NEWS_CLEAR_DATA = npcNewsClear;

/** Strip path prefixes and `.txt` for lookup keys (matches backgroundMoves style). */
export function normalizeCommonEffectStoryKey(storyKey: string): string {
  let key = storyKey.trim().replace(/\\/g, '/');
  key = key.replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  while (key.startsWith('public/stories/') || key.startsWith('stories/')) {
    key = key.slice(key.indexOf('/') + 1);
  }
  if (key.toLowerCase().endsWith('.txt')) {
    key = key.slice(0, -4);
  }
  return key;
}

/** Compiled lines where native `<关闭蒙版>` destroys the active NPC TV news overlay. */
export function getNpcNewsClearLines(storyKey: string): readonly number[] {
  const key = normalizeCommonEffectStoryKey(storyKey);
  return npcNewsClear.stories[key] ?? npcNewsClear.stories[`${key}.txt`] ?? [];
}

const byStory = new Map<string, GlobalCommonEffectCue[]>();
GLOBAL_COMMON_EFFECT_CUES.forEach((cue) => {
  const key = normalizeCommonEffectStoryKey(cue.story);
  const list = byStory.get(key) ?? [];
  list.push(cue);
  byStory.set(key, list);
});

/** All cues keyed by story path without `.txt`; arrays are in story occurrence order. */
export const GLOBAL_COMMON_EFFECT_CUES_BY_STORY: Readonly<
Record<string, readonly GlobalCommonEffectCue[]>
> = Object.freeze(Object.fromEntries(byStory));

/** Every `<common_effect>` cue for a story, including pvHandled ones; [] when none. */
export function getCommonEffectCues(storyKey: string): readonly GlobalCommonEffectCue[] {
  return byStory.get(normalizeCommonEffectStoryKey(storyKey)) ?? [];
}

/** Cues attached to the first compiled chunk at `line` (1-based physical line). */
export function getCommonEffectCuesAtLine(
  storyKey: string,
  line: number,
): readonly GlobalCommonEffectCue[] {
  return getCommonEffectCues(storyKey).filter((cue) => cue.firstCompiledLine === line);
}

/** Cues whose emitted dialogue `<p>` chunk is at `textLine` (1-based physical line). */
export function getCommonEffectCuesAtDialogueLine(
  storyKey: string,
  textLine: number,
): readonly GlobalCommonEffectCue[] {
  return getCommonEffectCues(storyKey).filter((cue) => cue.textLine === textLine);
}

/** Cues not already represented by `pvCues`; useful when adding secondary effects. */
export function getUnhandledCommonEffectCues(storyKey: string): readonly GlobalCommonEffectCue[] {
  return getCommonEffectCues(storyKey).filter((cue) => !cue.pvHandled);
}

export function getCommonEffectCodeStats(code: string): GlobalCommonEffectCodeStats | undefined {
  return GLOBAL_COMMON_EFFECT_CODE_STATS[code];
}
