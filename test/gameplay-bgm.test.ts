import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import {
  gameplayBgmFallbackMap, getGameplayBgmFallback,
} from '../src/story/gameplayBgm';
import { hasDeployedAsset } from './assetAvailability';

const fallbacks = gameplayBgmFallbackMap();
const storyteller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');

describe('gameplay music fallback for gameplay-extracted dialogue', () => {
  test('maps in-stage dialogue to game-data gameplay BGM', () => {
    assert.equal(fallbacks['startavg/start2'], 'BGM_Frontline');
    assert.equal(fallbacks['startavg/start8'], 'BGM_Frontline');
    assert.equal(fallbacks['-2-1-4-point2007'], 'GF_MAP7_BGM');
    assert.equal(fallbacks['-54-c-10point1'], 'GF_2022_Summer_Battle_2');
    assert.equal(fallbacks['-59-a-1-point1'], 'BGM_23SF_Battle_1');
    assert.equal(fallbacks['-51-ext-1-1'], 'GF_22W_BGM_1_NM');
    assert.equal(fallbacks['battleavg/-32-specialbattletips-fly'], 'm_va_digital_drive');
    assert.equal(fallbacks['battleavg/-38-specialbattletips'], 'GF_xGS2_22');
    assert.equal(fallbacks['0-2-3round2'], 'BGM_Frontline');
    assert.equal(fallbacks['8-2-4n-point7123'], 'GF_MAP8_BGM_old');
  });

  test('does not map regular story/briefing files or explicit BGM_Empty sections', () => {
    ['1-3-1', '2-1-1', '-41-6-2-postcredits', '-44-n-0', '-85-audio-001', '-85-audio-019'].forEach((key) => {
      assert.equal(fallbacks[key], undefined, `${key} has no gameplay BGM fallback`);
    });
    ['-38-2-2round', '-73-d1-begin', '-44-n-0-a', '-54-a-15'].forEach((key) => {
      assert.equal(fallbacks[key], undefined, `${key} explicitly manages its BGM`);
    });
  });

  test('every mapped script is BGM-less and points at existing assets', () => {
    Object.entries(fallbacks).forEach(([key, bgm]) => {
      const storyPath = `public/stories/${key}.txt`;
      assert.ok(fs.existsSync(storyPath), `${storyPath} exists`);
      const text = fs.readFileSync(storyPath, 'utf8');
      assert.equal(
        /:audio\[[^\]]*\]\s*\S*\/audio\/bgm\//.test(text),
        false,
        `${key} has no BGM directive (explicit BGM_Empty stays authoritative)`,
      );
      assert.ok(hasDeployedAsset(`/audio/bgm/${bgm}.m4a`), `${bgm}.m4a available`);
    });
  });

  test('resolves nested story paths and basenames', () => {
    assert.equal(getGameplayBgmFallback('startavg/start2.txt'), '/audio/bgm/BGM_Frontline.m4a');
    assert.equal(getGameplayBgmFallback('stories/-2-1-4-point2007.txt'), '/audio/bgm/GF_MAP7_BGM.m4a');
    assert.equal(getGameplayBgmFallback('battleavg/-38-specialbattletips.txt'), '/audio/bgm/GF_xGS2_22.m4a');
    assert.equal(getGameplayBgmFallback('-2-1-4-point2007'), '/audio/bgm/GF_MAP7_BGM.m4a');
    assert.equal(getGameplayBgmFallback('startavg/start0.txt'), undefined);
    assert.match(storyteller, /getGameplayBgmFallback\(storyKey\.value\)/);
  });
});
