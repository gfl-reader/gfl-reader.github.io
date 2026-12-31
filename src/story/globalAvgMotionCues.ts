/**
 * Global native AVG Animator / mask cues recovered from the raw US scripts and
 * mapped onto physical lines of the mirrored EN stories.
 *
 * Native evidence (GameAssembly.dll, installed Steam build):
 * - `AVGController.DecodeLine` RVA 0x1A3D3C0 checks the effect segment after
 *   `||` and before the dialogue colon. Exact tags:
 *   震屏 -> AVGEffectType.Shake(15), typeId 2 (listEffect2, line start)
 *   快跑 -> RunFast(7), typeId 1 (listEffect1, dialogue-box disappear)
 *   开火 -> Fire(10), typeId 2 (listEffect2, line start)
 *   拉伸 -> BlackScale(22), typeId 2 (listEffect2, line start)
 *   黑屏1 -> BlackMask1(17), typeId 1; 黑屏2 -> BlackMask2(18), typeId 2
 *   黑点1 -> BlackPoint1(19), typeId 1; 黑点2 -> BlackPoint2(20), typeId 2
 * - `AVGController.WriteEffectToLineData` RVA 0x1A4C2D0 parses the optional
 *   content between `<tag>` and `</tag>`:
 *   `a,b` -> delayTime=a, speed=b (all tags);
 *   single number -> delayTime when isDelayOrSpeed=true (震屏, 快跑, 开火,
 *   黑屏1, 黑点1), otherwise speed (拉伸, 黑屏2, 黑点2);
 *   bare tag / missing closing tag -> delayTime=0, speed=0 (runtime default 1).
 * - All eight tags drive the same root `AVGEffectController` Animator clips
 *   decoded in `prologueEffects.ts` (Shake 2829, RunFast 2834, Fire 2826,
 *   BlackScale 2820, BlackMask1 2816, BlackMask2 2817, BlackPoint1 2818,
 *   BlackPoint2 2819). The cue records here are clip names, effective speed
 *   (raw 0 -> 1), delay in native seconds, and the trigger phase.
 *
 * Pure data + lookup/injection helpers only. No DOM, timers, or asset I/O.
 */
import maskData from '../data/global-avg-mask-cues.json';
import motionData from '../data/global-avg-motion-cues.json';
import { normalizeStoryKey } from './storyKeys';

export type GlobalMotionTag = '震屏' | '快跑' | '开火' | '拉伸';
export type GlobalMaskTag = '黑屏1' | '黑屏2' | '黑点1' | '黑点2';
export type GlobalAvgTag = GlobalMotionTag | GlobalMaskTag;
export type GlobalAvgClip =
  | 'Shake' | 'RunFast' | 'Fire' | 'BlackScale'
  | 'BlackMask1' | 'BlackMask2' | 'BlackPoint1' | 'BlackPoint2';
export type GlobalAvgPhase = 'lineStart' | 'dialogueBoxDisappear';

export interface GlobalAvgTagMeta {
  readonly clip: GlobalAvgClip;
  readonly clipPid: number;
  readonly avgEffectType: number;
  readonly phase: GlobalAvgPhase;
  readonly list: 1 | 2;
  readonly durationSeconds: number;
  readonly isDelayOrSpeed: boolean;
  /** Native DecodeLine check order; lower fires first when several tags share a line. */
  readonly decodeOrder: number;
}

export interface GlobalMotionCue {
  readonly story: string;
  readonly rawLine: number;
  readonly firstCompiledLine: number;
  readonly clip: GlobalAvgClip;
  readonly speed: number;
  readonly delay: number;
  readonly tag: GlobalMotionTag;
  readonly occurrence: number;
}

export interface GlobalMaskCue {
  readonly story: string;
  readonly rawLine: number;
  readonly firstCompiledLine: number;
  readonly clip: GlobalAvgClip;
  readonly speed: number;
  readonly delay: number;
  readonly tag: GlobalMaskTag;
}

export interface GlobalAvgCue {
  readonly story: string;
  readonly rawLine: number;
  /** 1-based physical line in public/stories/<story>.txt. */
  readonly firstCompiledLine: number;
  /** Alias of firstCompiledLine for line-oriented injection helpers. */
  readonly line: number;
  readonly clip: GlobalAvgClip;
  readonly speed: number;
  readonly delay: number;
  readonly tag: GlobalAvgTag;
  readonly phase: GlobalAvgPhase;
  readonly list: 1 | 2;
  readonly durationSeconds: number;
  readonly decodeOrder: number;
}

export interface GlobalAvgIgnoredOccurrence {
  readonly story: string;
  readonly rawLine: number;
  readonly tag: GlobalAvgTag;
  readonly count: number;
  readonly reason: string;
}

export interface GlobalMotionCounts {
  readonly rawOccurrences: Readonly<Record<GlobalMotionTag, number>>;
  readonly rawStories: Readonly<Record<GlobalMotionTag, number>>;
  readonly inertNarratorPrefixOccurrences: Readonly<Record<GlobalMotionTag, number>>;
  readonly nativeAppliedOccurrences: Readonly<Record<GlobalMotionTag, number>>;
  readonly mappedCues: Readonly<Record<GlobalMotionTag, number>>;
  readonly mappedStories: Readonly<Record<GlobalMotionTag, number>>;
  readonly noEnMirrorOccurrences: Readonly<Record<GlobalMotionTag, number>>;
  readonly totalMappedCues: number;
  readonly totalMappedStories: number;
  readonly mappingMethods: Readonly<Record<string, number>>;
}

export interface GlobalMaskCounts {
  readonly rawOccurrences: Readonly<Record<GlobalMaskTag, number>>;
  readonly rawStories: Readonly<Record<GlobalMaskTag, number>>;
  readonly inertNarratorPrefixOccurrences: Readonly<Record<GlobalMaskTag, number>>;
  readonly nativeAppliedOccurrences: Readonly<Record<GlobalMaskTag, number>>;
  readonly mappedNativeEffects: Readonly<Record<GlobalMaskTag, number>>;
  readonly mappedStories: Readonly<Record<GlobalMaskTag, number>>;
  readonly noEnMirrorOccurrences: Readonly<Record<GlobalMaskTag, number>>;
  readonly duplicateSameTagOpeningsOnOneRawLine: Readonly<Record<GlobalMaskTag, number>>;
  readonly totalMappedEffects: number;
  readonly totalMappedStories: number;
  readonly mappingMethods: Readonly<Record<string, number>>;
}

interface MotionFile {
  readonly schemaVersion: number;
  readonly tags: Readonly<Record<GlobalMotionTag, GlobalAvgTagMeta>>;
  readonly counts: GlobalMotionCounts;
  readonly ignored: readonly GlobalAvgIgnoredOccurrence[];
  readonly cues: readonly GlobalMotionCue[];
}

export type GlobalMaskTuple = readonly [number, number, number, number, number];

interface MaskFile {
  readonly schemaVersion: number;
  readonly tagCodes: readonly GlobalMaskTag[];
  readonly tags: Readonly<Record<GlobalMaskTag, GlobalAvgTagMeta>>;
  readonly counts: GlobalMaskCounts;
  readonly stories: Readonly<Record<string, readonly GlobalMaskTuple[]>>;
}

const motion = motionData as unknown as MotionFile;
const masks = maskData as unknown as MaskFile;

export const GLOBAL_AVG_TAG_META: Readonly<Record<GlobalAvgTag, GlobalAvgTagMeta>> = Object.freeze({
  ...motion.tags,
  ...masks.tags,
});
export const GLOBAL_AVG_MOTION_COUNTS: GlobalMotionCounts = motion.counts;
export const GLOBAL_AVG_MASK_COUNTS: GlobalMaskCounts = masks.counts;
export const GLOBAL_AVG_IGNORED: readonly GlobalAvgIgnoredOccurrence[] = motion.ignored;

/** Rare/high-impact cues (震屏/快跑/开火/拉伸), one record per native tag occurrence. */
export const GLOBAL_AVG_MOTION_CUES: readonly GlobalMotionCue[] = motion.cues;

const expandedMasks: GlobalMaskCue[] = [];
Object.entries(masks.stories).forEach(([story, rows]) => {
  rows.forEach(([rawLine, firstCompiledLine, tagCode, speed, delay]) => {
    const tag = masks.tagCodes[tagCode];
    expandedMasks.push({
      story,
      rawLine,
      firstCompiledLine,
      clip: masks.tags[tag].clip,
      speed,
      delay,
      tag,
    });
  });
});

/** Expanded mask cues (one per native AVGEffect; duplicate same-tag openings deduped). */
export const GLOBAL_AVG_MASK_CUES: readonly GlobalMaskCue[] = Object.freeze(expandedMasks);

function toRuntimeCue(
  base: GlobalMotionCue | GlobalMaskCue,
): GlobalAvgCue {
  const meta = GLOBAL_AVG_TAG_META[base.tag];
  return Object.freeze({
    story: base.story,
    rawLine: base.rawLine,
    firstCompiledLine: base.firstCompiledLine,
    line: base.firstCompiledLine,
    clip: base.clip,
    speed: base.speed,
    delay: base.delay,
    tag: base.tag,
    phase: meta.phase,
    list: meta.list,
    durationSeconds: meta.durationSeconds,
    decodeOrder: meta.decodeOrder,
  });
}

const byStory = new Map<string, GlobalAvgCue[]>();
const addCue = (cue: GlobalAvgCue) => {
  const key = normalizeStoryKey(cue.story);
  const list = byStory.get(key) ?? [];
  list.push(cue);
  byStory.set(key, list);
};
GLOBAL_AVG_MOTION_CUES.forEach((cue) => addCue(toRuntimeCue(cue)));
GLOBAL_AVG_MASK_CUES.forEach((cue) => addCue(toRuntimeCue(cue)));
byStory.forEach((list) => {
  list.sort((a, b) => (
    a.firstCompiledLine - b.firstCompiledLine
    || a.decodeOrder - b.decodeOrder
    || a.rawLine - b.rawLine
  ));
});

/** All mapped cues keyed by story path without `.txt` (e.g. `startavg/start0`). */
export const GLOBAL_AVG_CUES_BY_STORY: Readonly<Record<string, readonly GlobalAvgCue[]>> = (
  Object.freeze(Object.fromEntries(byStory))
);

/** All cues for a story in compiled-line / native DecodeLine order; [] when none. */
export function getGlobalAvgCues(storyKey: string): readonly GlobalAvgCue[] {
  return byStory.get(normalizeStoryKey(storyKey)) ?? [];
}

/** Cues whose first compiled line is exactly `line` (1-based physical line). */
export function getGlobalAvgCuesAtLine(storyKey: string, line: number): readonly GlobalAvgCue[] {
  return getGlobalAvgCues(storyKey).filter((cue) => cue.firstCompiledLine === line);
}

/** Continuum Turbulence spans the -24/-25/-26 strongpoint script families. */
export function isContinuumTurbulenceStory(storyKey: string): boolean {
  return /^-(?:24|25|26)-/.test(normalizeStoryKey(storyKey));
}

/**
 * Continuum Turbulence route-choice briefings (#fff775 mission prompts, and
 * the final prose turn before a choice) carry native 黑屏/黑点 blackout and
 * dotted-pattern cues. Mapped to the first paragraph of a multi-paragraph raw
 * node, that cover blacks out the screen mid-briefing and collapses/reflashes
 * the textbox instead of keeping the same dialogue steady until the options.
 * Drop only those black-mask/black-point entries at runtime; all other native
 * cues stay.
 */
export function stripChoicePromptBlackMasks(
  avgAnim: string,
  lineHtml: string,
  isLastTurnBeforeChoice: boolean,
  storyKey: string,
): string {
  if (!avgAnim || !isContinuumTurbulenceStory(storyKey)) {
    return avgAnim;
  }
  if (!lineHtml.includes('#fff775') && !isLastTurnBeforeChoice) {
    return avgAnim;
  }
  return avgAnim.split(';')
    .filter((entry) => !/^Black(?:Mask|Point)[12],/.test(entry))
    .join(';');
}

/**
 * Reader-only injection format: prefix each mapped physical line with
 * `:avg_anim[Clip,speed,delay;Clip,speed,delay]` in native DecodeLine order.
 * `speed` is effective (raw 0 -> 1); `delay` is native seconds. The consumer
 * must use `cue.phase`: lineStart clips start on entering the line, while
 * dialogueBoxDisappear clips (RunFast, BlackMask1, BlackPoint1) start when the
 * line's dialogue box disappears. Source line count/order is unchanged.
 */
export function injectGlobalAvgEffectTags(markdown: string, storyKey: string): string {
  const cues = getGlobalAvgCues(storyKey);
  if (cues.length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  const byLine = new Map<number, GlobalAvgCue[]>();
  cues.forEach((cue) => {
    const list = byLine.get(cue.firstCompiledLine) ?? [];
    list.push(cue);
    byLine.set(cue.firstCompiledLine, list);
  });
  byLine.forEach((lineCues, line) => {
    const index = line - 1;
    if (index < 0 || index >= lines.length || lines[index].includes(':avg_anim[')) {
      return;
    }
    const directives = lineCues
      .map((cue) => `${cue.clip},${cue.speed},${cue.delay}`)
      .join(';');
    lines[index] = `:avg_anim[${directives}] ${lines[index]}`;
  });
  return lines.join('\n');
}
