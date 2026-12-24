/**
 * Whole-corpus raw AVG sound-trigger coverage ledger + asset/runtime gaps.
 *
 * Scope: every paired raw `<SE1>`, `<SE2>`, `<SE3>`, `<SE>`, `<BGM>` tag in
 * all 2255 sound-bearing raw US scripts (30,525 raw occurrences), mapped
 * through the instrumented StoryTranspiler (plus repaired-EN / semantic-line
 * alignment fallbacks) to actual `public/stories/**` staging lines, then
 * checked against `public/audio/{se,bgm}` file presence and content validity.
 * `prefabAudioTriggers` comes from native common-effect prefab AudioTrigger
 * components (`.scratch/common-effect-research/prefabs_full.json`).
 *
 * Pure data + typed lookups only. No DOM, timers, audio I/O, or runtime edits.
 */
import sfxData from '../data/global-sfx-coverage.json';

export type GlobalSfxKind = 'se' | 'bgm';
export type GlobalSfxTag = 'SE1' | 'SE2' | 'SE3' | 'SE' | 'BGM';
export type GlobalSfxStatus =
  | 'played'
  | 'played-case-mismatch'
  | 'missing-file'
  | 'invalid-audio-placeholder'
  | 'dropped-same-line'
  | 'collapsed-duplicate'
  | 'inert-outside-effect'
  | 'control-stop-loop'
  | 'control-bgm-handled'
  | 'control-bgm-case-mismatch'
  | 'no-en-mirror'
  | 'unresolved';

export interface GlobalSfxCue {
  readonly story: string;
  /** 1-based physical line in the raw US script. */
  readonly rawLine: number;
  readonly tag: GlobalSfxTag;
  readonly kind: GlobalSfxKind;
  /** Raw value between the opening/closing tag. */
  readonly value: string;
  readonly status: GlobalSfxStatus;
  /**
   * 1-based physical line in the actual mirrored EN script where the emitted
   * audio staging chunk lives. For `dropped-same-line` or
   * `collapsed-duplicate`, this is the co-emitted audio line where another
   * sound won the single emitted `:se[]` slot. Null for inert/no-mirror cues.
   */
  readonly compiledLine: number | null;
}

export interface GlobalSfxCodeStats {
  readonly rawOccurrences: number;
  readonly insideOccurrences: number;
  readonly played?: number;
  readonly 'played-case-mismatch'?: number;
  readonly 'missing-file'?: number;
  readonly 'invalid-audio-placeholder'?: number;
  readonly 'dropped-same-line'?: number;
  readonly 'collapsed-duplicate'?: number;
  readonly 'inert-outside-effect'?: number;
  readonly 'control-stop-loop'?: number;
  readonly 'control-bgm-handled'?: number;
  readonly 'control-bgm-case-mismatch'?: number;
  readonly 'no-en-mirror'?: number;
  /** Actual emitted path stems for represented occurrences (not dropped). */
  readonly emittedStems?: Readonly<Record<string, number>>;
  readonly tags_BGM?: number;
  readonly tags_SE1?: number;
  readonly tags_SE2?: number;
  readonly tags_SE3?: number;
  readonly tags_SE?: number;
}

export interface GlobalSfxAssetGap {
  readonly kind: GlobalSfxKind;
  readonly path: string;
  readonly status: GlobalSfxStatus;
  /** Raw represented occurrences plus compiled-only lines trying this path. */
  readonly occurrences: number;
  readonly rawValues: Readonly<Record<string, number>>;
}

export interface GlobalSfxPrefabAudioTrigger {
  /** Raw common_effect code carrying the native prefab. */
  readonly effect: string;
  /** GameObject carrying the AudioTrigger component. */
  readonly node: string;
  /** Native AVG audio code; file is public/audio/se/<code>.m4a. */
  readonly code: string;
  readonly enabled: boolean;
  readonly playOnStart: boolean;
  readonly delay: number;
  readonly stopCode: string;
  readonly assetStatus: 'played' | 'missing-file' | 'invalid-audio-placeholder' | 'played-case-mismatch';
  readonly assetFile: string | null;
  readonly runtimeStatus: 'not-played-by-reader' | 'disabled-native';
  readonly pvHandled: boolean;
  readonly pvKind: string | null;
  readonly pvCueCount: number;
}

export interface GlobalSfxCompiledOnlyChunk {
  readonly story: string;
  readonly line: number;
  readonly kind: GlobalSfxKind;
  readonly path: string;
  readonly status: GlobalSfxStatus;
}

type GlobalSfxStatusCounts = Readonly<Record<GlobalSfxStatus, number>>;
type GlobalSfxDropOutcomes = Readonly<
Record<GlobalSfxKind, Readonly<Record<string, Readonly<Record<string, number>>>>>
>;

export interface GlobalSfxCounts {
  readonly rawOccurrences: number;
  readonly rawInsideEffect: number;
  readonly rawOutsideEffect: number;
  readonly rawStories: number;
  readonly rawTagOccurrences: Readonly<Record<GlobalSfxTag, number>>;
  readonly rawKindOccurrences: Readonly<Record<GlobalSfxKind, number>>;
  readonly statuses: GlobalSfxStatusCounts;
  readonly statusesByKind: Readonly<Record<GlobalSfxKind, GlobalSfxStatusCounts>>;
  readonly actualCompiledChunks: Readonly<Record<GlobalSfxKind, number>>;
  readonly claimedActualChunks: Readonly<Record<GlobalSfxKind, number>>;
  readonly compiledOnlyChunks: number;
  readonly prefabAudioTriggers: number;
  readonly prefabEnabledTriggers: number;
  readonly prefabDisabledTriggers: number;
  readonly prefabEnabledMissingAsset: number;
  readonly prefabEnabledPlayableAsset: number;
  readonly aliasRawValues: Readonly<Record<GlobalSfxKind, number>>;
}

export interface GlobalSfxData {
  readonly schemaVersion: number;
  readonly source: string;
  readonly encoding: string;
  readonly rawTags: readonly GlobalSfxTag[];
  readonly values: readonly string[];
  readonly statusCodes: readonly GlobalSfxStatus[];
  readonly counts: GlobalSfxCounts;
  readonly codes: Readonly<Record<GlobalSfxKind, Readonly<Record<string, GlobalSfxCodeStats>>>>;
  readonly prefabAudioTriggers: readonly GlobalSfxPrefabAudioTrigger[];
  readonly assetGaps: readonly GlobalSfxAssetGap[];
  readonly dropOutcomes: GlobalSfxDropOutcomes;
  readonly compiledOnlyChunks: readonly GlobalSfxCompiledOnlyChunk[];
  readonly issues: readonly unknown[];
  readonly runtime: Readonly<Record<string, string>>;
  readonly stories: Readonly<Record<string, readonly (readonly number[])[]>>;
}

const data = sfxData as unknown as GlobalSfxData;

export const GLOBAL_SFX_DATA = data;
export const GLOBAL_SFX_TAG_NAMES: readonly GlobalSfxTag[] = data.rawTags;
export const GLOBAL_SFX_VALUES: readonly string[] = data.values;
export const GLOBAL_SFX_STATUS_CODES: readonly GlobalSfxStatus[] = data.statusCodes;
export const GLOBAL_SFX_COUNTS: GlobalSfxCounts = data.counts;
export const GLOBAL_SFX_CODE_STATS = data.codes;
/** Non-played/at-risk paths with occurrence and raw-value breakdown. */
export const GLOBAL_SFX_ASSET_GAPS: readonly GlobalSfxAssetGap[] = data.assetGaps;
export const GLOBAL_SFX_PREFAB_AUDIO_TRIGGERS: readonly GlobalSfxPrefabAudioTrigger[] = (
  data.prefabAudioTriggers
);
export const GLOBAL_SFX_COMPILED_ONLY: readonly GlobalSfxCompiledOnlyChunk[] = (
  data.compiledOnlyChunks
);
export const GLOBAL_SFX_DROP_OUTCOMES = data.dropOutcomes;
export const GLOBAL_SFX_RUNTIME_NOTES = data.runtime;

/** Normalize a story key to path without `.txt` for lookup. */
export function normalizeGlobalSfxStoryKey(storyKey: string): string {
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

const byStory = new Map<string, GlobalSfxCue[]>();
Object.entries(data.stories).forEach(([story, rows]) => {
  const key = normalizeGlobalSfxStoryKey(story);
  const list = rows.map(([rawLine, tagIndex, valueIndex, statusIndex, compiledLine]) => {
    const tag = data.rawTags[tagIndex];
    return Object.freeze({
      story,
      rawLine,
      tag,
      kind: tag === 'BGM' ? 'bgm' : 'se',
      value: data.values[valueIndex],
      status: data.statusCodes[statusIndex],
      compiledLine: compiledLine > 0 ? compiledLine : null,
    } satisfies GlobalSfxCue);
  });
  byStory.set(key, list);
});

/** All raw sound-trigger cues keyed by story path without `.txt`. */
export const GLOBAL_SFX_CUES_BY_STORY: Readonly<Record<string, readonly GlobalSfxCue[]>> = (
  Object.freeze(Object.fromEntries(byStory))
);

/** All raw triggers in a story (including inert/control/dropped); [] when none. */
export function getGlobalSfxCues(storyKey: string): readonly GlobalSfxCue[] {
  return byStory.get(normalizeGlobalSfxStoryKey(storyKey)) ?? [];
}

/** Raw cues whose emitted/co-emitted audio staging line is `line` (1-based). */
export function getGlobalSfxCuesAtCompiledLine(
  storyKey: string,
  line: number,
): readonly GlobalSfxCue[] {
  return getGlobalSfxCues(storyKey).filter((cue) => cue.compiledLine === line);
}

/** Raw cues with a particular coverage status. */
export function getGlobalSfxCuesByStatus(
  storyKey: string,
  status: GlobalSfxStatus,
): readonly GlobalSfxCue[] {
  return getGlobalSfxCues(storyKey).filter((cue) => cue.status === status);
}

/** Authored raw occurrences omitted from the compiled mirror on a multi-sound raw line. */
export function getDroppedGlobalSfxCues(storyKey: string): readonly GlobalSfxCue[] {
  return getGlobalSfxCuesByStatus(storyKey, 'dropped-same-line');
}

const GAP_STATUSES = new Set<GlobalSfxStatus>([
  'played-case-mismatch', 'missing-file', 'invalid-audio-placeholder', 'dropped-same-line',
  'collapsed-duplicate', 'control-stop-loop', 'control-bgm-case-mismatch',
]);

/** Actionable covered-but-not-fully-playable cues (excludes no-mirror/inert). */
export function getGlobalSfxGapCues(storyKey: string): readonly GlobalSfxCue[] {
  return getGlobalSfxCues(storyKey).filter((cue) => GAP_STATUSES.has(cue.status));
}

export function getGlobalSfxCodeStats(
  kind: GlobalSfxKind,
  value: string,
): GlobalSfxCodeStats | undefined {
  return data.codes[kind][value];
}

/** Native prefab AudioTrigger records that are enabled and should run on playOnStart. */
export function getEnabledPrefabAudioTriggers(): readonly GlobalSfxPrefabAudioTrigger[] {
  return data.prefabAudioTriggers.filter((trigger) => trigger.enabled);
}

/** Native prefab AudioTrigger records attached to a raw common_effect code. */
export function getPrefabAudioTriggers(effect: string): readonly GlobalSfxPrefabAudioTrigger[] {
  return data.prefabAudioTriggers.filter((trigger) => trigger.effect === effect);
}
