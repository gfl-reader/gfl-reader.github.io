/**
 * Native `<BIN_SlowIn>` background transition.
 *
 * Source of truth: installed Steam EN build, `resources.assets`
 *   - `AVGBackgroundController.prefabBackgroundTemp` (field +0x68) points to
 *     GameObject 13354 `BackGroundTemp` (bounding RectTransform 158792,
 *     CanvasRenderer 89630, Image 227638, TweenFade 229053).
 *   - `TweenFade` 229053 serialized fields: from=0.0, to=1.0, usefrom=1,
 *     toOriginal=1, duration=1.5f, delay=0, easeType=0 (Ease.Unset),
 *     loop=0, looptype=0, PlayWhenStart=0, hideAlphaWhenAwake=0, switchMode=1.
 *   - `AVGBackgroundController.BackgroundSlowIn` (RVA 0x1A31DA0): instantiates
 *     the template, parents the clone under the controller, calls
 *     `TweenFade.Play()`, sets the clone's Image to the incoming BIN, then
 *     `MyMonoBehaviour.Invoke(OnBackgroundSlowInFinish, 1.5f)` (constant at VA
 *     0x183D0F1DC is 1.5f, not 1.0f).
 *   - `TweenFade.Play()` (RVA 0x11A0690) switchMode branch: when the template
 *     has no CanvasGroup, Awake adds one (alpha 1.0) and captures OriginalAlpha;
 *     Play() passes Forward=true, Moveto=true, sets CanvasGroup.alpha = from
 *     (0), then DOFade(end=OriginalAlpha=1, duration=1.5).
 *   - Ease.Unset (0) falls through DOTween's ease switch to its default
 *     OutQuad curve `u * (2 - u)` (EaseManager.Evaluate RVA 0x2F14600).
 *   - OnBackgroundSlowInFinish (RVA 0x1A351F0) calls
 *     PlayEffect2(backgroundInfo) which installs the new BIN on the controller's
 *     own Image, then destroys the clone immediately.
 *
 * Net presentation: the old background stays visible underneath while the
 * incoming background fades in with alpha 0→1 over 1500 ms (OutQuad). At
 * 1500 ms the incoming background becomes the base image and the overlay is
 * removed with no discontinuity.
 *
 * This module is pure (no DOM, no Vue); the component drives wall-clock time.
 */

/** Native TweenFade duration and OnBackgroundSlowInFinish invoke delay (ms). */
export const BIN_SLOW_IN_DURATION_MS = 1500;

/** Serialized TweenFade fields that determine the visible fade. */
export const BIN_SLOW_IN_NATIVE = Object.freeze({
  from: 0,
  to: 1,
  useFrom: true,
  toOriginal: true,
  originalAlpha: 1,
  durationMs: BIN_SLOW_IN_DURATION_MS,
  delayMs: 0,
  /** DOTween Ease.Unset (0), whose evaluated default is OutQuad. */
  ease: 0,
  loop: 0,
  loopType: 0,
  playWhenStart: false,
  hideAlphaWhenAwake: false,
  switchMode: true,
});

/** DOTween default ease used by Ease.Unset: `u * (2 - u)` on u=elapsed/duration. */
export function binSlowInEase(elapsedMs: number, durationMs = BIN_SLOW_IN_DURATION_MS): number {
  if (!(durationMs > 0)) return 1;
  const u = Math.min(1, Math.max(0, elapsedMs / durationMs));
  return u * (2 - u);
}

/** Overlay opacity 0→1 at wall-clock `elapsedMs` after the background line. */
export function binSlowInOpacityAt(
  elapsedMs: number,
  durationMs = BIN_SLOW_IN_DURATION_MS,
): number {
  if (!(durationMs > 0)) return BIN_SLOW_IN_NATIVE.originalAlpha;
  const { from, to, originalAlpha } = BIN_SLOW_IN_NATIVE;
  const target = BIN_SLOW_IN_NATIVE.toOriginal ? originalAlpha : to;
  return from + (target - from) * binSlowInEase(elapsedMs, durationMs);
}

/** Overlay payload handed to StoryScene while the clone is fading in. */
export interface BackgroundSlowInOverlay {
  /** Resolved incoming background URL (the clone's Image). */
  url: string;
  /** Resolved background style token for the incoming image. */
  style: string;
  /** Current CanvasGroup alpha sampled from the native ease. */
  opacity: number;
}
