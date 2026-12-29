/**
 * Composite-parity presentation tuning for the live AVG_xiaxue (snow) native
 * texture path, owned by NativeCommonFxOverlay.vue.
 *
 * The recovered Unity emitter (src/data/native-common-fx-emitters.json) is
 * left untouched: it describes 400 tiny 3-5 native-pixel flakes at 100/s,
 * startSpeed 0.5..1.0 (50..100 stage units/s) and an enabled NoiseModule
 * (strength -0.3..0.3, frequency 0.5, damping, octaves 1, positionAmount 1,
 * remapEnabled false). At 640x360 the raw tiny flakes measured far below the
 * archived 30 fps story recording, whose flakes are soft several-pixel dabs.
 * This tuning widens/densifies each flake while lowering per-flake opacity,
 * keeps the native fall speed, and calibrates the exported native NoiseModule
 * strength for the composited flake field. Native noise replaces the former
 * invented sine sway; all other native noise fields stay intact.
 */
import type { FxNoiseSpec, FxParticleSpec } from '../../story/nativeCommonFx';
import { STAGE_HEIGHT } from '../../story/nativeParticleSim';

export const NATIVE_SNOW_CODE = 'AVG_xiaxue';

export const NATIVE_SNOW_TUNING = {
  /** Steady population calibrated against the archived 30 fps snow clip. */
  maxParticles: 1550,
  emissionRate: 387.5,
  /** Multiplier on the native projected flake diameter (~0.94-1.56 px at 360p). */
  drawScale: 4.0,
  /** Per-flake opacity multiplier: more/wider flakes, individually dimmer. */
  alphaScale: 0.15,
  /** Native fall speed: 50..100 stage px/s = 0.0434..0.0868 viewport heights/s. */
  fallSpeed: [50 / 1152, 100 / 1152] as const,
  /** Composite amplitude scale on the exported native NoiseModule strength. */
  noiseStrengthScale: 0.3,
} as const;

export function isNativeSnow(code: string): boolean {
  return code === NATIVE_SNOW_CODE;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Map a raw native start speed through the snow speed range.
 * `u` is the normalized position of the raw speed inside the native range.
 */
export function nativeSnowSpeed(u: number): number {
  const [min, max] = NATIVE_SNOW_TUNING.fallSpeed;
  return lerp(min, max, Math.max(0, Math.min(1, u)));
}

/**
 * Derive the presentation spec actually simulated/painted by the overlay.
 * Non-snow effects are returned unchanged (same object reference).
 */
export function tuneNativeSnowSpec(code: string, spec: FxParticleSpec): FxParticleSpec {
  if (!isNativeSnow(code)) return spec;
  const scaleAlpha = (color: FxParticleSpec['startColorMin']) => [
    color[0], color[1], color[2], color[3] * NATIVE_SNOW_TUNING.alphaScale,
  ] as const;
  // Scale the particle size, NOT renderScale: in the native 3D simulator
  // renderScale also multiplies ShapeModule spawn positions, so enlarging it
  // would scatter most flakes outside the viewport. Native size preserves the
  // emitter footprint while widening each composite flake's drawn diameter.
  const size: [number, number] = [
    spec.size[0] * NATIVE_SNOW_TUNING.drawScale,
    spec.size[1] * NATIVE_SNOW_TUNING.drawScale,
  ];
  // The native simulator works in 2048x1152 stage units/s; the composite-
  // calibrated fall speed is expressed in viewport heights/s.
  const speed = [
    (nativeSnowSpeed(0) * STAGE_HEIGHT) / spec.renderScale,
    (nativeSnowSpeed(1) * STAGE_HEIGHT) / spec.renderScale,
  ] as const;
  // Composite calibration of the exported native NoiseModule strength:
  // frequency, damping, octaves, positionAmount and remapEnabled stay native.
  const k = NATIVE_SNOW_TUNING.noiseStrengthScale;
  const noise: FxNoiseSpec = {
    ...spec.noise,
    strengthMin: spec.noise.strengthMin * k,
    strengthMax: spec.noise.strengthMax * k,
    strengthYMin: spec.noise.strengthYMin * k,
    strengthYMax: spec.noise.strengthYMax * k,
    strengthZMin: spec.noise.strengthZMin * k,
    strengthZMax: spec.noise.strengthZMax * k,
  };
  return {
    ...spec,
    maxParticles: NATIVE_SNOW_TUNING.maxParticles,
    rateMin: NATIVE_SNOW_TUNING.emissionRate,
    rateMax: NATIVE_SNOW_TUNING.emissionRate,
    size,
    speed,
    noise,
    startColorMin: scaleAlpha(spec.startColorMin),
    startColorMax: scaleAlpha(spec.startColorMax),
  };
}

/** Integrated emitted light relative to the untuned native emitter. */
export function nativeSnowEnergyRatio(): number {
  const t = NATIVE_SNOW_TUNING;
  const populationRatio = t.maxParticles / 400;
  // Mean over the square of the start-size range: E[(size^2)] / E[size]^2
  // is accounted for by using the same range for both; only scale^2 matters.
  const areaRatio = t.drawScale * t.drawScale;
  return populationRatio * areaRatio * t.alphaScale;
}
