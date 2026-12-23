import { assert, test } from 'vitest';

import {
  effectivePortraitScale, resolvePortraitPrefab,
} from '../src/story/portraitPrefabs';

test('native prefab root scales replace the generic one-size portrait assumption', () => {
  assert.equal(resolvePortraitPrefab('/images/mp40/pic_MP40_D.png', -1)?.scale, 1.35);
  assert.equal(resolvePortraitPrefab('/images/fairytaunt/target_3.png', -1)?.scale, 0.5);
  assert.equal(resolvePortraitPrefab('/images/hk416/pic_HK416_2.png', -1)?.scale, 1.4);
  assert.equal(resolvePortraitPrefab('/images/ak74u/pic_AK74U.png', -1)?.scale, 1.35);
  assert.equal(resolvePortraitPrefab('/images/npc-mizunoai/Pic_MizunoAi_0.png', -1)?.scale, 1.5);
});

test('sparse orderScale overrides apply by original picture name', () => {
  const hk6 = resolvePortraitPrefab('/images/hk416/pic_HK416_6.png', -1);
  const hkBase = resolvePortraitPrefab('/images/hk416/pic_HK416.png', -1);
  assert.equal(hk6?.scale, 1.6);
  assert.equal(hkBase?.scale, 1.4);
  const mod = resolvePortraitPrefab('/images/hk416mod/pic_HK416Mod.png', -1);
  assert.deepEqual(mod?.offset, [0, -70]);
});

test('native script Scale multiplies prefab root scale and resolves absolute URLs', () => {
  const kac = 'https://gfl-reader.github.io/images/kac/pic_KAC_4706_2.png';
  assert.equal(effectivePortraitScale(kac, 0.9), 1.35);
  assert.equal(effectivePortraitScale('http://127.0.0.1:5199/images/fairytaunt/target_3.png', -1), 0.5);
  assert.equal(effectivePortraitScale('/images/unknown/whatever.png', -1), 1);
});
