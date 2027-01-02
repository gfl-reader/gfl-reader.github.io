import { assert, test } from 'vitest';

import {
  findSpeakingSprite, focusOverrideForSprites, framedSpriteIds, isDimmedPortrait,
  normalizeSpeakerName, portraitReplacedCommOwners, portraitTransitionKey,
  portraitTransitionKeys, resolveFramedPortraitKeys, resolveSpeakerSpriteId,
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

test('raw speaker_sprite cues disambiguate same-prefix and base/MOD variants', () => {
  const ro = [{ id: 'RO635/5' }, { id: 'RO635/6' }];
  assert.equal(resolveSpeakerSpriteId(ro, 'Upgrade Assistant', 'RO635/6'), 'RO635/6');
  assert.equal(isDimmedPortrait(ro[0], ro, 'Upgrade Assistant', null, 'RO635/6'), true);
  assert.equal(isDimmedPortrait(ro[1], ro, 'Upgrade Assistant', null, 'RO635/6'), false);

  const cast = [{ id: 'MG4Mod/0' }, { id: 'NPC_Cheeringteam/0' }];
  assert.equal(isDimmedPortrait(cast[0], cast, 'Gr MG4', null, 'MG4Mod/0'), false);
  assert.equal(isDimmedPortrait(cast[1], cast, 'Gr MG4', null, 'MG4Mod/0'), true);
  assert.equal(
    isDimmedPortrait(cast[0], cast, "Gr MG4's Personal Beepo", null, 'NPC_Cheeringteam/0'),
    true,
  );
  assert.equal(
    isDimmedPortrait(cast[1], cast, "Gr MG4's Personal Beepo", null, 'NPC_Cheeringteam/0'),
    false,
  );
});

test('ambiguous heuristic matches return no focus instead of guessing', () => {
  const ro = [{ id: 'RO635/5' }, { id: 'RO635/6' }];
  assert.equal(findSpeakingSprite(ro, 'RO635'), undefined);
  assert.equal(findSpeakingSprite(ro, 'Upgrade Assistant'), undefined);

  const forms = [{ id: 'HK416/0' }, { id: 'HK416Mod/0' }];
  assert.equal(findSpeakingSprite(forms, '416'), undefined);

  const beepo = [{ id: 'MG4/0' }, { id: 'NPC_Cheeringteam/0' }];
  assert.equal(findSpeakingSprite(beepo, "Gr MG4's Personal Beepo"), undefined);
});

test('non-blank unresolved speakers do not reuse the previous portrait', () => {
  const ro = [{ id: 'RO635/5' }, { id: 'RO635/6' }];
  assert.equal(isDimmedPortrait(ro[0], ro, 'Upgrade Assistant', 'RO635/5'), false);
  assert.equal(isDimmedPortrait(ro[1], ro, 'Upgrade Assistant', 'RO635/5'), false);
  assert.equal(isDimmedPortrait(ro[0], ro, '', 'RO635/5'), false);
  assert.equal(isDimmedPortrait(ro[1], ro, '', 'RO635/5'), true);
});

test('duplicate character prefixes get distinct transition keys', () => {
  assert.deepEqual(
    portraitTransitionKeys([
      { id: 'RO635/5' }, { id: 'RO635/6' }, { id: 'AK74U/0' },
    ]),
    ['RO635#0', 'RO635#1', 'AK74U'],
  );
  assert.deepEqual(
    portraitTransitionKeys([{ id: 'NPC-Kalin/8' }, { id: 'NPC-Kalin/4' }]),
    ['NPC-Kalin#0', 'NPC-Kalin#1'],
  );
});

test('comm→stage replacement owners are detected symmetrically', () => {
  assert.deepEqual(portraitReplacedCommOwners(['AR15Mod:comm'], ['AR15Mod']), ['AR15Mod']);
  assert.deepEqual(
    portraitReplacedCommOwners(['NPC-AngeStreet:comm', 'AR15Mod:comm'], ['AR15Mod', 'NPC-AngeStreet:comm']),
    ['AR15Mod'],
  );
  assert.deepEqual(
    portraitReplacedCommOwners(['NPC-Scalper:comm'], ['ColtWalker:comm', 'NPC-Scalper']),
    ['NPC-Scalper'],
  );
  assert.deepEqual(portraitReplacedCommOwners(['AR15Mod'], ['AR15Mod:comm']), []);
  assert.deepEqual(portraitReplacedCommOwners(['AR15Mod:comm#0'], ['AR15Mod']), []);
});

test('framed keys stay sticky per slot but do not leak across variants or re-entry', () => {
  // Sticky continuation without the token keeps framing; an expression swap
  // on the same owner slot also keeps it.
  const previous = [{ id: 'NPC-Helian/0' }];
  const continuation = resolveFramedPortraitKeys(previous, new Set(['NPC-Helian']), [{ id: 'NPC-Helian/0' }], new Set(['NPC-Helian/0']));
  assert.deepEqual([...continuation], ['NPC-Helian']);
  const swap = resolveFramedPortraitKeys(previous, new Set(['NPC-Helian']), [{ id: 'NPC-Helian/1' }], new Set(['NPC-Helian/1']));
  assert.deepEqual([...swap], ['NPC-Helian']);
  // A character re-entering with stale remote state but no explicit token is
  // no longer framed.
  const reentry = resolveFramedPortraitKeys([{ id: 'Other/0' }], new Set(), [{ id: 'NPC-Helian/0' }], new Set(['NPC-Helian/0']));
  assert.deepEqual([...reentry], []);
  // Simultaneous same-owner variants: only the slot with the explicit token
  // is framed, even though the transpiler marks the whole character remote.
  const mixed = resolveFramedPortraitKeys(
    [{ id: 'Other/0' }],
    new Set(),
    [
      { id: 'NPC_baolan/0', effects: [] },
      { id: 'NPC_baolan/4', effects: ['通讯框'] },
    ],
    new Set(['NPC_baolan/0', 'NPC_baolan/4']),
  );
  assert.deepEqual([...mixed], ['NPC_baolan#1']);
  assert.deepEqual(
    [...framedSpriteIds([
      { id: 'NPC_baolan/0' },
      { id: 'NPC_baolan/4' },
    ], mixed)],
    ['NPC_baolan/4'],
  );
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
