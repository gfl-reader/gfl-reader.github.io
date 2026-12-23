import { assert, test } from 'vitest';

import {
  findSpeakingSprite, isDimmedPortrait, normalizeSpeakerName,
} from '../src/story/spritePresentation';

const sprites = [
  { id: 'MP40/1' },
  { id: 'FairyTaunt/2' },
  { id: 'AK74U/0' },
  { id: 'HK416/3' },
];

test('speaker names normalize punctuation and spacing', () => {
  assert.equal(normalizeSpeakerName('AK-74U'), 'ak74u');
  assert.equal(normalizeSpeakerName('Taunt Fairy'), 'tauntfairy');
  assert.equal(normalizeSpeakerName('<span>416</span>'), '416');
});

test('native speaker labels find their asset ids for mixed CT dialogue', () => {
  assert.equal(findSpeakingSprite(sprites, 'MP40')?.id, 'MP40/1');
  assert.equal(findSpeakingSprite(sprites, 'Taunt Fairy')?.id, 'FairyTaunt/2');
  assert.equal(findSpeakingSprite(sprites, 'AK-74U')?.id, 'AK74U/0');
  assert.equal(findSpeakingSprite(sprites, '416')?.id, 'HK416/3');
});

test('only non-speaking portraits dim when several are visible', () => {
  const visible = sprites.slice(0, 2);
  assert.equal(isDimmedPortrait(visible[0], visible, 'Taunt Fairy'), true);
  assert.equal(isDimmedPortrait(visible[1], visible, 'Taunt Fairy'), false);
  assert.equal(isDimmedPortrait(visible[0], visible, 'MP40'), false);
  assert.equal(isDimmedPortrait(visible[1], visible, 'MP40'), true);
});

test('a lone portrait stays lit and unknown narrators do not dim everyone', () => {
  const solo = [sprites[0]];
  assert.equal(isDimmedPortrait(solo[0], solo, 'MP40'), false);
  assert.equal(isDimmedPortrait(solo[0], solo, ''), false);
  assert.equal(isDimmedPortrait(sprites[0], sprites, 'unidentified narration'), false);
});
