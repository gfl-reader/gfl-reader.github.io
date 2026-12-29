import { readFileSync } from 'node:fs';

import { assert, test } from 'vitest';

import {
  PORTRAIT_GLOW_ALPHA_CUTOFF, PORTRAIT_GLOW_FILTER_ID, PORTRAIT_GLOW_TABLE_VALUES,
} from '../src/story/portraitGlow';

const readSource = (path: string) => readFileSync(
  new URL(`../src/${path}`, import.meta.url),
  'utf8',
);

test('portrait glow alpha table clears only the baked 1..8/255 haze', () => {
  assert.equal(PORTRAIT_GLOW_FILTER_ID, 'portrait-glow-cleanup');
  const values = PORTRAIT_GLOW_TABLE_VALUES.split(' ');
  assert.equal(values.length, 256);
  for (let alpha = 0; alpha < 256; alpha += 1) {
    const expected = alpha <= PORTRAIT_GLOW_ALPHA_CUTOFF ? 0 : alpha / 255;
    assert.closeTo(Number(values[alpha]), expected, 1e-6);
  }
});

test('reader and library portraits use the cleanup filter', () => {
  const defs = readSource('components/common/PortraitGlowFilterDefs.vue');
  assert.include(defs, 'PORTRAIT_GLOW_FILTER_ID');
  assert.include(defs, 'feComponentTransfer');
  assert.include(defs, 'feFuncA type="table"');
  assert.include(readSource('components/viewer/StoryScene.vue'), '<portrait-glow-filter-defs />');
  assert.include(readSource('components/simulator/ReadingOrderView.vue'), '<portrait-glow-filter-defs />');
  assert.include(readSource('components/media/SpriteImage.vue'), 'filter: url(#portrait-glow-cleanup);');
  assert.include(readSource('components/media/SpriteImage.vue'), 'url(#portrait-glow-cleanup) grayscale(1)');
  assert.include(readSource('components/viewer/StoryScene.vue'), 'url(#portrait-glow-cleanup) url(#remin-portrait-unfocused-tint)');
  assert.include(readSource('components/media/CommBoxArt.vue'), 'url(#portrait-glow-cleanup) brightness(1.10)');
  assert.include(readSource('components/media/CommBoxArt.vue'), 'cleanPortraitSample');
  assert.include(readSource('components/simulator/StoryCard.vue'), 'url(#portrait-glow-cleanup) drop-shadow(0 4px 10px #000a)');
});
