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
    expect(snow.alphaKeys).toEqual([[0, 1], [0.7882, 1], [1, 0]]);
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
        [0, 7.209], [0.2557, 137.96], [0.4845, 500], [0.8798, 433.3105], [1, 131.1215],
      ]);
      expect(snow.speedKeysMax).toEqual([
        [0.0024, 4.23606], [0.2124, 12.19155], [0.3699, 30], [0.7205, 30], [1, 1.12395],
      ]);
      expect(snow.speedKeysMin).toEqual([
        [0, 6.0764], [0.1537, 40.4737], [0.3198, 77.7761], [0.6208, 76.8133], [1, 0.2686],
      ]);
      expect(snow.forceY).toEqual([-10, 10]);
      expect(snow.life).toEqual([1, 1.5]);
      expect(snow.alphaKeys).toEqual([[0, 1], [0.6235, 1], [1, 0]]);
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
        [0, 47.5515], [0.2175, 91.8525], [0.3771, 500], [0.844, 352.6205], [1, 134.0035],
      ]);
      expect(haze.speedKeysMax).toEqual([
        [0, 11.32545], [0.2745, 30], [0.5487, 30], [1, 1.12395],
      ]);
      expect(haze.speedKeysMin).toEqual([
        [0, 6.6532], [0.2721, 65.6728], [0.5492, 68.7445], [1, 0.2686],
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
    expect(overlay).toContain('function poolRate(pool: Pool, age = 0): number {');
    expect(overlay).toContain('const fraction = lengthSeconds > 0 ? Math.max(0, Math.min(1, age / lengthSeconds)) : 1;');
    expect(overlay).toContain('return Math.max(0, sampleUiCurve(rateKeys, fraction, rateMax) ?? rateMax);');
    expect(overlay).toContain('const rate = poolRate(pool, time);');
    expect(overlay).toContain('const rate = poolRate(pool, age);');
    const keys = NATIVE_FX.Snowstorm_01.particles[0].rateKeys;
    expect(keys?.[0][0]).toBe(0);
    expect(keys?.at(-1)?.[0]).toBe(1);
    expect(Math.max(...(keys ?? []).map((k) => k[1]))).toBe(500);
    expect(NATIVE_FX.CJ_rain.particles[0].rateKeys).toBeNull();
    expect(NATIVE_FX.CJ_snow.particles[0].rateKeys).toBeNull();
  });

  it('applies recovered SingleSidedEdge emission to rain while retaining area emitters', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain('// Unity Cone(4) and Circle(10) emit over a circular base/disk area.');
    expect(overlay).not.toContain("if (pool.code === 'CJ_snow') rr = 0;");
    expect(overlay).not.toContain("else if (pool.code === 'CJ_suduxian') rr = 1;");
    expect(overlay).toContain('const rr = spec.motion === 0 ? 0 : Math.sqrt(rng());');
    expect(overlay).toContain('birthX = anchorX + (rng() * 2 - 1) * spec.spawnRadius[0];\n    birthY = anchorY;');
    const rain = NATIVE_FX.CJ_rain.particles[0];
    expect(rain.spawnRadius[0] * 2048).toBeCloseTo(1100, 3);
    expect(rain.shapeAngle).toBe(25);
  });

  it('samples native curve-mode startSpeed at each snowstorm emission time', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain('function spawnTemplate(pool: Pool, emissionAge = 0): TemplateParticle {');
    expect(overlay).toContain('if (spec.speedKeysMax && spec.speedKeysMax.length > 0) {');
    expect(overlay).toContain('const maxSpeed = sampleUiCurve(spec.speedKeysMax, fraction, spec.speed[1]) ?? 0;');
    expect(overlay).toContain('? sampleUiCurve(spec.speedKeysMin, fraction, maxSpeed) ?? maxSpeed : maxSpeed;');
    expect(overlay).toContain('rawSpeed = lerp(minSpeed, maxSpeed, rng());');
    expect(overlay).toContain('if (age >= time) burstSpawn(pool, count, probability, particles, age);');
    expect(overlay).toContain('spawnTemplate(pool, age)');
    expect(NATIVE_FX.CJ_rain.particles[0].speedKeysMax).toBeNull();
    expect(NATIVE_FX.CJ_snow.particles[0].speedKeysMin).toBeNull();
    expect(NATIVE_FX.Snowstorm_01.particles[0].speed).toEqual([0, 0]);
  });

  it('orients native stretched weather billboards along velocity with native lengthScale', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain("const weatherStretch = pool.code === 'CJ_suduxian' || pool.code.startsWith('Snowstorm');");
    expect(overlay).toContain('const velocityAngle = weatherStretch && Math.hypot(dx, dy) > 1e-8');
    expect(overlay).toContain('? Math.atan2(dy, dx) : p.rotation;');
    expect(overlay).toContain('ctx.scale(weatherStretch ? spec.lengthScale : 2.4, 1);');
    expect(overlay).toContain('ctx.scale(weatherStretch ? spec.lengthScale : 2.4, 1);');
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
});
