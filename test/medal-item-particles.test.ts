import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  NATIVE_FX, nativeFxDescriptor, sampleCurve, sampleParticleColor, sampleUiCurve,
} from '../src/story/nativeCommonFx';

describe('Medal_item native particles', () => {
  it('recovers both prefab emitters on the item showcase descriptor', () => {
    const medal = nativeFxDescriptor('Medal_item');
    expect(medal?.particles.map((p) => p.node)).toEqual(['HZ_zz', 'HZ_zz_xx']);
    const [glow, burst] = medal?.particles ?? [];
    expect(glow).toMatchObject({
      texture: 'hz_zz',
      file: 'hz_zz.png',
      width: 256,
      height: 256,
      blend: 0,
      renderScale: 75,
      maxParticles: 1,
      lengthSeconds: 5,
      loop: true,
      prewarm: false,
      life: [5, 5],
      size: [5.119999885559082, 5.119999885559082],
      speed: [0, 0],
      rateMin: 100,
      rateMax: 100,
      bursts: [],
    });
    expect(glow.anchor[0]).toBeCloseTo(0.568896, 6);
    expect(glow.anchor[1]).toBeCloseTo(0.621875, 6);
    expect(glow.startColorMax).toEqual([
      0.886274576, 0.82745105, 0.592156887, 0.572549045,
    ]);
    expect(burst).toMatchObject({
      texture: 'penqi_xx',
      file: 'penqi_xx.png',
      width: 128,
      height: 128,
      blend: 1,
      renderScale: 75,
      maxParticles: 1,
      lengthSeconds: 3.3,
      loop: false,
      life: [0.800000011920929, 0.800000011920929],
      size: [4, 4],
      speed: [0, 0],
      rateMin: 0,
      rateMax: 0,
      bursts: [[2.5, 30, 1]],
    });
    expect(burst.anchor[0]).toBeCloseTo(0.50774, 5);
    expect(burst.anchor[1]).toBeCloseTo(0.561328119, 6);
  });

  it('keeps the recovered delayed burst curves and additive spark texture', () => {
    const burst = nativeFxDescriptor('Medal_item')?.particles[1];
    expect(burst?.sizeKeysMax).toEqual([
      [0, 0.461282, 20.7077, 20.7077],
      [0.0549, 1, 1.3932, 1.3932],
      [0.4081, 0.835733, 0, 0],
      [1, 1, 0, 0],
    ]);
    expect(burst?.alphaKeys).toEqual([[0, 1], [0.4, 1], [1, 0]]);
    expect(sampleUiCurve(burst?.sizeKeysMax ?? undefined, 0)).toBeCloseTo(0.461282, 6);
    expect(sampleUiCurve(burst?.sizeKeysMax ?? undefined, 0.4081)).toBeCloseTo(0.835733, 5);
    expect(sampleCurve(burst?.alphaKeys ?? null, 0.2)).toBe(1);
    expect(sampleCurve(burst?.alphaKeys ?? null, 0.7)).toBeCloseTo(0.5, 6);
    expect(sampleCurve(burst?.alphaKeys ?? null, 1)).toBe(0);
    const warm = [1, 0.927358508, 0.636792421, 1] as const;
    const alphaKeys = burst?.alphaKeys ?? null;
    const colored = sampleParticleColor({ colorKeys: null, alphaKeys }, warm, 0.7);
    expect(colored.slice(0, 3)).toEqual(warm.slice(0, 3));
    expect(colored[3]).toBeCloseTo(0.5, 6);
    expect(fs.existsSync('public/common-fx/hz_zz.png')).toBe(true);
    expect(fs.existsSync('public/common-fx/penqi_xx.png')).toBe(true);
    expect(NATIVE_FX.Medal_item.meshes).toEqual([]);
  });

  it('feeds both emitters through the native particle canvas', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain('entry.particles.forEach((spec, index) => {');
    expect(overlay).toContain("ctx.globalCompositeOperation = spec.blend === 1 ? 'lighter' : 'source-over';");
    expect(overlay).toContain('const maxFactor = sampleUiCurve(spec.sizeKeysMax ?? undefined, lifeFraction, 1) ?? 1;');
  });
});
