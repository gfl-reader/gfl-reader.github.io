/**
 * Native AVGPicController.DoFadePosition(show) runs TweenFade opacity
 * 0↔1 and TweenPosition translate together over 0.233333 s. The reader keeps
 * both channels linear: the evenly paced curve gives the gradual spawn
 * appearance rather than front-loading opacity in the first frames.
 * The slide distance is ±79 logical units on the 2048×1152 design stage:
 *
 *   sign = (isLeft == show) ? -79 : +79
 *
 * `isLeft` is true only for the native L slot. Middle and right slots use
 * the same non-left direction. These pure helpers expose the signed offset
 * from the CSS root's centred `translateX(-50%)` position.
 */
export const NATIVE_PORTRAIT_SLIDE_UNITS = 79;
/** Native 0.233333 s at 1× animation speed. */
export const NATIVE_PORTRAIT_MOVE_MS = 233.333;
/** Serialized PicController TweenFade.easeType (DG.Tweening Ease.Unset). */
export const NATIVE_PORTRAIT_FADE_EASE = 0;
/** Linear reader opacity curve for a gradual spawn. */
export const PORTRAIT_FADE_CSS_EASING = 'linear';
/** +79 logical units as logical-viewport-relative lengths (79/2048 width,
 * 79/1152 height). Uses the rotated-app CSS vars so fake landscape stays
 * aligned to the landscape stage instead of the physical portrait axes. */
export const PORTRAIT_SLIDE_POSITIVE_CSS = 'min(calc(var(--viewport-width, 100vw) * 0.03857421875), calc(var(--viewport-height, 100vh) * 0.06857638888888889))';
/** −79 logical units: max(−a, −b) = −min(a, b). */
export const PORTRAIT_SLIDE_NEGATIVE_CSS = 'max(calc(var(--viewport-width, 100vw) * -0.03857421875), calc(var(--viewport-height, 100vh) * -0.06857638888888889))';

export type PortraitMotionSign = -1 | 1;

/** Linear clamped 0..1 progress used for the reader spawn fade. */
export function nativePortraitFadeEase(progress: number): number {
  return Math.min(1, Math.max(0, progress));
}

/** Native sign for an enter (show=true) or exit (show=false) tween. */
export function nativePortraitSlideSign(isLeft: boolean, show: boolean): PortraitMotionSign {
  return isLeft === show ? -1 : 1;
}

export interface PortraitMotionSigns {
  isLeft: boolean;
  /** Additional X offset sign when the portrait enters (show=true). */
  enterSign: PortraitMotionSign;
  /** Additional X offset sign when the portrait exits (show=false). */
  leaveSign: PortraitMotionSign;
}

/**
 * Resolve slot direction from the rendered centre. Only a portrait left of
 * the stage midpoint is the native L slot; middle (exactly at midpoint) and
 * right both use the non-left direction.
 */
export function portraitMotionSigns(centerX: number, containerWidth: number): PortraitMotionSigns {
  const isLeft = centerX < containerWidth / 2;
  return {
    isLeft,
    enterSign: nativePortraitSlideSign(isLeft, true),
    leaveSign: nativePortraitSlideSign(isLeft, false),
  };
}

export interface PortraitMotionStyle {
  '--sprite-enter-x': string;
  '--sprite-leave-x': string;
  '--sprite-fade-ease': string;
}

/** Inline CSS custom properties consumed by SpriteImage's transition classes. */
export function portraitMotionStyle(centerX: number, containerWidth: number): PortraitMotionStyle {
  const { enterSign, leaveSign } = portraitMotionSigns(centerX, containerWidth);
  return {
    '--sprite-enter-x': enterSign < 0 ? PORTRAIT_SLIDE_NEGATIVE_CSS : PORTRAIT_SLIDE_POSITIVE_CSS,
    '--sprite-leave-x': leaveSign < 0 ? PORTRAIT_SLIDE_NEGATIVE_CSS : PORTRAIT_SLIDE_POSITIVE_CSS,
    '--sprite-fade-ease': PORTRAIT_FADE_CSS_EASING,
  };
}
