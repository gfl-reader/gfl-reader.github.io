/**
 * Native AVGPicController.DoFadePosition(show) runs TweenFade opacity
 * 0↔1 and TweenPosition translate together over 0.233333 s, linear.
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
/** +79 logical units as viewport-relative lengths (79/2048×100vw, 79/1152×100vh). */
export const PORTRAIT_SLIDE_POSITIVE_CSS = 'min(3.857421875vw, 6.857638888888889vh)';
/** −79 logical units without calc() multiplication: max(−a, −b) = −min(a, b). */
export const PORTRAIT_SLIDE_NEGATIVE_CSS = 'max(-3.857421875vw, -6.857638888888889vh)';

export type PortraitMotionSign = -1 | 1;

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
}

/** Inline CSS custom properties consumed by SpriteImage's transition classes. */
export function portraitMotionStyle(centerX: number, containerWidth: number): PortraitMotionStyle {
  const { enterSign, leaveSign } = portraitMotionSigns(centerX, containerWidth);
  return {
    '--sprite-enter-x': enterSign < 0 ? PORTRAIT_SLIDE_NEGATIVE_CSS : PORTRAIT_SLIDE_POSITIVE_CSS,
    '--sprite-leave-x': leaveSign < 0 ? PORTRAIT_SLIDE_NEGATIVE_CSS : PORTRAIT_SLIDE_POSITIVE_CSS,
  };
}
