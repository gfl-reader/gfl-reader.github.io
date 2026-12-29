import { readFileSync } from 'node:fs';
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
import { createSimPool, noiseDisplacement, spawnParticle } from '../src/story/nativeParticleSim';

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
    expect(tuned.renderScale).toBe(raw.renderScale);
    expect(tuned.size[0]).toBeCloseTo(raw.size[0] * 4.0, 8);
    expect(tuned.size[1]).toBeCloseTo(raw.size[1] * 4.0, 8);
    expect(tuned.startColorMax[3]).toBeCloseTo(0.15, 8);
    expect(tuned.startColorMin[3]).toBeCloseTo(0.15, 8);
    expect(tuned.startColorMax.slice(0, 3)).toEqual([1, 1, 1]);
    // Native lifetime, size, prewarm, texture and alpha curve are retained.
    expect(tuned.life).toBe(raw.life);
    expect(tuned.size[0]).toBeGreaterThan(raw.size[0]);
    expect(tuned.prewarm).toBe(true);
    expect(tuned.file).toBe('xuehua.png');
    expect(tuned.alphaKeys).toBe(raw.alphaKeys);
    expect(tuned.startColorMax[3]).toBeLessThan(raw.startColorMax[3]);
    expect(tuned.size[0]).toBeGreaterThan(raw.size[0] * 3);
    // Emitted light rises, but stays bounded so the matched scene luma does
    // not overexpose.
    expect(nativeSnowEnergyRatio()).toBeGreaterThan(1);
    expect(nativeSnowEnergyRatio()).toBeLessThan(12);
  });

  it('restores the native fall speed and calibrates native NoiseModule turbulence', () => {
    const raw = NATIVE_FX.AVG_xiaxue.particles[0];
    // Native startSpeed 0.5..1.0 * renderScale 100 = 50..100 stage px/s.
    expect(nativeSnowSpeed(0)).toBeCloseTo(50 / 1152, 8);
    expect(nativeSnowSpeed(1)).toBeCloseTo(100 / 1152, 8);
    expect(nativeSnowSpeed(0.5)).toBeCloseTo(75 / 1152, 8);
    expect(nativeSnowSpeed(-1)).toBeCloseTo(50 / 1152, 8);
    expect(nativeSnowSpeed(2)).toBeCloseTo(100 / 1152, 8);
    expect(raw.noise).toMatchObject({
      enabled: true,
      strengthMin: -0.3,
      strengthMax: 0.3,
      separateAxes: false,
      frequency: 0.5,
      damping: true,
      octaves: 1,
      octaveMultiplier: 0.5,
      octaveScale: 2,
      quality: 2,
      remapEnabled: false,
      positionAmount: [1, 1],
      rotationAmount: [0, 0],
      sizeAmount: [0, 0],
    });
    const tuned = tuneNativeSnowSpec('AVG_xiaxue', raw);
    const k = NATIVE_SNOW_TUNING.noiseStrengthScale;
    expect(tuned.noise).toMatchObject({
      enabled: true,
      frequency: 0.5,
      damping: true,
      octaves: 1,
      octaveMultiplier: 0.5,
      octaveScale: 2,
      quality: 2,
      remapEnabled: false,
      positionAmount: [1, 1],
    });
    expect(tuned.noise.strengthMin).toBeCloseTo(-0.3 * k, 8);
    expect(tuned.noise.strengthMax).toBeCloseTo(0.3 * k, 8);
    expect(tuned.noise.strengthYMin).toBeCloseTo(raw.noise.strengthYMin * k, 8);
    expect(tuned.noise.strengthZMax).toBeCloseTo(raw.noise.strengthZMax * k, 8);
    const pool = createSimPool('AVG_xiaxue', raw, 17, 0, 0);
    const samples: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const base = spawnParticle('AVG_xiaxue', raw, pool.random, 0);
      [1, 2, 3, 4].forEach((age) => {
        const particle = { ...base, age };
        const rawD = noiseDisplacement(raw, particle);
        const tunedD = noiseDisplacement(tuned, particle);
        expect(tunedD[0]).toBeCloseTo(rawD[0] * k, 6);
        expect(tunedD[1]).toBeCloseTo(rawD[1] * k, 6);
        samples.push(Math.hypot(rawD[0], rawD[1]));
      });
    }
    // Exported native strength (-0.3..0.3 * renderScale 100) yields stage-unit drift.
    expect(Math.max(...samples)).toBeGreaterThan(10);
  });

  it('wires the composite snow tuning and calibrated rain fallback into the runtime', () => {
    const raw = NATIVE_FX.AVG_xiaxue.particles[0];
    const tuned = tuneNativeSnowSpec('AVG_xiaxue', raw);
    // Native stage speed (2048x1152 units/s) equals viewport-heights/s * 1152.
    expect(tuned.speed[0] * raw.renderScale).toBeCloseTo(nativeSnowSpeed(0) * 1152, 5);
    expect(tuned.speed[1] * raw.renderScale).toBeCloseTo(nativeSnowSpeed(1) * 1152, 5);
    const overlay = readFileSync(
      new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url),
      'utf8',
    );
    expect(overlay).toContain('tuneNativeSnowSpec(code, spec)');
    expect(overlay).toContain('const [ndx, ndy] = noiseDisplacement(spec, p);');
    expect(overlay).not.toContain('Math.sin(p.age * 1.3');
    expect(overlay).not.toContain('NATIVE_SNOW_TUNING.sway');
    const teller = readFileSync(
      new URL('../src/components/viewer/StoryTeller.vue', import.meta.url),
      'utf8',
    );
    expect(teller).toContain("const DEFAULT_NATIVE_FX_FALLBACKS = ['CJ_rain']");
    expect(teller).toContain('nativeFxFallbackCodes.value = [...DEFAULT_NATIVE_FX_FALLBACKS]');
  });
});
