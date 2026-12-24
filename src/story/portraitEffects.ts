/**
 * Native portrait `<Shake>` / `<Shake>N</Shake>` judder
 * (AVGEffectType.PicShake = 28) in AVGPicController.
 *
 * Evidence (installed Steam EN build, GameAssembly.dll IL2CPP v24 dump,
 * `.scratch/avg-reverse/work/ann_DecodeLine_full.txt` + `PicShake_move_detail.txt`):
 * - AVGController.DecodeLine parses each raw picture prefix separately.
 *   `<Speaker>`, `<Position>`, `<Shake>`, `<Delay>`, `<通讯框>`, `<新通讯框>`,
 *   `<Scale>`, `<GradientShow>`, `<GradientHide>` and `<deco>` are the only
 *   per-portrait tags it recognizes. `<Shake>` (case-sensitive) appends an
 *   AVGEffect{type=0x1c (28), delayTime=...} to PicInfo.listEffect; when
 *   `</Shake>` is present Convert.ToSingle(Between(text, "<Shake>", "</Shake>"))
 *   stores the wait in seconds. No other code reads a "grey"/"Grey"/"size"/
 *   "立绘振动" picture tag; the metadata contains no such literals.
 * - AVGPicController.UpdatePic runs PicGradientShow/Hide when that effect is
 *   present, otherwise SetPicActEffect. SetPicActEffect handles enter/exit
 *   and focus/defocus transitions; only when none of those ran does it call
 *   PicEffectShake. PicEffectShake finds type 28 in the current
 *   PicInfo.listEffect (predicate b__37_0), otherwise it just calls
 *   PicEffectFinished(). It starts the PicShake coroutine with delayTime.
 * - `<PicShake>d__38.MoveNext` (RVA 0x1E04520) optionally waits
 *   WaitForSeconds(delayTime), schedules PicEffectFinish at 0.2666667 s, and
 *   calls `TweenPicShake(x, durationFrames, delayFrames)` six times:
 *     (+11, 2, 0) (0, 2, 2) (-8, 1, 4) (0, 1, 5) (+7, 1, 6) (0, 1, 7).
 *   Both durations and delays are divided by 30.0 inside TweenPicShake
 *   (RVA 0x1DF5230): DOLocalMoveX(currentLocalX + x, frames / 30)
 *   .SetEase(Ease.OutQuad).SetAutoKill(true).SetUpdate(true) with SetDelay
 *   when nonzero, then Play(). `SetUpdate(true)` bypasses Unity timeScale;
 *   the reader's own animationSpeed preference still scales presentation.
 * - Offsets are logical units on the 2048x1152 AVG canvas (the same units as
 *   ApplyPositionToSelf and the +-79 SlowIn slide), applied to the visual
 *   prefab root's localPosition.x. The eight-frame piecewise OutQuad curve
 *   below sums to base at frame 8; the final offset is always 0.
 *
 * The EN transpiler drops `<Shake>` values and keeps only the CSS-like token
 * `shake`. `src/data/portrait-shake-delays.json` recovers the positive
 * native delays from raw scripts and `applySpriteScaleOverrides` re-attaches
 * them as `shake=<seconds>`; parseSpriteEffects then emits the marker
 * `shake-delay-<seconds>` beside `shake` through the existing
 * `sprite.effects` hand-off. Bare `<Shake>` keeps `shake` with zero delay.
 */

export const NATIVE_PORTRAIT_SHAKE_FPS = 30;
export const NATIVE_PORTRAIT_SHAKE_FRAMES = 8;
/** Native coroutine tween length: 8 frames at 30 fps. */
export const NATIVE_PORTRAIT_SHAKE_DURATION_MS = NATIVE_PORTRAIT_SHAKE_FRAMES
  * (1000 / NATIVE_PORTRAIT_SHAKE_FPS);
/** Native amplitude in logical stage units (2048x1152). */
export const NATIVE_PORTRAIT_SHAKE_UNITS = Object.freeze({
  right: 11,
  left: -8,
  rebound: 7,
});

export interface PortraitShakeSegment {
  /** Inclusive start on the native 30 fps frame timeline. */
  startFrame: number;
  /** Exclusive end on the native 30 fps frame timeline. */
  endFrame: number;
  fromUnits: number;
  toUnits: number;
}

/**
 * The six native TweenPicShake calls as continuous OutQuad segments at the
 * start position of their delay window. Each returning tween starts at the
 * previous tween's target because DOTween starts it while the previous one
 * has just reached that value.
 */
export const PORTRAIT_SHAKE_SEGMENTS: readonly PortraitShakeSegment[] = Object.freeze([
  Object.freeze({
    startFrame: 0, endFrame: 2, fromUnits: 0, toUnits: 11,
  }),
  Object.freeze({
    startFrame: 2, endFrame: 4, fromUnits: 11, toUnits: 0,
  }),
  Object.freeze({
    startFrame: 4, endFrame: 5, fromUnits: 0, toUnits: -8,
  }),
  Object.freeze({
    startFrame: 5, endFrame: 6, fromUnits: -8, toUnits: 0,
  }),
  Object.freeze({
    startFrame: 6, endFrame: 7, fromUnits: 0, toUnits: 7,
  }),
  Object.freeze({
    startFrame: 7, endFrame: 8, fromUnits: 7, toUnits: 0,
  }),
]);

export type PortraitShakeValue = readonly [number, number, number];

export interface PortraitShakeEffect {
  /** Native AVGEffect.delayTime seconds from `<Shake>N</Shake>`; 0 if bare. */
  delaySeconds: number;
  /** Native delay in milliseconds (before reader animationSpeed). */
  nativeDelayMs: number;
  /** Fixed native PicShake tween length, 266.666... ms. */
  nativeDurationMs: number;
  /** Native DOLocalMoveX x arguments in logical stage units. */
  amplitudes: PortraitShakeValue;
}

/**
 * Valid `sprite.effects` class token carrying a recovered native delay.
 * Example: raw `<Shake>0.1</Shake>` -> `shake-delay-0.1`.
 */
export const PORTRAIT_SHAKE_DELAY_PREFIX = 'shake-delay-';
const SHAKE_DELAY_MARKER = /^shake-delay-(\d+(?:\.\d+)?)$/;

export function portraitShakeDelayMarker(seconds: number): string {
  return `${PORTRAIT_SHAKE_DELAY_PREFIX}${seconds}`;
}

/**
 * Decode the parsed effect names of one sprite into its native PicShake
 * effect. A plain `shake` token is the bare `<Shake>` tag (zero delay).
 */
export function parsePortraitShake(
  effects: readonly string[] | undefined,
): PortraitShakeEffect | null {
  let hasShake = false;
  let delaySeconds = 0;
  // parseSpriteEffects emits each `shake` immediately followed by its delay
  // marker, if any. Keep them paired so an unrelated/stale marker cannot
  // attach to a later plain `shake` token.
  let followsShake = false;
  (effects ?? []).forEach((effect) => {
    if (effect === 'shake') {
      hasShake = true;
      followsShake = true;
      return;
    }
    const marker = SHAKE_DELAY_MARKER.exec(effect);
    if (marker) {
      const value = Number(marker[1]);
      if (followsShake && Number.isFinite(value) && value > 0) {
        delaySeconds = value;
      }
    }
    followsShake = false;
  });
  if (!hasShake) return null;
  return {
    delaySeconds,
    nativeDelayMs: delaySeconds * 1000,
    nativeDurationMs: NATIVE_PORTRAIT_SHAKE_DURATION_MS,
    amplitudes: [
      NATIVE_PORTRAIT_SHAKE_UNITS.right,
      NATIVE_PORTRAIT_SHAKE_UNITS.left,
      NATIVE_PORTRAIT_SHAKE_UNITS.rebound,
    ],
  };
}

/** DOTween Ease.OutQuad: `-t * (t - 2)` on 0..1. */
function easeOutQuad(t: number): number {
  return t * (2 - t);
}

/**
 * Native DOLocalMoveX offset in logical stage units at `elapsedMs` of the
 * 8-frame PicShake tween timeline (after any delay). Returns 0 outside the
 * animation, including the exact frame-8 rest position.
 */
export function portraitShakeOffsetUnits(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  const frame = (elapsedMs * NATIVE_PORTRAIT_SHAKE_FPS) / 1000;
  if (frame >= NATIVE_PORTRAIT_SHAKE_FRAMES) return 0;
  const segment = PORTRAIT_SHAKE_SEGMENTS.find(
    (item) => frame >= item.startFrame && frame < item.endFrame,
  );
  if (!segment) return 0;
  const progress = (frame - segment.startFrame) / (segment.endFrame - segment.startFrame);
  return segment.fromUnits + (segment.toUnits - segment.fromUnits) * easeOutQuad(progress);
}

export interface PortraitEffectMotionOptions {
  /** Reader preference: portrait animation enabled (default true). */
  animatePortraits?: boolean;
  /** Reader preference: reduce motion. */
  reduceMotion?: boolean;
  /** Reader percentage, 100 = native seconds (matches settings.animationSpeed). */
  animationSpeed?: number;
}

/**
 * Wall-clock scale factor for native portrait effects. `SetUpdate(true)` in
 * the native tween only bypasses Unity timeScale; the reader's own
 * animationSpeed percentage still scales presentation time. Returns 0 when
 * portrait motion is disabled or speed is unusable.
 */
export function portraitEffectMotionScale(options: PortraitEffectMotionOptions = {}): number {
  const speed = options.animationSpeed ?? 100;
  if (options.animatePortraits === false || options.reduceMotion === true
    || !(speed > 0) || !Number.isFinite(speed)) {
    return 0;
  }
  return 100 / speed;
}

export interface PortraitShakeTiming {
  /** Wall-clock wait before the first tween starts. */
  delayMs: number;
  /** Wall-clock duration of the 8-frame tween sequence. */
  animationMs: number;
  /** delayMs + animationMs, when the portrait is back at rest. */
  totalMs: number;
}

/**
 * Resolve native delay/duration to wall-clock milliseconds under settings.
 * Returns null when the reader must not animate portraits; the portrait then
 * stays at its rest position (PicShake's final offset is zero).
 */
export function portraitShakeTiming(
  effect: Pick<PortraitShakeEffect, 'nativeDelayMs' | 'nativeDurationMs'>,
  options: PortraitEffectMotionOptions = {},
): PortraitShakeTiming | null {
  const scale = portraitEffectMotionScale(options);
  if (!(scale > 0)) return null;
  const delayMs = Math.max(0, effect.nativeDelayMs) * scale;
  const animationMs = effect.nativeDurationMs * scale;
  return { delayMs, animationMs, totalMs: delayMs + animationMs };
}

/**
 * Offset in logical units at `elapsedMs` of wall-clock time since the line's
 * shake started, including its optional native delay and reader speed scale.
 */
export function samplePortraitShake(
  timing: PortraitShakeTiming | null,
  elapsedMs: number,
): number {
  if (!timing || !(timing.animationMs > 0)) return 0;
  const localMs = elapsedMs - timing.delayMs;
  if (!(localMs > 0) || localMs >= timing.animationMs) return 0;
  // Uniform speed scaling preserves the native 30 fps frame progress.
  const nativeElapsedMs = (localMs / timing.animationMs) * NATIVE_PORTRAIT_SHAKE_DURATION_MS;
  return portraitShakeOffsetUnits(nativeElapsedMs);
}
