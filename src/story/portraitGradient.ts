/**
 * Native portrait `<GradientShow>N</GradientShow>` /
 * `<GradientHide>N</GradientHide>` colour tweens.
 *
 * Evidence (installed Steam EN build, GameAssembly.dll + IL2CPP v24 dump):
 * - AVGController.DecodeLine (RVA 0x1A40770 region, branch at
 *   0x181A407E5..0x181A4095C) recognises both raw tags while parsing a
 *   picture prefix. `<GradientShow>` creates AVGEffect type 0x26 (38,
 *   PicGradientShow); `<GradientHide>` creates type 0x27 (39,
 *   PicGradientHide). `AVGController.Between` extracts the body and
 *   `Convert.ToSingle` stores it in AVGEffect.delayTime (+0x18), then the
 *   effect is appended to the current PicInfo.listEffect (+0x40).
 * - AVGPicController.UpdatePic (RVA 0x1DF5450) tests that list with
 *   predicates b__24_0 (type == 0x26) and b__24_1 (type == 0x27). Show wins
 *   if both are present. When present it calls PicGradientShow /
 *   PicGradientHide instead of SetPicActEffect, so the ordinary new-portrait
 *   slide/fade and focus/defocus tweens do not run for that controller.
 * - PicGradientShow (RVA 0x1DF42E0) stops the prefab TweenColor, sets:
 *   from = Color32(0,0,0,255) opaque black,
 *   to   = Color32(255,255,255,255) white (isRemin: Color32(255,229,201,255)),
 *   duration = AVGEffect.delayTime, usefrom = true, easeType = 8 (InCubic),
 *   then Play() with SetUpdate(true) (unscaled by Unity's timeScale).
 * - PicGradientHide (RVA 0x1DF3FA0) uses the same prefab tween with:
 *   from = white (isRemin: #FFE5C9), to = Color32(0,0,0,255),
 *   duration = AVGEffect.delayTime, usefrom = true, easeType = 14 (InQuint).
 * - TweenColor.Play (RVA 0x119F960) calls Image.color = from when usefrom is
 *   set, then DOTween DOColor(imageChange, to, duration) on the portrait
 *   Image (prefab PicController GO 15638: TweenColor pid 228543 points at
 *   Image pid 220705). UI vertex colour multiplies the texture, so the
 *   portrait is an opaque black silhouette at RGB 0 that brightens (show) or
 *   darkens (hide) with the eased channel multiplier. Alpha stays 255.
 * - Both methods also call MyMonoBehaviour.Invoke(PicEffectFinish,
 *   1.0f, ignoreTimeScale=true, ["PicGradientShow"/"PicGradientHide"]), and
 *   PicEffectFinish maps those names back to effect types 0x26/0x27. This is
 *   completion bookkeeping independent of the TweenColor duration: the
 *   visible colour tween is the raw N seconds, not one second. This reader
 *   models the colour tween; it does not add a dialogue-completion gate for
 *   the 1 s callback (portrait gradient lines remain normally advanceable).
 *
 * The numeric N exists only in the raw scripts. The transpiler drops it and
 * emits the CSS-friendly effect names `gradientshow`/`gradienthide`; the
 * reader re-attaches it as `gradientshow=3` (see src/data/portrait-gradient-
 * cues.json and applySpriteScaleOverrides). parseSpriteEffects then exposes
 * a duration marker alongside the plain effect class names so it survives
 * StoryTeller's existing `effects: parsed.names` hand-off unchanged.
 */

export type PortraitGradientKind = 'show' | 'hide';

export interface PortraitGradientEffect {
  kind: PortraitGradientKind;
  /** Native AVGEffect.delayTime / tween duration in seconds. */
  durationSeconds: number;
  /** Native duration in milliseconds (before reader animationSpeed). */
  nativeDurationMs: number;
}

/**
 * Valid CSS class token carrying the numeric duration through
 * `sprite.effects`. Example: raw N=1.5 -> `gradient-duration-1.5`.
 */
export const PORTRAIT_GRADIENT_DURATION_PREFIX = 'gradient-duration-';
const DURATION_MARKER = /^gradient-duration-(\d+(?:\.\d+)?)$/;

export function portraitGradientDurationMarker(seconds: number): string {
  return `${PORTRAIT_GRADIENT_DURATION_PREFIX}${seconds}`;
}

/** Decode the parsed effect names of one sprite into a native gradient tween. */
export function parsePortraitGradient(
  effects: readonly string[] | undefined,
): PortraitGradientEffect | null {
  let hasShow = false;
  let hasHide = false;
  // parseSpriteEffects emits each kind immediately followed by its duration
  // marker. Keep them paired so a hypothetical line carrying both effects
  // uses the show tween's own duration (native Find(type == 38) first).
  let lastKind: PortraitGradientKind | null = null;
  let showDuration: number | undefined;
  let hideDuration: number | undefined;
  let unscopedDuration: number | undefined;
  (effects ?? []).forEach((effect) => {
    if (effect === 'gradientshow') {
      hasShow = true;
      lastKind = 'show';
      return;
    }
    if (effect === 'gradienthide') {
      hasHide = true;
      lastKind = 'hide';
      return;
    }
    const marker = DURATION_MARKER.exec(effect);
    if (marker) {
      const value = Number(marker[1]);
      if (Number.isFinite(value) && value > 0) {
        if (lastKind === 'show') showDuration = value;
        else if (lastKind === 'hide') hideDuration = value;
        else unscopedDuration = value;
      }
    }
  });
  // Native UpdatePic checks PicGradientShow (38) before PicGradientHide (39).
  let kind: PortraitGradientKind | undefined;
  if (hasShow) kind = 'show';
  else if (hasHide) kind = 'hide';
  const durationSeconds = kind === 'show'
    ? (showDuration ?? unscopedDuration)
    : (hideDuration ?? unscopedDuration);
  if (kind === undefined || durationSeconds === undefined) return null;
  return { kind, durationSeconds, nativeDurationMs: durationSeconds * 1000 };
}

/** DOTween Ease.InCubic (8) / Ease.InQuint (14) on the unclamped input. */
function easeInCubic(t: number): number {
  return t * t * t;
}

function easeInQuint(t: number): number {
  return t ** 5;
}

/**
 * TweenColor RGB multiplier at normalized progress 0..1 for the outbound
 * direction only (from -> to), which is how both gradient methods Play().
 *
 * PicGradientShow: black (0) -> white (1), Ease.InCubic  => t^3.
 * PicGradientHide: white (1) -> black (0), Ease.InQuint  => 1 - t^5.
 * The target alpha stays 1 throughout, so this is an opaque RGB multiply.
 */
export function portraitGradientBrightnessAt(
  kind: PortraitGradientKind,
  progress: number,
): number {
  const t = Math.min(1, Math.max(0, progress));
  if (kind === 'show') return easeInCubic(t);
  // from=white(1), to=black(0): colour = from + (to - from) * ease(t)
  //                                   = 1 - t^5.
  return 1 - easeInQuint(t);
}

/** Brightness held once the tween completes (white for show, black for hide). */
export function finalPortraitGradientBrightness(kind: PortraitGradientKind): number {
  return kind === 'show' ? 1 : 0;
}

/** Sample the colour multiplier at `elapsedMs` of a wall-clock duration. */
export function samplePortraitGradient(
  effect: Pick<PortraitGradientEffect, 'kind'>,
  elapsedMs: number,
  wallDurationMs: number,
): number {
  if (!(wallDurationMs > 0) || elapsedMs >= wallDurationMs) {
    return finalPortraitGradientBrightness(effect.kind);
  }
  if (!(elapsedMs > 0)) {
    return portraitGradientBrightnessAt(effect.kind, 0);
  }
  return portraitGradientBrightnessAt(effect.kind, elapsedMs / wallDurationMs);
}

export interface PortraitGradientMotionOptions {
  /** Reader preference: portrait animation enabled (default true). */
  animatePortraits?: boolean;
  /** Reader preference: reduce motion. */
  reduceMotion?: boolean;
  /** Reader percentage, 100 = native seconds (matches settings.animationSpeed). */
  animationSpeed?: number;
}

/**
 * Wall-clock duration under the reader's presentation preferences. Native
 * SetUpdate(true) only bypasses Unity's timeScale; the reader's own
 * animationSpeed percentage still scales presentation time, and disabling
 * portrait motion snaps to the tween's final colour.
 */
export function portraitGradientWallDurationMs(
  nativeDurationMs: number,
  options: PortraitGradientMotionOptions = {},
): number {
  const speed = options.animationSpeed ?? 100;
  if (options.animatePortraits === false || options.reduceMotion === true
    || !(speed > 0) || !Number.isFinite(speed)) {
    return 0;
  }
  return nativeDurationMs * (100 / speed);
}
