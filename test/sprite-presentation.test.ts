import { assert, test } from 'vitest';

import {
  findSpeakingSprite, focusOverrideForSprites, isDimmedPortrait, normalizeSpeakerName,
  portraitTransitionKey,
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

test('narration keeps the previously focused portrait instead of lighting everyone', () => {
  const visible = sprites.slice(0, 2);
  assert.equal(isDimmedPortrait(visible[0], visible, '', 'FairyTaunt/2'), true);
  assert.equal(isDimmedPortrait(visible[1], visible, '', 'FairyTaunt/2'), false);
  // A removed previous portrait must not dim every remaining portrait.
  assert.equal(isDimmedPortrait(visible[0], visible, '', 'MP40/999'), false);
  assert.equal(isDimmedPortrait(visible[1], visible, '', 'MP40/999'), false);
});

test('expression variants share one portrait transition key', () => {
  assert.equal(portraitTransitionKey({ id: 'NPC-Kalin/8' }, 0), 'NPC-Kalin');
  assert.equal(portraitTransitionKey({ id: 'NPC-Kalin/4' }, 0), 'NPC-Kalin');
  assert.notEqual(
    portraitTransitionKey({ id: 'NPC-Kalin/8' }, 0),
    portraitTransitionKey({ id: '9A91/0' }, 1),
  );
  assert.equal(portraitTransitionKey({ id: '' }, 2), 'anonymous-2');
});

test('compiled simultaneous dim/bright markers override speaker focus for the cast', () => {
  const cast = [
    { id: 'M1903/11', effects: [] },
    { id: '97type/5', effects: ['同时置暗'] },
    { id: 'Vector/0', effects: [] },
  ];
  assert.equal(focusOverrideForSprites(cast), 'dim');
  // Even a direct speaker match is overridden while 同时置暗 is active.
  assert.equal(focusOverrideForSprites([
    { id: 'M1903/11', effects: [] },
    { id: '97type/5', effects: ['同时置暗', 'scale=1.1'] },
  ]), 'dim');
  assert.equal(focusOverrideForSprites([
    { id: 'HK416Mod/0', effects: [] },
    { id: 'Vector/0', effects: ['同时点亮'] },
  ]), 'bright');
  assert.equal(focusOverrideForSprites([
    { id: 'VHS/0', effects: [] },
    { id: 'SL8/3', effects: ['同时置亮'] },
  ]), 'bright');
  assert.equal(focusOverrideForSprites([{ id: 'MP40/1', effects: ['gradientshow'] }]), null);
  assert.equal(focusOverrideForSprites([]), null);
});
