import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { advancePool, createSimPool, spawnParticle } from '../src/story/nativeParticleSim';
import {
  AVG_HUI_BLEND_DISSOLVE,
  HZ_ZZ_MASK_MOVE,
  NATIVE_FX,
  NATIVE_UI_ANIMATION_CLIPS,
  atlasColumn,
  avgHuiBlendDissolvePixel,
  hzZzMaskMoveAt,
  sampleZeroTangentKeys,
  createSeededRandom,
  easeTweenProgress,
  lerp,
  nativeCoverStage,
  nativeFxDescriptor,
  nativeFxFileUrl,
  projectNativePoint,
  sampleParticleColor,
  sampleParticleRgb,
  sampleUiAnimation,
  sampleUiCurve,
} from '../src/story/nativeCommonFx';

function rawMaterial(code: string, node: string) {
  const raw = JSON.parse(readFileSync(
    new URL('../src/data/native-common-fx-emitters.json', import.meta.url),
    'utf8',
  )) as {
    emitters: Record<string, { node: string; material: { name: string; shader?: string } }[]>;
  };
  return raw.emitters[code]?.find((entry) => entry.node === node)?.material;
}

describe('native common-effect runtime descriptors', () => {
  it('uses original artwork in native sibling order, including solid flash layers', () => {
    const codes = [
      '202407_TVOff', '202406_Hit', '202410_Nele_2', '202410_Nele_1',
      '202406_Lunasia', '2024074_RPKDeath', '202407_AK12',
      '202407_Henshin', '202407_Stealth', '202410_City_1', '202410_City_2',
      '202412_UAV_a',
    ];
    let images = 0;
    let solids = 0;
    codes.forEach((code) => {
      const descriptor = nativeFxDescriptor(code);
      expect(descriptor, code).toBeDefined();
      expect(descriptor?.layers.length, code).toBeGreaterThan(0);
      descriptor?.layers.forEach((layer, index) => {
        expect(layer.z, code).toBe(index);
        if (layer.solid) {
          solids += 1;
          expect(layer.file, `${code}:${layer.node}`).toBeNull();
          expect(layer.rgb).toEqual([1, 1, 1]);
          expect(layer.clip, `${code}:${layer.node}`).toBeTruthy();
        } else {
          images += 1;
          expect(existsSync(resolve(process.cwd(), 'public/common-fx', layer.file ?? '')), `${code}:${layer.file}`).toBe(true);
          expect(layer.width).toBeGreaterThan(0);
          expect(layer.height).toBeGreaterThan(0);
        }
      });
    });
    // 49 extracted PNG placements across the 12 cut-ins; 5 solid-white animated quads.
    expect(images).toBeGreaterThanOrEqual(45);
    expect(solids).toBeGreaterThanOrEqual(5);
    expect(nativeFxDescriptor('202407_TVOff')?.layers.map((layer) => layer.node)).toEqual(['Black', 'White']);
    expect(nativeFxDescriptor('202406_Hit')?.layers.map((layer) => layer.file)).toEqual(['202406_hit.png', '202406_zhezhao.png']);
    expect(nativeFxDescriptor('202407_Henshin')?.layers.map((layer) => layer.node))
      .toEqual(['henshin_A', 'henshin_D', 'henshin_B', 'henshin_E']);
    expect(nativeFxDescriptor('202410_Nele_2')?.layers.map((layer) => [layer.node, layer.clip])).toEqual([
      ['202410_Nele_a3', null], ['202410_Nele_b', '202410_Nele_b'],
      ['202410_Nele_b2', '202410_Nele_b2'], ['202410_White', '202410_Nele_white'],
    ]);
    expect(nativeFxDescriptor('202410_City_1')?.layers.at(-1)).toMatchObject({ node: '202410_White3', solid: true });
    // Native RectTransform boxes: left/right split panels and tiny blood-drop rects.
    expect(nativeFxDescriptor('2024074_RPKDeath')?.layers.find((layer) => layer.node === 'RPKb'))
      .toMatchObject({
        boxW: 1024, boxH: 577, sx: 2, sy: 2, x: 1023,
      });
    expect(nativeFxDescriptor('2024074_RPKDeath')?.layers.find((layer) => layer.node === 'blood1'))
      .toMatchObject({ boxW: 100, boxH: 100, sx: 1.5 });
    expect(nativeFxDescriptor('202406_Hit')?.layers.find((layer) => layer.node === 'zhezhao'))
      .toMatchObject({ boxW: 2886.5146, boxH: 2048 });
  });

  it('keeps existing one-shot caps and native clip durations', () => {
    expect(nativeFxDescriptor('202407_TVOff')?.windowSeconds).toBeCloseTo(0.25, 8);
    expect(nativeFxDescriptor('202406_Hit')?.windowSeconds).toBeCloseTo(2.833333, 5);
    expect(nativeFxDescriptor('202410_Nele_2')?.windowSeconds).toBeCloseTo(2.5, 8);
    expect(nativeFxDescriptor('202406_Hit')?.canvasOrder).toBe(50);
    expect(nativeFxDescriptor('AVG_chuxian_yan')?.windowSeconds).toBe(4);
    expect(nativeFxDescriptor('202412_kx_yan')?.windowSeconds).toBe(4);
    expect(nativeFxDescriptor('CJ_zidan')?.windowSeconds).toBeCloseTo(0.3, 8);
    expect(nativeFxDescriptor('202407_TVOff')?.layers[1].durationSeconds).toBeCloseTo(0.25, 8);
    expect(NATIVE_UI_ANIMATION_CLIPS['202406_Hit'].duration).toBeCloseTo(2.833333, 5);
  });

  it('evaluates decoded native alpha and transform keyframes', () => {
    // Native black overlay fades in over its clip length.
    expect(sampleUiAnimation('AVG_BLACK', 0).alpha).toBeCloseTo(1, 6);
    expect(sampleUiAnimation('AVG_BLACK', 1.5).alpha).toBeCloseTo(0.5, 5);
    expect(sampleUiAnimation('AVG_BLACK', 3).alpha).toBeCloseTo(0, 6);
    // TV-Off collapses a real white plate: native scale keys at 60 fps samples.
    const tv0 = sampleUiAnimation('202407_TVOffanim', 0);
    expect(tv0.scaleX).toBeCloseTo(1, 6);
    expect(tv0.scaleY).toBeCloseTo(1, 6);
    const tvMid = sampleUiAnimation('202407_TVOffanim', 5 / 60);
    expect(tvMid.scaleX).toBeCloseTo(1, 5);
    expect(tvMid.scaleY).toBeCloseTo(0.14, 4);
    const tvLate = sampleUiAnimation('202407_TVOffanim', 10 / 60);
    expect(tvLate.scaleX).toBeCloseTo(0.32, 4);
    expect(tvLate.scaleY).toBeCloseTo(0.01, 4);
    const tvEnd = sampleUiAnimation('202407_TVOffanim', 0.25);
    expect(tvEnd.scaleX).toBeCloseTo(0, 5);
    expect(tvEnd.scaleY).toBeCloseTo(0, 5);
    // RPKDeath black breathing pulses: 1→0, hold, →1, hold, →0.
    const pulseTimes = [0, 1.2, 2.833, 3.333, 4.233, 6];
    const pulseValues = pulseTimes.map((t) => sampleUiAnimation('202407_blackanim', t).alpha);
    expect(pulseValues.map((v) => Number((v ?? NaN).toFixed(3)))).toEqual([1, 0, 0, 1, 1, 0]);
    // Strobe clip for RPKDeath-derived Nele_1 real flash alpha.
    expect(sampleUiAnimation('202410_Nele_white', 0.09).alpha).toBeGreaterThan(0);
    expect(sampleUiAnimation('202410_Nele_b', 0.0833).alpha).toBeCloseTo(1, 3);
    expect(sampleUiAnimation('202410_Nele_b', 0).alpha).toBeCloseTo(0, 5);
    expect(sampleUiAnimation('202410_Nele_b', 0).scaleX).toBeCloseTo(1.05, 5);
    // zhezhao sweeps from ~10.06 degrees to about -720.2 deg (equivalent -0.2 mod 360).
    const hit = sampleUiAnimation('202406_Hit', 0);
    expect(hit.eulerZ).toBeCloseTo(-709.941, 2);
    expect(hit.sizeX).toBeCloseTo(2886.5146, 2);
    expect(sampleUiAnimation('202406_Hit', 1.5).eulerZ).toBeCloseTo(-720.2, 2);
    expect(sampleUiAnimation('202406_Hit', 1.5).sizeX).toBeCloseTo(3869.2715, 2);
    // Channel not present in a clip returns null; unknown clips return all null.
    expect(sampleUiAnimation('202410_NeleBlack', 0.5).scaleX).toBeNull();
    expect(sampleUiAnimation('does-not-exist', 1)).toEqual({
      alpha: null,
      colorR: null,
      colorG: null,
      colorB: null,
      posX: null,
      posY: null,
      sizeX: null,
      sizeY: null,
      scaleX: null,
      scaleY: null,
      eulerX: null,
      eulerY: null,
      eulerZ: null,
    });
    expect(sampleUiCurve(undefined, 1, 0.25)).toBe(0.25);
    // All four ExImage m_Color channels are decoded. AVG_BLACK is tinted grey
    // (0.17647) throughout; Hit's reveal mask animates RGB and alpha together.
    expect(sampleUiAnimation('AVG_BLACK', 1.5)).toMatchObject({
      colorR: 0.176471, colorG: 0.176471, colorB: 0.176471,
    });
    const hitTint = sampleUiAnimation('202406_Hit', 1.5);
    expect(hitTint.colorR).toBeCloseTo(0.483539, 6);
    expect(hitTint.colorG).toBeCloseTo(hitTint.colorR ?? NaN, 10);
    expect(hitTint.colorB).toBeCloseTo(hitTint.colorR ?? NaN, 10);
    expect(sampleUiAnimation('202406_Hit', 0).colorR).toBeCloseTo(1, 6);
    expect(sampleUiAnimation('202406_Hit', 2.833333).colorR).toBeCloseTo(0.176471, 6);
    // Native Euler X/Y/Z are all retained. Hit has a constant 18.29° Y tilt
    // (previously omitted), zero X tilt and the animated Z sweep.
    expect(hit.eulerY).toBeCloseTo(18.290001, 5);
    expect(hit.eulerX).toBeCloseTo(0, 8);
    expect(sampleUiAnimation('AVG_spiral', 30).eulerY).toBeCloseTo(0, 8);
    expect(sampleUiAnimation('AVG_spiral', 30).eulerZ).toBeCloseTo(30 * (360 / 119.8), 2);
    // A clip without RGB bindings reports null; constant native m_Color=white
    // remains white, while decoded non-white constants are never overwritten.
    expect(sampleUiAnimation('202407_TVOffanim', 0.1).colorR).toBeNull();
  });

  it('offers extracted particle textures, native atlas tiles and scaling metadata', () => {
    const codes = [
      'AVG_chuxian_yan', 'AVG_xiaxue', 'CJ_WC_piaofu', 'AVG_qipao',
      'changjing_huafen', 'CJ_fire', '202412_kx_yan', 'CJ_piaodai',
      'CJX_xm_yan', 'AVG_yinghua', 'AVG_yinghua_bai', 'CJ_zidan', 'AVG_zhayan',
    ];
    codes.forEach((code) => {
      const d = nativeFxDescriptor(code);
      expect(d?.particles.length, code).toBeGreaterThan(0);
      d?.particles.forEach((p) => {
        expect(existsSync(resolve(process.cwd(), 'public/common-fx', p.file)), `${code}:${p.file}`).toBe(true);
        expect(p.maxParticles).toBeGreaterThan(0);
        expect(p.life[0]).toBeLessThanOrEqual(p.life[1]);
        expect(p.size[0]).toBeLessThanOrEqual(p.size[1]);
        expect(p.speed[0]).toBeLessThanOrEqual(p.speed[1]);
        expect(p.renderScale).toBeGreaterThan(0);
      });
    });
    expect(nativeFxDescriptor('AVG_qipao')?.particles).toHaveLength(6);
    expect(nativeFxDescriptor('AVG_qipao')?.particles[0].atlas).toMatchObject({ tilesX: 4, tilesY: 4, randomRow: true });
    expect(nativeFxDescriptor('AVG_qipao')?.particles[0].anchor[1]).toBeGreaterThan(1);
    expect(nativeFxDescriptor('AVG_qipao')?.particles[0].renderScale).toBe(100);
    expect(nativeFxDescriptor('CJ_fire')?.particles.map((p) => p.file)).toEqual([
      'juyuan_huo01.png', 'juyuan_huo02.png', 'juyuan_huo02.png',
    ]);
    expect(nativeFxDescriptor('CJ_fire')?.particles.every((p) => p.atlas?.tilesX === 8 && p.atlas.tilesY === 8)).toBe(true);
    expect(nativeFxDescriptor('202412_kx_yan')?.particles.map((p) => p.file)).toEqual([
      'sbt_yan.png', 'sbt_yan.png', 'qms_lz.png', 'qms_lz.png', 'qms_lz.png', 'juyuan_huo02.png',
    ]);
    expect(nativeFxDescriptor('202412_kx_yan')?.particles[0].renderScale).toBe(2.5);
    expect(nativeFxDescriptor('202412_kx_yan')?.particles[0].anchor[1]).toBeGreaterThan(1);
    expect(nativeFxDescriptor('CJ_piaodai')?.particles[0].atlas).toMatchObject({ tilesX: 4, tilesY: 4, cycles: 3 });
    expect(nativeFxDescriptor('AVG_chuxian_yan')?.particles[0].renderScale).toBe(100);
    expect(nativeFxDescriptor('AVG_chuxian_yan')?.particles[0].alphaKeys).toEqual([
      [0, 0], [0.13823, 1], [0.69412, 1], [1, 0],
    ]);
    expect(nativeFxDescriptor('CJX_xm_yan')?.particles[1].renderScale).toBe(1);

    // Native Start Color random ranges, RGB-over-lifetime and alpha gradients.
    const fire = nativeFxDescriptor('CJ_fire')?.particles ?? [];
    const [hy01, hy02, hx] = fire;
    expect(hy01.startColorMin).toEqual([0.9853, 0.5866, 0.1594, 0.1961]);
    expect(hy01.startColorMax).toEqual([1, 0.8483, 0, 0.1961]);
    expect(hy01.colorKeys).toEqual([[0, 1, 1, 1], [1, 1, 1, 1]]);
    expect(hy01.alphaKeys).toEqual([[0, 0], [0.11765, 1], [0.87353, 0.403922], [1, 0]]);
    expect(hy01.atlas).toMatchObject({
      tilesX: 8, tilesY: 8, flipU: 0.5, flipV: 0,
    });
    expect(hy01.atlas?.frameKeys).toHaveLength(2);
    expect(hy01.rotationVelocity).toEqual([0, 0]);
    expect(hy02.startColorMin).toEqual([0.6397, 0.0094, 0.0094, 0.1176]);
    expect(hy02.startColorMax).toEqual([1, 0.3281, 0.0809, 0.1176]);
    expect(hy02.alphaKeys).toBeNull();
    expect(hy02.rotationVelocity?.[0] ?? 0).toBeLessThan(0);
    expect(hy02.rotationVelocity?.[1] ?? 0).toBeCloseTo(0.523599, 5);
    expect(hx.rotationVelocity).toEqual([0, 0]);
    expect(hx.alphaKeys?.map((key) => key[1])).toEqual([1, 0.588235, 1, 0.588235, 1]);
    expect(hx.blend).toBe(1);
    // Native size curves keep their tangent slopes; fire's linear shrink is
    // exactly represented by native keys/slopes.
    expect(hy01.sizeKeysMax?.[0]).toHaveLength(4);
    expect(sampleUiCurve(hy01.sizeKeysMax ?? undefined, 0.25, 1)).toBeCloseTo(0.75, 3);
    expect(sampleUiCurve(hy01.sizeKeysMax ?? undefined, 0.5, 1)).toBeCloseTo(0.5, 3);

    // Native RotationModule rates (rad/s), not per-file guesses.
    expect(nativeFxDescriptor('AVG_qipao')?.particles[0].rotationVelocity)
      .toEqual([-2.094395, 2.094395]);
    expect(nativeFxDescriptor('AVG_qipao')?.particles[1].rotationVelocity).toEqual([0, 0]);
    expect(nativeFxDescriptor('changjing_huafen')?.particles[0].rotationVelocity?.[0] ?? 0)
      .toBeCloseTo(0.523599, 5);
    expect(nativeFxDescriptor('changjing_huafen')?.particles[0].gravity).toBe(0);
    expect(nativeFxDescriptor('AVG_xiaxue')?.particles[0].prewarm).toBe(true);
    expect(nativeFxDescriptor('CJ_fire')?.particles.every((particle) => !particle.prewarm)).toBe(true);
    expect(nativeFxDescriptor('AVG_qipao')?.particles.map((particle) => particle.prewarm))
      .toEqual([true, false, false, false, false, false]);
    expect(nativeFxDescriptor('AVG_qipao')?.particles[1]).toMatchObject({ rateMin: 4, rateMax: 7 });

    // kx lizi04: Start Color red × native RGB-over-lifetime (pinkish → black),
    // actual constant +0.7854 rad/s rotation, original pulsing alpha keys.
    const embers = nativeFxDescriptor('202412_kx_yan')?.particles[5];
    expect(embers?.colorKeys).toEqual([[0, 1, 0.485849, 0.485849], [0.67059, 0, 0, 0]]);
    expect(embers?.rotationVelocity).toEqual([0.785398, 0.785398]);
    expect(embers?.startColorMin).toEqual([1, 0, 0, 1]);
    expect(embers?.blend).toBe(1);
    // Material classification: recovered additive shaders vs zidan's native
    // Particles/Alpha Blended source-over material; no synthetic RGB gain.
    expect(embers?.blend).toBe(1);
    const zidan = nativeFxDescriptor('CJ_zidan')?.particles[0];
    expect(zidan).toMatchObject({ blend: 0, startColorMin: [1, 1, 1, 1], alphaKeys: null });
    const raw = JSON.parse(readFileSync(new URL('../src/data/native-common-fx-emitters.json', import.meta.url), 'utf8')) as { emitters: Record<string, { node: string; material: { name: string; shader?: string } }[]> };
    expect(raw.emitters.CJ_fire.find((entry) => entry.node === 'juyuan_hy02')?.material)
      .toMatchObject({ name: 'juyuan_huo02', shader: 'Legacy Shaders/Particles/Additive' });
    expect(raw.emitters.CJ_zidan.find((entry) => entry.node === 'zidan')?.material)
      .toMatchObject({ name: 'CJ_zidan', shader: 'Particles/Alpha Blended' });
  });

  it('samples native particle colour gradients, alpha hold and UV curves', () => {
    const fire = nativeFxDescriptor('CJ_fire')?.particles[0];
    if (!fire) throw new Error('missing fire');
    const start: [number, number, number, number] = [1, 0.7, 0.1, 0.8];
    expect(sampleParticleRgb(null, 0.4)).toEqual([1, 1, 1]);
    expect(sampleParticleColor(fire, start, 0)).toEqual([1, 0.7, 0.1, 0]);
    expect(sampleParticleColor(fire, start, 0.5)[3]).toBeGreaterThan(0.4);
    expect(sampleParticleColor(fire, start, 1)[3]).toBe(0);
    // lizi04's native RGB gradient is linear in colour keys, reaching black at
    // 0.6706; alpha is taken only from its separate native alpha gradient.
    const embers = nativeFxDescriptor('202412_kx_yan')?.particles[5];
    if (!embers) throw new Error('missing embers');
    const white: [number, number, number, number] = [1, 1, 1, 1];
    expect(sampleParticleColor(embers, white, 0)).toEqual([1, 0.485849, 0.485849, 0]);
    const mid = sampleParticleColor(embers, white, 0.3353);
    expect(mid[0]).toBeCloseTo(0.5, 3);
    expect(mid[1]).toBeCloseTo(0.2429245, 3);
    expect(mid[3]).toBeCloseTo(1, 5);
    const emberEnd = sampleParticleColor(embers, white, 0.8706);
    expect(emberEnd.slice(0, 3)).toEqual([0, 0, 0]);
    expect(emberEnd[3]).toBeGreaterThan(0.9999);
    // No alpha-over-lifetime module means hold Start Color alpha (zidan);
    // the previous 12%-of-life global fade was not a native curve.
    const zidan = nativeFxDescriptor('CJ_zidan')?.particles[0];
    if (!zidan) throw new Error('missing bullet flash');
    expect(sampleParticleColor(zidan, [1, 1, 1, 1], 0.99)).toEqual([1, 1, 1, 1]);
    expect(sampleParticleColor(zidan, [0.5, 0.25, 0.75, 0.4], 0.5))
      .toEqual([0.5, 0.25, 0.75, 0.4]);

    // WholeSheet UV: native animation curve progress × cycles/columns, not a
    // linear lifetime slice. Native Hermite tangents are evaluated for fire's
    // linear curve (native 0.9999 range puts half life just below column 4)
    // and the blink timing of zhayan.
    const fireAtlas = fire.atlas;
    const ribbonAtlas = nativeFxDescriptor('CJ_piaodai')?.particles[0].atlas;
    const blinkAtlas = nativeFxDescriptor('AVG_zhayan')?.particles[0].atlas;
    if (!fireAtlas || !ribbonAtlas || !blinkAtlas) throw new Error('missing atlas');
    expect([0, 0.25, 0.5, 0.99].map((t) => atlasColumn(fireAtlas, t))).toEqual([0, 1, 3, 7]);
    expect([0, 0.25, 0.5, 0.99].map((t) => atlasColumn(ribbonAtlas, t)))
      .toEqual([0, 3, 2, 3]);
    expect(blinkAtlas.frameKeys).toHaveLength(6);
    expect(atlasColumn(blinkAtlas, 0)).toBe(0);
    expect(atlasColumn(blinkAtlas, 0.2)).toBeGreaterThan(0);
    expect(atlasColumn(blinkAtlas, 0.2)).not.toBe(atlasColumn(blinkAtlas, 0.999999));
    expect(blinkAtlas.randomRow).toBe(true);
  });

  it('wires native overlay with fallback routing in StoryTeller', () => {
    const story = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    const overlay = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(story).toContain("import NativeCommonFxOverlay from './NativeCommonFxOverlay.vue'");
    expect(story).toContain('const nativeFxCodes = computed(() => commonFxCodes.value.filter((code) => code in NATIVE_FX));');
    expect(story).toContain('<common-effects-layer :codes="proceduralFxCodes"');
    expect(story).toContain('<native-common-fx-overlay :codes="nativeBelowPortraitFxCodes"');
    expect(story).toContain('<native-common-fx-overlay :codes="nativeAbovePortraitFxCodes"');
    expect(story).toContain('@native-fallback="onNativeFxFallback"');
    expect(overlay).toContain("emit('native-fallback', entry.code)");
    expect(overlay).toContain('sampleUiAnimation(layer.clip, clipTime)');
    const sim = readFileSync(new URL('../src/story/nativeParticleSim.ts', import.meta.url), 'utf8');
    expect(sim).toContain('sampleParticleColor(spec, p.startColor, clamp(p.age / p.maxLife, 0, 1))');
    expect(overlay).toContain('const color = particleColorAt(spec, p);');
    expect(overlay).toContain('atlasFrame(spec.atlas, lifeFraction, p.tileRow)');
    expect(overlay).toContain('current = prewarmSimPool(pool);');
    expect(overlay).toContain('brightness(${');
    expect(overlay).toContain('class="native-fx-stage"');
    expect(overlay).toContain('projectNativePoint(nativeX, nativeY, w, h)');
    expect(overlay).toContain('nativeCoverStage(viewW, viewH)');
    expect(overlay).toContain('const rotationX = sample?.eulerX ?? 0;');
    expect(overlay).toContain('const rotationY = sample?.eulerY ?? 0;');
    expect(overlay).toContain('rotateY(');
    expect(overlay).toContain('rotationY.toFixed(4)');
    expect(overlay).toContain('drawImage(');
  });

  it('keeps the restored AVG_hui and CJX_yanhua_bf native emitter families', () => {
    const hui = nativeFxDescriptor('AVG_hui');
    expect(hui?.particles).toHaveLength(2);
    expect(hui?.particles.map((particle) => [particle.node, particle.file])).toEqual([
      ['AVG_hui', 'kxz_yan.png'],
      ['AVG_hui_lz', 'wsj_dlz.png'],
    ]);
    expect(hui?.particles[1].blend).toBe(1);
    const fireworks = nativeFxDescriptor('CJX_yanhua_bf');
    expect(fireworks?.particles).toHaveLength(35);
    expect(fireworks?.particles.every((particle) => (
      particle.file === 'qms_lz.png' || particle.file === 'sgd_bzgq.png'
    ))).toBe(true);
    expect(fireworks?.particles.filter((particle) => particle.file === 'sgd_bzgq.png')).toHaveLength(7);
    expect(fireworks?.particles.filter((particle) => (
      particle.subEmitters.length > 0
    ))).toHaveLength(14);
    expect(fireworks?.particles[0].subEmitters).toEqual([{
      targetIndex: 1, targetNode: 'yanhua_fashe_tw', type: 0, properties: 0, probability: 1,
    }]);
    const target = fireworks?.particles[1];
    expect(target).toBeDefined();
    const pool = createSimPool('CJX_yanhua_bf', target!, 7);
    const born = spawnParticle('CJX_yanhua_bf', target!, pool.random, 0, { px: 12, py: -34, pz: 56 });
    expect([born.px, born.py, born.pz]).toEqual([12, -34, 56]);
    const overlaySource = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    const parentSpec = fireworks?.particles[0];
    expect(parentSpec).toBeDefined();
    const parentPool = createSimPool('CJX_yanhua_bf', parentSpec!, 11);
    const births: number[] = [];
    advancePool(parentPool, 1 / 60, (particle) => births.push(particle.px));
    expect(births.length).toBeGreaterThan(0);
    expect(overlaySource).toContain('pool.spec.subEmitters.forEach((sub) => {');
    expect(overlaySource).toContain('targetSpec.maxParticles');
    expect(hui?.extraFiles).toEqual(['dapai_kpsctx_rj.png']);
    expect(existsSync(resolve(process.cwd(), 'public/common-fx/dapai_kpsctx_rj.png'))).toBe(true);
  });

  it('reproduces AVG_hui Particles/BlendDissolve erosion math exactly', () => {
    // Recovered native constants: _Value 0.28, _DissolveWidth 0.337,
    // _TintColor .5220588, _DissolveColor (1,.2689655,0,1).
    expect(AVG_HUI_BLEND_DISSOLVE.value).toBe(0.28);
    expect(AVG_HUI_BLEND_DISSOLVE.width).toBe(0.337);
    const white = [1, 1, 1, 1] as const;
    // d.r*d.a below _Value-0.01 is discarded.
    expect(avgHuiBlendDissolvePixel(white, [0.5, 0.5, 0.5, 0.5])).toEqual([0, 0, 0, 0]);
    expect(avgHuiBlendDissolvePixel(white, [1, 1, 1, 0.269])).toEqual([0, 0, 0, 0]);
    // At v=0.27: t=(0.27-0.28+0.1)/0.337, smoothstep s, orange rim and 2x alpha.
    const edge = avgHuiBlendDissolvePixel(white, [0.54, 0, 0, 0.5]);
    const t = (0.27 - 0.28 + 0.1) / 0.337;
    const s = t * t * (3 - 2 * t);
    expect(edge[0]).toBeCloseTo(0.5220588 * (s + 2 * 1 * (1 - s)), 5);
    expect(edge[1]).toBeCloseTo(0.5220588 * (s + 2 * 0.2689655 * (1 - s)), 5);
    expect(edge[2]).toBeCloseTo(0.5220588 * s, 5);
    expect(edge[3]).toBe(1); // main.a * (2-s) blend factor clamps to 1
    // v >= 0.517 makes smoothstep s=1: plain tinted main texture.
    const solid = avgHuiBlendDissolvePixel([0.8, 0.6, 0.4, 0.5], [1, 0, 0, 0.6]);
    expect(solid[0]).toBeCloseTo(0.8 * 0.5220588, 5);
    expect(solid[1]).toBeCloseTo(0.6 * 0.5220588, 5);
    expect(solid[2]).toBeCloseTo(0.4 * 0.5220588, 5);
    expect(solid[3]).toBeCloseTo(0.5, 5);
    const overlaySource = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlaySource).toContain('function avgHuiCellSprite(');
    expect(overlaySource).toContain('avgHuiBlendDissolvePixel(');
    expect(overlaySource).toContain(
      'const dissolveImg = texture(AVG_HUI_BLEND_DISSOLVE.dissolveTexture);',
    );
    const nodeAssets = readFileSync(new URL('../src/story/nodeAssets.ts', import.meta.url), 'utf8');
    expect(nodeAssets).toContain('descriptor.extraFiles?.forEach((file) => {');
  });

  it('reproduces Medal_item HZ_zz MaskMoveModify clip timing and material path', () => {
    const medal = nativeFxDescriptor('Medal_item');
    expect(medal?.extraFiles).toEqual(['move.png']);
    expect(medal?.particles[0]).toMatchObject({
      node: 'HZ_zz', file: 'hz_zz.png', blend: 1,
    });
    expect(HZ_ZZ_MASK_MOVE).toMatchObject({
      moveTexture: 'move.png',
      maskTexture: 'hz_zz.png',
      durationSeconds: 2.5,
    });
    expect(existsSync(resolve(process.cwd(), 'public/common-fx/move.png'))).toBe(true);
    expect(hzZzMaskMoveAt(0.5)).toMatchObject({ colorAlpha: 0 });
    expect(hzZzMaskMoveAt(0.5).uvXOffset).toBeCloseTo(-0.35, 8);
    const k1 = hzZzMaskMoveAt(1.05);
    expect(k1.colorAlpha).toBeCloseTo(0.4401513, 7);
    expect(k1.uvXOffset).toBeCloseTo(-0.0490741, 7);
    // Zero-tangent Hermite over the 0.5->1.05 segment = smoothstep midpoint.
    const mid = hzZzMaskMoveAt(0.775);
    expect(mid.colorAlpha).toBeCloseTo(0.22007565, 7);
    expect(mid.uvXOffset).toBeCloseTo((-0.35 - 0.0490741) / 2, 7);
    expect(hzZzMaskMoveAt(2.5)).toMatchObject({ colorAlpha: 0 });
    expect(hzZzMaskMoveAt(2.5).uvXOffset).toBeCloseTo(0.45, 8);
    expect(hzZzMaskMoveAt(99).colorAlpha).toBe(0);
    expect(sampleZeroTangentKeys([[0, 0], [1, 10]], 0.5)).toBeCloseTo(5, 8);
    const overlaySource = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlaySource).toContain('function hzZzMaskMoveSprite(');
    expect(overlaySource).toContain('hzZzMaskMoveAt(effectTime)');
    expect(overlaySource).toContain('const shift = -state.uvXOffset * w;');
    expect(overlaySource).toContain('color[3] * 2 * hzState.colorAlpha');
  });

  it('restores all three native 202412_Jet_a rotated preserve-aspect layers', () => {
    const jet = nativeFxDescriptor('202412_Jet_a');
    expect(jet?.layers).toHaveLength(3);
    expect(jet?.layers.map((layer) => [layer.node, layer.x, layer.y])).toEqual([
      ['202412_Jet_a_anim_1', -1773, -855],
      ['202412_Jet_a_anim_2', -2254, -779],
      ['202412_Jet_a_anim_3', -2142, -1294],
    ]);
    jet?.layers.forEach((layer) => {
      expect(layer.file).toBe('202412_jet_a.png');
      expect(layer.boxW).toBeCloseTo(2048 - 898.085693359375, 5);
      expect(layer.boxH).toBeCloseTo(2048 - 898.085693359375, 5);
      expect(layer.rotationZ).toBeCloseTo(-29.718, 3);
    });
    const overlaySource = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlaySource).toContain('layer.rotationZ ?? 0');
    expect(overlaySource).toContain('totalRotationZ.toFixed(4)');
  });

  it('restores the recovered Hudie sparkle, LIVE sprite and CJX_avg_hb mesh layer', () => {
    // 202406_Hudie (-69-a-24.txt): ParticleSystem AVG_HUDIE, additive
    // Legacy/Particles/Additive, burst 2 capped to max 1, 10-row UV sheet.
    const hudie = nativeFxDescriptor('202406_Hudie');
    expect(hudie?.layers).toEqual([]);
    expect(hudie?.particles).toHaveLength(1);
    expect(hudie?.windowSeconds).toBeNull();
    const spark = hudie?.particles[0];
    expect(spark).toMatchObject({
      node: 'AVG_HUDIE',
      file: 'avg_hudie.png',
      anchor: [0.5, 0.4496],
      blend: 1,
      maxParticles: 1,
      life: [1, 1],
      size: [2500, 2500],
      speed: [0, 0],
      bursts: [[0, 2, 1]],
      loop: true,
      prewarm: false,
    });
    expect(spark?.renderScale).toBeCloseTo(0.15, 8);
    expect(spark?.atlas).toMatchObject({
      tilesX: 1, tilesY: 10, cycles: 1, randomRow: true,
    });
    expect(spark?.atlas?.frameKeys?.length).toBe(2);
    expect(existsSync(resolve(process.cwd(), 'public/common-fx/avg_hudie.png'))).toBe(true);
    // The additive material is now classified from its recovered shader; the
    // procedural layer previously never rendered this code at all.
    expect(rawMaterial('202406_Hudie', 'AVG_HUDIE')).toMatchObject({
      name: 'AVG_HUDIE', shader: 'Legacy Shaders/Particles/Additive',
    });

    // 202412_LIVE (5 occurrences): single static ExImage 202407_TV 1024x1024,
    // full-width RectTransform 2048x2880 preserveAspect -> 2048px square
    // centred on the 2048x1152 stage. Previously a synthetic canvas ticker.
    const live = nativeFxDescriptor('202412_LIVE');
    expect(live?.windowSeconds).toBeNull();
    expect(live?.layers).toHaveLength(1);
    expect(live?.layers[0]).toMatchObject({
      node: 'Image_BG',
      file: '202407_tv.png',
      solid: false,
      width: 1024,
      height: 1024,
      boxW: 2048,
      boxH: 2880,
      x: 0,
      y: 0,
      sx: 1,
      sy: 1,
      clip: null,
    });
    expect(live?.layers[0].color).toEqual([1, 1, 1, 1]);
    expect(existsSync(resolve(process.cwd(), 'public/common-fx/202407_tv.png'))).toBe(true);
    // The 20 NPC news plates and FrontSight share the same native full-width
    // 2048x2880 preserveAspect ExImage layout; they now use the native stage
    // instead of the old viewport-cover static image layer.
    for (let index = 0; index < 20; index += 1) {
      const code = `NPC_TV_${index}`;
      const news = nativeFxDescriptor(code);
      expect(news?.windowSeconds, code).toBeNull();
      expect(news?.layers, code).toHaveLength(1);
      expect(news?.layers[0], code).toMatchObject({
        node: 'Image_BG',
        file: `npc-news-${index}.png`,
        width: 1024,
        height: 1024,
        boxW: 2048,
        boxH: 2880,
        x: 0,
        y: 0,
        sx: 1,
        sy: 1,
        clip: null,
      });
      expect(existsSync(resolve(process.cwd(), 'public/common-fx', `npc-news-${index}.png`)), code).toBe(true);
    }
    const frontSight = nativeFxDescriptor('202410_FrontSight');
    expect(frontSight?.windowSeconds).toBeNull();
    expect(frontSight?.layers).toHaveLength(1);
    expect(frontSight?.layers[0]).toMatchObject({
      node: 'FrontSight',
      file: '202410_frontsight_a.png',
      width: 1024,
      height: 1024,
      boxW: 2048,
      boxH: 2880,
      x: 0,
      y: 0,
      sx: 1,
      sy: 1,
      clip: null,
    });

    // CJX_avg_hb (-48-2-4.txt, -48-2-15.txt): MeshRenderer, alpha-blended
    // 246x251 vignette texture stretched over the 945x525 hierarchy-scaled quad.
    const hb = nativeFxDescriptor('CJX_avg_hb');
    expect(hb?.layers).toEqual([]);
    expect(hb?.particles).toEqual([]);
    expect(hb?.windowSeconds).toBeNull();
    expect(hb?.meshes).toHaveLength(1);
    expect(hb?.meshes[0]).toMatchObject({
      node: 'CJ_avg_hb',
      file: 'cj_avg_hb.png',
      width: 246,
      height: 251,
      boxW: 945,
      boxH: 525,
      opacity: 1,
      blend: 0,
      loop: true,
    });
    expect(hb?.meshes[0].durationSeconds).toBeCloseTo(0.416667, 5);
    expect(existsSync(resolve(process.cwd(), 'public/common-fx/cj_avg_hb.png'))).toBe(true);

    // Both codes are routed to the native overlay by StoryTeller's existing
    // `code in NATIVE_FX` check, and the overlay renders descriptor.meshes.
    const overlay = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain('entry.meshes.forEach((mesh) => {');
    expect(overlay).toContain('entry.meshes.some((mesh) => mesh.file === file)');
    expect(overlay).toContain("objectFit: entry.objectFit ?? 'contain'");
  });

  it('renders native item-showcase icons with prefab boxes, enabled scale tweens and embedded hb mesh', () => {
    const saga = [
      ['Saga_Ai_item', 'saga_ai_item.png', 2048],
      ['Saga_Junko_item', 'saga_junko_item.png', 1600],
      ['Saga_Lily_item', 'saga_lily_item.png', 2048],
      ['Saga_Saki_item', 'saga_saki_item.png', 1800],
      ['Saga_Sakura_item', 'saga_sakura_item.png', 2048],
      ['Saga_Tae_item', 'saga_tae_item.png', 2048],
      ['Saga_Yugiri_item', 'saga_yuugiri_item.png', 1024],
    ] as const;
    saga.forEach(([code, file, box]) => {
      const descriptor = nativeFxDescriptor(code);
      expect(descriptor?.windowSeconds, code).toBeNull();
      expect(descriptor?.layers, code).toHaveLength(1);
      expect(descriptor?.layers[0], code).toMatchObject({
        node: 'Img_icon',
        file,
        width: 2048,
        height: 2048,
        boxW: box,
        boxH: box,
        sx: 1,
        sy: 1,
        x: 0,
        y: 0,
        clip: null,
        loop: false,
      });
      expect(descriptor?.layers[0].tween, code).toEqual({
        ease: 0,
        from: 0.30399999022483826,
        to: 1,
        durationSeconds: 0.5,
        delaySeconds: 0,
        loop: false,
      });
      expect(existsSync(resolve(process.cwd(), 'public/common-fx', file)), code).toBe(true);
      expect(descriptor?.meshes, code).toHaveLength(1);
      expect(descriptor?.meshes[0], code).toMatchObject({
        node: 'CJ_avg_hb',
        file: 'cj_avg_hb.png',
        width: 246,
        height: 251,
        boxW: 840,
        boxH: 105 * 4.5019402503967285,
        opacity: 1,
        blend: 0,
        loop: true,
      });
    });
    const medal = nativeFxDescriptor('Medal_item');
    expect(medal?.windowSeconds).toBeNull();
    expect(medal?.layers).toHaveLength(1);
    expect(medal?.layers[0]).toMatchObject({
      node: 'Img_HZ',
      file: 'avg_medal.png',
      width: 1248,
      height: 1460,
      boxW: 1248,
      boxH: 1460,
      sx: 0.75,
      sy: 0.75,
      clip: null,
    });
    expect(medal?.layers[0].tween).toEqual({
      ease: 3,
      from: 0,
      to: 1,
      durationSeconds: 0.5,
      delaySeconds: 0,
      loop: false,
    });
    expect(medal?.meshes).toEqual([]);
    expect(existsSync(resolve(process.cwd(), 'public/common-fx/avg_medal.png'))).toBe(true);
    expect(easeTweenProgress(1, 0.5)).toBe(0.5);
    expect(easeTweenProgress(0, 0)).toBe(0);
    expect(easeTweenProgress(0, 0.5)).toBe(0.75); // DOTween default OutQuad
    expect(easeTweenProgress(0, 1)).toBe(1);
    expect(easeTweenProgress(3, 0.5)).toBeCloseTo(Math.sin(Math.PI / 4), 10); // OutSine
    expect(easeTweenProgress(3, 1)).toBeCloseTo(1, 10);
    const overlay = readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain('easeTweenProgress(layer.tween.ease, progress)');
    expect(overlay).toContain('sx *= tweenScale;');
    expect(overlay).toContain('sy *= tweenScale;');
  });

  it('projects particles and DOM layers through one uniform cover stage', () => {
    // Exact 16:9 reference remains identity (720p maps 2048×1152 → 1280×720).
    const hd = nativeCoverStage(1280, 720);
    expect(hd).toEqual({ scale: 0.625, width: 1280, height: 720 });
    expect(projectNativePoint(0.5, 0.5, 1280, 720)).toEqual([640, 360]);
    expect(projectNativePoint(0.25, 0.75, 1280, 720)).toEqual([320, 540]);

    // Every other viewport aspect zooms uniformly to cover and centres.
    const cases: [number, number, number, number, number][] = [
      // viewport w,h → expected scale, covered stage width,height
      [1400, 900, 900 / 1152, 1600, 900],
      [2560, 1080, 2560 / 2048, 2560, 1440],
      [720, 1280, 1280 / 1152, 2048 * (1280 / 1152), 1280],
      [1024, 768, 768 / 1152, 2048 * (2 / 3), 768],
    ];
    cases.forEach(([vw, vh, scale, coveredW, coveredH]) => {
      const p = nativeCoverStage(vw, vh);
      expect(p.scale).toBeCloseTo(scale, 10);
      expect(p.width).toBeCloseTo(coveredW, 8);
      expect(p.height).toBeCloseTo(coveredH, 8);
      // Uniform scale: stage width/height always keeps the native 16:9 ratio.
      expect(p.width / p.height).toBeCloseTo(2048 / 1152, 10);
      // Cover, not contain: one axis fills the viewport exactly; the other
      // overflows and is cropped by the overlay.
      expect(p.width).toBeGreaterThanOrEqual(vw - 1e-8);
      expect(p.height).toBeGreaterThanOrEqual(vh - 1e-8);
      expect(Math.min(p.width - vw, p.height - vh)).toBeLessThan(1e-8);
      expect(projectNativePoint(0.5, 0.5, vw, vh)).toEqual([vw / 2, vh / 2]);
      // Equal native-unit offsets along X and Y have the same pixel scale.
      const a = projectNativePoint(0.4, 0.4, vw, vh);
      const b = projectNativePoint(0.5, 0.5, vw, vh);
      expect((b[0] - a[0]) / 0.1 / 2048).toBeCloseTo(p.scale, 10);
      expect((b[1] - a[1]) / 0.1 / 1152).toBeCloseTo(p.scale, 10);
    });
    // Regression for the old p.x*w / p.y*h mapping on 2560×1080: equal native
    // offsets now move 512×288 px (16:9), not the stretched 512×216 px.
    const low = projectNativePoint(0.3, 0.3, 2560, 1080);
    const center = projectNativePoint(0.5, 0.5, 2560, 1080);
    expect((center[0] - low[0]).toFixed(6)).toBe('512.000000');
    expect((center[1] - low[1]).toFixed(6)).toBe('288.000000');
  });

  it('spawns every native emitter from its native anchor with an aspect-correct circular radius', () => {
    const particles = Object.values(NATIVE_FX).flatMap((descriptor) => descriptor.particles);
    expect(particles.length).toBeGreaterThan(20);
    const viewports: [number, number][] = [
      [1280, 720], [1400, 900], [2560, 1080], [720, 1280], [2558, 1600], [1024, 768],
    ];
    viewports.forEach(([vw, vh]) => {
      const cover = nativeCoverStage(vw, vh);
      particles.forEach((spec) => {
        const [ax, ay] = spec.anchor;
        const [px, py] = projectNativePoint(ax, ay, vw, vh);
        // Anchor is a fixed normalized point on the 2048x1152 native stage:
        // wider/taller viewports zoom uniformly around the centre, never
        // reinterpreting the anchor as a percentage of the viewport.
        expect(px).toBeCloseTo(vw / 2 + (ax - 0.5) * cover.width, 8);
        expect(py).toBeCloseTo(vh / 2 + (ay - 0.5) * cover.height, 8);
        expect(px - vw / 2).toBeCloseTo((ax - 0.5) * cover.width, 8);
        expect(py - vh / 2).toBeCloseTo((ay - 0.5) * cover.height, 8);
        // Radius is normalized by native width/height separately; after the
        // same cover projection X and Y radii are equal pixel distances.
        const radiusX = spec.spawnRadius[0] * cover.width;
        const radiusY = spec.spawnRadius[1] * cover.height;
        expect(radiusX).toBeCloseTo(radiusY, 8);
        expect(radiusX).toBeGreaterThanOrEqual(0);
      });
    });
    // Deliberately off-screen emitters enter from the same native positions:
    // snow begins above the top, smoke at the bottom, fire at centre stage.
    expect(projectNativePoint(0.5, -0.0208, 1280, 720)[1]).toBeLessThan(0);
    expect(projectNativePoint(0.5, 1.3498, 1400, 900)[1]).toBeGreaterThan(900);
    expect(projectNativePoint(0.5, 0.5, 720, 1280)).toEqual([360, 640]);
  });

  it('exports file URLs, deterministic random and linear interpolation', () => {
    expect(nativeFxFileUrl('penqi_yan.png')).toBe('/common-fx/penqi_yan.png');
    expect(nativeFxFileUrl('202406_zhezhao.png')).toBe('/common-fx/202406_zhezhao.png');
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(Object.keys(NATIVE_FX).length).toBeGreaterThanOrEqual(25);
  });
});
