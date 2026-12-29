import { assert, test } from 'vitest';

import {
  computeSpriteGeometry, NATIVE_STAGE_WIDTH, nativeSlotX,
  PORTRAIT_REFERENCE_WIDTH_RATIO,
} from '../src/story/spriteGeometry';
import {
  effectivePortraitScale, resolvePortraitPrefab,
} from '../src/story/portraitPrefabs';

const desktop = { containerWidth: 1996, containerHeight: 1123 };
const sentinel = { scale: -1, center: [-1, -1] as const };
const expectedReferenceWidth = () => (1996 / NATIVE_STAGE_WIDTH) * 1024;

test('portrait width follows the native 2048-wide stage, not PNG resolution', () => {
  const expectedWidth = 1996 * PORTRAIT_REFERENCE_WIDTH_RATIO;
  [512, 1024, 2048].forEach((resolution) => {
    const geometry = computeSpriteGeometry({
      ...desktop, ...sentinel, naturalWidth: resolution, naturalHeight: resolution,
    });
    assert.ok(Math.abs(geometry.width - expectedWidth) < 1e-9, `${resolution}px asset`);
    assert.ok(Math.abs(geometry.height - expectedWidth) < 1e-9);
    assert.ok(Math.abs(geometry.boxWidth - expectedWidth) < 1e-9);
    assert.ok(Math.abs(geometry.boxHeight - expectedWidth) < 1e-9);
    // Centred horizontally by the parent and around the same vertical anchor.
    assert.equal(geometry.left, 0);
    assert.equal(geometry.top, 0);
    assert.equal(geometry.boxLeft, -expectedWidth / 2);
    assert.ok(Math.abs(geometry.boxTop - (1123 * 0.70 - expectedWidth / 2)) < 1e-9);
  });
});

test('Taunt Fairy is no longer enlarged relative to full-resolution T-Dolls', () => {
  const fairy = computeSpriteGeometry({
    ...desktop, ...sentinel, naturalWidth: 512, naturalHeight: 512,
  });
  const doll = computeSpriteGeometry({
    ...desktop, ...sentinel, naturalWidth: 2048, naturalHeight: 2048,
  });
  assert.deepEqual(fairy, doll);
  assert.ok(Math.abs(fairy.width - expectedReferenceWidth()) < 1e-9);
  assert.ok(Math.abs(fairy.boxTop - (1123 * 0.70 - expectedReferenceWidth() / 2)) < 1e-9);
});

test('the short viewport side is the reference on narrow or portrait screens', () => {
  const narrow = computeSpriteGeometry({
    ...sentinel,
    naturalWidth: 2048,
    naturalHeight: 2048,
    containerWidth: 800,
    containerHeight: 1200,
  });
  const narrowWidth = 800 * PORTRAIT_REFERENCE_WIDTH_RATIO;
  assert.ok(Math.abs(narrow.width - narrowWidth) < 1e-9);
  assert.ok(Math.abs(narrow.height - narrowWidth) < 1e-9);
  assert.ok(Math.abs(narrow.boxTop - (1200 * 0.70 - narrowWidth / 2)) < 1e-9);
});

test('source scale overrides enlarge or shrink around the same anchor', () => {
  const base = computeSpriteGeometry({
    ...desktop, ...sentinel, naturalWidth: 2048, naturalHeight: 2048,
  });
  const smaller = computeSpriteGeometry({
    ...desktop, scale: 0.9, center: [-1, -1], naturalWidth: 2048, naturalHeight: 2048,
  });
  const larger = computeSpriteGeometry({
    ...desktop, scale: 1.4, center: [-1, -1], naturalWidth: 2048, naturalHeight: 2048,
  });
  assert.ok(Math.abs(smaller.width - base.width * 0.9) < 1e-9);
  assert.ok(Math.abs(larger.width - base.width * 1.4) < 1e-9);
  const baseCenter = base.boxTop + base.height / 2;
  assert.ok(Math.abs((smaller.boxTop + smaller.height / 2) - baseCenter) < 1e-9);
  assert.ok(Math.abs((larger.boxTop + larger.height / 2) - baseCenter) < 1e-9);
});

test('source scale is relative to the canvas at every resolution', () => {
  const resolutions = [
    [1996, 1123],
    [1280, 720],
    [3840, 2160],
    [800, 1200],
  ];
  resolutions.forEach(([containerWidth, containerHeight]) => {
    const geometry = computeSpriteGeometry({
      containerWidth,
      containerHeight,
      naturalWidth: 2048,
      naturalHeight: 2048,
      scale: 1.27,
      center: [-1, -1],
    });
    const expected = containerWidth * PORTRAIT_REFERENCE_WIDTH_RATIO * 1.27;
    assert.ok(Math.abs(geometry.width - expected) < 1e-9);
    assert.ok(Math.abs(geometry.width / containerWidth
      - PORTRAIT_REFERENCE_WIDTH_RATIO * 1.27) < 1e-12);
  });
});

test('framed communication portraits keep their frame while using the same source scale', () => {
  const geometry = computeSpriteGeometry({
    ...desktop, ...sentinel, naturalWidth: 2048, naturalHeight: 2048, framed: true,
  });
  assert.ok(Math.abs(geometry.boxHeight - expectedReferenceWidth() * 0.6) < 1e-9);
  assert.ok(Math.abs(geometry.boxWidth - (geometry.boxHeight * 11) / 16) < 1e-9);
  assert.ok(geometry.clipPath.startsWith('polygon('));
});

test('native slots place two speakers left and right of stage centre', () => {
  assert.equal(nativeSlotX(0, 1), 0);
  assert.deepEqual([nativeSlotX(0, 2), nativeSlotX(1, 2)], [-271, 371]);
  assert.deepEqual(
    [nativeSlotX(0, 3), nativeSlotX(1, 3), nativeSlotX(2, 3)],
    [-271, 0, 371],
  );
});

test('MP40 native prefab root scale and stage anchor determine its box', () => {
  const unit = 1996 / NATIVE_STAGE_WIDTH;
  const geometry = computeSpriteGeometry({
    ...sentinel,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale: 1.35,
    ...desktop,
    nativeLayout: { offset: [0, 0], rootPosition: [0, 0] },
  });
  assert.ok(Math.abs(geometry.width - 1024 * 1.35 * unit) < 1e-9);
  assert.ok(Math.abs(geometry.boxLeft + geometry.width / 2) < 1e-9);
  assert.ok(Math.abs(geometry.boxTop - (
    (1123 / 2) + 320 * unit - geometry.height / 2
  )) < 1e-9);
});

test('Taunt Fairy root half-scale plus script Position lifts it above the textbox', () => {
  const unit = 1996 / NATIVE_STAGE_WIDTH;
  const geometry = computeSpriteGeometry({
    ...sentinel,
    naturalWidth: 512,
    naturalHeight: 512,
    scale: 0.5,
    ...desktop,
    nativeLayout: {
      rawPosition: [0, 250],
      offset: [0, 0],
      rootPosition: [0, 0],
    },
  });
  assert.ok(Math.abs(geometry.width - 1024 * 0.5 * unit) < 1e-9);
  assert.ok(Math.abs(geometry.boxTop - (
    (1123 / 2) + (320 - 250) * unit - geometry.height / 2
  )) < 1e-9);
  // At the reference 1264×711 frame the box top is 240.7px and the asset's
  // first opaque pixel (alpha bbox y=39 of512) lands at ~264.8px.
  const refUnit = 1264 / NATIVE_STAGE_WIDTH;
  const refTop = 711 / 2 + (320 - 250) * refUnit - (1024 * 0.5 * refUnit) / 2;
  assert.ok(Math.abs(refTop - 240.703125) < 1e-9);
  const visibleTop = refTop + (39 / 512) * (1024 * 0.5 * refUnit);
  assert.ok(Math.abs(visibleTop - 264.7734375) < 1e-9);
});

test('authored top-pivot prefabs centre on the runtime controller slot (A-91)', () => {
  const src = '/images/a91/pic_A91.png';
  const prefab = resolvePortraitPrefab(src, -1);
  assert.deepEqual(prefab?.pivot, [0.5, 1]);
  const scale = effectivePortraitScale(src, -1);
  assert.equal(scale, 1.35);

  const geometry = computeSpriteGeometry({
    containerWidth: 1280,
    containerHeight: 720,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 0], offset: [0, 0], rootPosition: [0, 0] },
  });
  // 1024 logical units × 1.35 × (1280 / 2048) = 864 px, centred at the
  // controller slot y = 360 + 320 × 0.625 = 560 px.
  assert.ok(Math.abs(geometry.width - 864) < 1e-9);
  assert.ok(Math.abs(geometry.height - 864) < 1e-9);
  assert.equal(geometry.left, 0);
  assert.equal(geometry.top, 0);
  assert.ok(Math.abs(geometry.boxTop - 128) < 1e-9);
  assert.ok(Math.abs(geometry.boxLeft + 432) < 1e-9);

  // Same story on a 2560×1600 window: the stage matches width, so the
  // 1728 px portrait spans y=336..2064 instead of hanging from y=1200.
  const wide = computeSpriteGeometry({
    containerWidth: 2560,
    containerHeight: 1600,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 0], offset: [0, 0], rootPosition: [0, 0] },
  });
  assert.ok(Math.abs(wide.width - 1728) < 1e-9);
  assert.ok(Math.abs(wide.boxTop - 336) < 1e-9);
  assert.ok(Math.abs(wide.boxLeft + 864) < 1e-9);

  // Script <Position>0,250</Position> still shifts the whole controller up.
  const shifted = computeSpriteGeometry({
    containerWidth: 1280,
    containerHeight: 720,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 250], offset: [0, 0], rootPosition: [0, 0] },
  });
  assert.ok(Math.abs(shifted.boxTop - (128 - 250 * (1280 / NATIVE_STAGE_WIDTH))) < 1e-9);
});

test('top-pivot and centre-pivot donor prefabs place their art identically', () => {
  const top = resolvePortraitPrefab('/images/9a91/pic_9A91.png', -1);
  const centre = resolvePortraitPrefab('/images/mp40/pic_MP40.png', -1);
  assert.deepEqual(top?.pivot, [0.5, 1]);
  assert.deepEqual(centre?.pivot, [0.5, 0.5]);
  const topScale = effectivePortraitScale('/images/9a91/pic_9A91.png', -1);
  const centreScale = effectivePortraitScale('/images/mp40/pic_MP40.png', -1);
  assert.equal(topScale, 1.35);
  assert.equal(centreScale, 1.35);
  const input = {
    containerWidth: 1280,
    containerHeight: 720,
    naturalWidth: 2048,
    naturalHeight: 2048,
    center: [-1, -1] as const,
    nativeLayout: {
      rawPosition: [0, 0] as [number, number],
      offset: [0, 0] as [number, number],
      rootPosition: [0, 0] as [number, number],
    },
  };
  assert.deepEqual(
    computeSpriteGeometry({ ...input, scale: topScale }),
    computeSpriteGeometry({ ...input, scale: centreScale }),
  );
});

test('native 360p 9A-91 stage frame matches the centre-pivot controller geometry', () => {
  const geometry = computeSpriteGeometry({
    containerWidth: 640,
    containerHeight: 360,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale: 1.35,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 0], offset: [0, 0], rootPosition: [0, 0] },
  });
  // Logical 1024×1024 controller × 1.35, with 640/2048 = 0.3125 px per unit.
  assert.ok(Math.abs(geometry.width - 432) < 1e-9);
  assert.ok(Math.abs(geometry.boxLeft + 216) < 1e-9);
  assert.ok(Math.abs(geometry.boxTop - 64) < 1e-9);
  // pic_9A91.png alpha bbox starts at source row 58 (alpha > 128).
  const visibleTop = geometry.boxTop + (58 / 2048) * geometry.height;
  assert.ok(Math.abs(visibleTop - 76.234375) < 1e-9);
  // Native raw frames-1s/frame-155.png..frame-157.png show the red beret's
  // first warm pixels at row 76 (not the old top-pivot row ~292).
  assert.ok(Math.abs(visibleTop - 76) < 0.5);
});

test('BOSS-8 uses the fixed 1024 controller canvas, not its 1536 donor rect, at 2560×1600', () => {
  const src = '/images/boss-8/BOSS-8.png';
  assert.equal(resolvePortraitPrefab(src, -1)?.size, 1536);
  const scale = effectivePortraitScale(src, -1);
  assert.equal(scale, 1.55);
  const geometry = computeSpriteGeometry({
    containerWidth: 2560,
    containerHeight: 1600,
    naturalWidth: 1024,
    naturalHeight: 1024,
    scale,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 0], offset: [0, 0], rootPosition: [0, 0] },
  });
  // 1024 × 1.55 × (2560 / 2048) = 1984 px, centred at y=1200.
  assert.ok(Math.abs(geometry.width - 1984) < 1e-9);
  assert.ok(Math.abs(geometry.height - 1984) < 1e-9);
  assert.ok(Math.abs(geometry.boxLeft + 992) < 1e-9);
  assert.ok(Math.abs(geometry.boxTop - 208) < 1e-9);
  // The old donor-size factor produced 2976 px (116% of the viewport).
  assert.ok(geometry.width < 2560);
});

test('StG44 and M4A1 sprite sizes at 2560×1600 follow orderScale/root rules only', () => {
  const stg = '/images/stg44/pic_STG44_D.png';
  const stgScale = effectivePortraitScale(stg, -1);
  assert.equal(stgScale, 1.35);
  const stgGeometry = computeSpriteGeometry({
    containerWidth: 2560,
    containerHeight: 1600,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale: stgScale,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 0], offset: [0, 0], rootPosition: [0, 0] },
  });
  assert.ok(Math.abs(stgGeometry.width - 1728) < 1e-9);
  assert.ok(Math.abs(stgGeometry.height - 1728) < 1e-9);
  assert.ok(Math.abs(stgGeometry.boxLeft + 864) < 1e-9);
  assert.ok(Math.abs(stgGeometry.boxTop - 336) < 1e-9);

  const m4 = '/images/m4a1/pic_M4A1_D.png';
  assert.equal(resolvePortraitPrefab(m4, -1)?.rootScale, 2);
  const m4Scale = effectivePortraitScale(m4, -1);
  // The sprite's orderScale entry replaces the prefab's 2.0 root scale.
  assert.equal(m4Scale, 1.4);
  const m4Geometry = computeSpriteGeometry({
    containerWidth: 2560,
    containerHeight: 1600,
    naturalWidth: 2048,
    naturalHeight: 2048,
    scale: m4Scale,
    center: [-1, -1],
    nativeLayout: { rawPosition: [0, 0], offset: [0, 0], rootPosition: [0, 0] },
  });
  assert.ok(Math.abs(m4Geometry.width - 1792) < 1e-9);
  assert.ok(Math.abs(m4Geometry.height - 1792) < 1e-9);
  assert.ok(Math.abs(m4Geometry.boxLeft + 896) < 1e-9);
  assert.ok(Math.abs(m4Geometry.boxTop - 304) < 1e-9);
});

test('artwork normalization offsets recenter repacked expression portraits', () => {
  const unit = desktop.containerWidth / NATIVE_STAGE_WIDTH;
  const layout = {
    rawPosition: [0, 0] as [number, number],
    offset: [0, 0] as [number, number],
    rootPosition: [0, 0] as [number, number],
  };
  const baseInput = {
    ...desktop,
    naturalWidth: 1024,
    naturalHeight: 1024,
    scale: 1.4,
    center: [-1, -1] as const,
    nativeLayout: layout,
  };
  const base = computeSpriteGeometry(baseInput);
  const shifted = computeSpriteGeometry({
    ...baseInput,
    nativeLayout: {
      ...layout,
      artworkOffset: [-27.348, 3.48],
    },
  });
  assert.ok(Math.abs(shifted.boxLeft - (base.boxLeft - 27.348 * unit)) < 1e-9);
  assert.ok(Math.abs(shifted.boxTop - (base.boxTop - 3.48 * unit)) < 1e-9);
  assert.equal(shifted.width, base.width);
  assert.equal(shifted.height, base.height);

  // Authored script Position y still stacks with the artwork recentering.
  const scripted = computeSpriteGeometry({
    ...baseInput,
    nativeLayout: {
      ...layout,
      rawPosition: [0, 250],
      artworkOffset: [0, 3.48],
    },
  });
  assert.ok(Math.abs(scripted.boxTop - (base.boxTop - 253.48 * unit)) < 1e-9);
});
