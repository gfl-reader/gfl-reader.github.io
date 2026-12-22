import { assert, describe, test } from 'vitest';

import jsonChapters from '../src/assets/chapters.json';
import jsonCrops from '../src/data/cover-crops.json';
import jsonDolls from '../src/data/mod-dolls.json';
import jsonAnchors from '../src/data/mod-face-anchors.json';
import type { GfChaptersInfo } from '../src/types/assets';

interface DollSprite {
  url: string;
  faceX?: number;
  faceY?: number;
}
interface Doll {
  character: string;
  sprites: DollSprite[];
}
interface Crop {
  dollX?: number;
  dollY?: number;
  dollScale?: number;
  dollUrl?: string;
  dollHidden?: boolean;
}

const upgrading = (jsonChapters as GfChaptersInfo).upgrading ?? [];
const dolls = jsonDolls as unknown as Record<string, Doll>;
const crops = jsonCrops as unknown as Record<string, Crop>;
const anchors = jsonAnchors as unknown as Record<string, { x: number; y: number }>;

// Reviewed neural-upgrade artwork where the memoir script alone is ambiguous
// or keeps using the base sprite. Keep in sync with CANONICAL_MOD_ART in
// test/build-mod-dolls.ts.
const CANONICAL_MOD_ART: Record<string, string> = {
  Tokarev: '/images/npc_tt33mod/NPC_TT33Mod_0.png',
  Kar98k: '/images/98kmod/pic_98KMod.png',
  'Lee Enfield': '/images/mlemk1mod/pic_MLEMK1Mod.png',
  Suomi: '/images/kp31mod/pic_KP31Mod.png',
  'Super SASS': '/images/supersassmod/pic_SuperSASSMod.png',
  'SPAS-12': '/images/npc-spas12mod/NPC-SPAS12_0.png',
  XM3: '/images/xm3mod/pic_XM3Mod.png',
  'GSh-18': '/images/gsh18/pic_GSH18_1.png',
  Falcon: '/images/npc-falcon/NPC-FalconMOD_0.png',
  'EM-2': '/images/npc-em2/NPC_EM2MOD_0.png',
  'Rex Zero 1': '/images/npc_rexzero1/NPC_RexZero1_0.png',
};

describe('neural upgrade MOD dolls', () => {
  test('every upgrading chapter has a MOD girl with anchored sprites', () => {
    upgrading.forEach((chapter) => {
      const doll = dolls[chapter.name];
      assert.ok(doll, `${chapter.name} is missing from mod-dolls.json`);
      assert.ok(doll.sprites.length > 0, `${chapter.name} has no sprites`);
      doll.sprites.forEach((sprite) => {
        const anchor = anchors[sprite.url];
        assert.ok(anchor, `${chapter.name}: no face anchor for ${sprite.url}`);
        assert.equal(sprite.faceX, anchor.x, `${chapter.name}: stale faceX`);
        assert.equal(sprite.faceY, anchor.y, `${chapter.name}: stale faceY`);
      });
    });
  });

  test('reviewed chapters use their canonical neural-upgrade artwork', () => {
    Object.entries(CANONICAL_MOD_ART).forEach(([name, url]) => {
      assert.ok(upgrading.some((chapter) => chapter.name === name), `${name} is not an upgrading chapter`);
      assert.equal(dolls[name]?.sprites[0]?.url, url, `${name} is not showing its MOD artwork`);
    });
  });

  test('every upgrading card shows the doll on the shared 68% face line', () => {
    upgrading.forEach((chapter) => {
      const crop = crops[chapter.name];
      assert.ok(crop, `${chapter.name} has no card placement`);
      assert.equal(crop.dollX, 68, `${chapter.name} is off the 68% face line`);
      assert.notEqual(crop.dollHidden, true, `${chapter.name} hides its MOD doll`);
      if (crop.dollUrl) {
        assert.ok(
          dolls[chapter.name].sprites.some((sprite) => sprite.url === crop.dollUrl),
          `${chapter.name}: card points to ${crop.dollUrl}, which is not one of its MOD sprites`,
        );
      }
    });
  });
});
