import { assert, test } from 'vitest';

import {
  computeSpriteGeometry, INTERPRETER_PORTRAIT_WIDTH_RATIO,
} from '../src/story/spriteGeometry';

const desktop = { containerWidth: 1996, containerHeight: 1123 };
const sentinel = { scale: -1, center: [-1, -1] as const };

test('portrait width follows the interpreter canvas proportion, not PNG resolution', () => {
  const expectedWidth = 1123 * INTERPRETER_PORTRAIT_WIDTH_RATIO;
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
  assert.ok(Math.abs(fairy.width - 797.33) < 1e-9);
  assert.ok(Math.abs(fairy.boxTop - 387.435) < 1e-9);
});

test('the short viewport side is the reference on narrow or portrait screens', () => {
  const narrow = computeSpriteGeometry({
    ...sentinel,
    naturalWidth: 2048,
    naturalHeight: 2048,
    containerWidth: 800,
    containerHeight: 1200,
  });
  assert.equal(narrow.width, 568);
  assert.equal(narrow.height, 568);
  assert.equal(narrow.boxTop, 1200 * 0.70 - 284);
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
    const expected = Math.min(containerWidth, containerHeight)
      * INTERPRETER_PORTRAIT_WIDTH_RATIO * 1.27;
    assert.ok(Math.abs(geometry.width - expected) < 1e-9);
    assert.ok(Math.abs(geometry.width / Math.min(containerWidth, containerHeight)
      - INTERPRETER_PORTRAIT_WIDTH_RATIO * 1.27) < 1e-12);
  });
});

test('framed communication portraits keep their frame while using the same source scale', () => {
  const geometry = computeSpriteGeometry({
    ...desktop, ...sentinel, naturalWidth: 2048, naturalHeight: 2048, framed: true,
  });
  assert.ok(Math.abs(geometry.boxHeight - 797.33 * 0.6) < 1e-9);
  assert.ok(Math.abs(geometry.boxWidth - (geometry.boxHeight * 11) / 16) < 1e-9);
  assert.ok(geometry.clipPath.startsWith('polygon('));
});
