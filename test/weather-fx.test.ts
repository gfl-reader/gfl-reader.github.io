import { describe, expect, it } from 'vitest';
import { NATIVE_FX } from '../src/story/nativeCommonFx';
import {
  SNOW_PROCEDURAL,
  createRainParticles,
  createSnowParticles,
  rainAlphaAreaBudget,
} from '../src/components/viewer/weatherFx';
import {
  NATIVE_SNOW_TUNING,
  isNativeSnow,
  nativeSnowEnergyRatio,
  nativeSnowSpeed,
  tuneNativeSnowSpec,
} from '../src/components/viewer/nativeSnowFx';

describe('procedural weather tuning', () => {
  it('replaces sparse slow rain with fast, multi-scale vertical streaks', () => {
    const rain = createRainParticles();
    expect(rain).toHaveLength(880);
    expect(rain.every((p) => p.kind === 'rain')).toBe(true);
    expect(createRainParticles()).toEqual(rain);
    rain.forEach((p) => {
      // Heights per second: the old fallback topped out at 0.09 (32 px/s at 360p).
      expect(p.vy).toBeGreaterThanOrEqual(4.4);
      expect(p.vy).toBeLessThanOrEqual(6.5);
      expect(p.length).toBeGreaterThanOrEqual(0.03);
      expect(p.length).toBeLessThanOrEqual(0.30);
      expect(p.width).toBeGreaterThanOrEqual(0.65);
      expect(p.width).toBeLessThanOrEqual(1.95);
      expect(p.alpha).toBeGreaterThanOrEqual(0.04);
      expect(p.alpha).toBeLessThanOrEqual(0.255);
      expect(p.vx).toBeLessThan(0);
      expect(Number.isFinite(p.x + p.y + p.phase)).toBe(true);
    });
    // Dense fine streaks carry most of the coverage; only a small hero tier
    // is allowed to be bright enough to risk overexposure.
    expect(rain.filter((p) => p.alpha > 0.17)).toHaveLength(30);
    expect(rain.filter((p) => p.alpha <= 0.09).length).toBeGreaterThan(600);
    expect(rainAlphaAreaBudget()).toBeGreaterThan(6);
    expect(rainAlphaAreaBudget()).toBeLessThan(8.5);
  });

  it('uses a denser drifting flake field without raising per-flake contrast', () => {
    const snow = createSnowParticles();
    expect(snow).toHaveLength(SNOW_PROCEDURAL.count);
    expect(snow).toHaveLength(360);
    expect(createSnowParticles()).toEqual(snow);
    snow.forEach((p) => {
      expect(p.kind).toBe('snow');
      expect(p.vy).toBeGreaterThanOrEqual(0.055);
      expect(p.vy).toBeLessThanOrEqual(0.16);
      expect(p.size).toBeGreaterThanOrEqual(0.0015);
      expect(p.size).toBeLessThanOrEqual(0.0056);
      expect(p.alpha + p.twinkle).toBeLessThanOrEqual(0.32);
      expect(p.sway).toBeLessThanOrEqual(0.022);
    });
  });
});

describe('native AVG_xiaxue presentation tuning', () => {
  it('applies only to snow and keeps every other native emitter untouched', () => {
    expect(isNativeSnow('AVG_xiaxue')).toBe(true);
    expect(isNativeSnow('CJ_fire')).toBe(false);
    const fire = NATIVE_FX.CJ_fire.particles[0];
    expect(tuneNativeSnowSpec('CJ_fire', fire)).toBe(fire);
    const raw = NATIVE_FX.AVG_xiaxue.particles[0];
    expect(tuneNativeSnowSpec('AVG_xiaxue', raw)).not.toBe(raw);
  });

  it('widens/densifies soft flakes while preserving native source ranges', () => {
    const raw = NATIVE_FX.AVG_xiaxue.particles[0];
    const tuned = tuneNativeSnowSpec('AVG_xiaxue', raw);
    expect(raw.maxParticles).toBe(400);
    expect(raw.renderScale).toBe(100);
    expect(raw.startColorMax[3]).toBe(1);
    expect(tuned.maxParticles).toBe(NATIVE_SNOW_TUNING.maxParticles);
    expect(tuned.rateMin).toBe(NATIVE_SNOW_TUNING.emissionRate);
    expect(tuned.rateMax).toBe(NATIVE_SNOW_TUNING.emissionRate);
    expect(tuned.renderScale).toBeCloseTo(raw.renderScale * 3.8, 8);
    expect(tuned.startColorMax[3]).toBeCloseTo(0.165, 8);
    expect(tuned.startColorMin[3]).toBeCloseTo(0.165, 8);
    expect(tuned.startColorMax.slice(0, 3)).toEqual([1, 1, 1]);
    // Native lifetime, size, prewarm, texture and alpha curve are retained.
    expect(tuned.life).toBe(raw.life);
    expect(tuned.size).toBe(raw.size);
    expect(tuned.prewarm).toBe(true);
    expect(tuned.file).toBe('xuehua.png');
    expect(tuned.alphaKeys).toBe(raw.alphaKeys);
    expect(tuned.startColorMax[3]).toBeLessThan(raw.startColorMax[3]);
    expect(tuned.renderScale).toBeGreaterThan(raw.renderScale * 3);
    // Emitted light rises, but stays bounded so the matched scene luma does
    // not overexpose.
    expect(nativeSnowEnergyRatio()).toBeGreaterThan(1);
    expect(nativeSnowEnergyRatio()).toBeLessThan(8);
  });

  it('uses slower-than-native composited fall but keeps a visible drift', () => {
    expect(nativeSnowSpeed(0)).toBeCloseTo(0.006, 8);
    expect(nativeSnowSpeed(1)).toBeCloseTo(0.018, 8);
    expect(nativeSnowSpeed(0.5)).toBeCloseTo(0.012, 8);
    expect(nativeSnowSpeed(-1)).toBeCloseTo(0.006, 8);
    expect(nativeSnowSpeed(2)).toBeCloseTo(0.018, 8);
  });
});
