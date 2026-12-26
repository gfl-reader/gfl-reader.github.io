import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NATIVE_FX, nativeFxAbovePortraits, type FxParticleSpec } from '../src/story/nativeCommonFx';
import { sampleFireEmission } from '../src/story/nativeFireFx';

function seeded(): () => number {
  let state = 1234567;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

interface FireRange {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minVx: number;
  maxVx: number;
  minVy: number;
  maxVy: number;
}

function sampleRanges(spec: FxParticleSpec, count = 60000): FireRange {
  const rng = seeded();
  const range: FireRange = {
    minX: Infinity, maxX: -Infinity,
    minY: Infinity, maxY: -Infinity,
    minVx: Infinity, maxVx: -Infinity,
    minVy: Infinity, maxVy: -Infinity,
  };
  for (let i = 0; i < count; i += 1) {
    const rawSpeed = spec.speed[0] + (spec.speed[1] - spec.speed[0]) * rng();
    const normalized = (rawSpeed * spec.renderScale) / 1152;
    const sample = sampleFireEmission(spec, rng, normalized);
    if (!sample) throw new Error(`no emission for ${spec.node}`);
    range.minX = Math.min(range.minX, sample.birthX);
    range.maxX = Math.max(range.maxX, sample.birthX);
    range.minY = Math.min(range.minY, sample.birthY);
    range.maxY = Math.max(range.maxY, sample.birthY);
    range.minVx = Math.min(range.minVx, sample.vx);
    range.maxVx = Math.max(range.maxVx, sample.vx);
    range.minVy = Math.min(range.minVy, sample.vy);
    range.maxVy = Math.max(range.maxVy, sample.vy);
  }
  return range;
}

describe('native CJ_fire full-stage emitters', () => {
  it('carries recovered ShapeModule transforms, 3D size and NoiseModule metadata', () => {
    const fire = NATIVE_FX.CJ_fire;
    expect(fire.particles.map((p) => p.node)).toEqual(['juyuan_hy01', 'juyuan_hy02', 'juyuan_hx']);
    expect(fire.particles.map((p) => p.sortingOrder)).toEqual([42, 41, 42]);
    const [hy01, hy02, hx] = fire.particles;
    expect(hy01).toMatchObject({
      shapeType: 4,
      shapePosition: [0, -5.369999885559082, 0],
      shapeRotation: [-90, 0, 0],
      shapeScale: [13, 1, 4],
      noiseFrequency: 1,
      size3D: true,
      size: [6, 10],
      sizeY: [4, 12],
      emitterRotation: [0, 0, 0, 1],
    });
    expect(hy02).toMatchObject({
      shapeType: 5,
      shapePosition: [0, 0, -6],
      shapeRotation: [0, 0, 0],
      shapeScale: [25, 0, 2],
      noiseFrequency: 1,
      size3D: false,
      emitterRotation: [-0.7071068286895752, 0, 0, 0.7071068286895752],
    });
    expect(hy02.sizeY).toEqual(hy02.size);
    expect(hx).toMatchObject({
      shapeType: 12,
      shapePosition: [0, -6.03000020980835, 0],
      shapeRotation: [0, 0, 0],
      shapeScale: [12, 1, 1],
      noiseFrequency: 0.5,
      size3D: false,
      emitterRotation: [0, 0, 0, 1],
    });
    expect(hy01.noiseStrengthMin).toBeCloseTo(-0.2, 6);
    expect(hy01.noiseStrengthMax).toBeCloseTo(0.2, 6);
    expect(hy02.noiseStrengthMin).toBeCloseTo(-0.2, 6);
    expect(hy02.noiseStrengthMax).toBeCloseTo(0.2, 6);
    expect(hx.noiseStrengthMin).toBeCloseTo(-0.5, 6);
    expect(hx.noiseStrengthMax).toBeCloseTo(0.5, 6);
    ['juyuan_hy01', 'juyuan_hy02', 'juyuan_hx'].forEach((node) => {
      expect(nativeFxAbovePortraits('CJ_fire'), node).toBe(false);
    });
  });

  it('spawns the wide cone disk as a bottom-edge line across the full 16:9 width', () => {
    const [hy01] = NATIVE_FX.CJ_fire.particles;
    const range = sampleRanges(hy01);
    // Wide horizontal base disk: beyond both 16:9 edges, flat at the bottom.
    expect(range.minX).toBeLessThan(-0.05);
    expect(range.maxX).toBeGreaterThan(1.05);
    expect(range.minY).toBeCloseTo(0.966, 3);
    expect(range.maxY).toBeCloseTo(0.966, 3);
    // Cone angle is tiny (0.100212°) so it rises nearly parallel, not sideways.
    expect(range.minVy).toBeLessThan(-0.12);
    expect(range.maxVy).toBeGreaterThan(-0.17);
    expect(Math.max(Math.abs(range.minVx), Math.abs(range.maxVx))).toBeLessThan(0.0002);
    // Native 3D start size is wider than tall on average (X 6..10, Y 4..12).
    expect(hy01.size3D).toBe(true);
    expect(hy01.sizeY).toEqual([4, 12]);
  });

  it('applies hy02 -90° X rotation: bottom box sheet width 2500 units rising straight up', () => {
    const hy02 = NATIVE_FX.CJ_fire.particles[1];
    const range = sampleRanges(hy02);
    // Box x extents ±12.5 local × 100 hierarchy scale = ±1250 px around centre.
    expect(range.minX).toBeCloseTo(-0.1103515625, 3);
    expect(range.maxX).toBeCloseTo(1.1103515625, 3);
    // Shape position z=-6 and emitter +1.22 Y rotate to y=-478 px from centre;
    // box z scale 2 gives ±100 px: stage top-down y 954..1154 of 1152.
    expect(range.minY).toBeCloseTo(954 / 1152, 3);
    expect(range.maxY).toBeCloseTo(1154 / 1152, 3);
    // Box emits along local +Z; after -90° X that is world +Y, with no fan.
    expect(range.minVx).toBe(0);
    expect(range.maxVx).toBe(0);
    expect(range.minVy).toBeCloseTo(-(1.5 * 100) / 1152, 3);
    expect(range.maxVy).toBeCloseTo(-(1.0 * 100) / 1152, 3);
  });

  it('treats hx SingleSidedEdge radius as half-length across the full stage width', () => {
    const hx = NATIVE_FX.CJ_fire.particles[2];
    const range = sampleRanges(hx);
    // ±radius(1) × shape scale X(12) × hierarchy(100) = ±1200 px around centre.
    expect(range.minX).toBeCloseTo(-0.0859375, 3);
    expect(range.maxX).toBeCloseTo(1.0859375, 3);
    // Shape local y=-6.03 sits just below the bottom edge before rising.
    expect(range.minY).toBeCloseTo(1.0234375, 3);
    expect(range.maxY).toBeCloseTo(1.0234375, 3);
    expect(range.minVx).toBe(0);
    expect(range.maxVx).toBe(0);
    // Edge emits along local +Y: 1.5..2.5 native × 100 = 150..250 px/s upward.
    expect(range.minVy).toBeCloseTo(-(2.5 * 100) / 1152, 3);
    expect(range.maxVy).toBeCloseTo(-(1.5 * 100) / 1152, 3);
  });

  it('trajectories of all three emitters span the stage height over their lifetimes', () => {
    const rng = seeded();
    for (const spec of NATIVE_FX.CJ_fire.particles) {
      let minY = Infinity;
      let maxY = -Infinity;
      let minX = Infinity;
      let maxX = -Infinity;
      for (let i = 0; i < 4000; i += 1) {
        const rawSpeed = spec.speed[0] + (spec.speed[1] - spec.speed[0]) * rng();
        const normalized = (rawSpeed * spec.renderScale) / 1152;
        const sample = sampleFireEmission(spec, rng, normalized);
        if (!sample) throw new Error(`no emission for ${spec.node}`);
        const life = spec.life[0] + (spec.life[1] - spec.life[0]) * rng();
        const ax = (spec.forceX[0] * spec.renderScale) / 2048;
        for (const age of [life * 0.5, life]) {
          const x = sample.birthX + sample.vx * age + 0.5 * ax * age * age;
          const y = sample.birthY + sample.vy * age;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
      // Every emitter reaches from the bottom band to the top of the stage
      // and spans the full 16:9 width while doing so.
      expect(maxY, spec.node).toBeGreaterThan(0.3);
      expect(minY, spec.node).toBeLessThan(0.2);
      expect(minX, spec.node).toBeLessThan(0.05);
      expect(maxX, spec.node).toBeGreaterThan(0.95);
    }
  });

  it('runtime samples transformed shapes and draws native 3D particle sizes', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain("import { sampleFireEmission } from '../../story/nativeFireFx';");
    expect(overlay).toContain("if (pool.code === 'CJ_fire') {");
    expect(overlay).toContain('const fire = sampleFireEmission(spec, rng, normalized);');
    expect(overlay).toContain('const sizeY = spec.size3D ? lerp(spec.sizeY[0], spec.sizeY[1], rng()) : size;');
    expect(overlay).toContain('const rawDrawW = p.size * spec.renderScale * stageScale * factor;');
    expect(overlay).toContain('const rawDrawH = p.sizeY * spec.renderScale * stageScale * factor;');
    const [hy01, , hx] = NATIVE_FX.CJ_fire.particles;
    expect((Math.abs(hy01.noiseStrengthMax) * hy01.renderScale) / 2048).toBeCloseTo(0.009765625, 8);
    expect((Math.abs(hx.noiseStrengthMax) * hx.renderScale) / 2048).toBeCloseTo(0.0244140625, 8);
    expect(hx.noiseFrequency).toBe(0.5);
  });
});
