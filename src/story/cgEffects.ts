/**
 * Native visual effects for the burning-city CG (`storycg5.png`) and the
 * surrounding prologue (`startavg/start0.txt`, also exported as `0-4-1.txt`).
 *
 * Everything below is recovered from the installed Steam build:
 * - `resources.assets`: `UGUIPrefabs/AVG/Scratch` (GO 23281), its Image 219577,
 *   `AVGScratchController` 221262 and sprites/textures 6771/4701/6460/4962/
 *   10980 (textures 1407/981/1349/1031/2261);
 * - `AVGController.prefabParticleSpark` on `NewAVG` (GO 13910) -> GO 19327
 *   `火花粒子`, ParticleSystem 87597, renderer 87881, material 248
 *   `huohualizi`, texture 2045 `jiaopianhuohua 1`;
 * - `GameAssembly.dll` bodies of `AVGScratchController.Init` (0x1DF8D20),
 *   `ChangeSprite` (0x1DF8AF0), `SetOrder` (0x1DF8E40),
 *   `CancelAllInvokeRepeating` (0x1DF8A40) and `AVGController.InvokeSpark`
 *   (0x1A474E0) / `DestorySpark` (0x1A42A90).
 *
 * The prologue does not contain a single `<common_effect>` tag. Its dirty
 * overlay is the native `Scratch` prefab (native tag `<刮花>`) and its
 * particles are the native `Spark` prefab (native tag `<火花>`).
 *
 * This module is pure: no DOM, no assets, no extracted PNGs. The Vue
 * component draws the vector/particle recreation from these constants.
 */

import SPARK_CUES from '../data/spark-cues.json';
import EYE_OPEN_CUES from '../data/eye-open-cues.json';
import GLOBAL_FRAME_CUES from '../data/global-frame-cues.json';
import NATIVE_UI_CUES from '../data/native-ui-cues.json';
import NATIVE_CG_CUES from '../data/native-cg-cues.json';
import NATIVE_BG_SLOW_IN_DATA from '../data/native-bg-slow-in-cues.json';
import NATIVE_NARRATOR_DATA from '../data/native-narrator-cues.json';
import BOX_GONE_LAST_LINES from '../data/box-gone-last-lines.json';
import { NATIVE_SHOOT_PANEL_CUES } from './shootPanel';
import { getStoryVideoCues } from './pvCues';
import { getBossCutinLineCues } from './bossCutins';
import { getNpcNewsClearLines, getUnhandledCommonEffectCues } from './globalCommonEffectCues';
import { getDroppedGlobalSfxCues } from './sfxRuntimeCues';

export const CG_STAGE_WIDTH = 2048;
export const CG_STAGE_HEIGHT = 1152;

/* ------------------------------------------------------------------------- */
/* Scratch (`<刮花>`, AVGScratchController)                                   */
/* ------------------------------------------------------------------------- */

/** Native plate dimensions of the five white-on-transparent film particles. */
export const SCRATCH_PLATE_WIDTH = 512;
export const SCRATCH_PLATE_HEIGHT = 286;

/** Image.color on the Scratch Image: (1, 1, 1, 0.803). */
export const SCRATCH_IMAGE_ALPHA = 0.803;

/** `InvokeRepeating(ChangeSprite, delay, 0.04f)` at RVA 0x1DF8DAC. */
export const SCRATCH_INTERVAL_SECONDS = 0.04;

/**
 * One vector mark measured from a native film-dust plate:
 * `[x, y, length, width, angleDegrees, peakAlpha]` in 512x286 plate pixels.
 * The marks are vector summaries (principal axis and peak coverage) of the
 * native alpha islands, not image data. Native plate pixels are all white;
 * only alpha carries the scratch.
 */
export type ScratchMark = readonly [
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  opacity: number,
];

// Film0 / Film1 (textures 1407 and 981 are pixel-identical in this build).
const SCRATCH_MARKS_A: readonly ScratchMark[] = [
  [385.05, 55.61, 4.23, 2.05, 166, 0.282],
  [445.48, 54.99, 2.56, 1.15, -145.6, 0.133],
  [198.49, 55.5, 2.64, 0.9, -180, 0.122],
  [69.84, 63.5, 1.64, 0.9, 0, 0.161],
  [233.63, 70, 5.84, 1.79, 169.3, 0.325],
  [158.5, 78.5, 1.2, 0.9, 90, 0.102],
  [253.03, 79.03, 2.44, 0.9, 45, 0.094],
  [14.5, 86.5, 1.2, 0.9, 90, 0.118],
  [12.5, 87.5, 1.2, 0.9, 0, 0.082],
  [298.18, 91.29, 1.79, 1.2, 145.6, 0.208],
  [24.78, 106.88, 3.29, 1.65, 173.4, 0.184],
  [303.03, 125.37, 2.64, 1.71, 82.5, 0.235],
  [496.5, 135.64, 2.46, 2.04, -154.8, 0.522],
  [263.76, 143.65, 2.95, 1.98, 118.8, 0.157],
  [149.19, 145.59, 3.18, 1.46, 76.6, 0.243],
  [148.44, 151.21, 4.25, 1.55, 137.3, 0.259],
  [256.5, 153.5, 1.2, 0.9, 90, 0.094],
  [83.5, 180.5, 1.2, 0.9, 90, 0.086],
  [397.05, 181.5, 1.72, 0.9, 0, 0.102],
  [375.96, 186.12, 1.73, 1.68, -176, 0.161],
  [110.05, 197.37, 5.42, 1.82, -158.3, 0.243],
  [308.6, 205.85, 3.29, 2.31, 72.1, 0.447],
  [199.02, 219.5, 1.73, 0.9, 0, 0.102],
  [169.23, 221.16, 2.99, 1.63, -142.8, 0.247],
  [112.5, 236.5, 1.2, 0.9, 90, 0.094],
  [185.31, 263.63, 2.66, 2.29, 51.9, 0.224],
];

// Film2 (texture 1349): fewer, longer vertical/diagonal scratches.
const SCRATCH_MARKS_B: readonly ScratchMark[] = [
  [473.5, 44.5, 1.2, 0.9, 0, 0.102],
  [10.72, 66.15, 1.84, 1.19, 54.9, 0.184],
  [98.94, 72.38, 2.61, 1.69, 81.4, 0.2],
  [275.5, 75.61, 2.55, 0.9, 90, 0.165],
  [409.08, 93, 1.8, 1.64, 49.1, 0.137],
  [463.57, 113.2, 9.71, 2.13, 71.8, 0.298],
  [263.63, 126.03, 2.47, 1.73, 178.2, 0.306],
  [70.36, 146.66, 6.41, 2.11, -168.9, 0.447],
  [122.3, 148.57, 5.13, 2.28, 50.6, 0.651],
  [401.69, 153.81, 2.56, 1.5, -163.7, 0.173],
  [168.51, 187.78, 2.65, 1.65, 122.2, 0.188],
  [437.06, 247.23, 2.64, 1.53, -177.5, 0.392],
];

// Film3 (texture 1031): includes the brightest single scratch (alpha 1.0).
const SCRATCH_MARKS_C: readonly ScratchMark[] = [
  [103.07, 32.5, 1.72, 0.9, 0, 0.235],
  [295.5, 34.5, 1.2, 0.9, 90, 0.082],
  [307.15, 68.26, 4.35, 2.68, 82.9, 0.373],
  [414.18, 75.26, 2.41, 2.08, 65.5, 0.333],
  [341.5, 82.5, 1.2, 0.9, 90, 0.094],
  [348.47, 86.54, 7.93, 1.63, 54.7, 0.188],
  [64.09, 87.91, 1.75, 1.66, 136.7, 0.165],
  [115.79, 90.05, 6.27, 1.58, 73.9, 0.208],
  [259.89, 100.44, 2.63, 1.69, 88.5, 0.196],
  [193.18, 137.43, 5.6, 1.88, 163.2, 0.145],
  [469.02, 148.62, 5.61, 1.86, 164.6, 0.231],
  [127.06, 168.08, 1.72, 1.71, 165.3, 0.18],
  [283.93, 183.5, 1.72, 0.9, 180, 0.133],
  [202.5, 198.06, 1.72, 0.9, 90, 0.122],
  [421.69, 214.81, 5.3, 1.2, 137.6, 0.161],
  [143.54, 226.41, 3.53, 3.11, 49.5, 1],
  [405.97, 225.5, 1.73, 0.9, 0, 0.137],
  [446.15, 229.05, 5.04, 1.89, -176.3, 0.498],
  [77.85, 242.39, 3.18, 1.22, -135.5, 0.18],
];

// Film4 (texture 2261): broad dust dots mixed with longer strokes.
const SCRATCH_MARKS_D: readonly ScratchMark[] = [
  [124, 3.5, 1.73, 0.9, 0, 0.094],
  [55.5, 23.02, 1.73, 0.9, 90, 0.106],
  [304.04, 25.5, 1.73, 0.9, -180, 0.157],
  [306.5, 26.5, 1.2, 0.9, 90, 0.098],
  [291.5, 40.94, 1.72, 0.9, 90, 0.137],
  [155.48, 59.82, 3.84, 1.94, 69.9, 0.42],
  [44.02, 61.47, 2.3, 1.73, 94.9, 0.278],
  [304.97, 60.5, 1.73, 0.9, 0, 0.094],
  [460.51, 68.51, 3.91, 0.9, 45, 0.11],
  [465.5, 75.5, 1.2, 0.9, 0, 0.086],
  [83.23, 80.84, 1.92, 1.19, 49.3, 0.145],
  [409.01, 98.12, 3.13, 1.38, 159.7, 0.243],
  [300.5, 140.92, 1.71, 0.9, 90, 0.137],
  [333, 150.5, 1.73, 0.9, 0, 0.102],
  [146.9, 165.13, 6.74, 2.69, -174.5, 0.369],
  [153.5, 163.5, 1.2, 0.9, 90, 0.082],
  [384.45, 197.38, 4.49, 2.37, 85.3, 0.51],
  [482.5, 196.4, 2.68, 2.48, -138.8, 0.345],
  [77.99, 201.39, 2.68, 1.72, 83.4, 0.239],
  [439.5, 203.5, 1.2, 0.9, 90, 0.082],
  [96.28, 234.65, 5.17, 1.81, 158, 0.447],
  [349.22, 246.59, 4.61, 1.27, 177.7, 0.776],
];

/** Array order is the native `arrSprite` order on AVGScratchController. */
export const SCRATCH_PLATES: readonly (readonly ScratchMark[])[] = [
  SCRATCH_MARKS_A,
  SCRATCH_MARKS_A,
  SCRATCH_MARKS_B,
  SCRATCH_MARKS_C,
  SCRATCH_MARKS_D,
];

/** Native Film1 repeats Film0 byte-for-byte, so both share one PNG on disk. */
export const SCRATCH_PLATE_FILES: readonly number[] = [0, 0, 2, 3, 4];

export function scratchPlateFile(index: number): number {
  return SCRATCH_PLATE_FILES[index] ?? index;
}

/** Source facts for the Scratch prefab, useful for diagnostics/coverage tests. */
export const SCRATCH_NATIVE = Object.freeze({
  prefab: 'UGUIPrefabs/AVG/Scratch',
  prefabPathId: 23281,
  controllerPathId: 221262,
  imagePathId: 219577,
  rectTransformPathId: 149511,
  material: 'Sprite-Add',
  materialPathId: 35,
  shaderPathId: 2485,
  blend: 'SrcAlpha, One (additive)',
  imageColor: [1, 1, 1, SCRATCH_IMAGE_ALPHA] as const,
  spritePathIds: [6771, 4701, 6460, 4962, 10980] as const,
  texturePathIds: [1407, 981, 1349, 1031, 2261] as const,
  textureNames: ['Film0', 'Film1', 'Film2', 'Film3', 'Film4'] as const,
  intervalSeconds: SCRATCH_INTERVAL_SECONDS,
  startDelaySeconds: 0,
  randomPick: 'Random.Range(0, 5), reroll while equal to previous index',
  randomFlip: 'Random.Range(0, 4) -> none, vertical, horizontal, both',
  order: 'SetAsLastSibling; destroyed/cancelled when the background changes',
});

export interface ScratchFrame {
  /** Index in `SCRATCH_PLATES` (0..4). */
  plate: number;
  flipX: boolean;
  flipY: boolean;
}

/**
 * Reproduces `AVGScratchController.ChangeSprite` RVA 0x1DF8AF0:
 * 1. pick `Random.Range(0, 5)` until it differs from `previousPlate`;
 * 2. pick `Random.Range(0, 4)` for the scale flip:
 *    0 -> (1,1), 1 -> (1,-1), 2 -> (-1,1), 3 -> (-1,-1).
 * The caller supplies `random()` in [0, 1); `previousPlate` is -1 on a fresh
 * instance because the controller's serialized index defaults to 0.
 */
export function nextScratchFrame(
  previousPlate: number,
  random: () => number,
): ScratchFrame {
  const count = SCRATCH_PLATES.length;
  let index = Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
  let attempts = 0;
  while (index === previousPlate && attempts < 8) {
    index = Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
    attempts += 1;
  }
  if (index === previousPlate) {
    index = (previousPlate + 1) % count;
  }
  const orientation = Math.min(3, Math.max(0, Math.floor(random() * 4)));
  return {
    plate: index,
    flipX: orientation === 2 || orientation === 3,
    flipY: orientation === 1 || orientation === 3,
  };
}

/* ------------------------------------------------------------------------- */
/* Spark (`<火花>`, prefabParticleSpark -> GO 火花粒子)                        */
/* ------------------------------------------------------------------------- */

/**
 * RectTransform of GO 19327 `火花粒子` mapped from its native 1920×1080 AVG
 * root (anchoredPosition -1200,-800 → native -240,1340 top-left) into our
 * normalized 2048×1152 stage by 2048/1920. Tracked native embers extrapolate
 * back to births around x -240..-310, y 1300+ in this space.
 */
export const SPARK_ORIGIN = Object.freeze({
  // Birth x extrapolated from tracked native embers spans -240..-341;
  // the leftmost tracked trajectories calibrate to -344.
  x: -344,
  y: (1080 / 2 + 800) * (2048 / 1920),
});

/**
 * Effective stage pixels per local prefab unit. The RectTransform serializes
 * localScale 75, but the world-space AVG canvas maps the Spark hierarchy to
 * 100 stage units per local unit (calibrated against the native prologue
 * capture: tracked ember speeds 1.27–1.59k px/s, local startSpeed 12–14).
 */
export const SPARK_TRANSFORM_SCALE = 100;
/** Default deterministic stream with first-cycle coverage across the full stage. */
export const SPARK_DEFAULT_SEED = 1329;

/** Screen-space projections of the prefab's rotated local axes (y down). */
export const SPARK_AXIS = Object.freeze({
  x: Object.freeze({ x: 0.6245045, y: 0.7795204 }),
  y: Object.freeze({ x: -0.2216496, y: 0.1174737 }),
  z: Object.freeze({ x: 0.7489096, y: -0.6152627 }),
});

/** Native ParticleSystem 87597 and its renderer/material constants. */
export const SPARK_NATIVE = Object.freeze({
  prefabField: 'AVGController.prefabParticleSpark (0x48)',
  gameObject: '火花粒子',
  gameObjectPathId: 19327,
  particleSystemPathId: 87597,
  rendererPathId: 87881,
  rectTransformPathId: 151047,
  material: 'huohualizi',
  materialPathId: 248,
  shaderPathId: 48,
  texture: 'jiaopianhuohua 1',
  texturePathId: 2045,
  textureSize: [128, 128] as const,
  /** Extracted RGBA texture stats: peak alpha 171/255, yellow core (255,220,38). */
  textureAlphaMax: 171 / 255,
  textureCoreRgb: [255, 220, 38] as const,
  materialFloats: Object.freeze({
    _InvFade: 1,
    _UVXMoveSpeed: 0,
    _UVYMoveSpeed: 0,
    _XLength: 1,
    _YLength: 1,
    _ZTest: 0,
    _ZWrite: 0,
  }),
  tintColor: [0.5, 0.5, 0.5, 0.5] as const,
  blend: 'SrcAlpha, One (additive)',
  lengthInSec: 80,
  looping: true,
  playOnAwake: true,
  prewarm: false,
  simulationSpeed: 1,
  scalingMode: 'Hierarchy (0)',
  cullingMode: 1,
  maxNumParticles: 200,
  startLifetimeSeconds: 2,
  startSpeedRange: [12, 14] as const,
  startSizeRange: [0.5, 0.7] as const,
  startRotationRangeRadians: [0, Math.PI * 2] as const,
  startColor: [1, 1, 1, 1] as const,
  gravityModifier: 0,
  shape: Object.freeze({
    type: 'ConeVolume (8)',
    angleDegrees: 17.18,
    radius: 2.56,
    length: 4.16,
    radiusThickness: 0,
    position: [0, 0, 0] as const,
    rotation: [0, 0, 0] as const,
    scale: [1, 1, 1] as const,
  }),
  emission: Object.freeze({
    enabled: true,
    rateOverTime: 15,
    rateOverDistance: 0,
    burstTime: 0,
    burstCount: 3,
    burstCycles: 1,
    burstRepeatInterval: 0.01,
  }),
  colorOverLifetimeAlphaKeys: [
    [0, 0],
    [0.32059205004959185, 0],
    [0.485297932402533, 0.3921568691730499],
    [0.5794155794613566, 1],
    [0.6470588235294118, 1],
    [0.7235370412756542, 0.6274510025978088],
    [0.8764782177462425, 0],
    [1, 0],
  ] as const,
  velocityOverLifetime: Object.freeze({
    enabled: true,
    localSpace: true,
    xScalar: 2.37,
    xKeys: [
      [0, -0.24324321746826172, 2, 4.03330135345459],
      [0.3074115216732025, 0.996640145778656, 1.706229567527771, -2.9841694831848145],
      [0.5000216364860535, -0.35135146975517273, -0.13582855463027954, 0.2011857032775879],
      [0.7833330035209656, 0.5675676465034485, 0.1400189846754074, -0.2867632806301117],
      [1, -0.02702687866985798, -2.7442781925201416, -3.9878299236297607],
    ] as const,
    yScalar: 1,
    zScalar: 1.1692924499511719,
    speedModifier: 1,
  }),
  renderer: Object.freeze({
    renderMode: 'Stretch (1)',
    lengthScale: 1.5,
    velocityScale: 0,
    cameraVelocityScale: 0,
    maxParticleSize: 5.14,
    sortingOrder: 45,
    sortingLayerId: -104344497,
  }),
});

export type SparkLateralKey = readonly [
  time: number,
  value: number,
  inSlope: number,
  outSlope: number,
];

/** Native `VelocityModule.x` curve keys (normalised lifetime -> value). */
export const SPARK_LATERAL_KEYS: readonly SparkLateralKey[] = SPARK_NATIVE
  .velocityOverLifetime.xKeys;

/**
 * Piecewise cubic Hermite evaluation matching Unity's serialized
 * `AnimationCurve` keys (absolute time/value, per-second in/out slopes).
 */
export function sampleSparkLateralCurve(time: number): number {
  const keys = SPARK_LATERAL_KEYS;
  if (time <= keys[0][0]) {
    return keys[0][1];
  }
  const last = keys[keys.length - 1];
  if (time >= last[0]) {
    return last[1];
  }
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (time <= b[0]) {
      const dt = b[0] - a[0];
      const s = (time - a[0]) / dt;
      const s2 = s * s;
      const s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * a[1]
        + (s3 - 2 * s2 + s) * dt * a[3]
        + (-2 * s3 + 3 * s2) * b[1]
        + (s3 - s2) * dt * b[2];
    }
  }
  return last[1];
}

/** Native `ColorModule` alpha over normalised lifetime. */
export function sparkAlphaAt(progress: number): number {
  const keys = SPARK_NATIVE.colorOverLifetimeAlphaKeys;
  if (progress <= keys[0][0]) {
    return keys[0][1];
  }
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (progress <= b[0]) {
      const span = b[0] - a[0];
      if (span <= 0) {
        return b[1];
      }
      return a[1] + (b[1] - a[1]) * ((progress - a[0]) / span);
    }
  }
  return 0;
}

/**
 * Integral of the local-X velocity-over-lifetime curve from birth to
 * `progress`, already multiplied by native scalar 2.37, lifetime 2s and the
 * prefab's effective 100x stage scale. Result is in stage pixels along `SPARK_AXIS.x`.
 */
export function sparkLateralDisplacement(progress: number): number {
  const end = Math.min(1, Math.max(0, progress));
  if (end <= 0) {
    return 0;
  }
  const steps = 8;
  const h = end / steps;
  let sum = sampleSparkLateralCurve(0) + sampleSparkLateralCurve(end);
  for (let i = 1; i < steps; i += 1) {
    sum += sampleSparkLateralCurve(i * h) * (i % 2 === 0 ? 2 : 4);
  }
  const integral = (h / 3) * sum;
  return integral
    * SPARK_NATIVE.velocityOverLifetime.xScalar
    * SPARK_NATIVE.startLifetimeSeconds
    * SPARK_TRANSFORM_SCALE;
}

export interface SparkParticle {
  /** Stage pixel position (2048x1152 canvas, origin top-left, y down). */
  x: number;
  y: number;
  /** Particle diameter across the velocity in stage pixels (`startSize * 100`). */
  size: number;
  /** Same as `size`; the across-velocity quad width. */
  width: number;
  /** Stretch-billboard length along velocity (`width * lengthScale 1.5`). */
  length: number;
  /** Native MainModule Start Rotation in radians (uniform 0..2π). */
  rotation: number;
  /** Color-over-lifetime alpha in [0, 1]. */
  alpha: number;
  /** Age in seconds since this particle was emitted. */
  age: number;
  lifetime: number;
  /** Normalised lifetime in [0, 1]. */
  progress: number;
  /** Screen-space unit velocity direction used for Stretch billboards. */
  directionX: number;
  directionY: number;
  /** Emission time in seconds on the effect clock. */
  emittedAt: number;
}

interface SparkEmissionEvent {
  cycle: number;
  slot: number;
  emittedAt: number;
}

const SPARK_AXIS_ANGLE_RADIANS = (17.18 * Math.PI) / 180;

function sparkRandom(seed: number, key: number): number {
  const value = Math.sin(seed * 12.9898 + key * 78.233 + 37.719) * 43758.5453123;
  return value - Math.floor(value);
}

function sparkEmissionEvents(from: number, to: number): SparkEmissionEvent[] {
  const events: SparkEmissionEvent[] = [];
  const loop = SPARK_NATIVE.lengthInSec;
  const rate = SPARK_NATIVE.emission.rateOverTime;
  const burst = SPARK_NATIVE.emission.burstCount;
  const firstCycle = Math.floor(Math.max(0, from) / loop);
  const lastCycle = Math.floor(to / loop);
  for (let cycle = firstCycle; cycle <= lastCycle; cycle += 1) {
    const start = cycle * loop;
    for (let b = 0; b < burst; b += 1) {
      if (start >= from && start <= to) {
        events.push({ cycle, slot: b, emittedAt: start });
      }
    }
    // Rate-over-time is continuous; event k fires at (k + 1) / rate.
    const firstK = Math.max(0, Math.ceil((from - start) * rate - 1));
    for (let k = firstK; ; k += 1) {
      const emittedAt = start + (k + 1) / rate;
      if (emittedAt > start + loop || emittedAt > to + 1e-9) {
        break;
      }
      if (emittedAt >= from - 1e-9) {
        events.push({ cycle, slot: burst + k, emittedAt });
      }
    }
  }
  return events;
}

/**
 * Closed-form snapshot of the native Spark system at `ageSeconds` on the
 * effect clock (seed makes the random stream deterministic for tests and
 * reduced-motion stills). Positions are in native 2048x1152 stage pixels.
 */
export function sparkParticlesAt(ageSeconds: number, seed = SPARK_DEFAULT_SEED): SparkParticle[] {
  if (!Number.isFinite(ageSeconds) || ageSeconds < 0) {
    return [];
  }
  const lifetime = SPARK_NATIVE.startLifetimeSeconds;
  const from = Math.max(0, ageSeconds - lifetime);
  const events = sparkEmissionEvents(from, ageSeconds);
  const scale = SPARK_TRANSFORM_SCALE;
  const axis = SPARK_AXIS;
  const particles: SparkParticle[] = [];
  // Unity caps live particles at maxNumParticles; keep the newest if needed.
  const visibleEvents = events.slice(-SPARK_NATIVE.maxNumParticles);
  for (let eventIndex = 0; eventIndex < visibleEvents.length; eventIndex += 1) {
    const event = visibleEvents[eventIndex];
    const age = ageSeconds - event.emittedAt;
    if (age >= 0 && age < lifetime) {
      const key = event.cycle * 100003 + event.slot * 17;
      const r3 = sparkRandom(seed, key + 3);
      const r4 = sparkRandom(seed, key + 4);
      const r5 = sparkRandom(seed, key + 5);
      const r6 = sparkRandom(seed, key + 6);
      const r7 = sparkRandom(seed, key + 7);
      const r8 = sparkRandom(seed, key + 8);

      // Unity 2018.4 ShapeModule type 8 (ConeVolume): positions fill the cone
      // body with radius growing from the apex; start velocity is radial with
      // the cone's fixed 17.18° polar angle and the SAME azimuth as the spawn
      // point. Negative-X rim sparks launch steeply up-right (filling the left
      // side); +X rim sparks cross the shallow right side of the 16:9 stage.
      const theta = SPARK_AXIS_ANGLE_RADIANS;
      const phi = 2 * Math.PI * r7;
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);
      const dirLocalX = sinTheta * Math.cos(phi);
      const dirLocalY = sinTheta * Math.sin(phi);
      const dirLocalZ = cosTheta;
      const dirX = dirLocalX * axis.x.x + dirLocalY * axis.y.x + dirLocalZ * axis.z.x;
      const dirY = dirLocalX * axis.x.y + dirLocalY * axis.y.y + dirLocalZ * axis.z.y;
      const speed = 12 + (14 - 12) * r3;
      const size = (0.5 + (0.7 - 0.5) * r4) * scale;
      // PSR87881 Stretch billboard: width is the native startSize diameter;
      // length is lengthScale 1.5 × width along the velocity direction.
      const width = size;
      const length = width * SPARK_NATIVE.renderer.lengthScale;
      // MainModule startRotation is random 0..2π around the velocity axis.
      // Stretch fixes the long axis to velocity, so this roll is silhouette-
      // neutral in the orthographic 2D projection but retained as native data.
      const rotation = r8 * Math.PI * 2;

      // Spawn radius 2.56 grows linearly with z across the 4.16 unit length.
      const zPos = SPARK_NATIVE.shape.length * r5;
      const radius = SPARK_NATIVE.shape.radius
        * (zPos / SPARK_NATIVE.shape.length) * Math.sqrt(r6);
      const posLocalX = radius * Math.cos(phi);
      const posLocalY = radius * Math.sin(phi);
      const startX = SPARK_ORIGIN.x + (
        posLocalX * axis.x.x + posLocalY * axis.y.x + zPos * axis.z.x
      ) * scale;
      const startY = SPARK_ORIGIN.y + (
        posLocalX * axis.x.y + posLocalY * axis.y.y + zPos * axis.z.y
      ) * scale;

      const progress = age / lifetime;
      const lateral = sparkLateralDisplacement(progress);
      const x = startX + dirX * speed * scale * age + axis.x.x * lateral;
      const y = startY + dirY * speed * scale * age + axis.x.y * lateral;
      const lateralVelocity = sampleSparkLateralCurve(progress)
        * SPARK_NATIVE.velocityOverLifetime.xScalar * scale;
      const vx = dirX * speed * scale + axis.x.x * lateralVelocity;
      const vy = dirY * speed * scale + axis.x.y * lateralVelocity;
      const magnitude = Math.hypot(vx, vy) || 1;
      particles.push({
        x,
        y,
        size,
        width,
        length,
        rotation,
        alpha: sparkAlphaAt(progress),
        age,
        lifetime,
        progress,
        directionX: vx / magnitude,
        directionY: vy / magnitude,
        emittedAt: event.emittedAt,
      });
    }
  }
  return particles;
}

/** Representative still moment for reduced-motion rendering. */
export const SPARK_STATIC_AGE_SECONDS = 1.55;

/** Deterministic still frame used by reduced-motion / non-animated rendering. */
export const SPARK_STATIC_PARTICLES: readonly SparkParticle[] = Object.freeze(
  sparkParticlesAt(SPARK_STATIC_AGE_SECONDS),
);

/* ------------------------------------------------------------------------- */
/* Native AVG_niuqubw (LD/daoguang_rongjie) GrabPass ramp                    */
/* ------------------------------------------------------------------------- */

/**
 * Native billboard vertexAlpha over its 3 s lifetime: linear 0 -> 1 at 13.82%
 * -> 0 (serialized colorOverLifetime alphaKeys). Scales the GrabPass
 * displacement in step with each quad's fade.
 */
export const NIUQU_BW_HEAT_SCALE_PX = 18.624;
/** Native 0.0291 UV coefficient expressed at the 640 px reference width. */
export const NIUQU_BW_HEAT_REFERENCE_WIDTH = 640;
/** Half-amplitude encoding of `diff.rg * diff.a` around SVG neutral 0.5. */
export const NIUQU_BW_HEAT_ENCODED_SCALE_PX = NIUQU_BW_HEAT_SCALE_PX * 2;
export const NIUQU_BW_LIFETIME_SECONDS = 3;
export function niuqubwAlphaAt(effectSeconds: number): number {
  if (effectSeconds < 0 || effectSeconds >= NIUQU_BW_LIFETIME_SECONDS) return 0;
  const peak = NIUQU_BW_LIFETIME_SECONDS * 0.1382;
  if (effectSeconds <= peak) return effectSeconds / peak;
  return (NIUQU_BW_LIFETIME_SECONDS - effectSeconds)
    / (NIUQU_BW_LIFETIME_SECONDS - peak);
}

/**
 * Per-quad `feDisplacementMap` scale for the half-amplitude encoded diffuse
 * map. Each billboard uses its own vertexAlpha at `effectSeconds - delay`,
 * avoiding the shared max(alpha) envelope of a single filter. `viewportWidthPx`
 * maps the native 0.0291 UV coefficient to screen pixels; the G channel is
 * rescaled by viewportHeight/viewportWidth in the SVG filter so vertical
 * displacement matches native isotropic UV offset at any aspect ratio.
 */
export function niuqubwQuadScaleAt(
  effectSeconds: number,
  delaySeconds: number,
  viewportWidthPx: number,
): number {
  return NIUQU_BW_HEAT_ENCODED_SCALE_PX
    * (viewportWidthPx / NIUQU_BW_HEAT_REFERENCE_WIDTH)
    * niuqubwAlphaAt(effectSeconds - delaySeconds);
}

/* ------------------------------------------------------------------------- */
/* Native grunge frame (`<边框>2</边框>`, sprite CGframe 6720)                */
/* ------------------------------------------------------------------------- */

/**
 * `<边框>2</边框>` sets `BackgroundInfo.backgroundFrameNumber = 2`
 * (`AVGController.DecodeLine` RVA 0x1A3E263, field +0x14). On background load
 * `AVGBackgroundController.ChangeBackgroundImage` RVA 0x1A31FA0 indexes the
 * `DialoguePicHolder.pic` array on `AVGPicPrefabs/backgroundFrame` and assigns
 * `imageFrame.sprite = pic[2]`.
 *
 * In `resources.assets` that slot is the only non-null entry of the holder on
 * the `backgroundFrame` child (GO 21709): Sprite **6720** `CGframe`, texture
 * **1400** `CGframe`, 512x288 RGBA. RGB is 0 everywhere; alpha is the black
 * torn/grunge matte. The Image is simple/stretch, no material, colour white.
 */
export const GRUNGE_FRAME_NATIVE = Object.freeze({
  tag: '<边框>2</边框>',
  backgroundFrameNumber: 2,
  backgroundFramePrefab: 'AVGPicPrefabs/backgroundFrame.prefab',
  backgroundFrameGameObject: 'backgroundFrame',
  backgroundFrameGameObjectPathId: 21709,
  backgroundFrameRectPathId: 150218,
  backgroundFrameRectSize: [2048, 1152.757446] as const,
  imagePathId: 228039,
  dialoguePicHolderPathId: 220086,
  holderPicSlot: 2,
  spritePathId: 6720,
  spriteName: 'CGframe',
  texturePathId: 1400,
  textureName: 'CGframe',
  textureSize: [512, 288] as const,
  material: null,
  color: [1, 1, 1, 1] as const,
  blend: 'normal (opaque black RGB, alpha mask)',
  displayScale: [4, 4.00263] as const,
  cornerRadiusPixels: 48,
});

/**
 * Fitted alpha density of the native `CGframe` matte by inward depth from the
 * rounded-rectangle border (512x288 texture pixels, corner radius 48).
 * Index = depth 0..31; native alpha is zero at depth >= 32. These 32 means and
 * standard deviations are measurements of the installed texture, used to
 * regenerate the matte procedurally without shipping the native pixels.
 */
export const GRUNGE_FRAME_ALPHA_MEAN: readonly number[] = Object.freeze([
  0.886, 0.783, 0.73, 0.671, 0.6, 0.527, 0.46, 0.397,
  0.328, 0.269, 0.227, 0.179, 0.145, 0.113, 0.084, 0.063,
  0.05, 0.039, 0.028, 0.02, 0.012, 0.009, 0.006, 0.004,
  0.004, 0.003, 0.002, 0.001, 0.001, 0.001, 0, 0,
]);

export const GRUNGE_FRAME_ALPHA_SIGMA: readonly number[] = Object.freeze([
  0.106, 0.124, 0.135, 0.143, 0.155, 0.169, 0.175, 0.173,
  0.169, 0.164, 0.152, 0.132, 0.12, 0.102, 0.088, 0.075,
  0.062, 0.053, 0.042, 0.034, 0.026, 0.021, 0.017, 0.015,
  0.013, 0.011, 0.008, 0.006, 0.006, 0.003, 0.003, 0.001,
]);

/**
 * Inward distance (in texture pixels) from the rounded-rectangle border.
 * Outside/at the outer edge is <= 0; the transparent interior is > 32.
 */
export function grungeFrameDepth(
  x: number,
  y: number,
  width: number = GRUNGE_FRAME_NATIVE.textureSize[0],
  height: number = GRUNGE_FRAME_NATIVE.textureSize[1],
  radius: number = GRUNGE_FRAME_NATIVE.cornerRadiusPixels,
): number {
  const straight = Math.min(x, width - 1 - x, y, height - 1 - y);
  const inCornerX = x < radius || x > width - 1 - radius;
  const inCornerY = y < radius || y > height - 1 - radius;
  if (inCornerX && inCornerY) {
    const cx = x < radius ? radius : width - 1 - radius;
    const cy = y < radius ? radius : height - 1 - radius;
    return radius - Math.hypot(x - cx, y - cy);
  }
  return straight;
}

/** `alpha = clamp(mean(depth) + sigma(depth) * normalNoise)` in [0, 1]. */
export function grungeFrameAlphaAtDepth(
  depthPixels: number,
  noise: number,
): number {
  if (depthPixels >= GRUNGE_FRAME_ALPHA_MEAN.length) {
    return 0;
  }
  const depth = Math.min(
    GRUNGE_FRAME_ALPHA_MEAN.length - 1,
    Math.max(0, Math.round(depthPixels)),
  );
  return Math.min(
    1,
    Math.max(0, GRUNGE_FRAME_ALPHA_MEAN[depth] + GRUNGE_FRAME_ALPHA_SIGMA[depth] * noise),
  );
}

function grungeWhite(x: number, y: number, seed: number, salt: number): number {
  const hashA = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719 + salt * 3.13)
    * 43758.5453;
  const hashB = Math.sin(x * 39.3467 + y * 11.135 + seed * 83.155 + salt * 7.71)
    * 24634.6345;
  const a = (hashA - Math.floor(hashA)) * 2 - 1;
  const b = (hashB - Math.floor(hashB)) * 2 - 1;
  return (a + b) * 0.5;
}

/**
 * Procedural recreation of the native 512x288 `CGframe` alpha matte.
 * Returns alpha in [0,1], row-major. It reproduces the native rounded-rect
 * silhouette, 32px ragged falloff (about 128 stage pixels after the 4x UI
 * stretch), measured density per depth, and deterministic high-frequency
 * grain; it does not embed or decode the native PNG.
 */
export function generateGrungeFrameAlpha(
  width = GRUNGE_FRAME_NATIVE.textureSize[0],
  height = GRUNGE_FRAME_NATIVE.textureSize[1],
  seed = 1,
): Float32Array {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const scale = w / GRUNGE_FRAME_NATIVE.textureSize[0];
  const radius = GRUNGE_FRAME_NATIVE.cornerRadiusPixels * scale;
  const white = new Float32Array(w * h);
  const smoothSource = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = y * w + x;
      white[index] = grungeWhite(x, y, seed, 1);
      smoothSource[index] = grungeWhite(x, y, seed, 2);
    }
  }
  const rawNoise = new Float32Array(w * h);
  let sum = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let smooth = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const sx = x + dx;
          const sy = y + dy;
          if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
            smooth += smoothSource[sy * w + sx];
            count += 1;
          }
        }
      }
      const value = 0.62 * white[y * w + x] + 0.55 * (smooth / count);
      rawNoise[y * w + x] = value;
      sum += value;
    }
  }
  let variance = 0;
  const meanNoise = sum / (w * h);
  for (let i = 0; i < rawNoise.length; i += 1) {
    const d = rawNoise[i] - meanNoise;
    variance += d * d;
  }
  const std = Math.sqrt(variance / Math.max(1, w * h)) || 1;
  const alpha = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = y * w + x;
      const depth = grungeFrameDepth(x, y, w, h, radius) / scale;
      const noise = (rawNoise[index] - meanNoise) / std;
      alpha[index] = grungeFrameAlphaAtDepth(depth, noise);
    }
  }
  return alpha;
}

/* ------------------------------------------------------------------------- */
/* Native CG pan (`<平移>`, AVGController Translation -> 6s linear sweep)     */
/* ------------------------------------------------------------------------- */

/**
 * Bare `<平移>` in the raw prologue line 7 carries no closing `</平移>` or
 * parameters. `AVGController.WriteEffectToLineData` (RVA 0x1A4C2D0) therefore
 * leaves `AVGEffect.speed = 0`. `AVGBackgroundController.PlayEffect2` RVA
 * 0x1A353C0 calls `TranslationBackgroundPic(0)` RVA 0x1A362E0, which skips
 * overwriting the prefab's TweenPosition.duration (6.0f) when the argument is
 * zero, then plays the tween and schedules `DoTweenEffectFinish` at duration.
 *
 * `UGUIPrefabs/AVG/CG` (GO 20164, `resources.assets`):
 * - RectTransform 154160: centre anchor/pivot, sizeDelta **3540x2655**,
 *   localPosition/anchoredPosition **(745, 0, 0)**, scale 1.
 * - Image 220628: Simple, preserveAspect **false**, colour white, sprite is set
 *   at runtime to `imageBackground.sprite` (the current background CG).
 * - TweenPosition 221610: usefrom=true, from **(745,0,0)**, to **(-745,0,0)**,
 *   duration **6.0s**, delay 0, easeType **Linear (1)**.
 * It is parented under `backgroundController` (worldPositionStays=false) and
 * destroyed at the end. The stretched duplicate covers the 2048x1152 stage
 * for the full sweep: at t=0 its x spans [-1,3539]; at t=6 [-1491,2049].
 */
export const CG_PAN_NATIVE = Object.freeze({
  tag: '<平移>',
  effectType: 'Translation',
  effectTypeId: 2,
  rawSpeedParameter: 0,
  defaultDurationSeconds: 6,
  delaySeconds: 0,
  ease: 'Linear',
  prefab: 'UGUIPrefabs/AVG/CG.prefab',
  prefabGameObjectPathId: 20164,
  rectPathId: 154160,
  imagePathId: 220628,
  tweenPositionPathId: 221610,
  imageSimpleStretch: true,
  preserveAspect: false,
  width: 3540,
  height: 2655,
  fromX: 745,
  toX: -745,
  stageCenterX: 1024,
  stageCenterY: 576,
});

/**
 * Native duration for a Translation effect: zero/empty uses the prefab's 6s,
 * a nonzero authored numeric value (`<平移>N</平移>`) replaces duration with N.
 */
export function panDurationSeconds(effectSpeed = 0): number {
  return effectSpeed === 0 ? CG_PAN_NATIVE.defaultDurationSeconds : effectSpeed;
}

export function panProgressAt(
  animationSeconds: number,
  effectSpeed = 0,
): number {
  const duration = panDurationSeconds(effectSpeed);
  if (duration <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, animationSeconds / duration));
}

/** Linear TweenPosition x of the panning CG duplicate in stage pixels. */
export function panCenterXAt(
  animationSeconds: number,
  effectSpeed = 0,
): number {
  const progress = panProgressAt(animationSeconds, effectSpeed);
  return CG_PAN_NATIVE.fromX
    + (CG_PAN_NATIVE.toX - CG_PAN_NATIVE.fromX) * progress;
}

/* ------------------------------------------------------------------------- */
/* Raw script cue data                                                        */
/* ------------------------------------------------------------------------- */

interface GlobalSparkEvent {
  line: number;
  kind: 'spark-start' | 'spark-stop';
  delay: number;
  rawLine: number;
}

/** Other EN chapters with native Spark tags recovered from the installed raw scripts. */
export const GLOBAL_SPARK_CUES = SPARK_CUES as unknown as {
  schemaVersion: number;
  counts: { stories: number; starts: number; stops: number };
  stories: Record<string, GlobalSparkEvent[]>;
  ignored: { story: string; rawLine: number; kind: string; reason: string }[];
};

/**
 * True when the incoming story re-declares `<火花>` before any `<关闭火花>`.
 * Used to carry a live native `goParticleSpark` across node transitions
 * without respawning the emitter at the new file's first spark-start cue.
 */
export function storyHasActiveSparkStart(storyKey: string): boolean {
  const key = storyKey.replace(/\\/g, '/').replace(/^\/+/, '')
    .replace(/^public\/stories\//, '');
  const normalized = key.endsWith('.txt') ? key : `${key}.txt`;
  const cues = GLOBAL_SPARK_CUES.stories[normalized] ?? [];
  const firstStart = cues.findIndex((cue) => cue.kind === 'spark-start');
  const firstStop = cues.findIndex((cue) => cue.kind === 'spark-stop');
  return firstStart >= 0 && (firstStop < 0 || firstStart < firstStop);
}
/** Exact text-aligned native `<睁眼>` occurrences outside the prologue. */
export const GLOBAL_EYE_OPEN_CUES = EYE_OPEN_CUES as unknown as {
  schemaVersion: number;
  counts: { totalMapped: number; stories: number; duplicateLines: number };
  stories: Record<string, { line: number; rawLine: number; occurrence: number }[]>;
};

export type CgEffectDirectiveKind =
  | 'scratch-start'
  | 'scratch-stop'
  | 'spark-start'
  | 'spark-stop'
  | 'frame-start'
  | 'frame-stop'
  | 'pan-start';

export interface CgEffectDirective {
  kind: CgEffectDirectiveKind;
  /** Seconds from `AVGEffect.delayTime`; zero for immediate tags. */
  delaySeconds: number;
  /** Exact raw tag that produced this directive. */
  tag: string;
  /** Character offset in the decoded raw line (for ordering). */
  index: number;
}

const CG_EFFECT_TAG_PATTERN = /<刮花>|<关闭火花>|<边框>[0-9]+<\/边框>|<平移>|<火花>(?:([0-9]+(?:\.[0-9]+)?)(?:<\/火花>)?)?/g;

/**
 * Extracts native CG effect directives from one decoded raw AVG line.
 * `<火花>1.7</火花>` carries a 1.7s AVGEffect delay; bare `<火花>` uses 0s.
 * `<刮花>` starts Scratch; `<关闭火花>` stops Spark. Native DecodeLine ignores
 * authoring typos such as `<火焰销毁>` / `<火花关闭>`;
 * `<边框>2</边框>` starts the native CGframe matte and `<平移>` starts the
 * native 6s CG pan.
 */
export function parseCgEffectDirectives(rawLine: string): CgEffectDirective[] {
  const directives: CgEffectDirective[] = [];
  const pattern = new RegExp(CG_EFFECT_TAG_PATTERN.source, 'g');
  let match = pattern.exec(rawLine);
  while (match !== null) {
    const tag = match[0];
    if (tag === '<刮花>') {
      directives.push({
        kind: 'scratch-start', delaySeconds: 0, tag, index: match.index,
      });
    } else if (tag === '<关闭火花>') {
      directives.push({
        kind: 'spark-stop', delaySeconds: 0, tag, index: match.index,
      });
    } else if (tag === '<平移>') {
      directives.push({
        kind: 'pan-start', delaySeconds: 0, tag, index: match.index,
      });
    } else if (tag.startsWith('<边框>')) {
      directives.push({
        kind: tag === GRUNGE_FRAME_NATIVE.tag ? 'frame-start' : 'frame-stop',
        delaySeconds: 0,
        tag,
        index: match.index,
      });
    } else {
      directives.push({
        kind: 'spark-start',
        delaySeconds: match[1] === undefined ? 0 : Number(match[1]),
        tag,
        index: match.index,
      });
    }
    match = pattern.exec(rawLine);
  }
  return directives;
}

export interface CgEffectState {
  scratch: boolean;
  spark: boolean;
  frame: boolean;
  /** Delay supplied by the most recent `<火花>` start. */
  sparkDelaySeconds: number;
  /** Increments on each `<火花>` start so the renderer can replay the delay. */
  sparkRevision: number;
  /** Increments on each `<平移>` start so the renderer can replay the pan. */
  panRevision: number;
}

export function createCgEffectState(): CgEffectState {
  return {
    scratch: false,
    spark: false,
    frame: false,
    sparkDelaySeconds: 0,
    sparkRevision: 0,
    panRevision: 0,
  };
}

export function applyCgEffectDirective(
  state: CgEffectState,
  directive: CgEffectDirective,
): CgEffectState {
  if (directive.kind === 'scratch-start') {
    return { ...state, scratch: true };
  }
  if (directive.kind === 'scratch-stop') {
    return { ...state, scratch: false };
  }
  if (directive.kind === 'frame-start') {
    return { ...state, frame: true };
  }
  if (directive.kind === 'frame-stop') {
    return { ...state, frame: false };
  }
  if (directive.kind === 'pan-start') {
    return { ...state, panRevision: state.panRevision + 1 };
  }
  if (directive.kind === 'spark-start') {
    return {
      ...state,
      spark: true,
      sparkDelaySeconds: directive.delaySeconds,
      sparkRevision: state.sparkRevision + 1,
    };
  }
  return { ...state, spark: false, sparkDelaySeconds: 0 };
}

export function applyCgEffectDirectives(
  state: CgEffectState,
  directives: readonly CgEffectDirective[],
): CgEffectState {
  return directives.reduce(applyCgEffectDirective, state);
}

export type CgEffectCueKind = CgEffectDirectiveKind;

export interface CgEffectCue {
  id: string;
  /** Compiled reader story path relative to `public/stories`, EN mirror. */
  story: string;
  /** Raw `avgtxt` source names that carry the same script. */
  rawStories: readonly string[];
  /** 1-based raw line number, or null for an implicit background teardown. */
  rawLine: number | null;
  /** 1-based compiled `public/stories/<story>` line that carries the cue. */
  compiledLine: number;
  kind: CgEffectCueKind;
  tag: string;
  delaySeconds: number;
  /** Background URL active when the cue fires. */
  background: string;
  /** Background that causes the implicit teardown, when applicable. */
  backgroundAfter?: string;
  /** Short integration note for StoryTeller/StoryScene. */
  trigger: string;
}

/**
 * Exact effect cue map for the prologue. `startavg/start0.txt` and the raw
 * `0-4-1.txt` are the same 20-line script; compiled `public/stories/startavg/
 * start0.txt` expands its paragraphs to lines 12-100.
 *
 * `raw` indices are 1-based lines of `.scratch/gf-data-us-raw/asset/avgtxt/`.
 */
export const PROLOGUE_EFFECT_CUES: readonly CgEffectCue[] = [
  {
    id: 'prologue-spark-delayed',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 2,
    compiledLine: 20,
    kind: 'spark-start',
    tag: '<火花>1.7</火花>',
    delaySeconds: 1.7,
    background: '/images/background/掐脖子.png',
    trigger: 'When compiled line 20 ("Look at me, Tactical Doll M4A1, look at me.") becomes active, start Spark after 1.7s.',
  },
  {
    id: 'prologue-spark-delayed-stop',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 6,
    compiledLine: 40,
    kind: 'spark-stop',
    tag: '<关闭火花>',
    delaySeconds: 0,
    background: '/images/background/打海猫.png',
    trigger: 'When compiled line 40 ("Cough...cough...") becomes active, stop emitting Spark (existing particles are left to finish in the native engine).',
  },
  {
    id: 'prologue-scratch',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 7,
    compiledLine: 42,
    kind: 'scratch-start',
    tag: '<刮花>',
    delaySeconds: 0,
    background: '/images/background/storycg5.png',
    trigger: 'When the background switches to storycg5.png (compiled line 42), enable Scratch for as long as storycg5 stays on screen.',
  },
  {
    id: 'prologue-scratch-stop',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 7,
    compiledLine: 54,
    kind: 'scratch-stop',
    tag: '<background 打海猫.png>',
    delaySeconds: 0,
    background: '/images/background/storycg5.png',
    backgroundAfter: '/images/background/打海猫.png',
    trigger: 'Implicit teardown: AVGBackgroundController cancels AVGScratchController when leaving the storycg5 background (compiled line 54 switches to 打海猫.png).',
  },
  {
    id: 'prologue-spark-city',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 8,
    compiledLine: 54,
    kind: 'spark-start',
    tag: '<火花>',
    delaySeconds: 0,
    background: '/images/background/打海猫.png',
    trigger: 'When background switches to 打海猫.png / compiled line 54 (dialogue line 58), start Spark immediately for the "You just have to die..." beat.',
  },
  {
    id: 'prologue-spark-city-stop',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 11,
    compiledLine: 68,
    kind: 'spark-stop',
    tag: '<关闭火花>',
    delaySeconds: 0,
    background: '/images/background/打海猫.png',
    backgroundAfter: '/images/background/m16开枪.png',
    trigger: 'On advancing past compiled line 66 ("...!"), raw line 11 maps to compiled line 68 (:se RunStep) and staging line 70; stop Spark there, before the background changes to m16开枪.png at line 72.',
  },
  {
    id: 'prologue-grunge-frame',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 7,
    compiledLine: 42,
    kind: 'frame-start',
    tag: '<边框>2</边框>',
    delaySeconds: 0,
    background: '/images/background/storycg5.png',
    trigger: 'When storycg5.png becomes active at compiled line 42, enable the native CGframe matte (index 2); it sits over the CG, Scratch and Spark.',
  },
  {
    id: 'prologue-grunge-frame-stop',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 7,
    compiledLine: 54,
    kind: 'frame-stop',
    tag: '<background 打海猫.png>',
    delaySeconds: 0,
    background: '/images/background/storycg5.png',
    backgroundAfter: '/images/background/打海猫.png',
    trigger: 'Implicit teardown: leaving storycg5.png at compiled line 54 selects frame index 0 (null sprite), removing the CGframe matte.',
  },
  {
    id: 'prologue-cg-pan',
    story: 'startavg/start0.txt',
    rawStories: ['startavg/start0.txt', '0-4-1.txt'],
    rawLine: 7,
    compiledLine: 42,
    kind: 'pan-start',
    tag: '<平移>',
    delaySeconds: 0,
    background: '/images/background/storycg5.png',
    trigger: 'When storycg5.png becomes active at compiled line 42, play the native 6s linear pan once (3540x2655 stretched duplicate from x=745 to -745); destroyed on completion.',
  },
];

/**
 * Every raw `<刮花>` occurrence in the mirrored EN scripts, for future
 * background-scoped integration. The two prologue scripts are aliases.
 */
export const SCRATCH_RAW_OCCURRENCES: readonly {
  story: string;
  rawLines: readonly number[];
}[] = [
  { story: 'startavg/start0.txt', rawLines: [7] },
  { story: '0-4-1.txt', rawLines: [7] },
  { story: '-7-1-2end.txt', rawLines: [23, 24] },
  { story: '-32-5-2first.txt', rawLines: [111, 117] },
  { story: '-48-1-4.txt', rawLines: [55] },
  { story: '-71-a-22.txt', rawLines: [150] },
  { story: 'memoir/171_4.txt', rawLines: [96] },
];

/**
 * Native tags around the prologue CG that belong to other subsystems (not
 * implemented by CgEffectsLayer): background pan/translation, frame border and
 * the later minigame/fire/speed-line effects.
 */
export const PROLOGUE_NEIGHBOURING_TAGS = Object.freeze({
  backgroundPan: '<平移>',
  frameBorder: '<边框>2</边框>',
  laterEffects: [
    { rawLine: 11, tags: ['<快跑>'] },
    { rawLine: 12, tags: ['<开火>'] },
    { rawLine: 13, tags: ['<开火>'] },
  ],
});

type GlobalFrameData = { stories: Record<string, [number, number][]> };
const GLOBAL_FRAME_STORIES = (GLOBAL_FRAME_CUES as unknown as GlobalFrameData).stories;

/**
 * Native <打海猫2> HitSeaCat (AVGEffectType 13): AVGBackgroundController
 * instantiates prefab GO23353 under its 2048x2048 controller. The prefab
 * Image/Sprite `打海猫2` anchors stretch 0..1 with sizeDelta 0, and its
 * TweenFade fades CanvasGroup alpha 0->1 over 0.5 s OutQuad. The clone is
 * destroyed when the controller changes background.
 */
export const HIT_SEA_CAT_CUES: Readonly<Record<string, number>> = Object.freeze({
  'startavg/start0.txt': 64,
  '0-4-1.txt': 64,
  '8-1-2e.txt': 50,
});

/** Raw `<BIN_SlowIn>` cues anchored to each story's compiled `:background` line. */
export const NATIVE_BG_SLOW_IN_CUES = NATIVE_BG_SLOW_IN_DATA as unknown as {
  schemaVersion: number;
  counts: { stories: number; occurrences: number };
  cues: {
    story: string;
    rawLine: number;
    line: number;
    bin: number;
    background: string;
  }[];
};

/** Raw `<narrator>` tag: textboxless centered narration on compiled lines. */
export const NATIVE_NARRATOR_CUES = NATIVE_NARRATOR_DATA as unknown as {
  schemaVersion: number;
  counts: { stories: number; rawTagLines: number; compiledLines: number };
  stories: Record<string, number[]>;
};

/** Compiled-line frame on/off transitions for a story (from every raw `<边框>2</边框>`). */
export function getGlobalFrameEvents(storyKey: string): readonly (readonly [number, number])[] {
  let key = storyKey.replace(/\\/g, '/').replace(/^\/+/, '');
  if (key.startsWith('public/stories/')) {
    key = key.slice('public/stories/'.length);
  }
  if (!key.endsWith('.txt')) {
    key = `${key}.txt`;
  }
  return GLOBAL_FRAME_STORIES[key] ?? [];
}

/**
 * Attach the prologue's effect cues to mirrored script lines as reader tags,
 * independent of the (often renamed/fallback) background asset URLs.
 */
export function injectCgEffectTags(markdown: string, storyKey: string): string {
  // Chapter 43 retains legacy Chinese tags inside dialogue text. Native
  // binaries contain no <下雪>/<火焰销毁> parser strings, so they are inert;
  // strip them so the browser never displays literal tags. Keep line count.
  const cleaned = markdown.replace(/<\/?(?:下雪|火焰销毁)>/g, '');
  const key = storyKey.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^public\/stories\//, '');
  const normalized = key.endsWith('.txt') ? key : `${key}.txt`;
  const cues = PROLOGUE_EFFECT_CUES.filter((cue) => (
    cue.story === normalized || cue.rawStories.includes(normalized)
  ));
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  const secondarySe = PROLOGUE_SECONDARY_SE_CUES[normalized] ?? [];
  const globalSpark = GLOBAL_SPARK_CUES.stories[normalized] ?? [];
  const globalEye = GLOBAL_EYE_OPEN_CUES.stories[normalized] ?? [];
  // Stage-only after-story movies (battle_action_config) are started by
  // StoryTeller when the node ends, never on a dialogue line.
  const storyVideos = getStoryVideoCues(normalized).filter((cue) => !cue.afterStory);
  const bossCutinLines = getBossCutinLineCues(normalized);
  const commonFx = getUnhandledCommonEffectCues(normalized);
  const npcNewsClearLines = getNpcNewsClearLines(normalized);
  const nativeUi = NATIVE_UI_CUES.cues.filter((cue) => cue.story === normalized);
  const nativeShootPanel = NATIVE_SHOOT_PANEL_CUES.filter((cue) => cue.story === normalized);
  const nativeScratch = NATIVE_CG_CUES.scratch.filter((cue) => cue.story === normalized);
  const nativePan = NATIVE_CG_CUES.pan.filter((cue) => cue.story === normalized);
  const nativeBgSlowIn = NATIVE_BG_SLOW_IN_CUES.cues.filter((cue) => cue.story === normalized);
  const narratorModeLines = NATIVE_NARRATOR_CUES.stories[normalized] ?? [];
  const hitSeaCatLine = HIT_SEA_CAT_CUES[normalized];
  // Prologue/recollection clips are injected explicitly (clip:...) and queue
  // immediately; their generic avg_anim data is ignored, so no batch markers.
  const boxGoneLast = ['startavg/start0.txt', '0-4-1.txt', '8-1-2e.txt'].includes(normalized)
    ? new Set<number>()
    : new Set<number>(
      (BOX_GONE_LAST_LINES.stories as Record<string, number[]>)[normalized] ?? [],
    );
  // Prologue aliases already carry their two explicit frame directives.
  const globalFrames = ['startavg/start0.txt', '0-4-1.txt'].includes(normalized)
    ? [] : getGlobalFrameEvents(normalized);
  // Supplement same-line SE2 triggers the transpiler emitted into a single
  // :se[] slot, plus later same-line BGM tags that the single :audio[] slot
  // dropped. Prologue/recollection already have explicit layered cues.
  const droppedSfx = ['startavg/start0.txt', '0-4-1.txt', '8-1-2e.txt'].includes(normalized)
    ? [] : getDroppedGlobalSfxCues(normalized).filter((cue) => (
      (cue.kind === 'se' || cue.kind === 'bgm') && cue.compiledLine !== null
      && !cue.value.startsWith('<') && cue.value !== ''
    ));
  if (cues.length === 0 && secondarySe.length === 0 && globalSpark.length === 0
    && globalEye.length === 0 && storyVideos.length === 0 && commonFx.length === 0
    && bossCutinLines.length === 0 && npcNewsClearLines.length === 0
    && droppedSfx.length === 0 && globalFrames.length === 0 && nativeUi.length === 0
    && nativeShootPanel.length === 0
    && nativeScratch.length === 0 && nativePan.length === 0 && nativeBgSlowIn.length === 0
    && narratorModeLines.length === 0 && hitSeaCatLine === undefined
    && boxGoneLast.size === 0) {
    return cleaned;
  }
  // Strip any existing reader-injected :cg_effect[...] prefix so this pass is
  // idempotent when applied to an already-annotated script.
  const lines = cleaned.split('\n')
    .map((line) => line.replace(/^:cg_effect\[[^\]]*\]\s?/, ''));
  const byLine = new Map<number, string[]>();
  cues.forEach((cue) => {
    const directives = byLine.get(cue.compiledLine) ?? [];
    directives.push(`${cue.kind},${cue.delaySeconds}`);
    byLine.set(cue.compiledLine, directives);
  });
  globalSpark.forEach((event) => {
    const directives = byLine.get(event.line) ?? [];
    directives.push(`${event.kind},${event.delay}`);
    byLine.set(event.line, directives);
  });
  globalEye.forEach((event) => {
    const directives = byLine.get(event.line) ?? [];
    directives.push('eye-open');
    byLine.set(event.line, directives);
  });
  nativeUi.forEach((cue) => {
    const directives = byLine.get(cue.line) ?? [];
    if (cue.hideDialogue) directives.push('hide-dialogue');
    if (cue.tips) directives.push(`tips:${encodeURIComponent(cue.tips)}`);
    byLine.set(cue.line, directives);
  });
  nativeShootPanel.forEach((cue) => {
    const directives = byLine.get(cue.compiledLine) ?? [];
    directives.push(`shoot-panel:${cue.rawLine}`);
    byLine.set(cue.compiledLine, directives);
  });
  nativeScratch.forEach((cue) => {
    const start = byLine.get(cue.startLine) ?? [];
    start.push('scratch-start');
    byLine.set(cue.startLine, start);
    if (cue.stopLine !== null) {
      const stop = byLine.get(cue.stopLine) ?? [];
      stop.push('scratch-stop');
      byLine.set(cue.stopLine, stop);
    }
  });
  nativePan.forEach((cue) => {
    const directive = byLine.get(cue.line) ?? [];
    directive.push('pan-start');
    byLine.set(cue.line, directive);
  });
  nativeBgSlowIn.forEach((cue) => {
    const directive = byLine.get(cue.line) ?? [];
    if (!directive.includes('bin-slow-in')) directive.push('bin-slow-in');
    byLine.set(cue.line, directive);
  });
  narratorModeLines.forEach((line) => {
    const directive = byLine.get(line) ?? [];
    if (!directive.includes('narrator-mode')) directive.push('narrator-mode');
    byLine.set(line, directive);
  });
  if (hitSeaCatLine !== undefined) {
    const directive = byLine.get(hitSeaCatLine) ?? [];
    if (!directive.includes('hit-sea-cat')) directive.push('hit-sea-cat');
    byLine.set(hitSeaCatLine, directive);
  }
  globalFrames.forEach(([line, on]) => {
    const directives = byLine.get(line) ?? [];
    directives.push(on === 1 ? 'frame-start' : 'frame-stop');
    byLine.set(line, directives);
  });
  storyVideos.forEach((cue) => {
    const directives = byLine.get(cue.line) ?? [];
    directives.push(`video:${cue.video}:${cue.kind}:${cue.wait ? 1 : 0}`);
    byLine.set(cue.line, directives);
  });
  bossCutinLines.forEach((cue) => {
    const directives = byLine.get(cue.line) ?? [];
    directives.push(`boss-cutin:${cue.video}`);
    byLine.set(cue.line, directives);
  });
  npcNewsClearLines.forEach((line) => {
    // Native RevertMask destroys the current common-effect object before a
    // same-line <common_effect> starts; keep this directive ahead of common_fx.
    const directives = byLine.get(line) ?? [];
    directives.push('npc-news-clear');
    byLine.set(line, directives);
  });
  commonFx.forEach((cue) => {
    const directives = byLine.get(cue.firstCompiledLine) ?? [];
    directives.push(`common_fx:${cue.code}:${cue.occurrence}`);
    byLine.set(cue.firstCompiledLine, directives);
  });
  droppedSfx.forEach((cue) => {
    const line = cue.compiledLine as number;
    const directives = byLine.get(line) ?? [];
    directives.push(cue.kind === 'bgm'
      ? `sfx_drop:bgm:${encodeURIComponent(cue.value)}`
      : `sfx_drop:${encodeURIComponent(cue.value)}`);
    byLine.set(line, directives);
  });
  byLine.forEach((directives, line) => {
    const index = line - 1;
    if (index >= 0 && index < lines.length) {
      lines[index] = `:cg_effect[${directives.join(';')}] ${lines[index]}`;
    }
  });
  secondarySe.forEach(({ compiledLine, file }) => {
    const directives = byLine.get(compiledLine) ?? [];
    directives.push(`se:${file}`);
    byLine.set(compiledLine, directives);
  });
  if (normalized === 'startavg/start0.txt' || normalized === '0-4-1.txt') {
    const extra: Record<number, readonly string[]> = {
      20: ['eye-open'],
      28: ['clip:Shake:1'],
      34: ['clip:BlackScale:1'],
      40: ['clip:Shake:1'],
      46: ['clip:BlackMask2:1'],
      58: ['clip:BlackMask2:1'],
      // Native listEffect1 at box-gone: RunFast freezes and animates the
      // current backdrop; StoryTeller gates the next line until it finishes.
      70: ['clip:RunFast:1'],
      78: ['clip:BlackMask2:4', 'clip:Fire:1'],
      84: ['clip:Fire:1', 'clip:BlackPoint1:1'],
      86: ['clip:BlackPoint2:1'],
    };
    Object.entries(extra).forEach(([line, directives]) => {
      const compiledLine = Number(line);
      const existing = byLine.get(compiledLine) ?? [];
      existing.push(...directives);
      byLine.set(compiledLine, existing);
    });
  }
  const recollection: Record<number, readonly string[]> = normalized === '8-1-2e.txt'
    ? {
      30: ['clip:Shake:1'],
      34: ['clip:BlackMask2:1'],
      42: ['clip:BlackMask2:1'],
      56: ['clip:RunFast:1'],
      58: ['clip:BlackMask2:4', 'clip:Fire:1'],
      66: ['clip:BlackMask2:1'],
      80: ['clip:BlackMask2:1'],
      92: ['clip:BlackMask2:1'],
      98: ['clip:BlackMask2:1'],
      104: ['clip:BlackMask2:1'],
      108: ['clip:BlackMask2:1'],
      116: ['clip:BlackMask2:1'],
      120: ['clip:BlackMask2:1'],
      124: ['clip:BlackMask2:1'],
      142: ['clip:BlackMask2:1'],
    }
    : {};
  Object.entries(recollection).forEach(([line, directives]) => {
    const compiledLine = Number(line);
    const existing = byLine.get(compiledLine) ?? [];
    existing.push(...directives);
    byLine.set(compiledLine, existing);
  });
  // 0-4-1.txt extends the shared prologue script with a final BlackMask2
  // (raw 21) mapped to compiled line 102. The generic global avg_anim pass
  // is intentionally ignored for specialized stories, so inject it here.
  if (normalized === '0-4-1.txt') {
    const existing = byLine.get(102) ?? [];
    existing.push('clip:BlackMask2:1');
    byLine.set(102, existing);
  }
  // Every raw node that queues a dialogue-box-disappear clip/visual keeps one
  // pending batch until its FINAL displayed paragraph; mark that paragraph so
  // an earlier '+' page advance cannot fire the fade to black too early.
  boxGoneLast.forEach((line) => {
    const existing = byLine.get(line) ?? [];
    if (!existing.includes('box-gone-last')) existing.push('box-gone-last');
    byLine.set(line, existing);
  });
  byLine.forEach((directives, line) => {
    const index = line - 1;
    if (index >= 0 && index < lines.length) {
      // byLine iteration may revisit a line that already received the first
      // cg_effect prefix above; replace that prefix with the merged directive.
      lines[index] = lines[index].replace(/^:cg_effect\[[^\]]*\]\s?/, '');
      lines[index] = `:cg_effect[${directives.join(';')}] ${lines[index]}`;
    }
  });
  return lines.join('\n');
}

/**
 * Native `<SE2>` effects dropped from the mirrored compiled scripts. They play
 * alongside the already-mirrored `<SE1>` event on the same physical line.
 */
export const PROLOGUE_SECONDARY_SE_CUES: Readonly<Record<string, readonly {
  compiledLine: number;
  file: string;
}[]>> = Object.freeze({
  'startavg/start0.txt': [
    // Attach to the text/staging line processed with the :se event; custom
    // tags placed on a standalone :se line are not carried into TextLine.tags.
    { compiledLine: 28, file: 'm4a1_013a' },
    { compiledLine: 40, file: 'm4a1_013b' },
    { compiledLine: 84, file: 'TiexueDie' },
  ],
  '0-4-1.txt': [
    { compiledLine: 28, file: 'm4a1_013a' },
    { compiledLine: 40, file: 'm4a1_013b' },
    { compiledLine: 84, file: 'TiexueDie' },
  ],
  // Recollection raw5: <SE1>Rope</SE1><SE2>m4a1_013a</SE2>; the transpiler
  // emitted only SE1 on line 28. The text/staging chunk of the same raw line
  // is compiled line 30 ("Cough...").
  '8-1-2e.txt': [
    { compiledLine: 30, file: 'm4a1_013a' },
  ],
});
