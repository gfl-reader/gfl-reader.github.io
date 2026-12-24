/**
 * Composite-parity presentation tuning for the live AVG_xiaxue (snow) native
 * texture path, owned by NativeCommonFxOverlay.vue.
 *
 * The recovered Unity emitter (src/data/native-common-fx-emitters.json) is
 * left untouched: it describes 400 tiny 3-5 native-pixel flakes at 100/s.
 * At 640x360 that projects to ~1.2 px opaque points, which measured far
 * below the archived 30 fps story recording (temporal std 0.366 vs 1.25,
 * active fraction std>1 0.10 vs 0.42). The recording is a downscaled,
 * compressed composite: its flakes are soft several-pixel dabs, not hard
 * single pixels. This tuning therefore widens each flake's drawn footprint
 * and population while lowering per-flake opacity, so the wider field raises
 * temporal coverage without raising ROI luma beyond the reference (+1.0 gray,
 * with canvas emission itself still only ~0.33 gray).
 */
import type { FxParticleSpec } from '../../story/nativeCommonFx';

export const NATIVE_SNOW_CODE = 'AVG_xiaxue';

export const NATIVE_SNOW_TUNING = {
  /** Steady population: emission * mean lifetime = 237.5/s * 4 s = 950. */
  maxParticles: 950,
  emissionRate: 237.5,
  /** Multiplier on the native projected flake diameter (~3.6-5.9 px at 360p). */
  drawScale: 3.8,
  /** Per-flake opacity multiplier: more/wider flakes, individually dimmer. */
  alphaScale: 0.165,
  /** Fall speed range in viewport heights per second (the old 0.058..0.125). */
  fallSpeed: [0.006, 0.018] as const,
  /** Horizontal sway amplitude in viewport heights (native 0.016). */
  sway: 0.006,
} as const;

export function isNativeSnow(code: string): boolean {
  return code === NATIVE_SNOW_CODE;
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
  return {
    ...spec,
    maxParticles: NATIVE_SNOW_TUNING.maxParticles,
    rateMin: NATIVE_SNOW_TUNING.emissionRate,
    rateMax: NATIVE_SNOW_TUNING.emissionRate,
    renderScale: spec.renderScale * NATIVE_SNOW_TUNING.drawScale,
    startColorMin: scaleAlpha(spec.startColorMin),
    startColorMax: scaleAlpha(spec.startColorMax),
  };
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

/** Integrated emitted light relative to the untuned native emitter. */
export function nativeSnowEnergyRatio(): number {
  const t = NATIVE_SNOW_TUNING;
  const populationRatio = t.maxParticles / 400;
  // Mean over the square of the start-size range: E[(size^2)] / E[size]^2
  // is accounted for by using the same range for both; only scale^2 matters.
  const areaRatio = t.drawScale * t.drawScale;
  return populationRatio * areaRatio * t.alphaScale;
}
