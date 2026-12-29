import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

import { HOME_SKIN_CARDS } from '../src/story/homeCatalog';
import skinCoverData from '../src/data/skin-covers.json';
import { hasDeployedAsset } from './assetAvailability';

const read = (relative: string) => fs.readFileSync(path.resolve(process.cwd(), relative), 'utf8');

describe('skin card default covers', () => {
  test('every skin card maps to an existing default background cover', () => {
    expect(HOME_SKIN_CARDS.length).toBe(160);
    HOME_SKIN_CARDS.forEach((skin) => {
      expect(skin.cover).toMatch(/^\/images\/background\/[^/]+$/);
      expect(hasDeployedAsset(skin.cover!)).toBe(true);
    });
    expect(Object.values(skinCoverData).every((entry) => Boolean(entry.cover))).toBe(true);
  });

  test('uses the most frequently used non-generic background in the skin node', () => {
    // black.png is a transition/placeholder background and is excluded.
    expect(skinCoverData['skin/1901.txt'].cover).toBe('/images/background/bg-wedding.png');
    expect(skinCoverData['skin/801.txt'].cover).toBe('/images/background/作战室avg.png');
    expect(skinCoverData['skin/807.txt'].cover).toBe('/images/background/bg-bar.png');
    expect(read('public/stories/skin/807.txt')).toContain('/images/background/bg-bar.png');
    expect(read('src/components/simulator/ReadingOrderView.vue'))
      .toContain(':cover="skin.cover"');
  });
});
