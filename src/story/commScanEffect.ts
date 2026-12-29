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
 * `SpCommunication`/`Communication` PicEffectFinish name. Type 24 starts a
 * separate PlayVibrate coroutine (deltaTime*10 time accumulator, random .5-2 s
 * windows, per-frame random RGB offset bursts) instead of PlayEffect; it is not
 * modelled here. Every mirrored EN/CN story still uses only the raw `通讯框`
 * tag (type 8), so no shipped line reaches the type-24 branch.
 *
 * Serialized template values (raw fields of MB 220641):
 *   LineTex      -> Texture2D 844  `line`  (256x256 horizontal glitch streaks)
 *   ScanTex      -> Texture2D 2204 `line2` (128x128 two horizontal scan bands)
 *   ScanColor    = (0, 0.63758, 0.72794, 0.616)
 *   ScanDistance = 1.0
 *   ScanSpeed    = 3.0
 *   ScanDisturb  = 0.51  // assigned as ScanDisturb * 0.01 = 0.0051
 *   vibrateRange = 3.0
 *   vibrateRate  = 1.0
 *
 * Recovered `Unlit/UGUITexEffect` pixel shader (ps_4_0 DXBC, Shader path 37):
 *   scanCoord = (uv.x, uv.y * _ScanDistance + _ScanSpeed * _Time.x)
 *   scan      = _ScanTex(scanCoord) * vertexColor
 *   qD        = uv + scan.r * _ScanDisturb             // both U and V
 *   qR/G/B    = (qD + _OffsetR/G/B.xy - .5) * .zw + .5
 *   row       = floor((qD.y + R.y + G.y + B.y) * _Step)
 *   qShift.x  = qD.x + R.x + G.x + B.x ± 0.1 * _MoveX // + when row % 2 == 1
 *   split     = (_MainTex(qShift).a, 1) *
 *               (_MainTex(qR).r, _MainTex(qG).g, _MainTex(qB).b)
 *   lineUV    = (uv.x, floor((uv.y + _LineYMove) * _LineYPower * _Step)
 *                       / _Step)
 *   lineAmt   = saturate(_LineTex(lineUV).r - 0.1)
 *   result    = mix((split.rgb, split.a), _MainTex(qShift), lineAmt)
 *   result   += _ScanColor * 0.2
 *   result    = max(result, scan * _ScanColor * 1.5)
 *   result   *= vertexColor
 * The default `_AlphaTex` is white, which folds out of the split expression.
 * `_Time.x` is Unity scaled time (elapsed seconds / 20), so the template scan
 * advances 0.15 UV/s and repeats every 20/3 s. The phase is global, not reset
 * per comm. `line` uses Wrap Clamp + bilinear-mip filtering; the 128x128
 * `line2` uses Wrap Repeat + bilinear, no mips. The native pass blends with
 * SrcAlpha / OneMinusSrcAlpha, so the reader writes premultiplied canvas output.
 *
 * Every `ShowMessageEffect` starts a short randomized glitch burst through
 * `PlayEffect`: duration `Random.Range(0.4, 0.6)` s, envelope power =
 * prefab `vibrateRange` (3.0), RGB split range `Random.Range(0.004, 0.0052)`.
 * Native PlayEffect adds a fixed `0.032` s per rendered coroutine frame and
 * randomizes each frame. The shipped game has vsync disabled and no
 * Application.targetFrameRate call, so the native 13-19 frames are
 * frame-count based, not a fixed wall-clock `frames * 0.032` burst. The reader
 * presents the same frame count at a stable 60 Hz reference cadence
 * (`frames / 60` = 0.217-0.317 s) with a continuous fractional step so the
 * entrance stays smooth across display refresh rates. Ranges are unchanged:
 *   _MoveX      = Random.Range(1.4, 1.8)  * power
 *   _LineYMove  = Random.Range(-5, 5)     * power
 *   _LineYPower = Random.Range(1.0, 2.5)  * power
 *   _OffsetR/G/B= Vector4(two Random.Range(-RGBRange, +RGBRange) * envelope,
 *                         1, 1) each
 *   _Step       = Random.Range(120, 260)
 * The RGB envelope is flat at `power` for the first half, then jumps to about
 * 0.25 * power and rises linearly to about 0.5 * power at the final frame
 * (`commGlitchEnvelopeAtFrame`); only RGB offsets use it. `_MoveX`,
 * `_LineYMove` and `_LineYPower` always use full power. After the burst,
 * PlayEffect resets offsets to `(0, 0, 1, 1)`, `_MoveX` to 0, and randomizes
 * `_LineYMove` in [-5, 5], `_LineYPower` in [1, 2.5], and `_Step` in
 * [120, 259] (unpowered); the decisive reset writes follow two temporary
 * writes in the native method, so these final random values are the visible
 * idle state. The scan properties remain active throughout.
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

/**
 * Reader recreation of the native 128x128 `line2` scan atlas. The original
 * asset is not used; this is a vector reconstruction of its two opaque
 * grayscale band rows and full-alpha black field.
 */
export const COMM_SCAN_TEXTURE_RECREATION = {
  width: 128,
  height: 128,
  // Both bands are identical single bright center rows. The old second band
  // (52/156 over two rows) bilinearly peaked much dimmer than the first, so
  // the two visible scanlines had different opacity.
  rows: [
    { y: 5, gray: 214 },
    { y: 98, gray: 214 },
  ],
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
 * Native PlayEffect counts rendered coroutine frames, not wall-clock seconds.
 * The game ships with QualitySettings vSyncCount=0 and never calls
 * Application.targetFrameRate, so the reader presents the same 13-19 frame
 * burst at a stable 60 Hz reference cadence (0.217-0.317 s) instead of the old
 * 0.42-0.61 s wall-clock value (which matched only a 31.25 fps game).
 */
export const COMM_GLITCH_REFERENCE_FPS = 60;
export const COMM_GLITCH_MIN_FRAMES = Math.ceil(
  COMM_GLITCH_TIME_MIN_SECONDS / COMM_GLITCH_FRAME_STEP_SECONDS,
);
export const COMM_GLITCH_MAX_FRAMES = Math.ceil(
  COMM_GLITCH_TIME_MAX_SECONDS / COMM_GLITCH_FRAME_STEP_SECONDS,
);

/** Unity's built-in `_Time.x` is elapsed seconds divided by 20. */
export const COMM_SCAN_TIME_DIVISOR = 20;
/** Template scan coordinate advance in UV per real second (`ScanSpeed / 20`). */
export const COMM_SCAN_UV_PER_SECOND = COMM_SCAN_DEFAULTS.scanSpeed
  / COMM_SCAN_TIME_DIVISOR;
/** One full native scan-texture repeat in seconds (20/3 = 6.666...). */
export const COMM_SCAN_PERIOD_SECONDS = 1 / COMM_SCAN_UV_PER_SECOND;

export interface CommGlitchBurst {
  durationMs: number;
  /** Number of rendered coroutine frames (internal 0.032 s step each). */
  frames: number;
  /** Prefab vibrateRange, used as the envelope peak power. */
  power: number;
  /** RGB split amplitude for this burst. */
  rgbRange: number;
}

export type CommVec4 = [number, number, number, number];

export interface CommGlitchUniforms {
  offR: CommVec4;
  offG: CommVec4;
  offB: CommVec4;
  moveX: number;
  lineYMove: number;
  lineYPower: number;
  step: number;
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
 * `step` is zero-based; `timeSeconds` is the sampled burst duration. Native
 * PlayEffect advances in whole coroutine frames; fractional steps are accepted
 * for the reader's wall-clock presentation so the envelope remains smooth.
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

/**
 * One PlayEffect sample. Random order matches the native MoveNext:
 * MoveX, LineYMove, LineYPower, Rxy, Gxy, Bxy, Step. Offset vectors carry the
 * native Vector4 (x, y, 1, 1); shader `.zw` is the 1.0 scale about UV 0.5.
 * `frame` may be fractional for the reader's wall-clock burst.
 */
export function sampleCommGlitchFrame(
  burst: CommGlitchBurst,
  frame: number,
  random: () => number = Math.random,
): CommGlitchUniforms {
  const { power } = burst;
  const envelope = commGlitchEnvelopeAtFrame(frame, burst.durationMs / 1000, power);
  const moveX = (1.4 + random() * 0.4) * power;
  const lineYMove = (random() * 10 - 5) * power;
  const lineYPower = (1 + random() * 1.5) * power;
  const offset = (): CommVec4 => {
    const x = (random() * 2 - 1) * burst.rgbRange * envelope;
    const y = (random() * 2 - 1) * burst.rgbRange * envelope;
    return [x, y, 1, 1];
  };
  const offR = offset();
  const offG = offset();
  const offB = offset();
  // Unity Random.Range(int, int) has an exclusive upper bound: 120..259.
  const step = Math.min(259, Math.floor(120 + random() * 140));
  return {
    offR, offG, offB, moveX, lineYMove, lineYPower, step,
  };
}

/** Final unpowered values written when a PlayEffect burst finishes. */
export function sampleCommIdleGlitch(random: () => number = Math.random): CommGlitchUniforms {
  const lineYMove = random() * 10 - 5;
  const lineYPower = 1 + random() * 1.5;
  const step = Math.min(259, Math.floor(120 + random() * 140));
  return {
    offR: [0, 0, 1, 1],
    offG: [0, 0, 1, 1],
    offB: [0, 0, 1, 1],
    moveX: 0,
    lineYMove,
    lineYPower,
    step,
  };
}

/** Teal scan color as CSS rgba(). */
export function commScanColorCss(alphaScale = 1): string {
  const [r, g, b, a] = COMM_SCAN_DEFAULTS.scanColor;
  const byte = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 255);
  return `rgba(${byte(r)}, ${byte(g)}, ${byte(b)}, ${Math.max(0, Math.min(1, a * alphaScale))})`;
}
