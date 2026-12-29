import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NATIVE_FX, nativeFxAbovePortraits, type FxParticleSpec } from '../src/story/nativeCommonFx';
import { sampleNativeSpawn } from '../src/story/nativeParticleSim';

function seeded(): () => number {
  let state = 1234567;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

interface SpawnRange {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minVx: number;
  maxVx: number;
  minVy: number;
  maxVy: number;
}

function spawnRanges(spec: FxParticleSpec, count = 60000): SpawnRange {
  const rng = seeded();
  const range: SpawnRange = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minVx: Infinity,
    maxVx: -Infinity,
    minVy: Infinity,
    maxVy: -Infinity,
  };
  for (let i = 0; i < count; i += 1) {
    const sample = sampleNativeSpawn(spec, rng, 0);
    range.minX = Math.min(range.minX, sample.px);
    range.maxX = Math.max(range.maxX, sample.px);
    range.minY = Math.min(range.minY, sample.py);
    range.maxY = Math.max(range.maxY, sample.py);
    range.minVx = Math.min(range.minVx, sample.vx);
    range.maxVx = Math.max(range.maxVx, sample.vx);
    range.minVy = Math.min(range.minVy, sample.vy);
    range.maxVy = Math.max(range.maxVy, sample.vy);
  }
  return range;
}

describe('native CJ_fire full-stage 3D emitters', () => {
  it('carries recovered ShapeModule transforms, 3D size and emitter rotation', () => {
    const fire = NATIVE_FX.CJ_fire;
    expect(fire.particles.map((p) => p.node)).toEqual(['juyuan_hy01', 'juyuan_hy02', 'juyuan_hx']);
    expect(fire.particles.map((p) => p.sortingOrder)).toEqual([42, 41, 42]);
    const [hy01, hy02, hx] = fire.particles;
    expect(hy01).toMatchObject({
      shape: {
        type: 4,
        angle: 0.10021243989467621,
        radius: 0.8986583948135376,
        position: [0, -5.369999885559082, 0],
        rotation: [-90, 0, 0],
        scale: [13, 1, 4],
      },
      size3D: true,
      size: [6, 10],
      sizeY: [4, 12],
      startSizeZ: [1, 1],
      emitterRotation: [0, 0, 0, 1],
      renderScale: 100,
    });
    expect(hy02).toMatchObject({
      shape: {
        type: 5,
        position: [0, 0, -6],
        rotation: [0, 0, 0],
        scale: [25, 0, 2],
      },
      size3D: false,
      emitterRotation: [-0.7071068, 0, 0, 0.7071068],
      renderScale: 100,
    });
    expect(hx).toMatchObject({
      shape: {
        type: 12,
        angle: 25,
        radius: 1,
        position: [0, -6.03000020980835, 0],
        rotation: [0, 0, 0],
        scale: [12, 1, 1],
      },
      size3D: false,
      emitterRotation: [0, 0, 0, 1],
      renderScale: 100,
    });
    ['juyuan_hy01', 'juyuan_hy02', 'juyuan_hx'].forEach((node) => {
      expect(nativeFxAbovePortraits('CJ_fire'), node).toBe(false);
    });
  });

  it('projects the rotated wide cone disk to a horizontal bottom line', () => {
    const hy01 = NATIVE_FX.CJ_fire.particles[0];
    const range = spawnRanges(hy01);
    // Base disk radius .898658 × shape scale X13 × hierarchy100 = ±1168 px.
    expect(range.minX).toBeLessThan(-1160);
    expect(range.maxX).toBeGreaterThan(1160);
    // shape rotation -90° X and shape position y -5.37 ×100 put every birth
    // on one bottom line: centre-origin yUp -537 (top-down normalized .9661).
    expect(range.minY).toBeCloseTo(-537, 1);
    expect(range.maxY).toBeCloseTo(-537, 1);
    // Tiny cone angle .100212°: almost parallel, straight up, no lateral fan.
    expect(range.minVy).toBeCloseTo(150, 1);
    expect(range.maxVy).toBeCloseTo(200, 1);
    expect(Math.max(Math.abs(range.minVx), Math.abs(range.maxVx))).toBeLessThan(0.5);
  });

  it('applies hy02 -90° X rotation: full-width bottom box sheet rising straight up', () => {
    const hy02 = NATIVE_FX.CJ_fire.particles[1];
    const range = spawnRanges(hy02);
    // Box X scale25 ×100 = ±1250 px around stage centre.
    expect(range.minX).toBeLessThan(-1240);
    expect(range.maxX).toBeGreaterThan(1240);
    // Shape z -6 + emitter +1.22 Y = -4.78 ×100 = -478, box z scale2 → ±100:
    // centre-origin yUp -578..-378 → top-down normalized .8281...1.0017.
    expect(range.minY).toBeCloseTo(-578, 1);
    expect(range.maxY).toBeCloseTo(-378, 1);
    // Box emits along emitter +Z; rotated -90° X becomes world +Y, no fan.
    expect(range.minVx).toBe(0);
    expect(range.maxVx).toBe(0);
    expect(range.minVy).toBeCloseTo(100, 1);
    expect(range.maxVy).toBeCloseTo(150, 1);
  });

  it('treats hx SingleSidedEdge radius as half-length across the full width', () => {
    const hx = NATIVE_FX.CJ_fire.particles[2];
    const range = spawnRanges(hx);
    // radius1 × shape scale X12 × hierarchy100 = ±1200 px.
    expect(range.minX).toBeLessThan(-1190);
    expect(range.maxX).toBeGreaterThan(1190);
    // Shape y -6.03 ×100 = -603 below the stage, emitting along Edge +Y.
    expect(range.minY).toBeCloseTo(-603, 2);
    expect(range.maxY).toBeCloseTo(-603, 2);
    expect(range.minVx).toBe(0);
    expect(range.maxVx).toBe(0);
    expect(range.minVy).toBeCloseTo(150, 1);
    expect(range.maxVy).toBeCloseTo(250, 1);
  });

  it('runtime uses the generic 3D simulator and draws native 3D size axes', () => {
    const overlay = fs.readFileSync(new URL('../src/components/viewer/NativeCommonFxOverlay.vue', import.meta.url), 'utf8');
    expect(overlay).toContain("from '../../story/nativeParticleSim'");
    expect(overlay).toContain('const next = advancePool(pool, step, (particle) => {');
    expect(overlay).toContain('rt.pools[index] = next;');
    expect(overlay).toContain('let drawW = p.size * spec.renderScale * stageScale * factorX;');
    expect(overlay).toContain('let drawH = p.sizeY * spec.renderScale * stageScale * factorY;');
    const [hy01] = NATIVE_FX.CJ_fire.particles;
    expect(hy01.size3D).toBe(true);
    expect(hy01.sizeY).toEqual([4, 12]);
  });
});
