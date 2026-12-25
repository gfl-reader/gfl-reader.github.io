/**
 * Native scanline / glitch effect used on communication-box portraits.
 *
 * `PicControlEffect` (template prefab GO 15638, resources.assets) switches the
 * portrait Image material to the shipped shader `Unlit/UGUITexEffect`
 * (resources.assets external `globalgamemanagers.assets`, Shader path 37).
 * UpdatePic dispatch (RVA 0x1DF5E4F.. / 0x1DF61F7..): when the pic's effect
 * list contains AVGEffect type 8 (CommunicationBox) it calls
 * `CommunicationBoxEffect(show=true, isSp=false)` then
 * `PicControlEffect.ShowMessageEffect(0.5)`; otherwise (only type 24,
 * SpCommunicationBox) it calls `CommunicationBoxEffect(show=true, isSp=true)`
 * then `PicControlEffect.DoVibrate()`. The isSp flag only selects the
 * `SpCommunication`/`Communication` PicEffectFinish name; both types use the
 * same 273->825 show / 825->270 hide Loop targets. Type 24 starts a separate
 * PlayVibrate coroutine (deltaTime*10 time accumulator, random 0.5-2 s
 * windows, per-frame random RGB offset bursts) instead of PlayEffect; it is
 * not modelled here. Every mirrored EN/CN story still uses only the raw
 * `通讯框` tag (type 8), so no shipped line reaches the type-24 branch.
 *
 * Serialized template values (raw fields of MB 220641):
 *   LineTex      -> Texture2D 844  `line`  (256x256 horizontal glitch streaks)
 *   ScanTex      -> Texture2D 2204 `line2` (128x128 two horizontal lines)
 *   ScanColor    = (0, 0.63758, 0.72794, 0.616)  // teal scan stripe tint
 *   ScanDistance = 1.0
 *   ScanSpeed    = 3.0
 *   ScanDisturb  = 0.51  // assigned as ScanDisturb * 0.01 = 0.0051
 *   vibrateRange = 3.0
 *   vibrateRate  = 1.0
 *
 * The shader property list literally documents the effect (Unity inspector
 * descriptions in the shipped shader):
 *   _LineTex        "Line Texture"
 *   _MoveX          "线条偏移横向程度" (horizontal line-offset strength)
 *   _LineYMove      "线条纵向移动"     (line vertical travel)
 *   _LineYPower     "线条纵向密度"     (line vertical density)
 *   _OffsetR/G/B    "彩绘通道偏移大小" (RGB channel split offsets)
 *   _Step           "Step"
 *   _ScanTex        "扫描贴图"         (scan stripe texture)
 *   _ScanColor      "扫描条纹颜色"     (scan stripe colour)
 *   _ScanDisturb    "扫描干扰"         (scan disturbance)
 *   _ScanDistance   "扫描间距"         (scan spacing)
 *   _ScanSpeed      "扫描速度"         (scan speed)
 *
 * While the comm portrait lives the shader material stays assigned, so the
 * scan stripe moves continuously from `_ScanSpeed` / `_ScanDistance`. Every
 * `ShowMessageEffect` additionally starts a short randomized glitch burst
 * through `PlayEffect`: duration `Random.Range(0.4, 0.6)` s, envelope power =
 * prefab `vibrateRange` (3.0), RGB split range `Random.Range(0.004, 0.0052)`.
 * Each frame inside the burst randomizes:
 *   _MoveX      = Random.Range(1.4, 1.8)  * power
 *   _LineYMove  = Random.Range(-5, 5)     * power
 *   _LineYPower = Random.Range(1.0, 2.5)  * power
 *   _OffsetR/G/B= two Random.Range(-RGBRange, +RGBRange) * envelope each
 *   _Step       = Random.RandomRangeInt(120, 260)
 * with a triangle envelope: 0 -> power over the first half, power -> 0 over
 * the second half. On completion the material resets the channel offsets to
 * (0, 0, 1, 1), `_MoveX` to 0, `_Step` to Random(120, 260), `_LineYMove` to
 * Random(-5, 5), `_LineYPower` to Random(1, 2.5).
 */

export const COMM_EFFECT_SHADER_NAME = 'Unlit/UGUITexEffect';

export const COMM_SCAN_TEXTURES = {
  line: {
    textureName: 'line', width: 256, height: 256, pathId: 844,
  },
  line2: {
    textureName: 'line2', width: 128, height: 128, pathId: 2204,
  },
} as const;

export const COMM_SCAN_DEFAULTS = {
  /** RGBA from the prefab; matches the teal translucent strip in native frames. */
  scanColor: [0, 0.63758, 0.72794, 0.616] as const,
  scanDistance: 1,
  scanSpeed: 3,
  /** Serialized disturbance is scaled by 0.01 in PlayEffect. */
  scanDisturbRaw: 0.51,
  scanDisturb: 0.0051,
  vibrateRange: 3,
  vibrateRate: 1,
} as const;

export const COMM_SHADER_PROPERTIES = {
  lineTexture: '_LineTex',
  lineHorizontalOffset: '_MoveX',
  lineVerticalMove: '_LineYMove',
  lineVerticalDensity: '_LineYPower',
  channelOffsetR: '_OffsetR',
  channelOffsetG: '_OffsetG',
  channelOffsetB: '_OffsetB',
  step: '_Step',
  scanTexture: '_ScanTex',
  scanColor: '_ScanColor',
  scanDisturb: '_ScanDisturb',
  scanDistance: '_ScanDistance',
  scanSpeed: '_ScanSpeed',
} as const;

/** Serialized PicControlEffect._mat is null; the material is created at runtime. */
export const COMM_GLITCH_TIME_MIN_SECONDS = 0.4;
export const COMM_GLITCH_TIME_MAX_SECONDS = 0.6;
export const COMM_GLITCH_RGB_MIN = 0.004;
export const COMM_GLITCH_RGB_MAX = 0.0052;
/** PlayEffect advances its local time by a fixed 0.032 per rendered frame. */
export const COMM_GLITCH_FRAME_STEP_SECONDS = 0.032;
/**
 * Native spacing is ~419 units for a 730-unit mask (~0.574 mask heights), so a
 * stripe is always on screen and passes a fixed point every ~1.84 s. Larger
 * factors leave the mask empty for seconds at a time.
 */
export const COMM_SCAN_PRESENTATION_SPACING_FACTOR = 0.574;
export const COMM_GLITCH_MIN_FRAMES = Math.ceil(
  COMM_GLITCH_TIME_MIN_SECONDS / COMM_GLITCH_FRAME_STEP_SECONDS,
);
export const COMM_GLITCH_MAX_FRAMES = Math.ceil(
  COMM_GLITCH_TIME_MAX_SECONDS / COMM_GLITCH_FRAME_STEP_SECONDS,
);

export interface CommGlitchBurst {
  durationMs: number;
  /** Number of Update coroutine frames (fixed 0.032 s internal step each). */
  frames: number;
  /** Prefab vibrateRange, used as the envelope peak power. */
  power: number;
  /** RGB split amplitude for this burst. */
  rgbRange: number;
}

/**
 * `PicControlEffect.ShowMessageEffect(time)` ignores its argument when the
 * effect runs: non-zero time picks Random.Range(0.4, 0.6); the RGB range is
 * Random.Range(0.004, 0.0052), and power is the prefab vibrateRange (3).
 */
export function sampleCommGlitchBurst(random: () => number = Math.random): CommGlitchBurst {
  const time = random();
  const rgb = random();
  const durationSeconds = COMM_GLITCH_TIME_MIN_SECONDS
    + (COMM_GLITCH_TIME_MAX_SECONDS - COMM_GLITCH_TIME_MIN_SECONDS) * time;
  return {
    durationMs: durationSeconds * 1000,
    frames: Math.ceil(durationSeconds / COMM_GLITCH_FRAME_STEP_SECONDS),
    power: COMM_SCAN_DEFAULTS.vibrateRange,
    rgbRange: COMM_GLITCH_RGB_MIN
      + (COMM_GLITCH_RGB_MAX - COMM_GLITCH_RGB_MIN) * rgb,
  };
}

/**
 * PlayEffect's per-frame RGB envelope exactly as compiled (RVA 0x153C050):
 *   t += 0.032
 *   if t <= time/2: Lerp(power, 0, (t - time/2)/time) -> clamped to power
 *   else:           Lerp(0, power, (t/time)*0.5)
 * So the first half is flat `power`; the second half drops to ~0.25*power
 * and ramps linearly to ~0.5*power at the final frame. It is NOT a smooth
 * 0->power->0 triangle. Only the RGB offsets are multiplied by this value;
 * _MoveX/_LineYMove/_LineYPower are each multiplied by the full `power`.
 * `step` is zero-based; `timeSeconds` is the sampled burst duration.
 */
export function commGlitchEnvelopeAtFrame(
  step: number,
  timeSeconds: number,
  power: number,
): number {
  if (!(timeSeconds > 0) || !(power > 0) || step < 0) {
    return 0;
  }
  const frames = Math.ceil(timeSeconds / COMM_GLITCH_FRAME_STEP_SECONDS);
  if (step >= frames) {
    return 0;
  }
  const t = (step + 1) * COMM_GLITCH_FRAME_STEP_SECONDS;
  if (t <= timeSeconds * 0.5) {
    return power;
  }
  return power * (t / timeSeconds) * 0.5;
}

/** Scan stripe period implied by spacing / speed, in seconds (1/3 s). */
export const COMM_SCAN_PERIOD_SECONDS = COMM_SCAN_DEFAULTS.scanDistance
  / COMM_SCAN_DEFAULTS.scanSpeed;

/** Teal scan stripe as CSS rgba(). */
export function commScanColorCss(alphaScale = 1): string {
  const [r, g, b, a] = COMM_SCAN_DEFAULTS.scanColor;
  const byte = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 255);
  return `rgba(${byte(r)}, ${byte(g)}, ${byte(b)}, ${Math.max(0, Math.min(1, a * alphaScale))})`;
}

/**
 * Empirical stripe motion measured from the active (bright) comm portrait in
 * the native 640x360@30fps capture (frames 1404-1518):
 * - a thin teal scan stripe moves DOWN the mask at ~2.37 px/frame, i.e.
 *   ~71 px/s at 640x360, or ~227.5 native units/s;
 * - parallel stripes are spaced ~131 px at 640x360 (~419 native units), so
 *   they pass a fixed point every ~55 frames (~1.84 s) and two are usually
 *   inside the 228 px-tall mask;
 * - each stripe takes ~3.2 s to cross the full-height mask;
 * - lines are nearly horizontal with small waviness/jitter from ScanDisturb
 *   (0.0051), not a fixed oblique angle in the capture.
 */
export const COMM_SCAN_OBSERVED = {
  referenceWidth: 640,
  referenceHeight: 360,
  referenceFps: 30,
  referenceUnit: 640 / 2048,
  stripePixelsPerFrame: 2.37,
  stripeSpacingPixels: 131,
  maskHeightPixels: 228,
  stripeSpeedNative: (2.37 / (640 / 2048)) * 30,
  stripeSpacingNative: 131 / (640 / 2048),
} as const;

export const COMM_SCAN_STRIPE_SPEED_NATIVE = COMM_SCAN_OBSERVED.stripeSpeedNative;
export const COMM_SCAN_STRIPE_SPACING_NATIVE = COMM_SCAN_OBSERVED.stripeSpacingNative;
export const COMM_SCAN_STRIPE_PERIOD_SECONDS = COMM_SCAN_OBSERVED.stripeSpacingPixels
  / COMM_SCAN_OBSERVED.stripePixelsPerFrame / COMM_SCAN_OBSERVED.referenceFps;

/**
 * Y offset (native units, downward from mask top) of the first scan stripe at
 * `timeMs`. Add k * COMM_SCAN_STRIPE_SPACING_NATIVE for parallel stripes and
 * wrap modulo the mask height when drawing.
 */
export function commScanStripeOffset(timeMs: number): number {
  const spacing = COMM_SCAN_STRIPE_SPACING_NATIVE;
  const distance = (timeMs / 1000) * COMM_SCAN_STRIPE_SPEED_NATIVE;
  return ((distance % spacing) + spacing) % spacing;
}
