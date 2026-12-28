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
  kind: 'cg' | 'raw' | 'crop';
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
  /** Native train-pass vignette is drawn horizontally mirrored. */
  flipX?: boolean;
  /** Native light-sweep Material used by the Longitudinal train-pass portraits. */
  lightEffect?: 'train-pass';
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
  /** Post-credits script that starts with the actual Credits2 cue. */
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
 * - Poincaré: tracking starts 6s into the ED (first lyric native key 59.98333).
 * - Fixed Point: its vocal entry is at 46s in the installed song (first lyric
 *   native key 48.1).
 * - Longitudinal: the requested one-second-earlier shift places the native
 *   0.58333 first-line key at song elapsed 1.58333.
 */
export interface OldEdLyricClock {
  nativeFirstLyricStartSeconds: number;
  songElapsedStartSeconds: number;
}

export const OLD_ED_LYRIC_CLOCKS: Readonly<Record<NativeOldEdId, OldEdLyricClock>> = {
  '2021summer': { nativeFirstLyricStartSeconds: 59.98333, songElapsedStartSeconds: 6 },
  '2022winter': { nativeFirstLyricStartSeconds: 48.1, songElapsedStartSeconds: 46 },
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
  // line. Direct entry to the post-credits catalog node starts that same ED
  // from the Credits2 cue, so both scripts own the ending song element.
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
