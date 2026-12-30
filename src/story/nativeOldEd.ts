/**
 * Native in-game endings for the three older `<名单2>` Credits2 prefabs:
 * Poincaré Recurrence (2021Summer_Credit), Fixed Point (2022Winter_Credit)
 * and Longitudinal Strain (2022Summer_Credit).
 *
 * These are not movies. Each presentation is the installed Unity prefab's UGUI
 * tree driven by its PlayableDirector Timeline, recorded AnimationClips,
 * Animator controllers and TweenPlay components, with CreditsTXT localized via
 * the installed EN `credits` table and CG/GunPic/AVGPic stills loaded from the
 * native bundles. `src/data/native-old-ed.json` is generated from the game
 * extracts by `.scratch/credits-ed-tools/build_old_ed_data.py`.
 *
 * The ED song starts on an earlier raw <BGM> line. Lyric graphics are therefore
 * clocked from that actual song start (including early floating lyrics while
 * final dialogue is still readable). Opening/studio/GF/ED/cast and closing
 * cards keep the native prefab Timeline clock from the Credits2 cue. This is
 * the same clock split used by the working Slow Shock recreation; the music is
 * never restarted here.
 */
import DATA from '../data/native-old-ed.json';

export type NativeOldEdId = '2021summer' | '2022winter' | '2022summer';
export type NativeOldEdChannel =
  | 'scaleX' | 'scaleY' | 'scaleZ' | 'activeValue'
  | 'colorAlpha' | 'colorR' | 'colorG' | 'colorB'
  | 'groupAlpha' | 'sizeX' | 'posX' | 'posY';

export interface OldEdHermiteKey {
  t: number;
  v: number;
  in: number;
  out: number;
}

export interface OldEdTween {
  mode: number;
  duration: number;
  delay: number;
  from: number | { x: number; y: number; z?: number };
  to: number | { x: number; y: number; z?: number };
  ease: number;
  useChild: boolean;
}

export interface OldEdImage {
  kind: 'cg' | 'raw' | 'crop' | 'solid';
  src: string;
  rawWidth?: number;
  rawHeight?: number;
  width?: number;
  height?: number;
  name: string;
  color: { r: number; g: number; b: number; a: number };
  preserveAspect: boolean;
  enabled: number;
  type: number;
  /** Native UGUI Sliced Image borders (texture pixels / canvas units). */
  slicedBorders?: { left: number; right: number; bottom?: number; top?: number };
  /** Native light-sweep Material used by the Longitudinal train-pass portraits. */
  lightEffect?: 'train-pass';
  /** Native 180-degree horizontal/vertical RectTransform mirror. */
  flipX?: boolean;
  flipY?: boolean;
}

export interface OldEdRuntimeChild {
  kind: 'gunpic';
  src: string;
  width: number;
  height: number;
  rawWidth: number;
  rawHeight: number;
  pivot: [number, number];
  offset: [number, number, number?];
  scale: [number, number, number];
  gunId: number;
  gunCode: string;
}

export interface OldEdText {
  text: string;
  /** Native Chinese closing wording preserved for Chinese reader language. */
  textZh?: string;
  source: 'localized' | 'serialized';
  lanid: string | null;
  fontSize: number;
  lineSpacing: number;
  alignment: number;
  fontStyle: number;
  font: { key: string; family: string; ratio: number };
  enabled: number;
  color: { r: number; g: number; b: number; a: number };
  shadow: {
    color: { r: number; g: number; b: number; a: number };
    distance: { x: number; y: number };
    alpha: number;
  } | null;
}

export interface OldEdNode {
  id: string;
  parent: string | null;
  name: string;
  path: string;
  a: number;
  rect: {
    aMin: [number, number];
    aMax: [number, number];
    pos: [number, number];
    size: [number, number];
    pivot: [number, number];
    scale: [number, number, number];
  };
  act?: [number, number][];
  clip?: boolean;
  cg?: number;
  cgDisabled?: boolean;
  animator?: 'credits-ending';
  underAnimator?: 'credits-ending';
  rel?: string;
  animatorStart?: number;
  text?: OldEdText;
  image?: OldEdImage | null;
  runtimeChild?: OldEdRuntimeChild;
  tweens?: OldEdTween[];
  tweenStart?: number;
  chan?: Partial<Record<NativeOldEdChannel, OldEdHermiteKey[]>> & Partial<Record<`${NativeOldEdChannel}Const`, number>>;
}

export interface NativeOldEdEnding {
  id: NativeOldEdId;
  prefab: string;
  rawCode: string;
  title: string;
  story: string;
  /** Post-credits prose script that follows the main ending node. */
  creditsStory: string;
  song: string;
  songStartCompiledLine: number;
  creditsCompiledLine: number;
  songStartRawLine: number;
  creditsRawLine: number;
  native: {
    prefabContainer: string;
    prefabRoot: string;
    endButtonTime: number | null;
    directorMaxClipSeconds: number;
    visibleEndSeconds: number;
    playableDirector: string;
    animators: Record<string, unknown>;
    textOrigin: string;
    [key: string]: unknown;
  };
  produce: { start: number; end: number; alpha: OldEdHermiteKey[] };
  nodes: OldEdNode[];
}

export interface NativeOldEdData {
  schemaVersion: number;
  source: string;
  fonts: Record<string, { file: string; family: string; ratio: number }>;
  closingAnimator: {
    kind: string;
    controller: number;
    stopSeconds: number;
    /** Total on-screen lifetime of the final thank-you card and its fade. */
    cardSeconds?: number;
    /** Final fade-out duration after the thank-you wording. */
    fadeOutSeconds?: number;
    curves: Record<string, [number, number][]>;
  };
  endings: Record<NativeOldEdId, NativeOldEdEnding>;
}

export const NATIVE_OLD_ED = DATA as unknown as NativeOldEdData;
export const NATIVE_OLD_ED_ENDINGS = NATIVE_OLD_ED.endings;
export const NATIVE_OLD_ED_IDS: readonly NativeOldEdId[] = ['2021summer', '2022winter', '2022summer'];

/**
 * Per-ending lyric tracking on the audible song clock. Native lyric fade keys
 * stay untouched; each ending only declares where its first lyric fade sits
 * relative to the vocal entry:
 * - Poincaré: native lyric keys align directly with the song clock (first
 *   lyric fade at 59.98333s in the installed audio, matching the vocal entry).
 * - Fixed Point: its vocal entry is at 48s in the installed song (first lyric
 *   native key 48.1).
 * - Longitudinal: the requested one-second-earlier shift places the native
 *   0.58333 first-line key at song elapsed 1.58333.
 */
export interface OldEdLyricClock {
  nativeFirstLyricStartSeconds: number;
  songElapsedStartSeconds: number;
}

export const OLD_ED_LYRIC_CLOCKS: Readonly<Record<NativeOldEdId, OldEdLyricClock>> = {
  '2021summer': { nativeFirstLyricStartSeconds: 59.98333, songElapsedStartSeconds: 59.98333 },
  '2022winter': { nativeFirstLyricStartSeconds: 48.1, songElapsedStartSeconds: 48 },
  '2022summer': { nativeFirstLyricStartSeconds: 0.58333, songElapsedStartSeconds: 1.58333 },
};

/**
 * Poincaré opening credits, recovered from the prefab timeline:
 * the final voice/cast list (`CV/Tex_CVList*`) fades out by 17.317s; the ED
 * credit CanvasGroup begins fading in at 20.117s and finishes fading out at
 * 24.2s. The blank visual gap between the cast list and ED credits is exactly
 * 2.8s. After the ED credits fade out, wait that same gap before fading the
 * already-tracked current lyric onto screen, and fade over that same interval.
 */
export const POINCARE_OPENING_LYRIC_GATE = {
  voiceFadeOutEndSeconds: 17.317,
  edFadeInStartSeconds: 20.117,
  edFadeOutEndSeconds: 24.2,
} as const;

export function poincareOpeningGapSeconds(): number {
  return POINCARE_OPENING_LYRIC_GATE.edFadeInStartSeconds
    - POINCARE_OPENING_LYRIC_GATE.voiceFadeOutEndSeconds;
}

/** Prefab clock at which Poincaré starts fading its tracked lyric back in. */
export function poincareLyricRevealStartSeconds(): number {
  return POINCARE_OPENING_LYRIC_GATE.edFadeOutEndSeconds
    + poincareOpeningGapSeconds();
}

/**
 * Timeline key time for lyric graphics at an audible song elapsed time. The
 * native lyric schedule advances 1:1 from each ending's declared entry point,
 * so line holds, later gaps, repeats and endings remain exactly as authored.
 */
export function oldEdLyricTimelineTime(
  endingId: NativeOldEdId,
  songElapsedSeconds: number,
): number {
  const clock = OLD_ED_LYRIC_CLOCKS[endingId];
  return clock.nativeFirstLyricStartSeconds
    + (songElapsedSeconds - clock.songElapsedStartSeconds);
}

/**
 * Poincaré's prefab lyric keys are an 8-line montage clock that does not
 * match the installed 242.5s song. Manually timed audible lyric entries
 * (song elapsed seconds) anchor each native lyric block, while each block
 * keeps the prefab's own fade-in/hold/fade-out timing.
 */
const POINCARE_LYRIC_SONG_STARTS: Record<string, { nativeStart: number; songStart: number }> = {
  // Preserve the native 0.75333s lead over first lyric: at song 6s the name's
  // keyed timeline equals Tex_Lyrics1's keyed timeline (59.98333s).
  'Lyrics/Tex_Name': { nativeStart: 59.23, songStart: 5.24667 },
  'Lyrics/Tex_Lyrics1': { nativeStart: 59.98333, songStart: 6 },
  'Lyrics/Tex_Lyrics2': { nativeStart: 68.31667, songStart: 33 },
  'Lyrics/Tex_Lyrics3': { nativeStart: 77.48333, songStart: 61 },
  'Lyrics/Tex_Lyrics4': { nativeStart: 87.58333, songStart: 88 },
  'Lyrics/Tex_Lyrics5': { nativeStart: 97.48333, songStart: 124 },
  'Lyrics/Tex_Lyrics6': { nativeStart: 107.46667, songStart: 152 },
  'Lyrics/Tex_Lyrics7': { nativeStart: 117.48333, songStart: 191 },
  'Lyrics/Tex_Lyrics8': { nativeStart: 127.4, songStart: 203 },
};

/** Ordered Poincare lyric batches; each holds until just before the next one. */
const POINCARE_LYRIC_BATCH_PATHS = [
  'Lyrics/Tex_Lyrics1',
  'Lyrics/Tex_Lyrics2',
  'Lyrics/Tex_Lyrics3',
  'Lyrics/Tex_Lyrics4',
  'Lyrics/Tex_Lyrics5',
  'Lyrics/Tex_Lyrics6',
  'Lyrics/Tex_Lyrics7',
  'Lyrics/Tex_Lyrics8',
] as const;

/** Short blank beat between consecutive Poincare lyric batches. */
export const POINCARE_LYRIC_BATCH_GAP_SECONDS = 0.5;

/** Song elapsed time of Poincare's first lyric/name entry (6s after BGM). */
export const POINCARE_FIRST_LYRIC_SONG_SECONDS = 6;

function poincareNextBatchStartSeconds(nodePath: string): number | undefined {
  const index = POINCARE_LYRIC_BATCH_PATHS.indexOf(
    nodePath as (typeof POINCARE_LYRIC_BATCH_PATHS)[number],
  );
  if (index < 0 || index + 1 >= POINCARE_LYRIC_BATCH_PATHS.length) return undefined;
  return POINCARE_LYRIC_SONG_STARTS[POINCARE_LYRIC_BATCH_PATHS[index + 1]].songStart;
}

/**
 * Poincare's blocking prefab keeps its Lyrics branch active only for the
 * original 58.6-139.6s montage window. Retimed batches continue until 3:23, so
 * the branch stays active from the first lyric/name entry onward.
 */
export function poincareLyricsBranchActive(songElapsedSeconds: number): boolean {
  return songElapsedSeconds >= POINCARE_FIRST_LYRIC_SONG_SECONDS;
}

/**
 * Fixed Point lyric entries timed against the audible song clock. Each line
 * keeps its native prefab fade-in/hold/fade-out shape, anchored to the listed
 * start time; the gaps between timed entries therefore remain as supplied.
 */
const FIXED_POINT_LYRIC_SONG_STARTS: Record<string, { nativeStart: number; songStart: number }> = {
  // The prefab fades in the song name at 46.9s, 1.2s before the first lyric
  // line (48.1s). Anchor it with that same native lead so the runtime keeps
  // the song name ahead of the first retimed lyric entry at song 46s.
  'Lyrics/Tex_Name': { nativeStart: 46.9, songStart: 44.8 },
  'Lyrics/Tex_Lyrics1': { nativeStart: 48.1, songStart: 46 },
  'Lyrics/Tex_Lyrics2': { nativeStart: 59.5, songStart: 58 },
  'Lyrics/Tex_Lyrics3': { nativeStart: 70.36667, songStart: 69 },
  'Lyrics/Tex_Lyrics4': { nativeStart: 80.26667, songStart: 80 },
  'Lyrics/Tex_Lyrics5': { nativeStart: 92.41666, songStart: 91 },
  'Lyrics/Tex_Lyrics6': { nativeStart: 104.41666, songStart: 103 },
  'Lyrics/Tex_Lyrics7': { nativeStart: 139.81667, songStart: 138 },
  'Lyrics/Tex_Lyrics8': { nativeStart: 150.38333, songStart: 150 },
  'Lyrics/Tex_Lyrics9': { nativeStart: 160.43333, songStart: 160 },
  'Lyrics/Tex_Lyrics10': { nativeStart: 172.38333, songStart: 172 },
  'Lyrics/Tex_Lyrics11': { nativeStart: 184.56667, songStart: 184 },
  'Lyrics/Tex_Lyrics12': { nativeStart: 195.28334, songStart: 195 },
  'Lyrics/Tex_Lyrics13': { nativeStart: 229.8, songStart: 230 },
  'Lyrics/Tex_Lyrics14': { nativeStart: 241.8, songStart: 241 },
};

/**
 * Per-node lyric timeline clock. Both Poincaré and Fixed Point anchor each
 * lyric block to its timed audible entry while preserving the native block's
 * own fade-in/hold/fade-out timing.
 */
export function oldEdLyricNodeTimelineTime(
  endingId: NativeOldEdId,
  nodePath: string,
  songElapsedSeconds: number,
): number {
  if (endingId === '2021summer') {
    const anchor = POINCARE_LYRIC_SONG_STARTS[nodePath];
    if (anchor) return anchor.nativeStart + (songElapsedSeconds - anchor.songStart);
  } else if (endingId === '2022winter') {
    const anchor = FIXED_POINT_LYRIC_SONG_STARTS[nodePath];
    if (anchor) return anchor.nativeStart + (songElapsedSeconds - anchor.songStart);
  }
  return oldEdLyricTimelineTime(endingId, songElapsedSeconds);
}

/**
 * Map a non-looping ED song's natural wall-clock end onto the credits-prefab
 * timeline clock (all non-lyric prefab motion starts at credits cue time).
 */
export function oldEdSongEndTimelineSeconds(
  creditsStartedAt: number,
  songEndsAt: number,
): number {
  return (songEndsAt - creditsStartedAt) / 1000;
}

export function clampOldEd(value: number, lower = 0, upper = 1): number {
  return Math.min(upper, Math.max(lower, value));
}

/**
 * Poincaré only fades its already-tracked lyrics onto the blocking prefab
 * stage after the opening voice cast and ED credit cards have faded out and
 * the native visual gap has elapsed. Value is 0 while gated, ramps over the
 * gap, then stays at 1 so native per-line opacity keys control the lyric.
 */
export function poincareLyricRevealOpacity(creditsElapsedSeconds: number): number {
  const revealStart = poincareLyricRevealStartSeconds();
  if (creditsElapsedSeconds <= revealStart) return 0;
  return clampOldEd((creditsElapsedSeconds - revealStart) / poincareOpeningGapSeconds());
}

/** Cubic Hermite / keyed tangent sample for Timeline AnimationClips. */
export function sampleOldEdHermite(keys: readonly OldEdHermiteKey[], time: number): number {
  if (keys.length === 0) return 0;
  if (time <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i += 1) {
    const k1 = keys[i];
    if (time <= k1.t) {
      const k0 = keys[i - 1];
      const dt = k1.t - k0.t;
      if (dt <= 0) return k1.v;
      const u = (time - k0.t) / dt;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      const out0 = Number.isFinite(k0.out) ? k0.out : 0;
      const in1 = Number.isFinite(k1.in) ? k1.in : 0;
      return h00 * k0.v + h10 * dt * out0 + h01 * k1.v + h11 * dt * in1;
    }
  }
  return keys[keys.length - 1].v;
}

/**
 * Poincare lyric/name opacity on the audible song clock. Each lyric block
 * keeps its native fade-in and fade-out Hermite shapes, but holds across the
 * gap until a short beat before the next batch (instead of vanishing after
 * the ~8s native montage slot). The song name stays visible once introduced;
 * the last lyric block holds to the end of the presentation.
 */
export function poincareLyricOpacity(node: OldEdNode, songElapsedSeconds: number): number {
  const anchor = POINCARE_LYRIC_SONG_STARTS[node.path];
  const keys = node.chan?.colorAlpha;
  if (!anchor || !Array.isArray(keys) || keys.length < 2) return 0;
  const { songStart } = anchor;
  if (songElapsedSeconds <= songStart) return 0;
  const nativeTime = anchor.nativeStart + (songElapsedSeconds - songStart);
  const fullSongSeconds = songStart + (keys[1].t - keys[0].t);
  if (songElapsedSeconds < fullSongSeconds) {
    return clampOldEd(sampleOldEdHermite(keys, nativeTime));
  }
  if (node.path === 'Lyrics/Tex_Name') return 1;
  const nextStart = poincareNextBatchStartSeconds(node.path);
  if (nextStart === undefined) return 1;
  const lastIndex = keys.length - 1;
  const fadeOutDuration = keys[lastIndex].t - keys[lastIndex - 1].t;
  const fadeOutEnd = nextStart - POINCARE_LYRIC_BATCH_GAP_SECONDS;
  const fadeOutStart = fadeOutEnd - fadeOutDuration;
  if (songElapsedSeconds <= fadeOutStart) return 1;
  if (songElapsedSeconds >= fadeOutEnd) return 0;
  const fadeProgress = (songElapsedSeconds - fadeOutStart) / fadeOutDuration;
  const nativeFadeTime = keys[lastIndex - 1].t + fadeProgress * fadeOutDuration;
  return clampOldEd(sampleOldEdHermite(keys, nativeFadeTime));
}

/** Piecewise-linear sample for Animator/TweenPlay key lists. */
export function sampleOldEdLinear(
  keys: ReadonlyArray<readonly [number, number]>,
  time: number,
): number {
  if (keys.length === 0) return 0;
  if (time <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i];
    if (time <= t1) {
      const [t0, v0] = keys[i - 1];
      return t1 <= t0 ? v1 : v0 + (v1 - v0) * ((time - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

/**
 * TweenPlay ease values observed on these prefabs: 0 linear, 6 OutQuad,
 * 8 InCubic, 9 OutCubic, 27 OutBack (DOTween's standard ease numbering).
 */
export function easeOldEdTween(kind: number, progress: number): number {
  const t = clampOldEd(progress);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  switch (kind) {
    case 0:
    case 1:
      return t;
    case 6:
      return 1 - (1 - t) ** 2;
    case 8:
      return t ** 3;
    case 9:
      return 1 - (1 - t) ** 3;
    case 27: {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const u = t - 1;
      return 1 + c3 * u ** 3 + c1 * u ** 2;
    }
    default:
      return t;
  }
}

/** UGUI UnityEngine.TextAnchor 0..8 to CSS flex/text alignment. */
export function oldEdTextAlignment(alignment: number): {
  justifyContent: 'flex-start' | 'center' | 'flex-end';
  textAlign: 'left' | 'center' | 'right';
} {
  const row = Math.floor(alignment / 3);
  const col = alignment % 3;
  const rows = ['flex-start', 'center', 'flex-end'] as const;
  const columns = ['left', 'center', 'right'] as const;
  return {
    justifyContent: rows[row] ?? 'flex-end',
    textAlign: columns[col] ?? 'right',
  };
}

export function oldEdLineHeightPx(fontSize: number, lineSpacing: number, ratio: number): number {
  return ratio * fontSize * lineSpacing;
}

export function getNativeOldEd(id: NativeOldEdId): NativeOldEdEnding {
  return NATIVE_OLD_ED_ENDINGS[id];
}

export function findNativeOldEdByCode(code: string): NativeOldEdEnding | undefined {
  return NATIVE_OLD_ED_IDS.map(getNativeOldEd).find((ending) => ending.rawCode === code);
}

export function isNativeOldEdStorySong(storyKey: string, audioPath: string): NativeOldEdId | null {
  const story = storyKey.replace(/\\/g, '/').replace(/^.*\//, '');
  const normalizedAudio = audioPath.replace(/\\/g, '/').toLowerCase();
  // Normal reading starts the ED from the main story's earlier raw BGM
  // line and the post-END Credits2 cue reuses that running song. Keep the
  // post-credits match so a direct replay/timeline path still owns the ending
  // song element without restarting it.
  return NATIVE_OLD_ED_IDS.find((id) => {
    const ending = getNativeOldEd(id);
    return (ending.story === story || ending.creditsStory === story)
      && normalizedAudio.endsWith(ending.song.toLowerCase());
  }) ?? null;
}

export function oldEdNodeIsActive(node: OldEdNode, time: number): boolean {
  const animated = node.chan?.activeValue;
  if (animated && animated.length > 0) {
    return sampleOldEdHermite(animated, time) > 0;
  }
  if (node.act && node.act.length > 0) {
    return node.act.some(([start, end]) => time >= start && time < end);
  }
  return node.a === 1;
}

interface ScalarOrVec { x: number; y: number; z?: number }

export interface OldEdNodeFrame {
  id: string;
  ownActive: boolean;
  pos: [number, number];
  sizeDelta: [number, number];
  scale: [number, number, number];
  groupOpacity: number;
  tweenOpacity: number;
  color: [number, number, number, number];
}

function tweenNumber(value: number | ScalarOrVec): number {
  return typeof value === 'number' ? value : value.x;
}

function sampleTweenVector(value: number | ScalarOrVec): [number, number, number] {
  return typeof value === 'number' ? [value, value, value] : [value.x, value.y, value.z ?? 0];
}

function curveValue(
  node: OldEdNode,
  channel: NativeOldEdChannel,
  fallback: number,
  time: number,
): number {
  const keys = node.chan?.[channel];
  return Array.isArray(keys) ? sampleOldEdHermite(keys, time) : fallback;
}

function curveOrConstant(
  node: OldEdNode,
  channel: NativeOldEdChannel,
  fallback: number,
  time: number,
): number {
  const constant = node.chan?.[`${channel}Const`];
  if (typeof constant === 'number') return constant;
  return curveValue(node, channel, fallback, time);
}

/**
 * Evaluate one native UGUI node's own Timeline/TweenPlay/Animator properties.
 * The component computes parent visibility/rect propagation from these frames.
 */
export function evaluateOldEdNode(
  node: OldEdNode,
  time: number,
  closing: NativeOldEdData['closingAnimator'] = NATIVE_OLD_ED.closingAnimator,
): OldEdNodeFrame {
  const r = node.rect;
  // The Timeline constant clips on Tex_Name (Schicksal/Solar Sea/Twilight etc.)
  // store absolute anchored positions; use them instead of the authoring layout.
  let posX = curveOrConstant(node, 'posX', r.pos[0], time);
  let posY = curveOrConstant(node, 'posY', r.pos[1], time);
  const sizeX = curveValue(node, 'sizeX', r.size[0], time);
  const sizeY = r.size[1];
  let scaleX = curveValue(node, 'scaleX', r.scale[0], time);
  let scaleY = curveValue(node, 'scaleY', r.scale[1], time);
  let scaleZ = curveValue(node, 'scaleZ', r.scale[2], time);
  let groupOpacity = node.cgDisabled ? 1 : (curveValue(node, 'groupAlpha', node.cg ?? 1, time));
  const baseColor = node.image?.color ?? node.text?.color ?? {
    r: 1, g: 1, b: 1, a: 1,
  };
  const color: [number, number, number, number] = [
    curveOrConstant(node, 'colorR', baseColor.r, time),
    curveOrConstant(node, 'colorG', baseColor.g, time),
    curveOrConstant(node, 'colorB', baseColor.b, time),
    curveValue(node, 'colorAlpha', baseColor.a, time),
  ];
  let tweenOpacity = 1;
  if (node.tweens && node.tweens.length > 0) {
    const local = time - (node.tweenStart ?? 0);
    node.tweens.forEach((tween) => {
      const progress = tween.duration > 0 ? clampOldEd((local - tween.delay) / tween.duration) : 1;
      const eased = easeOldEdTween(tween.ease, progress);
      switch (tween.mode) {
        case 0: {
          const from = tweenNumber(tween.from);
          const to = tweenNumber(tween.to);
          posX = from + (to - from) * eased;
          break;
        }
        case 1: {
          const from = tweenNumber(tween.from);
          const to = tweenNumber(tween.to);
          posY = from + (to - from) * eased;
          break;
        }
        case 3: {
          const from = tweenNumber(tween.from);
          const to = tweenNumber(tween.to);
          tweenOpacity = clampOldEd(from + (to - from) * eased);
          break;
        }
        case 21: {
          const from = sampleTweenVector(tween.from);
          const to = sampleTweenVector(tween.to);
          posX = from[0] + (to[0] - from[0]) * eased;
          posY = from[1] + (to[1] - from[1]) * eased;
          break;
        }
        case 23: {
          const from = sampleTweenVector(tween.from);
          const to = sampleTweenVector(tween.to);
          scaleX = from[0] + (to[0] - from[0]) * eased;
          scaleY = from[1] + (to[1] - from[1]) * eased;
          scaleZ = from[2] + (to[2] - from[2]) * eased;
          break;
        }
        default:
          break;
      }
    });
  }
  if (node.underAnimator === 'credits-ending') {
    const local = time - (node.animatorStart ?? 0);
    if (node.rel === 'Img_Kalina') {
      scaleX = sampleOldEdLinear(closing.curves['0'], local);
      scaleY = sampleOldEdLinear(closing.curves['1'], local);
      scaleZ = sampleOldEdLinear(closing.curves['2'], local);
    } else if (node.rel === 'Thank') {
      groupOpacity = clampOldEd(sampleOldEdLinear(closing.curves['3'], local));
      const { cardSeconds, fadeOutSeconds } = closing;
      if (typeof cardSeconds === 'number' && typeof fadeOutSeconds === 'number'
        && fadeOutSeconds > 0 && local > cardSeconds - fadeOutSeconds) {
        const fade = 1 - (local - (cardSeconds - fadeOutSeconds)) / fadeOutSeconds;
        groupOpacity *= clampOldEd(fade);
      }
    }
  }
  return {
    id: node.id,
    ownActive: oldEdNodeIsActive(node, time),
    pos: [posX, posY],
    sizeDelta: [sizeX, sizeY],
    scale: [scaleX, scaleY, scaleZ],
    groupOpacity,
    tweenOpacity,
    color,
  };
}

/**
 * Compute native UGUI RectTransform layout relative to its parent's CSS rect.
 * offsetMin/offsetMax semantics handle both fixed anchors and stretched masks.
 */
export function oldEdCssBox(
  node: OldEdNode,
  frame: OldEdNodeFrame,
  parentWidth: number,
  parentHeight: number,
): { left: number; top: number; width: number; height: number } {
  const [aMinX, aMinY] = node.rect.aMin;
  const [aMaxX, aMaxY] = node.rect.aMax;
  const [pivotX, pivotY] = node.rect.pivot;
  const [dx, dy] = frame.sizeDelta;
  const [px, py] = frame.pos;
  const width = (aMaxX - aMinX) * parentWidth + dx;
  const height = (aMaxY - aMinY) * parentHeight + dy;
  const left = aMinX * parentWidth + px - pivotX * dx;
  const bottom = aMinY * parentHeight + py - pivotY * dy;
  return {
    left, top: parentHeight - (bottom + height), width, height,
  };
}

export function isOldEdLyricNode(node: OldEdNode): boolean {
  return node.path.startsWith('Lyrics/Tex_Lyrics');
}

export function isOldEdLyricsBranch(node: OldEdNode): boolean {
  return node.path === 'Lyrics' || node.path.startsWith('Lyrics/');
}
