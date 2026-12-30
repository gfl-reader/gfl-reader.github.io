import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import { credits2StageGeometry } from '../src/components/viewer/NativeOldEdCreditsLayer.vue';

const STAGE_W = 2048;
const STAGE_H = 1152;

function centeredStagePoint(
  left: number,
  top: number,
  scale: number,
  pointX: number,
  pointY: number,
): { x: number; y: number } {
  return {
    x: left + (pointX - STAGE_W / 2) * scale,
    y: top + (pointY - STAGE_H / 2) * scale,
  };
}

describe('credits2 native stage centering', () => {
  it('keeps desktop 1920x1080 reference positioning byte-for-byte', () => {
    const g = credits2StageGeometry({
      width: 1920,
      height: 1080,
      innerWidth: 1920,
      innerHeight: 1080,
      logicalWidth: 1920,
      logicalHeight: 1080,
      screenWidth: 1920,
      screenHeight: 1080,
      visualViewport: null,
      forceLandscape: false,
      compact: false,
    });
    expect(g.left).toBeNull();
    expect(g.top).toBeNull();
    expect(g.scale).toBe(0.9375);
    expect(g.transform).toBe('translate(-50%, -50%) scale(0.9375)');
    expect(g.offsetX).toBe(0);
    expect(g.offsetY).toBe(0);
    // Closing cards use native 2048x1152 stage coordinates.
    const thanks = centeredStagePoint(960, 540, g.scale, 724, 526);
    expect(thanks.x).toBeCloseTo(960 - (1024 - 724) * 0.9375, 6);
    expect(thanks.y).toBeCloseTo(540 + (526 - 576) * 0.9375, 6);
  });

  it('centers the stage on the visible physical display in portrait compact', () => {
    const g = credits2StageGeometry({
      width: 390,
      height: 780,
      innerWidth: 390,
      innerHeight: 780,
      logicalWidth: 390,
      logicalHeight: 780,
      screenWidth: 390,
      screenHeight: 844,
      visualViewport: {
        width: 390, height: 780, offsetLeft: 0, offsetTop: 0, scale: 1,
      },
      forceLandscape: false,
      compact: true,
    });
    expect(g.left).toBe(195);
    expect(g.top).toBe(390);
    expect(g.scale).toBeCloseTo(Math.min(390 / STAGE_W, 780 / STAGE_H), 8);
    expect(g.transform).toBe(`translate(-50%, -50%) scale(${g.scale})`);
    expect(g.offsetX).toBeCloseTo(g.left! - (STAGE_W * g.scale) / 2, 8);
    expect(g.offsetY).toBeCloseTo(g.top! - (STAGE_H * g.scale) / 2, 8);
    // Stage center lands on the visible display center, not the 100lvh center.
    expect(centeredStagePoint(g.left!, g.top!, g.scale, 1024, 576))
      .toEqual({ x: 195, y: 390 });
  });

  it('centers the forced-landscape rotated stage on the physical screen center', () => {
    // #app is rotated 90deg: rootEl client box (844x390) is the logical box,
    // while visualViewport/screen stay in physical portrait axes (390x844).
    const rootHeight = 390;
    const g = credits2StageGeometry({
      width: 844,
      height: rootHeight,
      innerWidth: 390,
      innerHeight: 844,
      logicalWidth: 844,
      logicalHeight: 390,
      screenWidth: 390,
      screenHeight: 844,
      visualViewport: {
        width: 390, height: 780, offsetLeft: 0, offsetTop: 0, scale: 1,
      },
      forceLandscape: true,
      compact: true,
    });
    expect(g.scale).toBeCloseTo(Math.min(780 / STAGE_W, 390 / STAGE_H), 8);
    // Inverse of logical (x, y) -> physical (rootHeight - y, x).
    expect(g.left).toBe(390);
    expect(g.top).toBe(rootHeight - 195);
    expect(rootHeight - g.top!).toBe(195);
    expect(g.offsetX).toBeCloseTo(g.left! - (STAGE_W * g.scale) / 2, 8);
    expect(g.offsetY).toBeCloseTo(g.top! - (STAGE_H * g.scale) / 2, 8);
  });

  it('falls back to sane physical dimensions when clientWidth/clientHeight are 0', () => {
    const g = credits2StageGeometry({
      width: 0,
      height: 0,
      innerWidth: 390,
      innerHeight: 844,
      logicalWidth: 390,
      logicalHeight: 844,
      screenWidth: 390,
      screenHeight: 844,
      visualViewport: null,
      forceLandscape: false,
      compact: true,
    });
    expect(Number.isFinite(g.scale)).toBe(true);
    expect(g.scale).toBeGreaterThan(0);
    expect(g.left).toBe(195);
    expect(g.top).toBe(422);
    expect(Number.isFinite(g.offsetX)).toBe(true);
    expect(Number.isFinite(g.offsetY)).toBe(true);
  });

  it('wires the shared geometry and viewport listeners in both native layers', () => {
    const native = fs.readFileSync('src/components/viewer/NativeOldEdCreditsLayer.vue', 'utf8');
    const slowShock = fs.readFileSync('src/components/viewer/SlowShockCreditsLayer.vue', 'utf8');
    [native, slowShock].forEach((source) => {
      expect(source).toContain('credits2StageGeometry({');
      expect(source).toContain('forceLandscapeActive()');
      expect(source).toContain('logicalViewportSize(innerWidth, innerHeight)');
      expect(source).toContain("document.documentElement.dataset.logicalCompact === 'true'");
      expect(source).toContain('stagePlacement.value = geometry.left === null || geometry.top === null');
      expect(source).toContain("window.addEventListener('resize', onViewportResize)");
      expect(source).toContain("window.addEventListener('orientationchange', onViewportResize)");
      expect(source).toContain("window.visualViewport?.addEventListener('resize', onViewportResize)");
      expect(source).toContain("window.removeEventListener('resize', onViewportResize)");
      expect(source).toContain('new ResizeObserver(measureStage)');
      expect(source).toContain('left: 50%;');
      expect(source).toContain('top: 50%;');
      expect(source).not.toContain('margin-left: -1024px');
      expect(source).not.toContain('margin-top: -576px');
    });
    expect(slowShock).toMatch(/import \{[^}]*credits2StageGeometry \} from '\.\/NativeOldEdCreditsLayer\.vue';/);
  });
});
