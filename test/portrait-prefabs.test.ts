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

test('donor 1536×1536 root size never multiplies the fixed 1024 controller scale', () => {
  const src = '/images/boss-8/BOSS-8.png';
  const prefab = resolvePortraitPrefab(src, -1);
  assert.equal(prefab?.size, 1536);
  assert.equal(prefab?.rootScale, 1.55);
  // Native UpdatePic copies only root localScale onto the 1024×1024 template
  // controller RectTransform. The 1536 donor rect size is never applied.
  assert.equal(effectivePortraitScale(src, -1), 1.55);
  assert.equal(effectivePortraitScale(src, 0.5), 0.775);
});

test('orderScale replaces the root and script Scale multiplies root defaultScale', () => {
  const m4 = '/images/m4a1/pic_M4A1_D.png';
  // m4a1 root localScale is 2.0; orderScale[pic_M4A1_D] replaces it with 1.4.
  assert.equal(resolvePortraitPrefab(m4, -1)?.rootScale, 2);
  assert.equal(effectivePortraitScale(m4, -1), 1.4);
  assert.equal(effectivePortraitScale(m4, 0), 1.4);
  // Positive script <Scale> calls SetScale(q) = q × defaultScale, where
  // defaultScale was captured from the donor root before orderScale applied.
  assert.equal(effectivePortraitScale(m4, 0.9), 1.8);

  const hk6 = '/images/hk416/pic_HK416_6.png';
  assert.equal(resolvePortraitPrefab(hk6, -1)?.rootScale, 1.4);
  assert.equal(effectivePortraitScale(hk6, -1), 1.6);
  assert.equal(effectivePortraitScale(hk6, 1.2), 1.68);
});

test('sparse orderScale overrides apply by original picture name', () => {
  const hk6 = resolvePortraitPrefab('/images/hk416/pic_HK416_6.png', -1);
  const hkBase = resolvePortraitPrefab('/images/hk416/pic_HK416.png', -1);
  assert.equal(hk6?.scale, 1.6);
  assert.equal(hkBase?.scale, 1.4);
  const mod = resolvePortraitPrefab('/images/hk416mod/pic_HK416Mod.png', -1);
  assert.deepEqual(mod?.offset, [0, -70]);
});

test('donor prefab pivots are retained as metadata but do not define placement', () => {
  // AVGPicController draws on its own centre-pivoted template RectTransform;
  // these serialized donor pivots are not applied to that controller rect.
  assert.deepEqual(resolvePortraitPrefab('/images/9a91/pic_9A91.png', -1)?.pivot, [0.5, 1]);
  assert.deepEqual(resolvePortraitPrefab('/images/a91/pic_A91.png', -1)?.pivot, [0.5, 1]);
  assert.deepEqual(resolvePortraitPrefab('/images/ak74u/pic_AK74U.png', -1)?.pivot, [0.5, 1]);
  assert.deepEqual(resolvePortraitPrefab('/images/hk416mod/pic_HK416Mod.png', -1)?.pivot, [0.5, 1]);
  assert.deepEqual(resolvePortraitPrefab('/images/mp40/pic_MP40_D.png', -1)?.pivot, [0.5, 0.5]);
  assert.deepEqual(resolvePortraitPrefab('/images/fairytaunt/target_3.png', -1)?.pivot, [0.5, 0.5]);
  assert.deepEqual(resolvePortraitPrefab('/images/npc_kalina_ol/NPC_Kalina_OL_0.png', -1)?.pivot, [0.5, 0.5]);
});

test('native script Scale multiplies prefab root scale and resolves absolute URLs', () => {
  const kac = 'https://gfl-reader.github.io/images/kac/pic_KAC_4706_2.png';
  assert.equal(effectivePortraitScale(kac, 0.9), 1.35);
  assert.equal(effectivePortraitScale('http://127.0.0.1:5199/images/fairytaunt/target_3.png', -1), 0.5);
  assert.equal(effectivePortraitScale('/images/unknown/whatever.png', -1), 1);
});
