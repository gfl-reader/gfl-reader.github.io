/**
 * Native first-person eyelid opening (`<睁眼>`, AVGEffectType BlackEyes=21).
 *
 * This is a full-frame screen overlay, not a dialogue portrait idle blink.
 * The installed raw script `startavg/start0.txt` line 2 contains
 * `<睁眼><SE1>m4a1_015</SE1><火花>1.7</火花>`; the mirrored EN script drops
 * that tag (the dialogue text is compiled line 20 of
 * `public/stories/startavg/start0.txt`). The same bare tag appears 217 times
 * in 196 raw US scripts, so the effect is general, not M4A1-specific.
 *
 * Native evidence (`GirlsFrontLine_Data/resources.assets` and
 * `GameAssembly.dll`):
 * - `AVGController.DecodeLine` RVA 0x1A3D3C0 recognizes `<睁眼>` and writes
 *   AVGEffect type 21; `AVGBackgroundController.InvokeEffect` RVA 0x1A33F40
 *   plays Animator state `BlackEyes` on the NewAVG `AVGEffectController`
 *   and leaves `Animator.speed` at `effect.speed || 1`.
 * - AnimationClip `BlackEyes`, path ID 2815, 30 fps, stop 2.6666667 s.
 *   Its only event at 2.6666667 s calls
 *   `AnimationEventBackgoundEffectFinish("BlackEyes")`.
 * - `resources.assets` GO `BlackEyes` (22866, inactive in template) is a
 *   stretched full-stage Image (sprite 3791 `Blink_00017&18`) serialized in
 *   `UGUIPrefabs/AVG/NewAVG` next to the background and masks.
 * - 17-step sprite curve maps to five RGBA32 160×90 pure-black textures
 *   (RGB 0; alpha is the eyelid mask): Blink_00001/2/12, Blink_00704 and
 *   Blink_00017&18. Encoded curves: overlay alpha/active/sprite, background
 *   localScale, Image RGB tint and anchoredPosition x/y jitter.
 *
 * The module is pure data/helpers: no DOM, no asset loading and no Vue
 * dependency. Each sprite's runtime `url` is an embedded procedural SVG
 * alpha-mask data URI (`eye-open-masks.json`), so no extracted native PNG is
 * required under `public/`. Decoded PNGs remain scratch evidence only.
 */
import eyeOpenData from '../data/eye-open-effect.json';
import eyeOpenMaskData from '../data/eye-open-masks.json';
import { clamp01 } from './storyMath';

export interface EyeOpenCurveKey {
  /** Native clip seconds. */
  time: number;
  /** Unity polynomial `((c0*dt + c1)*dt + c2)*dt + c3`, dt = time - key.time. */
  c: readonly [number, number, number, number];
}

export type EyeOpenCurve = readonly EyeOpenCurveKey[];

export interface EyeOpenSpriteAsset {
  texturePathId: number;
  width: number;
  height: number;
  format: string;
  file: string;
  url: string;
}

export interface EyeOpenSprite extends EyeOpenSpriteAsset {
  name: string;
  /** Optional native-PNG mirror URL; not needed by the embedded SVG runtime. */
  mirroredUrl: string;
}

interface EyeOpenData {
  duration: number;
  durationMs: number;
  sampleRate: number;
  stage: {
    referenceWidth: number;
    referenceHeight: number;
    width: number;
    height: number;
  };
  overlay: {
    node: string;
    gameObjectPathId: number;
    rectTransformPathId: number;
    templateActive: boolean;
    templateSprite: string;
    imageColor: readonly [number, number, number, number];
    pixelsPerUnit: number;
    frameWidth: number;
    frameHeight: number;
    spritePlacement: {
      anchorMin: readonly [number, number];
      anchorMax: readonly [number, number];
      anchoredPosition: readonly [number, number];
      sizeDelta: readonly [number, number];
      pivot: readonly [number, number];
      localScale: readonly [number, number, number];
    };
  };
  frames: {
    spriteIndexCurve: EyeOpenCurve;
    pptrCurveMapping: readonly (string | null)[];
    sprites: Record<string, EyeOpenSpriteAsset>;
  };
  curves: {
    backgroundScale: { x: EyeOpenCurve; y: EyeOpenCurve; z: EyeOpenCurve };
    backgroundColor: { r: EyeOpenCurve; g: EyeOpenCurve; b: EyeOpenCurve };
    backgroundAnchoredPosition: { x: EyeOpenCurve; y: EyeOpenCurve };
    overlayAlpha: EyeOpenCurve;
    overlayActive: EyeOpenCurve;
  };
  events: readonly { time: number; function: string; data: string }[];
}

const data = eyeOpenData as unknown as EyeOpenData;
const embeddedMaskUrls = (eyeOpenMaskData as unknown as {
  sprites: Readonly<Record<string, string>>;
}).sprites;

export const EYE_OPEN_DURATION_SECONDS = data.duration;
export const EYE_OPEN_DURATION_MS = data.durationMs;
export const EYE_OPEN_SAMPLE_RATE = data.sampleRate;
/** Raw script tag recognized by `AVGController.DecodeLine` (bare, no closing tag). */
export const EYE_OPEN_RAW_TAG = '<睁眼>';
/**
 * Location of the reported missing prologue animation. Mirrored EN and CN
 * scripts both expose the tagged raw line 2 text at compiled line 20.
 */
export const EYE_OPEN_PROLOGUE_TRIGGER = Object.freeze({
  storyKey: 'startavg/start0.txt',
  rawLine: 2,
  compiledLine: 20,
  rawTag: EYE_OPEN_RAW_TAG,
  delaySeconds: 0,
});
export const EYE_OPEN_STAGE_WIDTH = data.stage.width;
export const EYE_OPEN_STAGE_HEIGHT = data.stage.height;
export const EYE_OPEN_FRAME_WIDTH = data.overlay.frameWidth;
export const EYE_OPEN_FRAME_HEIGHT = data.overlay.frameHeight;
/** Native animator speed for the bare `<睁眼>` effect (AVGEffect.speed = 0). */
export const EYE_OPEN_NATIVE_SPEED = 100;
/** Native template Image color is opaque white; frame RGB is already black. */
export const EYE_OPEN_OVERLAY_COLOR = data.overlay.imageColor;
/** Full-stage stretched overlay placement on the 2048×1152 NewAVG stage. */
export const EYE_OPEN_OVERLAY_PLACEMENT = data.overlay.spritePlacement;
/**
 * The overlay starts opaque and stays opaque until the 3rd blink finishes, then
 * its Image alpha eases 1→0 in one 30 fps frame (1.73333→1.76667 s). Later
 * curve samples undershoot zero and are clamped for rendering.
 */
export const EYE_OPEN_ALPHA_FADE_START = data.curves.overlayAlpha[1]?.time
  ?? EYE_OPEN_DURATION_SECONDS;
export const EYE_OPEN_ALPHA_FADE_END = data.curves.overlayAlpha[2]?.time
  ?? EYE_OPEN_DURATION_SECONDS;
/** Clip time when the eyelid overlay finishes fading to transparent. */
export const EYE_OPEN_EYELID_OPEN_MS = EYE_OPEN_ALPHA_FADE_END * 1000;

export const EYE_OPEN_OVERLAY_ALPHA_CURVE = data.curves.overlayAlpha;
export const EYE_OPEN_SPRITE_INDEX_CURVE = data.frames.spriteIndexCurve;
export const EYE_OPEN_BACKGROUND_SCALE_CURVES = data.curves.backgroundScale;
export const EYE_OPEN_BACKGROUND_COLOR_CURVES = data.curves.backgroundColor;
export const EYE_OPEN_BACKGROUND_POSITION_CURVES = data.curves.backgroundAnchoredPosition;

/** All five frames keyed by native sprite name; `url` is an embedded SVG data URI. */
export const EYE_OPEN_SPRITES: Readonly<Record<string, EyeOpenSprite>> = Object.freeze(
  Object.fromEntries(
    Object.entries(data.frames.sprites).map(([name, asset]) => [name, {
      name,
      ...asset,
      mirroredUrl: asset.url,
      url: embeddedMaskUrls[name] ?? asset.url,
    }]),
  ),
);

/** Native PPtr sprite curve lookup: 0..15 name, 16 null. */
export const EYE_OPEN_PPTR_FRAME_NAMES: readonly (string | null)[] = data.frames.pptrCurveMapping;

export interface EyeOpenFrameSegment {
  /** Raw sprite index 0..16. */
  frameIndex: number;
  /** Inclusive native start time in seconds. */
  start: number;
  /** Exclusive native end time in seconds. */
  end: number;
  sprite: string | null;
  file: string | null;
  url: string | null;
}

/**
 * Step-frame schedule from the encoded sprite-index curve (five-frame blink
 * cycle repeated three times, then a 6-frame settle and null sprite).
 */
export const EYE_OPEN_FRAME_SEGMENTS: readonly EyeOpenFrameSegment[] = (
  data.frames.spriteIndexCurve.map((key, index, keys) => {
    const frameIndex = Math.round(key.c[3]);
    const sprite = data.frames.pptrCurveMapping[frameIndex] ?? null;
    const asset = sprite ? EYE_OPEN_SPRITES[sprite] : undefined;
    return {
      frameIndex,
      start: key.time,
      end: keys[index + 1]?.time ?? data.duration,
      sprite,
      file: asset?.file ?? null,
      url: asset?.url ?? null,
    };
  })
);

/** One decoded frame URL by sprite name; null for the empty sprite. */
export function eyeOpenSpriteUrl(sprite: string | null): string | null {
  if (!sprite) {
    return null;
  }
  return EYE_OPEN_SPRITES[sprite]?.url ?? null;
}

function clampClipTime(timeSeconds: number): number {
  if (Number.isFinite(timeSeconds)) {
    return Math.min(data.duration, Math.max(0, timeSeconds));
  }
  return timeSeconds > 0 ? data.duration : 0;
}

/**
 * Evaluate one Unity streamed AnimationClip curve. Keys are piecewise cubics
 * with zero slope carried by `c2`; before the first key the initial value is
 * held, and after the last key its value is held.
 */
export function evaluateEyeOpenCurve(curve: EyeOpenCurve, timeSeconds: number): number {
  if (curve.length === 0) {
    return 0;
  }
  const time = Number.isFinite(timeSeconds) ? timeSeconds : 0;
  if (time <= curve[0].time) {
    return curve[0].c[3];
  }
  let key = curve[0];
  for (let index = 1; index < curve.length; index += 1) {
    if (curve[index].time <= time) {
      key = curve[index];
    } else {
      break;
    }
  }
  const dt = time - key.time;
  const [c0, c1, c2, c3] = key.c;
  return ((c0 * dt + c1) * dt + c2) * dt + c3;
}

/** Clamped native clip time for any finite/non-finite input. */
export function eyeOpenClipTime(timeSeconds: number): number {
  return clampClipTime(timeSeconds);
}

/** Active sprite-index segment at a native clip time (clamped to [0, duration]). */
export function eyeOpenFrameSegmentAt(timeSeconds: number): EyeOpenFrameSegment {
  const time = clampClipTime(timeSeconds);
  let segment = EYE_OPEN_FRAME_SEGMENTS[0];
  for (let index = 1; index < EYE_OPEN_FRAME_SEGMENTS.length; index += 1) {
    if (EYE_OPEN_FRAME_SEGMENTS[index].start <= time) {
      segment = EYE_OPEN_FRAME_SEGMENTS[index];
    } else {
      break;
    }
  }
  return segment;
}

export function eyeOpenFrameIndexAt(timeSeconds: number): number {
  return eyeOpenFrameSegmentAt(timeSeconds).frameIndex;
}

export function eyeOpenSpriteAt(timeSeconds: number): string | null {
  return eyeOpenFrameSegmentAt(timeSeconds).sprite;
}

export function eyeOpenSpriteUrlAt(timeSeconds: number): string | null {
  return eyeOpenFrameSegmentAt(timeSeconds).url;
}

export interface EyeOpenVisualState {
  /** Native clip time after clamping to [0, 2.6666667]. */
  clipTime: number;
  /** Animator/GameObject `m_IsActive`: true until clip end. */
  active: boolean;
  /** Raw animated BlackEyes Image m_Color.a (overshoots >1 and <0). */
  overlayAlpha: number;
  /** Render-ready opacity: raw alpha clamped to [0, 1]. */
  opacity: number;
  /** True while the overlay can actually cover the stage. */
  overlayVisible: boolean;
  frameIndex: number;
  sprite: string | null;
  spriteUrl: string | null;
  /** Background RectTransform localScale (x/y equal; z differs slightly on the curve). */
  backgroundScale: readonly [number, number, number];
  /** Background Image RGB multiplier; A stays 1. */
  backgroundColor: readonly [number, number, number];
  /** Background RectTransform anchoredPosition jitter in native stage units (+y up). */
  backgroundAnchoredPosition: readonly [number, number];
  /** True at or after the native clip end. */
  done: boolean;
}

/**
 * Sample every property animated by the `BlackEyes` clip at native clip time.
 * The overlay is opaque black-eyelid art; the background is simultaneously
 * scaled 1.83→1, dimmed to 1/3 white (RGB channels multiplied), and jittered
 * until 1.7667 s while the three eyelid-open cycles play.
 */
export function eyeOpenStateAt(timeSeconds: number): EyeOpenVisualState {
  const clipTime = clampClipTime(timeSeconds);
  const {
    backgroundScale,
    backgroundColor,
    backgroundAnchoredPosition,
    overlayAlpha,
    overlayActive,
  } = data.curves;
  const rawAlpha = evaluateEyeOpenCurve(overlayAlpha, clipTime);
  const opacity = clamp01(rawAlpha);
  const active = evaluateEyeOpenCurve(overlayActive, clipTime) >= 0.5;
  const frameIndex = Math.round(evaluateEyeOpenCurve(data.frames.spriteIndexCurve, clipTime));
  const sprite = data.frames.pptrCurveMapping[frameIndex] ?? null;
  const asset = sprite ? EYE_OPEN_SPRITES[sprite] : undefined;
  return {
    clipTime,
    active,
    overlayAlpha: rawAlpha,
    opacity,
    overlayVisible: active && sprite !== null && opacity > 0,
    frameIndex,
    sprite,
    spriteUrl: asset?.url ?? null,
    backgroundScale: [
      evaluateEyeOpenCurve(backgroundScale.x, clipTime),
      evaluateEyeOpenCurve(backgroundScale.y, clipTime),
      evaluateEyeOpenCurve(backgroundScale.z, clipTime),
    ],
    backgroundColor: [
      evaluateEyeOpenCurve(backgroundColor.r, clipTime),
      evaluateEyeOpenCurve(backgroundColor.g, clipTime),
      evaluateEyeOpenCurve(backgroundColor.b, clipTime),
    ],
    backgroundAnchoredPosition: [
      evaluateEyeOpenCurve(backgroundAnchoredPosition.x, clipTime),
      evaluateEyeOpenCurve(backgroundAnchoredPosition.y, clipTime),
    ],
    done: clipTime >= data.duration,
  };
}

export interface EyeOpenMotionOptions {
  /** False skips the effect entirely (snaps to native rest). Default true. */
  enabled?: boolean;
  /** Reduced-motion preference also skips the effect. */
  reduceMotion?: boolean;
  /** Reader animation speed percentage; 100 is native, 200 is twice as fast. */
  animationSpeed?: number;
}

/**
 * Wall-clock duration for one playback. Disabled/reduced-motion/zero-speed or
 * negative speed returns 0, which callers should treat as "show no overlay".
 */
export function eyeOpenDurationMs(options: EyeOpenMotionOptions = {}): number {
  if (options.enabled === false || options.reduceMotion === true) {
    return 0;
  }
  const speed = options.animationSpeed ?? EYE_OPEN_NATIVE_SPEED;
  if (!(speed > 0)) {
    return 0;
  }
  return data.durationMs * (EYE_OPEN_NATIVE_SPEED / speed);
}

export interface EyeOpenSample {
  state: EyeOpenVisualState;
  /** Clamped clip progress 0..1. */
  progress: number;
  /** Native seconds elapsed, clamped to duration. */
  elapsedSeconds: number;
  /** Wall-clock playback length; 0 means skipped. */
  durationMs: number;
  done: boolean;
}

/**
 * Sample at wall-clock elapsed milliseconds for a rAF/CSS driver. When the
 * effect is skipped, returns the native final/rest state with progress 1.
 */
export function sampleEyeOpenAtMs(
  elapsedMs: number,
  options: EyeOpenMotionOptions = {},
): EyeOpenSample {
  const durationMs = eyeOpenDurationMs(options);
  if (!(durationMs > 0)) {
    const state = eyeOpenStateAt(data.duration);
    return {
      state,
      progress: 1,
      elapsedSeconds: data.duration,
      durationMs: 0,
      done: true,
    };
  }
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const progress = clamp01(elapsed / durationMs);
  const state = eyeOpenStateAt(progress * data.duration);
  return {
    state,
    progress,
    elapsedSeconds: state.clipTime,
    durationMs,
    done: elapsed >= durationMs,
  };
}
