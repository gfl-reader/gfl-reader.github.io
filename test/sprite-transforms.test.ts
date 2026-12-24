import { assert, test } from 'vitest';

import {
  applySpriteScaleOverrides, parseCompiledSpriteToken, parseSpriteEffects,
} from '../src/story/spriteTransforms';

test('original numeric Scale values survive into sprite effects and stay CSS-class-safe', () => {
  assert.deepEqual(parseSpriteEffects('scale=0.9,position'), {
    names: ['scale', 'position'],
    scale: 0.9,
  });
  assert.deepEqual(parseSpriteEffects('position,scale=1.85,shake'), {
    names: ['position', 'scale', 'shake'],
    scale: 1.85,
  });
  assert.deepEqual(parseSpriteEffects('position,shake'), {
    names: ['position', 'shake'],
  });
  assert.deepEqual(parseSpriteEffects('position=0:250,scale=0.9'), {
    names: ['position', 'scale'],
    scale: 0.9,
    position: [0, 250],
  });
  assert.deepEqual(parseSpriteEffects('scale=not-a-number'), { names: ['scale'] });
  assert.deepEqual(parseSpriteEffects(undefined), { names: [] });
});

test('applies the original KAC-PDW scale to the matching sprite occurrence only', () => {
  const occurrences = Array.from({ length: 79 }, (_, index) => (
    index === 78
      ? ':sprites[KAC/4/scale,position] :narrator[KAC-PDW] <p>Heh.</p>'
      : ':sprites[DP12/1/] :narrator[DP12] <p>Earlier line.</p>'
  )).join('\n\n');
  const result = applySpriteScaleOverrides(occurrences, '-52-e-5.txt');
  const spriteLines = result.split('\n\n');
  assert.ok(spriteLines[77].includes(':sprites[DP12/1/]'));
  assert.ok(spriteLines[78].includes(':sprites[KAC/4/scale=0.9,position=0:60]'));
});

test('a multi-portrait line scales only the portrait that originally had Scale', () => {
  const occurrences = Array.from({ length: 159 }, (_, index) => (
    index === 158
      ? ':sprites[DP12/4/|KAC/3/scale,position] :narrator[KAC-PDW] <p>Stop.</p>'
      : ':sprites[DP12/1/] <p>Earlier line.</p>'
  )).join('\n');
  const result = applySpriteScaleOverrides(occurrences, '-52-e-5.txt');
  assert.ok(result.endsWith(':sprites[DP12/4/|KAC/3/scale=0.9,position=0:60] :narrator[KAC-PDW] <p>Stop.</p>'));
});

test('sprite tokens without a Scale tag can still receive a numeric override', () => {
  const occurrences = Array.from({ length: 79 }, (_, index) => (
    index === 78 ? ':sprites[KAC/4/position] <p>Line.</p>' : ':sprites[/0/] <p>Earlier.</p>'
  )).join('\n');
  const result = applySpriteScaleOverrides(occurrences, '-52-e-5.txt');
  assert.ok(result.endsWith(':sprites[KAC/4/position=0:60,scale=0.9] <p>Line.</p>'));
  assert.equal(
    applySpriteScaleOverrides(':sprites[KAC/4/scale,position]', 'not-a-story.txt'),
    ':sprites[KAC/4/scale,position]',
  );
});

test('malformed transpiler path segments do not discard the native bare Shake', () => {
  const token = parseCompiledSpriteToken('NPC-Tarot_Chalice/0/position/0/position,shake');
  assert.deepEqual(token, {
    name: 'NPC-Tarot_Chalice', variant: '0', effectsRaw: 'position,shake',
  });
  assert.deepEqual(parseSpriteEffects(token.effectsRaw).names, ['position', 'shake']);
  assert.deepEqual(parseCompiledSpriteToken('IWS2000/0/shake,position'), {
    name: 'IWS2000', variant: '0', effectsRaw: 'shake,position',
  });
  assert.deepEqual(parseCompiledSpriteToken('/0/'), {
    name: '', variant: '0', effectsRaw: '',
  });
});
