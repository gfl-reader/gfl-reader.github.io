import { readFileSync } from 'node:fs';

import { assert, test } from 'vitest';

import artworkData from '../src/data/portrait-artwork-normalization.json';
import {
  effectivePortraitScale,
  resolvePortraitPrefab,
} from '../src/story/portraitPrefabs';

interface NormalizationEntry {
  scale: number;
  offsetX?: number;
  offsetY?: number;
  rotationDeg?: number;
  reference: string;
  note?: string;
}

const table = artworkData as unknown as Record<string, NormalizationEntry>;

function resolved(key: string) {
  const slash = key.indexOf('/');
  const directory = key.slice(0, slash);
  const picture = key.slice(slash + 1);
  return resolvePortraitPrefab(`/images/${directory}/${picture}.png`, -1);
}

test('every artwork normalization entry is canonical, bounded and resolves', () => {
  const entries = Object.entries(table);
  assert.ok(entries.length >= 150, `expected broad expression normalization, got ${entries.length}`);
  entries.forEach(([key, entry]) => {
    assert.ok(Number.isFinite(entry.scale), key);
    assert.ok(entry.scale > 0.8 && entry.scale < 1.3, `${key} scale ${entry.scale}`);
    assert.ok(Math.abs(entry.offsetX ?? 0) <= 300, key);
    assert.ok(Math.abs(entry.offsetY ?? 0) <= 300, key);
    assert.ok(Math.abs(entry.rotationDeg ?? 0) <= 10, key);
    assert.ok(entry.reference.length > 0 && entry.reference !== key, key);
    // References stay native/canonical so normalization chains never stack.
    assert.equal(table[entry.reference], undefined, `${key} reference ${entry.reference}`);

    const prefab = resolved(key);
    assert.ok(prefab, key);
    assert.equal(prefab?.artworkScale, entry.scale, key);
    assert.deepEqual(prefab?.artworkOffset, [entry.offsetX ?? 0, entry.offsetY ?? 0], key);
    assert.equal(prefab?.artworkRotation, entry.rotationDeg ?? 0, key);
  });
});

test('M4A1 expression variants align to pic_M4A1 instead of jumping the whole sprite', () => {
  const base = resolvePortraitPrefab('/images/m4a1/pic_M4A1.png', -1);
  const t = resolvePortraitPrefab('/images/m4a1/M4A1_T.png', -1);
  const sad = resolvePortraitPrefab('/images/m4a1/M4A1_SAD.png', -1);
  assert.equal(base?.artworkScale, 1);
  assert.deepEqual(base?.artworkOffset, [0, 0]);
  assert.equal(base?.artworkRotation, 0);

  assert.equal(t?.artworkScale, 0.972856);
  assert.equal(t?.artworkRotation, -0.684);
  assert.deepEqual(t?.artworkOffset, [-27.348, 3.48]);
  assert.equal(sad?.artworkScale, 0.972742);
  assert.equal(sad?.artworkRotation, -0.687);
  assert.deepEqual(sad?.artworkOffset, [-27.365, 3.514]);
  assert.ok(Math.abs(effectivePortraitScale('/images/m4a1/M4A1_T.png', -1) - 1.3619984) < 1e-9);
});

test('other affected families carry scale, rotation and recentering', () => {
  const expectations: Array<[string, number, number, [number, number]]> = [
    ['/images/m16/M16A1_T.png', 1.001306, -0.786, [7.131, -4.782]],
    ['/images/m16/M16A1_SAD.png', 1.001293, -0.785, [7.121, -4.779]],
    ['/images/hk416/pic_HK416_1.png', 1.007065, 2.322, [9.667, -5.682]],
    ['/images/ump45/pic_UMP45_1.png', 0.998456, -6.261, [32.322, 0.002]],
    ['/images/ump9mod/pic_UMP9Mod_happy.png', 0.974206, 0.004, [9.473, 11.092]],
    ['/images/qbz191/QBZ191_2.png', 1.03177, 0.001, [-136.91, 10.537]],
    ['/images/ar15/AR15_T.png', 0.8896537616272358, 0, [0, 46.55944995783323]],
  ];
  expectations.forEach(([src, scale, rotation, offset]) => {
    const prefab = resolvePortraitPrefab(src, -1);
    assert.ok(prefab, src);
    assert.equal(prefab?.artworkScale, scale, src);
    assert.equal(prefab?.artworkRotation, rotation, src);
    assert.deepEqual(prefab?.artworkOffset, offset, src);
  });
});

test('portrait and comm renderers apply artwork offset and rotation', () => {
  const spriteImage = readFileSync(
    new URL('../src/components/media/SpriteImage.vue', import.meta.url),
    'utf8',
  );
  const commBox = readFileSync(
    new URL('../src/components/media/CommBoxArt.vue', import.meta.url),
    'utf8',
  );
  assert.include(spriteImage, 'artworkOffset: prefab.artworkOffset');
  assert.include(spriteImage, 'artworkRotation');
  assert.include(spriteImage, 'rotate: rotationDeg');
  assert.include(commBox, 'prefab?.artworkOffset');
  assert.include(commBox, 'prefab?.artworkRotation');
  assert.include(commBox, 'rotate: rotationDeg');
});
