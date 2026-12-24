import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { assert, test } from 'vitest';

import {
  effectivePortraitScale, resolvePortraitPrefab,
} from '../src/story/portraitPrefabs';

/** Painted-figure bounds measured from each mirrored PNG's alpha >= 32 mask. */
const REFERENCE = {
  src: '/images/ar15/pic_AR15.png',
  widthFraction: 1392 / 2048,
  heightFraction: 1759 / 2048,
};
const T_VARIANT = {
  src: '/images/ar15/AR15_T.png',
  widthFraction: 782 / 1024,
  heightFraction: 989 / 1024,
};

function chapterZeroAr15Sources(): string[] {
  const root = join(process.cwd(), 'public', 'stories');
  const files = [
    join(root, 'startavg', 'start0.txt'),
    ...readdirSync(root)
      .filter((name) => /^0-.*\.txt$/.test(name))
      .map((name) => join(root, name)),
  ];
  const sources = new Set<string>();
  files.forEach((file) => {
    const text = readFileSync(file, 'utf8');
    Array.from(text.matchAll(/\/images\/ar15\/[^"\\\s]+/g))
      .forEach((match) => { sources.add(match[0]); });
  });
  return [...sources].sort();
}

interface ContentBounds {
  widthFraction: number;
  heightFraction: number;
}

function visiblePortraitSize(
  src: string,
  bounds: ContentBounds,
): { width: number; height: number } {
  // The visible runtime Image spans 1024 logical units × effective scale.
  const canvas = 1024 * effectivePortraitScale(src, -1);
  return {
    width: canvas * bounds.widthFraction,
    height: canvas * bounds.heightFraction,
  };
}

test('all chapter 0 AR-15 variants share the pic_AR15 painted-figure size', () => {
  const sources = chapterZeroAr15Sources();
  assert.deepEqual(sources, [REFERENCE.src, T_VARIANT.src].sort());

  const reference = visiblePortraitSize(REFERENCE.src, REFERENCE);
  const target = visiblePortraitSize(T_VARIANT.src, T_VARIANT);
  // Same visible figure height and width within 1 logical unit (0.08%).
  assert.ok(
    Math.abs(target.height - reference.height) < 1,
    `AR15_T visible height ${target.height} vs pic_AR15 ${reference.height}`,
  );
  assert.ok(
    Math.abs(target.width - reference.width) < 1,
    `AR15_T visible width ${target.width} vs pic_AR15 ${reference.width}`,
  );

  // Before correction AR15_T rendered ~12.4% larger than pic_AR15:
  // 989/1024 × 1536 = 1483.5 vs 1759/2048 × 1536 = 1319.25 logical units.
  assert.ok(Math.abs(reference.height - 1319.25) < 1e-9);
  assert.ok(Math.abs(target.height - 1319.25) < 1);
});

test('AR15_T keeps native prefab metadata but applies the artwork correction', () => {
  const reference = resolvePortraitPrefab(REFERENCE.src, -1);
  const target = resolvePortraitPrefab(T_VARIANT.src, -1);
  assert.equal(reference?.scale, 1.5);
  assert.equal(target?.scale, 1.5);
  assert.equal(reference?.rootScale, 2);
  assert.equal(target?.rootScale, 2);
  assert.equal(reference?.artworkScale, 1);
  assert.equal(target?.artworkScale, 0.8896537616272358);
  assert.deepEqual(reference?.artworkOffset, [0, 0]);
  assert.ok(Math.abs((target?.artworkOffset[1] ?? 0) - 46.55944995783323) < 1e-9);
  assert.equal(effectivePortraitScale(REFERENCE.src, -1), 1.5);
  assert.ok(Math.abs(effectivePortraitScale(T_VARIANT.src, -1) - 1.33448064244) < 1e-9);
  // Positive script <Scale> still multiplies the native root localScale and
  // then the same artwork correction, rather than the orderScale override.
  assert.ok(Math.abs(effectivePortraitScale(T_VARIANT.src, 0.9) - 1.601376770908) < 1e-9);
});

test('artwork normalization leaves other AR-15 variants and characters native', () => {
  const nativeOnly: Array<[string, number]> = [
    ['/images/ar15/pic_AR15_1.png', 1.5],
    ['/images/ar15/pic_AR15_D.png', 1.5],
    ['/images/ar15/AR15(6).png', 1.5],
    ['/images/ar15/AR15(7).png', 1.5],
    ['/images/ar15/pic_AR15_4508.png', 2],
    ['/images/m4a1/pic_M4A1.png', 1.4],
    ['/images/m4a1/M4A1_T.png', 1.4],
    ['/images/m4a1/M4A1_SAD.png', 1.4],
    ['/images/m16/pic_M16A1.png', 1.25],
    ['/images/m16/M16A1_T.png', 1.25],
    ['/images/sopii/pic_M4 SOPMOD II.png', 1.35],
    ['/images/sopii/SOPII_T.png', 1.35],
    ['/images/sopii/SOPII_SAD.png', 1.35],
  ];
  nativeOnly.forEach(([src, expected]) => {
    const prefab = resolvePortraitPrefab(src, -1);
    assert.equal(prefab?.artworkScale, 1, src);
    assert.deepEqual(prefab?.artworkOffset, [0, 0], src);
    assert.equal(effectivePortraitScale(src, -1), expected, src);
  });
});
