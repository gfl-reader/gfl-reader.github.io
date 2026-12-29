import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NATIVE_FX, nativeFxAbovePortraits } from '../src/story/nativeCommonFx';

describe('native weather particle emitters', () => {
  it('replaces procedural rain/snow/speed-lines/snowstorms with recovered prefab emitters', () => {
    expect(NATIVE_FX.CJ_rain.particles).toHaveLength(1);
    expect(NATIVE_FX.CJ_snow.particles).toHaveLength(1);
    expect(NATIVE_FX.CJ_suduxian.particles).toHaveLength(1);
    expect(NATIVE_FX.Snowstorm_01.particles).toHaveLength(2);
    expect(NATIVE_FX.Snowstorm_02.particles).toHaveLength(2);
    expect(NATIVE_FX.Snowstorm_03.particles).toHaveLength(2);
    ['CJ_rain', 'CJ_snow', 'CJ_suduxian', 'Snowstorm_01', 'Snowstorm_02', 'Snowstorm_03']
      .forEach((code) => {
        expect(NATIVE_FX[code].layers).toHaveLength(0);
        expect(nativeFxAbovePortraits(code), code).toBe(false);
      });
  });

  it('uses the recovered Default-Particle rain emitter', () => {
    const rain = NATIVE_FX.CJ_rain.particles[0];
    expect(rain).toMatchObject({
      node: 'rainaaaaa',
      texture: 'default_particle',
      file: 'default_particle.png',
      width: 64,
      height: 64,
      renderScale: 100,
      sortingOrder: 43,
      renderMode: 0,
      maxParticles: 200,
      lengthSeconds: 5,
      loop: true,
      prewarm: false,
      rateMin: 200,
      rateMax: 200,
      motion: -1,
      shapeType: 12,
    });
    expect(rain.life[0]).toBeCloseTo(0.2, 6);
    expect(rain.life[1]).toBeCloseTo(0.4, 6);
    expect(rain.size[0]).toBeCloseTo(0.02, 6);
    expect(rain.size[1]).toBeCloseTo(0.05, 6);
    expect(rain.speed).toEqual([-100, -60]);
    expect(rain.anchor[0]).toBe(0.5);
    expect(rain.anchor[1]).toBeCloseTo(-0.1076, 4);
    expect(rain.startColorMin).toEqual([1, 1, 1, 1]);
    expect(rain.blend).toBe(0);
  });

  it('uses native falling snow and luminance speed-lines', () => {
    const snow = NATIVE_FX.CJ_snow.particles[0];
    expect(snow).toMatchObject({
      node: 'snowaaaaa',
      file: 'default_particle.png',
      renderScale: 100,
      sortingOrder: 43,
      maxParticles: 200,
      loop: true,
      prewarm: true,
      rateMax: 200,
      motion: 1,
      blend: 0,
      shapeType: 4,
    });
    expect(snow.life).toEqual([10, 20]);
    expect(snow.size[0]).toBeCloseTo(0.2, 6);
    expect(snow.size[1]).toBeCloseTo(0.6, 6);
    expect(snow.speed).toEqual([0.5, 2]);
    expect(snow.alphaKeys).toEqual([[0, 1], [0.78824, 1], [1, 0]]);
    const speed = NATIVE_FX.CJ_suduxian.particles[0];
    expect(speed).toMatchObject({
      node: 'suduxian',
      file: 'default_particle.png',
      renderScale: 100,
      sortingOrder: 43,
      maxParticles: 200,
      prewarm: true,
      renderMode: 1,
      motion: -1,
      shapeType: 10,
    });
    expect(speed.startColorMin[0]).toBeCloseTo(0.4706, 4);
    expect(speed.speed).toEqual([-15, -10]);
    expect(speed.sizeKeysMax?.length).toBeGreaterThanOrEqual(3);
    const asset = fs.readFileSync('public/common-fx/default_particle.png');
    expect([asset.readUInt32BE(16), asset.readUInt32BE(20)]).toEqual([64, 64]);
    expect(asset.length).toBe(4086);
  });

  it('recovers both layers of every snowstorm with recovered additive/source-over blends', () => {
    [NATIVE_FX.Snowstorm_01, NATIVE_FX.Snowstorm_02, NATIVE_FX.Snowstorm_03].forEach((storm) => {
      const [snow, haze] = storm.particles;
      expect(snow).toMatchObject({
        node: 'xiaoxue',
        file: 'dhsd_lz.png',
        renderScale: 100,
        sortingOrder: 44,
        renderMode: 1,
        blend: 1,
        maxParticles: 500,
        prewarm: false,
        shapeType: 8,
      });
      expect(snow.rateMax).toBe(500);
      expect(snow.rateKeys).toEqual([
        [0, 7.208996, 72.08354, 72.08354],
        [0.2557, 137.960121, 643.281817, 643.281817],
        [0.48449, 500, 0, 0],
        [0.87976, 433.310658, -360.917002, -360.917002],
        [1, 131.121665, -1788.908124, -1788.908124],
      ]);
      expect(snow.speedKeysMax).toEqual([
        [0.00239, 4.236059, 74.062858, 74.062858],
        [0.21238, 12.191536, 45.257607, 45.257607],
        [0.36992, 30, 0, 0],
        [0.72051, 30, -0.759667, -0.759667],
        [1, 1.123936, -91.079199, -91.079199],
      ]);
      expect(snow.speedKeysMin).toEqual([
        [0, 6.076372, 80.271411, 80.271411],
        [0.15367, 40.473676, 43.406844, 43.406844],
        [0.31983, 77.776051, 11.230365, 11.230365],
        [0.62083, 76.813304, -4.546029, -4.546029],
        [1, 0.268555, -214.848042, -214.848042],
      ]);
      expect(snow.forceY).toEqual([-10, 10]);
      expect(snow.life).toEqual([1, 1.5]);
      expect(snow.alphaKeys).toEqual([[0, 1], [0.62353, 1], [1, 0]]);
      expect(haze).toMatchObject({
        node: 'daxue',
        file: 'penqi_yan.png',
        renderScale: 100,
        sortingOrder: 43,
        renderMode: 0,
        blend: 0,
        maxParticles: 250,
        prewarm: false,
        shapeType: 8,
      });
      expect(haze.rateMax).toBe(500);
      expect(haze.rateKeys).toEqual([
        [0, 47.551326, 72.08354, 72.08354],
        [0.21752, 91.85233, 511.9524, 511.9524],
        [0.37709, 500, 0, 0],
        [0.84395, 352.620602, -745.088875, -745.088875],
        [1, 134.003669, -1788.908124, -1788.908124],
      ]);
      expect(haze.speedKeysMax).toEqual([
        [0, 11.325445, 102.836659, 102.836659],
        [0.27446, 30, 0, 0],
        [0.54866, 30, -0.759667, -0.759667],
        [1, 1.123936, -91.079199, -91.079199],
      ]);
      expect(haze.speedKeysMin).toEqual([
        [0, 6.653154, 303.479338, 303.479338],
        [0.2721, 65.672779, 11.230365, 11.230365],
        [0.54923, 68.744457, -4.546029, -4.546029],
        [1, 0.268555, -214.848042, -214.848042],
      ]);
      expect(haze.forceY).toEqual([-10, 10]);
      expect(haze.size[0]).toBe(10);
      expect(haze.size[1]).toBe(14);
      expect(haze.sizeKeysMax?.length).toBeGreaterThanOrEqual(2);
      expect(haze.sizeKeysMin?.length).toBeGreaterThanOrEqual(2);
    });
    expect(NATIVE_FX.Snowstorm_02.particles[0].anchor[0]).toBeCloseTo(1.0859, 4);
    expect(NATIVE_FX.Snowstorm_03.particles[0].anchor).toEqual([0.5, 0.5]);
  });

  it('evaluates native curve-mode emission over each snowstorm system lifetime', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    const sim = fs.readFileSync(new URL('../src/story/nativeParticleSim.ts', import.meta.url), 'utf8');
    expect(overlay).toContain("from '../../story/nativeParticleSim'");
    expect(overlay).toContain('const next = advancePool(pool, step, (particle) => {');
    expect(overlay).toContain('rt.pools[index] = next;');
    expect(sim).toContain('function sampleRate(spec: FxParticleSpec, simAge: number, random: () => number): number {');
    expect(sim).toContain('const fraction = spec.lengthSeconds > 0 ? clamp(simAge / spec.lengthSeconds, 0, 1) : 1;');
    expect(sim).toContain('return Math.max(0, sampleUiCurve(spec.rateKeys, fraction, spec.rateMax) ?? spec.rateMax);');
    expect(sim).toContain('const rate = sampleRate(spec, simAge, pool.random);');
    const keys = NATIVE_FX.Snowstorm_01.particles[0].rateKeys;
    expect(keys?.[0][0]).toBe(0);
    expect(keys?.at(-1)?.[0]).toBe(1);
    expect(Math.max(...(keys ?? []).map((k) => k[1]))).toBe(500);
    expect(NATIVE_FX.CJ_rain.particles[0].rateKeys).toBeNull();
    expect(NATIVE_FX.CJ_snow.particles[0].rateKeys).toBeNull();
  });

  it('applies recovered SingleSidedEdge emission to rain while retaining area emitters', () => {
    const sim = fs.readFileSync(new URL('../src/story/nativeParticleSim.ts', import.meta.url), 'utf8');
    expect(sim).toContain('// Cone: base disk in shape local XY plane; diverging from local +Z.');
    expect(sim).toContain('// SingleSidedEdge: line segment along local X, emitted along local +Y.');
    expect(sim).not.toContain("pool.code === 'CJ_snow'");
    expect(sim).not.toContain("pool.code === 'CJ_suduxian'");
    expect(sim).toContain('const rr = Math.sqrt(Math.max(0, lerp((1 - thickness) * (1 - thickness), 1, random())));');
    expect(sim).toContain('geo = [radius * (random() * 2 - 1), 0, 0];');
    const rain = NATIVE_FX.CJ_rain.particles[0];
    expect(rain.spawnRadius[0] * 2048).toBeCloseTo(1100, 3);
    expect(rain.shapeAngle).toBe(25);
  });

  it('samples native curve-mode startSpeed at each snowstorm emission time', () => {
    const sim = fs.readFileSync(new URL('../src/story/nativeParticleSim.ts', import.meta.url), 'utf8');
    expect(sim).toContain('function sampleKeysPair(');
    expect(sim).toContain('const maxVal = sampleUiCurve(maxKeys, fraction, fallbackMax) ?? fallbackMax;');
    expect(sim).toContain('return lerp(minVal, maxVal, bias);');
    expect(sim).toContain('const rawSpeed = sampleKeysPair(');
    expect(sim).toContain('spec.speedKeysMax,');
    expect(sim).toContain('spec.speedKeysMin,');
    expect(NATIVE_FX.CJ_rain.particles[0].speedKeysMax).toBeNull();
    expect(NATIVE_FX.CJ_snow.particles[0].speedKeysMin).toBeNull();
    expect(NATIVE_FX.Snowstorm_01.particles[0].speed).toEqual([100, 30]);
  });

  it('orients native stretched weather billboards along velocity with native lengthScale', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain('if (spec.renderMode === 1 && !spec.atlas) {');
    expect(overlay).toContain('const lengthFactor = Math.max(0.001, spec.lengthScale + spec.velocityScale * speedPx);');
    expect(overlay).toContain('if (speedPx > 1e-8) angle = Math.atan2(-p.vy, p.vx);');
    const speed = NATIVE_FX.CJ_suduxian.particles[0];
    expect(speed).toMatchObject({
      renderMode: 1, lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0,
    });
    expect(speed.velocityScale).toBeCloseTo(1.3, 5);
    NATIVE_FX.Snowstorm_01.particles.forEach((particle) => {
      expect(particle.lengthScale).toBe(2);
      expect(particle.maxParticleSize).toBe(2);
      expect(particle.minParticleSize).toBe(0);
    });
    expect(NATIVE_FX.Snowstorm_01.particles[0].renderMode).toBe(1);
    expect(NATIVE_FX.Snowstorm_01.particles[1].renderMode).toBe(0);
  });

  it('exports exact native NoiseModule fields for snow and every other noise-enabled emitter', () => {
    const raw = JSON.parse(
      fs.readFileSync(new URL('../src/data/native-common-fx-emitters.json', import.meta.url), 'utf8'),
    );
    const allRows = Object.values(raw.emitters).flat() as Record<string, unknown>[];
    const noiseRows = allRows.filter((row) => row.noiseEnabled === true);
    // All installed emitter rows with an enabled NoiseModule.
    expect(noiseRows.length).toBe(33);
    const snow = raw.emitters.AVG_xiaxue[0];
    expect(snow).toMatchObject({
      noiseEnabled: true,
      noiseStrengthMin: -0.3,
      noiseStrengthMax: 0.3,
      noiseStrengthYMin: 1,
      noiseStrengthYMax: 1,
      noiseStrengthZMin: 1,
      noiseStrengthZMax: 1,
      noiseSeparateAxes: false,
      noiseFrequency: 0.5,
      noiseDamping: true,
      noiseOctaves: 1,
      noiseOctaveMultiplier: 0.5,
      noiseOctaveScale: 2,
      noiseQuality: 2,
      noiseScrollSpeed: [0, 0],
      noiseRemapEnabled: false,
      noisePositionAmount: [1, 1],
      noiseRotationAmount: [0, 0],
      noiseSizeAmount: [0, 0],
    });
    // Consistent schema across all exported noise fields, including other
    // weather emitters (CJ_snow) and every noise-enabled emitter.
    noiseRows.forEach((row) => {
      expect(typeof row.noiseStrengthMin).toBe('number');
      expect(typeof row.noiseStrengthMax).toBe('number');
      expect(typeof row.noiseFrequency).toBe('number');
      expect(row.noiseRemapEnabled).toBe(false);
      expect(row.noisePositionAmount).toEqual([1, 1]);
      expect(row.noiseRotationAmount).toEqual([0, 0]);
      expect(row.noiseSizeAmount).toEqual([0, 0]);
      expect(row.noiseDamping).toBe(true);
      expect(row.noiseOctaves).toBe(1);
    });
    expect(raw.emitters.CJ_snow[0]).toMatchObject({
      noiseEnabled: true, noiseStrengthMin: -0.2, noiseStrengthMax: 0.2, noiseFrequency: 1,
    });
    expect(raw.emitters.CJ_fire[0]).toMatchObject({
      noiseEnabled: true, noiseStrengthMin: -0.2, noiseStrengthMax: 0.2, noiseFrequency: 1,
    });
    // Runtime descriptor carries the exact exported fields without guessing.
    expect(NATIVE_FX.AVG_xiaxue.particles[0].noise).toMatchObject({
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
      scrollSpeed: [0, 0],
      positionAmount: [1, 1],
      rotationAmount: [0, 0],
      sizeAmount: [0, 0],
    });
  });
});
