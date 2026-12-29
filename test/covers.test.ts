import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import jsonChapters from '../src/assets/chapters.json';
import jsonGeneratedCovers from '../src/assets/chapter-images.json';
import jsonIopCovers from '../src/data/iop-covers.json';
import jsonCoverChoices from '../src/data/cover-choices.json';
import jsonCoverCrops from '../src/data/cover-crops.json';
import jsonCoverCandidates from '../src/data/chapter-cover-candidates.json';
import jsonModDolls from '../src/data/mod-dolls.json';
import jsonSkinFaceAnchors from '../src/data/skin-face-anchors.json';
import jsonCollectionFaceAnchors from '../src/data/collection-face-anchors.json';
import jsonCollectionPortraits from '../src/data/collection-portraits.json';
import type { Chapter, GfChaptersInfo } from '../src/types/assets';
import {
  collectionCoverForStory, collectionMediaVersion, collectionPortraitForStory,
  coverForChapter, cropForChapter, defaultDollPlacement, dollFaceAnchorX,
  faceAnchorsVersion, loadCollectionMedia, loadCoverCandidates, loadFaceAnchors,
  loadFullModDolls, modDollForChapter, modDollsVersion, skinArtStyle,
} from '../src/story/covers';

const read = (relative: string) => fs.readFileSync(path.resolve(relative), 'utf8');
const chapters = jsonChapters as unknown as GfChaptersInfo;
const allChapters = Object.values(chapters).flat() as Chapter[];
const candidates = jsonCoverCandidates as Record<string, { url: string }[]>;
const dolls = jsonModDolls as Record<string, {
  character: string,
  sprites: { id: string, url: string, faceX?: number }[],
  metrics: { width: number, height: number, bbox: number[] },
}>;
const skinAnchors = jsonSkinFaceAnchors as unknown as Record<string, {
  x: number, y: number, faceW: number, figure: [number, number, number, number],
}>;
const collectionAnchors = jsonCollectionFaceAnchors as unknown as typeof skinAnchors;
interface StoryMedia {
  portrait?: string;
  cover?: string;
}
const collectionMedia = (
  jsonCollectionPortraits as unknown as { stories: Record<string, StoryMedia> }
).stories;

function originalPlacement(doll: typeof dolls[string]) {
  const { metrics } = doll;
  const [, top, , bottom] = metrics.bbox;
  const visible = Math.max(0.01, (bottom - top) / metrics.height);
  const scale = Math.min(900, Math.max(100, Math.round(100 / (0.3 * visible))));
  const y = Math.round(-((top / metrics.height) * scale) - 2);
  return { x: 54, y, scale };
}

describe('lazy cover datasets', () => {
  test('heavy JSONs are dynamically imported, never statically required on home', () => {
    const coversSource = read('src/story/covers.ts');
    const readingOrder = read('src/components/simulator/ReadingOrderView.vue');
    const card = read('src/components/simulator/StoryCard.vue');
    const audit = read('src/components/covers/CoverAudit.vue');
    [
      'mod-dolls.json', 'collection-portraits.json', 'chapter-cover-candidates.json',
      'collection-face-anchors.json', 'skin-face-anchors.json',
    ].forEach((name) => {
      expect(coversSource).not.toMatch(new RegExp(`import\\s+\\w+\\s+from\\s+['"][^'"]*${name}`));
      expect(coversSource).toContain(`import('../data/${name}')`);
    });
    expect(readingOrder).toContain('loadFaceAnchors');
    expect(readingOrder).toContain('loadCollectionMedia');
    expect(card).toContain("from '../../story/covers'");
    expect(audit).toContain('loadCoverCandidates');
    expect(audit).toContain('loadFullModDolls');
    expect(audit).not.toContain("import.meta.glob(\n  '../../data/chapter-cover-candidates.json'");
  });

  test('default covers and crops match the pre-lazy algorithm for every chapter', () => {
    const iopCovers = jsonIopCovers as Record<string, string>;
    const choices = jsonCoverChoices as Record<string, string>;
    const generated = jsonGeneratedCovers as Record<string, string>;
    allChapters.forEach((chapter) => {
      const expected = choices[chapter.name] ?? iopCovers[chapter.name]
        ?? candidates[chapter.name]?.[0]?.url ?? generated[chapter.name];
      expect(coverForChapter(chapter)).toBe(expected);
      expect(cropForChapter(chapter)).toEqual(
        (jsonCoverCrops as Record<string, unknown>)[chapter.name],
      );
    });
    const withCandidate = allChapters.find((chapter) => (
      !choices[chapter.name] && !iopCovers[chapter.name]
      && candidates[chapter.name]?.length
    ));
    expect(withCandidate).toBeDefined();
    expect(coverForChapter(withCandidate!)).toBe(candidates[withCandidate!.name][0].url);
  });

  test('sync MOD doll sprites and placements match mod-dolls.json', () => {
    expect(modDollsVersion.value).toBe(0);
    Object.entries(dolls).forEach(([name, doll]) => {
      const chapter = { name } as Chapter;
      const summary = modDollForChapter(chapter);
      expect(summary).toBeDefined();
      expect(summary!.character).toBe(doll.character);
      expect(summary!.sprites).toEqual(doll.sprites);
      expect(defaultDollPlacement(summary!)).toEqual(originalPlacement(doll));
      expect(dollFaceAnchorX(summary!, doll.sprites[0].url, -10, 400))
        .toBe(doll.sprites[0].faceX);
    });
    expect(modDollForChapter({ name: 'Prologue' } as Chapter)).toBeUndefined();
  });

  test('face anchors and collection media load lazily and re-render signals', async () => {
    expect(faceAnchorsVersion.value).toBe(0);
    expect(collectionMediaVersion.value).toBe(0);
    expect(skinArtStyle(Object.keys(skinAnchors)[0])).toBeUndefined();
    expect(collectionPortraitForStory('letters/1.txt')).toBeUndefined();
    expect(collectionCoverForStory('letters/1.txt')).toBeUndefined();

    await Promise.all([loadFaceAnchors(), loadCollectionMedia()]);
    expect(faceAnchorsVersion.value).toBeGreaterThan(0);
    expect(collectionMediaVersion.value).toBeGreaterThan(0);

    const anchors = { ...skinAnchors, ...collectionAnchors };
    const skinUrl = Object.keys(skinAnchors)[0];
    const collectionUrl = Object.keys(collectionAnchors)[0];
    [skinUrl, collectionUrl].forEach((url) => {
      const anchor = anchors[url];
      const idealSize = 3.94 / anchor.faceW;
      const maxSize = (100 - 68 - 0.52) / Math.max(0.0001, anchor.figure[2] - anchor.x);
      const size = Math.min(idealSize, maxSize);
      const roundCqw = (value: number) => Math.round(value * 100) / 100;
      expect(skinArtStyle(url)).toEqual({
        left: '68%',
        right: 'auto',
        top: `calc(40% - ${roundCqw(anchor.y * size)}cqw)`,
        height: `${roundCqw(size)}cqw`,
        width: 'auto',
        transform: `translateX(-${Math.round(anchor.x * 1000) / 10}%)`,
      });
    });
    Object.entries(collectionMedia).forEach(([key, media]) => {
      expect(collectionPortraitForStory(key)).toBe(media.portrait);
      expect(collectionCoverForStory(key)).toBe(media.cover);
    });
  });

  test('audit datasets load on demand without changing home startup', async () => {
    expect(await loadCoverCandidates()).toEqual(candidates);
    await loadFullModDolls();
    expect(modDollsVersion.value).toBeGreaterThan(0);
    const first = Object.keys(dolls)[0];
    expect(modDollForChapter({ name: first } as Chapter)!.metrics).toEqual(dolls[first].metrics);
  });
});
