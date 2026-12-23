import { assert, test } from 'vitest';

import {
  computeSpriteGeometry, NATIVE_STAGE_WIDTH, nativeSlotX,
  PORTRAIT_REFERENCE_WIDTH_RATIO,
} from '../src/story/spriteGeometry';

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
    nativeLayout: { pivot: [0.5, 0.5], offset: [0, 0], rootPosition: [0, 0] },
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
      pivot: [0.5, 0.5],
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
