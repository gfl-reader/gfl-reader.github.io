import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CG_PAN_NATIVE,
  CG_STAGE_HEIGHT,
  CG_STAGE_WIDTH,
  GRUNGE_FRAME_ALPHA_MEAN,
  GRUNGE_FRAME_ALPHA_SIGMA,
  GRUNGE_FRAME_NATIVE,
  PROLOGUE_EFFECT_CUES,
  PROLOGUE_NEIGHBOURING_TAGS,
  SCRATCH_IMAGE_ALPHA,
  SCRATCH_INTERVAL_SECONDS,
  SCRATCH_NATIVE,
  SCRATCH_PLATES,
  SCRATCH_RAW_OCCURRENCES,
  SPARK_LATERAL_KEYS,
  SPARK_DEFAULT_SEED,
  SPARK_NATIVE,
  SPARK_ORIGIN,
  SPARK_STATIC_AGE_SECONDS,
  SPARK_STATIC_PARTICLES,
  SPARK_TRANSFORM_SCALE,
  applyCgEffectDirective,
  applyCgEffectDirectives,
  createCgEffectState,
  generateGrungeFrameAlpha,
  grungeFrameAlphaAtDepth,
  grungeFrameDepth,
  injectCgEffectTags,
  nextScratchFrame,
  panCenterXAt,
  panDurationSeconds,
  panProgressAt,
  parseCgEffectDirectives,
  sampleSparkLateralCurve,
  sparkAlphaAt,
  sparkLateralDisplacement,
  sparkParticlesAt,
} from '../src/story/cgEffects';

/** Deterministic random stream for tests. */
function sequence(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

describe('native Scratch (<刮花>) data', () => {
  it('keeps the five native plate slots and their vector mark counts', () => {
    expect(SCRATCH_PLATES).toHaveLength(5);
    expect(SCRATCH_PLATES.map((plate) => plate.length)).toEqual([26, 26, 12, 19, 22]);
    // Film0 and Film1 are pixel-identical in resources.assets (textures 1407/981).
    expect(SCRATCH_PLATES[0]).toBe(SCRATCH_PLATES[1]);
  });

  it('encodes the native peak alpha and additive image opacity', () => {
    const peaks = SCRATCH_PLATES.map((plate) => Math.max(...plate.map((mark) => mark[5])));
    expect(peaks[0]).toBeCloseTo(0.522, 3);
    expect(peaks[2]).toBeCloseTo(0.651, 3);
    expect(peaks[3]).toBe(1);
    expect(peaks[4]).toBeCloseTo(0.776, 3);
    expect(SCRATCH_IMAGE_ALPHA).toBeCloseTo(0.803, 6);
    expect(SCRATCH_INTERVAL_SECONDS).toBe(0.04);
    expect(SCRATCH_NATIVE.blend).toContain('SrcAlpha, One');
    expect(SCRATCH_NATIVE.spritePathIds).toEqual([6771, 4701, 6460, 4962, 10980]);
    expect(SCRATCH_NATIVE.texturePathIds).toEqual([1407, 981, 1349, 1031, 2261]);
    SCRATCH_PLATES.forEach((plate) => {
      plate.forEach(([x, y, length, width, , opacity]) => {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(512);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(286);
        expect(length).toBeGreaterThan(0);
        expect(width).toBeGreaterThan(0);
        expect(opacity).toBeGreaterThan(0);
        expect(opacity).toBeLessThanOrEqual(1);
      });
    });
  });

  it('reproduces the ChangeSprite flip table (none, vertical, horizontal, both)', () => {
    const expected = [
      { flipX: false, flipY: false },
      { flipX: false, flipY: true },
      { flipX: true, flipY: false },
      { flipX: true, flipY: true },
    ];
    expected.forEach((flip, orientation) => {
      const frame = nextScratchFrame(-1, sequence([0.5, (orientation + 0.5) / 4]));
      expect(frame.plate).toBe(2);
      expect({ flipX: frame.flipX, flipY: frame.flipY }).toEqual(flip);
    });
  });

  it('never repeats the previous plate and falls back if random gets stuck', () => {
    // 0.41 -> floor(2.05) = 2, same as previous; retry picks 0.
    const rerolled = nextScratchFrame(2, sequence([0.41, 0.1, 0.0]));
    expect(rerolled.plate).toBe(0);
    expect(rerolled.flipX).toBe(false);
    expect(rerolled.flipY).toBe(false);

    // A pathological source that always yields the previous plate advances.
    expect(nextScratchFrame(2, () => 0.45).plate).toBe(3);
  });
});

describe('native Spark (火花粒子) data', () => {
  it('records the prefab, material and particle-system constants', () => {
    expect(CG_STAGE_WIDTH).toBe(2048);
    expect(CG_STAGE_HEIGHT).toBe(1152);
    expect(SPARK_ORIGIN.x).toBeCloseTo(-344, 6);
    expect(SPARK_ORIGIN.y).toBeCloseTo(1429.333333, 4);
    expect(SPARK_NATIVE.gameObject).toBe('火花粒子');
    expect(SPARK_NATIVE.material).toBe('huohualizi');
    expect(SPARK_NATIVE.shaderPathId).toBe(48);
    expect(SPARK_NATIVE.texture).toBe('jiaopianhuohua 1');
    expect(SPARK_NATIVE.tintColor).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(SPARK_NATIVE.textureAlphaMax).toBeCloseTo(171 / 255, 8);
    expect(SPARK_NATIVE.textureCoreRgb).toEqual([255, 220, 38]);
    expect(SPARK_NATIVE.materialFloats).toMatchObject({
      _InvFade: 1, _UVXMoveSpeed: 0, _UVYMoveSpeed: 0, _XLength: 1, _YLength: 1,
    });
    expect(SPARK_NATIVE.startLifetimeSeconds).toBe(2);
    expect(SPARK_NATIVE.startSpeedRange).toEqual([12, 14]);
    expect(SPARK_NATIVE.startSizeRange).toEqual([0.5, 0.7]);
    expect(SPARK_NATIVE.maxNumParticles).toBe(200);
    expect(SPARK_NATIVE.emission.rateOverTime).toBe(15);
    expect(SPARK_NATIVE.emission.burstCount).toBe(3);
    expect(SPARK_NATIVE.shape).toMatchObject({
      type: 'ConeVolume (8)', angleDegrees: 17.18, radius: 2.56, length: 4.16,
    });
    expect(SPARK_NATIVE.renderer).toMatchObject({
      renderMode: 'Stretch (1)', lengthScale: 1.5, velocityScale: 0, sortingOrder: 45,
    });
    expect(SPARK_NATIVE.blend).toContain('SrcAlpha, One');
  });

  it('matches the serialized ColorModule alpha keys', () => {
    expect(sparkAlphaAt(0)).toBe(0);
    expect(sparkAlphaAt(0.32)).toBe(0);
    expect(sparkAlphaAt(0.32059205004959185)).toBeCloseTo(0, 8);
    expect(sparkAlphaAt(0.485297932402533)).toBeCloseTo(0.3921568691730499, 6);
    expect(sparkAlphaAt(0.5794155794613566)).toBeCloseTo(1, 6);
    expect(sparkAlphaAt(0.6470588235294118)).toBeCloseTo(1, 6);
    expect(sparkAlphaAt(0.7235370412756542)).toBeCloseTo(0.6274510025978088, 5);
    expect(sparkAlphaAt(0.8764782177462425)).toBeCloseTo(0, 6);
    expect(sparkAlphaAt(1)).toBe(0);
    expect(sparkAlphaAt(0.54)).toBeGreaterThan(0.7);
    expect(sparkAlphaAt(-1)).toBe(0);
    expect(sparkAlphaAt(2)).toBe(0);
  });

  it('evaluates the normalized VelocityModule.x Hermite curve at its keys', () => {
    SPARK_LATERAL_KEYS.forEach(([time, value, inSlope, outSlope]) => {
      expect(sampleSparkLateralCurve(time)).toBeCloseTo(value, 6);
      expect(Number.isFinite(inSlope)).toBe(true);
      expect(Number.isFinite(outSlope)).toBe(true);
    });
    // Outside the authored 0..1 range the endpoint values are held.
    expect(sampleSparkLateralCurve(-1)).toBe(SPARK_LATERAL_KEYS[0][1]);
    expect(sampleSparkLateralCurve(2)).toBe(SPARK_LATERAL_KEYS[4][1]);
    // Between keys the and slopes produce a smooth non-constant curve.
    const midpoint = sampleSparkLateralCurve(0.15);
    expect(midpoint).toBeGreaterThan(-0.243);
    expect(midpoint).toBeLessThan(0.9967);
    expect(sparkLateralDisplacement(0)).toBe(0);
    expect(Number.isFinite(sparkLateralDisplacement(0.5))).toBe(true);
    expect(sparkLateralDisplacement(1)).toBeGreaterThan(0);
  });

  it('emits 3 burst particles at t=0 and 15/s afterwards', () => {
    expect(sparkParticlesAt(0)).toHaveLength(3);
    expect(sparkParticlesAt(0).every((particle) => particle.age === 0)).toBe(true);
    // First continuous event is at 1/15s.
    expect(sparkParticlesAt(0.05)).toHaveLength(3);
    expect(sparkParticlesAt(0.07)).toHaveLength(4);
    expect(sparkParticlesAt(0.15)).toHaveLength(5);
    // At 1.55s: 3 burst + floor(1.55*15)=23 continuous emissions.
    expect(sparkParticlesAt(SPARK_STATIC_AGE_SECONDS)).toHaveLength(26);
    // Steady state at 10s: emissions in [8s, 10s] = 30 live particles.
    expect(sparkParticlesAt(10)).toHaveLength(30);
    expect(sparkParticlesAt(-1)).toEqual([]);
    expect(sparkParticlesAt(Number.NaN)).toEqual([]);
  });

  it('keeps particles inside the native lifetime/size/speed ranges', () => {
    const particles = sparkParticlesAt(1.55);
    expect(particles.length).toBeGreaterThan(10);
    particles.forEach((particle) => {
      expect(particle.lifetime).toBe(2);
      expect(particle.age).toBeGreaterThanOrEqual(0);
      expect(particle.age).toBeLessThan(2);
      expect(particle.progress).toBeCloseTo(particle.age / 2, 12);
      expect(particle.size).toBeGreaterThanOrEqual(0.5 * SPARK_TRANSFORM_SCALE);
      expect(particle.size).toBeLessThanOrEqual(0.7 * SPARK_TRANSFORM_SCALE);
      expect(particle.width).toBe(particle.size);
      expect(particle.length).toBeCloseTo(particle.width * 1.5, 8);
      expect(particle.rotation).toBeGreaterThanOrEqual(0);
      expect(particle.rotation).toBeLessThanOrEqual(Math.PI * 2);
      expect(particle.alpha).toBeGreaterThanOrEqual(0);
      expect(particle.alpha).toBeLessThanOrEqual(1);
      expect(Number.isFinite(particle.x)).toBe(true);
      expect(Number.isFinite(particle.y)).toBe(true);
      expect(Math.hypot(particle.directionX, particle.directionY)).toBeCloseTo(1, 8);
    });
    const visible = particles.filter((particle) => particle.alpha > 0.004);
    expect(visible.length).toBeGreaterThanOrEqual(8);
    // Embers enter from the lower-left and travel up/right.
    const meanX = visible.reduce((sum, particle) => sum + particle.x, 0) / visible.length;
    const meanY = visible.reduce((sum, particle) => sum + particle.y, 0) / visible.length;
    expect(meanX).toBeGreaterThan(0);
    expect(meanY).toBeLessThan(CG_STAGE_HEIGHT + 300);
    visible.forEach((particle) => {
      expect(particle.directionX).toBeGreaterThan(0.45);
      expect(particle.directionY).toBeLessThan(0);
    });
    // Static still is deterministic and non-empty.
    expect(SPARK_STATIC_PARTICLES.length).toBe(sparkParticlesAt(SPARK_STATIC_AGE_SECONDS).length);
    expect(SPARK_STATIC_PARTICLES).toEqual(
      sparkParticlesAt(SPARK_STATIC_AGE_SECONDS, SPARK_DEFAULT_SEED),
    );
  });

  it('spreads the first native cycle across the full 16:9 stage', () => {
    // The radial ConeVolume correlation must send negative-X rim embers
    // steeply up-right onto the left side and +X rim embers across the right.
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let steeper = 0;
    let shallower = 0;
    for (let k = 0; k < 70; k += 1) {
      const age = 0.66 + k * 0.016;
      const particles = sparkParticlesAt(age);
      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i];
        if (particle.alpha > 0.06) {
          minX = Math.min(minX, particle.x);
          maxX = Math.max(maxX, particle.x);
          minY = Math.min(minY, particle.y);
          maxY = Math.max(maxY, particle.y);
          const angle = (Math.atan2(particle.directionY, particle.directionX) * 180) / Math.PI;
          if (angle < -50) steeper += 1;
          if (angle > -32) shallower += 1;
        }
      }
    }
    expect(minX).toBeLessThan(400);
    expect(maxX).toBeGreaterThan(2000);
    expect(minY).toBeLessThan(0);
    expect(maxY).toBeGreaterThan(950);
    expect(steeper).toBeGreaterThan(20);
    expect(shallower).toBeGreaterThan(20);
    expect(SPARK_TRANSFORM_SCALE).toBe(100);
  });

  it('is deterministic per seed and varies across seeds', () => {
    expect(sparkParticlesAt(1.2, 7)).toEqual(sparkParticlesAt(1.2, 7));
    expect(sparkParticlesAt(1.2, 7)).not.toEqual(sparkParticlesAt(1.2, 8));
  });

  it('uses the serialized PSR Stretch geometry and extracted huohualizi texture', () => {
    const png = readFileSync(resolve('public/cg-fx/spark-particle.png'));
    expect(Array.from(png.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const component = readFileSync(resolve('src/components/viewer/CgEffectsLayer.vue'), 'utf8');
    expect(component).toContain("const SPARK_TEXTURE_URL = './cg-fx/spark-particle.png';");
    expect(component).toContain('const drawWidth = particle.length * stageScale;');
    expect(component).toContain('const drawHeight = particle.width * stageScale;');
    // One uniform scale for position and both particle axes at every viewport.
    expect(component).toContain('const stageScale = props.stageFit === \'contain\'');
    expect(component).toContain('const x = offsetX + particle.x * stageScale;');
    expect(component).toContain('const y = offsetY + particle.y * stageScale;');
    // huohualizi has no bloom parameter: draw only the extracted native texture.
    expect(component).toContain('ctx.globalAlpha = Math.min(1, particle.alpha);');
    expect(component).not.toContain('buildSparkBloom');
    expect(component).not.toContain('sparkBloom');
    expect(component).not.toContain('createRadialGradient');
    // Scratch (5) and Spark (6) are separate roots above dialogue (4).
    expect(component).toContain('class="cg-effects-layer__scratch"');
    expect(component).toContain('class="cg-effects-layer__spark"');
    expect(component).toContain('z-index: 5;');
    expect(component).toContain('z-index: 6;');
    expect(component).not.toContain('cg-dirty-effect');
    expect(component.indexOf('ref="scratchCanvas"')).toBeGreaterThan(
      component.indexOf('ref="panImage"'),
    );
    expect(component.indexOf('ref="sparkCanvas"')).toBeGreaterThan(
      component.indexOf('ref="panImage"'),
    );
    // Native texture 2045 RGBA stats are pinned in the pure data module.
    const particles = sparkParticlesAt(1.55);
    const widths = particles.map((p) => p.width);
    expect(Math.min(...widths)).toBeGreaterThan(50);
    expect(Math.max(...widths)).toBeLessThan(70);
    const lengths = particles.map((p) => p.length);
    expect(Math.min(...lengths)).toBeGreaterThan(75);
    expect(Math.max(...lengths)).toBeLessThan(105);
    // Random start rotation varies independently of size.
    const rotations = particles.map((p) => p.rotation);
    expect(new Set(rotations.map((r) => r.toFixed(5))).size).toBeGreaterThan(particles.length / 2);
  });
});

describe('native CGframe grunge border (<边框>2)', () => {
  it('pins the native sprite, texture, slot and stage stretch', () => {
    expect(GRUNGE_FRAME_NATIVE).toMatchObject({
      backgroundFrameNumber: 2,
      holderPicSlot: 2,
      spritePathId: 6720,
      texturePathId: 1400,
      textureSize: [512, 288],
      blend: 'normal (opaque black RGB, alpha mask)',
      cornerRadiusPixels: 48,
    });
    expect(GRUNGE_FRAME_NATIVE.backgroundFrameGameObjectPathId).toBe(21709);
    expect(GRUNGE_FRAME_NATIVE.imagePathId).toBe(228039);
    expect(GRUNGE_FRAME_NATIVE.dialoguePicHolderPathId).toBe(220086);
    expect(GRUNGE_FRAME_NATIVE.backgroundFrameRectSize)
      .toEqual([2048, 1152.757446]);
  });

  it('measures the rounded border depth and ragged 32px falloff', () => {
    expect(grungeFrameDepth(256, 144)).toBeGreaterThan(32);
    expect(grungeFrameDepth(8, 144)).toBe(8);
    expect(grungeFrameDepth(144, 12)).toBe(12);
    expect(grungeFrameDepth(0, 0)).toBeLessThan(0);
    expect(grungeFrameDepth(24, 24)).toBeCloseTo(48 - Math.hypot(24, 24), 8);
    expect(grungeFrameDepth(0, 0)).toBeCloseTo(48 - Math.hypot(48, 48), 8);
    expect(GRUNGE_FRAME_ALPHA_MEAN).toHaveLength(32);
    expect(GRUNGE_FRAME_ALPHA_SIGMA).toHaveLength(32);
    for (let depth = 1; depth < GRUNGE_FRAME_ALPHA_MEAN.length; depth += 1) {
      expect(GRUNGE_FRAME_ALPHA_MEAN[depth])
        .toBeLessThanOrEqual(GRUNGE_FRAME_ALPHA_MEAN[depth - 1]);
    }
    expect(grungeFrameAlphaAtDepth(0, 0)).toBeCloseTo(0.886, 5);
    expect(grungeFrameAlphaAtDepth(0, 9)).toBe(1);
    expect(grungeFrameAlphaAtDepth(18, -9)).toBe(0);
    expect(grungeFrameAlphaAtDepth(32, 0)).toBe(0);
    expect(grungeFrameAlphaAtDepth(999, 3)).toBe(0);
  });

  it('regenerates the matte procedurally with native coverage and zero interior', () => {
    const alpha = generateGrungeFrameAlpha();
    expect(alpha).toHaveLength(512 * 288);
    let sum = 0;
    let nonzero = 0;
    let max = 0;
    for (let i = 0; i < alpha.length; i += 1) {
      expect(alpha[i]).toBeGreaterThanOrEqual(0);
      expect(alpha[i]).toBeLessThanOrEqual(1);
      sum += alpha[i];
      if (Math.round(alpha[i] * 255) > 0) {
        nonzero += 1;
      }
      max = Math.max(max, alpha[i]);
    }
    const mean = sum / alpha.length;
    expect(mean).toBeGreaterThan(0.065);
    expect(mean).toBeLessThan(0.095);
    expect(nonzero / alpha.length).toBeGreaterThan(0.17);
    expect(nonzero / alpha.length).toBeLessThan(0.25);
    expect(max).toBe(1);
    // Every alpha value must be at the outer border: interior stays transparent.
    for (let y = 40; y < 248; y += 17) {
      for (let x = 64; x < 448; x += 19) {
        expect(alpha[y * 512 + x]).toBe(0);
      }
    }
    // The outer row is almost solid black, as in the native matte (mean .86).
    let topRow = 0;
    for (let x = 0; x < 512; x += 1) {
      topRow += alpha[x];
    }
    expect(topRow / 512).toBeGreaterThan(0.75);
    expect(generateGrungeFrameAlpha()).toEqual(alpha);
    expect(generateGrungeFrameAlpha(512, 288, 2)).not.toEqual(alpha);
  });
});

describe('native 6s CG pan (<平移>)', () => {
  it('uses the prefab default duration only for a zero/empty authored speed', () => {
    expect(CG_PAN_NATIVE).toMatchObject({
      prefabGameObjectPathId: 20164,
      rectPathId: 154160,
      imagePathId: 220628,
      tweenPositionPathId: 221610,
      width: 3540,
      height: 2655,
      fromX: 745,
      toX: -745,
      defaultDurationSeconds: 6,
      preserveAspect: false,
      ease: 'Linear',
    });
    expect(panDurationSeconds(0)).toBe(6);
    expect(panDurationSeconds()).toBe(6);
    expect(panDurationSeconds(3)).toBe(3);
  });

  it('sweeps linearly from +745 to -745 and covers the 2048 stage throughout', () => {
    expect(panProgressAt(0)).toBe(0);
    expect(panProgressAt(3)).toBeCloseTo(0.5, 12);
    expect(panProgressAt(6)).toBe(1);
    expect(panProgressAt(-5)).toBe(0);
    expect(panProgressAt(99)).toBe(1);
    expect(panCenterXAt(0)).toBe(745);
    expect(panCenterXAt(1.5)).toBeCloseTo(372.5, 10);
    expect(panCenterXAt(3)).toBe(0);
    expect(panCenterXAt(4.5)).toBeCloseTo(-372.5, 10);
    expect(panCenterXAt(6)).toBe(-745);
    expect(panCenterXAt(60)).toBe(-745);
    const halfWidth = CG_PAN_NATIVE.width / 2;
    for (let frame = 0; frame <= 180; frame += 1) {
      const center = CG_PAN_NATIVE.stageCenterX + panCenterXAt(frame / 30);
      expect(center - halfWidth).toBeLessThanOrEqual(0);
      expect(center + halfWidth).toBeGreaterThanOrEqual(CG_STAGE_WIDTH);
    }
    expect(CG_PAN_NATIVE.stageCenterX + panCenterXAt(0) - halfWidth).toBe(-1);
    expect(CG_PAN_NATIVE.stageCenterX + panCenterXAt(6) + halfWidth).toBe(2049);
  });
});

describe('raw prologue effect directives and cues', () => {
  it('parses the exact prologue tags and their delays', () => {
    expect(parseCgEffectDirectives('<火花>1.7</火花>')).toEqual([
      {
        kind: 'spark-start', delaySeconds: 1.7, tag: '<火花>1.7</火花>', index: 0,
      },
    ]);
    expect(parseCgEffectDirectives('<火花>')).toEqual([
      {
        kind: 'spark-start', delaySeconds: 0, tag: '<火花>', index: 0,
      },
    ]);
    expect(parseCgEffectDirectives('<关闭火花><快跑>')).toEqual([
      {
        kind: 'spark-stop', delaySeconds: 0, tag: '<关闭火花>', index: 0,
      },
    ]);
    // Native DecodeLine recognizes only <关闭火花> as Spark stop; these
    // authoring typos are ignored rather than ending the emitter.
    expect(parseCgEffectDirectives('<火焰销毁></火焰销毁>')).toEqual([]);
    expect(parseCgEffectDirectives('<火花关闭>')).toEqual([]);
    expect(parseCgEffectDirectives(
      '<黑屏2><刮花><边框>2</边框><火花>0.5</火花><关闭火花>',
    ).map((directive) => [directive.kind, directive.delaySeconds, directive.index])).toEqual([
      ['scratch-start', 0, 5],
      ['frame-start', 0, 9],
      ['spark-start', 0.5, 19],
      ['spark-stop', 0, 31],
    ]);
    expect(parseCgEffectDirectives('<平移><BIN>20</BIN>')).toEqual([
      {
        kind: 'pan-start', delaySeconds: 0, tag: '<平移>', index: 0,
      },
    ]);
    expect(parseCgEffectDirectives('<边框>2</边框>')[0].kind).toBe('frame-start');
    expect(parseCgEffectDirectives('<边框>0</边框>')[0].kind).toBe('frame-stop');
    expect(parseCgEffectDirectives('<common_effect>%%code=CJ_fire%%</common_effect>')).toEqual([]);
  });

  it('reduces directives into component state and replays delayed starts', () => {
    let state = createCgEffectState();
    expect(state).toEqual({
      scratch: false,
      spark: false,
      frame: false,
      sparkDelaySeconds: 0,
      sparkRevision: 0,
      panRevision: 0,
    });
    state = applyCgEffectDirectives(state, parseCgEffectDirectives('<睁眼><火花>1.7</火花>'));
    expect(state).toEqual({
      scratch: false,
      spark: true,
      frame: false,
      sparkDelaySeconds: 1.7,
      sparkRevision: 1,
      panRevision: 0,
    });
    state = applyCgEffectDirective(state, {
      kind: 'spark-stop', delaySeconds: 0, tag: '<关闭火花>', index: 0,
    });
    expect(state).toMatchObject({ spark: false, sparkDelaySeconds: 0, sparkRevision: 1 });
    state = applyCgEffectDirective(state, {
      kind: 'scratch-start', delaySeconds: 0, tag: '<刮花>', index: 0,
    });
    expect(state.scratch).toBe(true);
    state = applyCgEffectDirective(state, {
      kind: 'scratch-stop', delaySeconds: 0, tag: 'background change', index: 0,
    });
    expect(state.scratch).toBe(false);
    state = applyCgEffectDirective(state, {
      kind: 'spark-start', delaySeconds: 0, tag: '<火花>', index: 0,
    });
    expect(state).toMatchObject({ spark: true, sparkDelaySeconds: 0, sparkRevision: 2 });
    state = applyCgEffectDirectives(
      state,
      parseCgEffectDirectives('<边框>2</边框><平移>'),
    );
    expect(state).toMatchObject({ frame: true, panRevision: 1, spark: true });
    state = applyCgEffectDirective(state, {
      kind: 'frame-stop', delaySeconds: 0, tag: '<边框>0</边框>', index: 0,
    });
    expect(state.frame).toBe(false);
  });

  it('pins every prologue cue to the raw and compiled script lines', () => {
    expect(PROLOGUE_EFFECT_CUES).toHaveLength(9);
    expect(new Set(PROLOGUE_EFFECT_CUES.map((cue) => cue.id)).size).toBe(9);
    expect(PROLOGUE_EFFECT_CUES.some((cue) => cue.tag.includes('common_effect'))).toBe(false);

    const scratchCue = PROLOGUE_EFFECT_CUES.find((cue) => cue.kind === 'scratch-start');
    expect(scratchCue).toMatchObject({
      rawLine: 7,
      compiledLine: 42,
      tag: '<刮花>',
      background: '/images/background/storycg5.png',
    });
    const scratchStop = PROLOGUE_EFFECT_CUES.find((cue) => cue.kind === 'scratch-stop');
    expect(scratchStop).toMatchObject({
      compiledLine: 54,
      background: '/images/background/storycg5.png',
      backgroundAfter: '/images/background/打海猫.png',
    });
    const delayedSpark = PROLOGUE_EFFECT_CUES.find((cue) => cue.delaySeconds === 1.7);
    expect(delayedSpark).toMatchObject({
      rawLine: 2,
      compiledLine: 20,
      kind: 'spark-start',
      tag: '<火花>1.7</火花>',
    });
    expect(PROLOGUE_EFFECT_CUES.filter((cue) => cue.kind === 'spark-start')).toHaveLength(2);
    expect(PROLOGUE_EFFECT_CUES.filter((cue) => cue.kind === 'spark-stop')).toHaveLength(2);
    const frameCue = PROLOGUE_EFFECT_CUES.find((cue) => cue.kind === 'frame-start');
    expect(frameCue).toMatchObject({
      rawLine: 7,
      compiledLine: 42,
      tag: '<边框>2</边框>',
      background: '/images/background/storycg5.png',
    });
    const frameStop = PROLOGUE_EFFECT_CUES.find((cue) => cue.kind === 'frame-stop');
    expect(frameStop).toMatchObject({ compiledLine: 54, backgroundAfter: '/images/background/打海猫.png' });
    const panCue = PROLOGUE_EFFECT_CUES.find((cue) => cue.kind === 'pan-start');
    expect(panCue).toMatchObject({
      rawLine: 7,
      compiledLine: 42,
      tag: '<平移>',
      background: '/images/background/storycg5.png',
    });

    const lines = readFileSync(
      resolve(process.cwd(), 'public/stories/startavg/start0.txt'),
      'utf8',
    ).split(/\r?\n/);
    expect(lines[19]).toContain('Look at me, Tactical Doll M4A1');
    expect(lines[41]).toContain('storycg5.png');
    expect(lines[53]).toContain('打海猫.png');
    expect(lines[57]).toContain('You just have to die');
    expect(lines[65]).toContain('...!');
    expect(lines[71]).toContain('m16开枪.png');
  });

  it('injects frame and pan directives alongside scratch at compiled lines 42 and 54', () => {
    const markdown = Array.from({ length: 100 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectCgEffectTags(markdown, 'startavg/start0.txt').split('\n');
    expect(injected[41]).toBe(
      ':cg_effect[scratch-start,0;frame-start,0;pan-start,0] line 42',
    );
    expect(injected[53]).toBe(
      ':cg_effect[scratch-stop,0;spark-start,0;frame-stop,0] line 54',
    );
    expect(injected[19]).toBe(':cg_effect[spark-start,1.7;eye-open] line 20');
    expect(injected[27]).toBe(':cg_effect[se:m4a1_013a;clip:Shake:1] line 28');
    expect(injected[39]).toBe(':cg_effect[spark-stop,0;se:m4a1_013b;clip:Shake:1] line 40');
    expect(injected[33]).toBe(':cg_effect[clip:BlackScale:1] line 34');
    // RunFast is native listEffect1 at box-gone (line 70); StoryTeller gates
    // line 72+ until the clip finishes on the frozen backdrop.
    expect(injected[69]).toBe(':cg_effect[clip:RunFast:1] line 70');
    expect(injected[77]).toBe(':cg_effect[clip:BlackMask2:4;clip:Fire:1] line 78');
    expect(injected[83]).toBe(
      ':cg_effect[se:TiexueDie;clip:Fire:1;clip:BlackPoint1:1] line 84',
    );
    expect(injected[85]).toBe(':cg_effect[clip:BlackPoint2:1] line 86');
    // Raw line 11's stop belongs to the advance after "...!" (compiled 66),
    // landing on the RunStep/staging lines 68–70, not on the exclamation line.
    expect(injected[65]).toBe('line 66');
    expect(injected[67]).toBe(':cg_effect[spark-stop,0] line 68');
  });

  it('keeps the repository-wide Scratch occurrence inventory and neighbour tags', () => {
    expect(SCRATCH_RAW_OCCURRENCES.reduce((sum, item) => sum + item.rawLines.length, 0)).toBe(9);
    expect(SCRATCH_RAW_OCCURRENCES).toContainEqual({
      story: 'startavg/start0.txt', rawLines: [7],
    });
    expect(PROLOGUE_NEIGHBOURING_TAGS.backgroundPan).toBe('<平移>');
    expect(PROLOGUE_NEIGHBOURING_TAGS.frameBorder).toBe('<边框>2</边框>');
  });
});
