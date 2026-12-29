import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import jsonChapters from '../src/assets/chapters.json';
import jsonAnchors from '../src/data/collection-face-anchors.json';
import jsonPortraits from '../src/data/collection-portraits.json';
import type { GfChaptersInfo } from '../src/types/assets';
import { chapterNodes, navigation } from '../src/story/navigation';
import {
  nodeStatsFor, repairLegacyCollectionProgress, setStoriesRead, statsFor,
  type StoryProgress,
} from '../src/story/progress';

interface Anchor {
  x: number;
  y: number;
  faceW: number;
  source: string;
  figure: number[];
}

interface StoryMedia {
  portrait?: string;
  cover?: string;
}

const COLLECTION_TYPES = [
  'anniversary', 'anniversary3', 'anniversary4', 'anniversary5', 'help',
] as const;
const chapters = jsonChapters as unknown as GfChaptersInfo;
const anchors = jsonAnchors as unknown as Record<string, Anchor>;
const media = (jsonPortraits as unknown as { stories: Record<string, StoryMedia> }).stories;
const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

function storiesOf(type: (typeof COLLECTION_TYPES)[number]) {
  return (chapters[type] ?? []).flatMap((chapter) => (
    chapter.stories.map((story) => ({
      chapter: chapter.name,
      name: story.name,
      file: typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0],
    }))
  ));
}

const allStories = COLLECTION_TYPES.flatMap((type) => storiesOf(type));
const hasLocalImages = fs.existsSync('public/images/background/black.png');

describe('anniversary and letters doll cards', () => {
  test('every in-chapter portrait has a complete bust anchor', () => {
    let portraitCount = 0;
    allStories.forEach(({ file, name }) => {
      const portrait = media[file]?.portrait;
      if (!portrait) return;
      portraitCount += 1;
      const anchor = anchors[portrait];
      assert.ok(anchor, `${file} (${name}) has no face anchor for ${portrait}`);
      assert.ok(anchor.x >= 0 && anchor.x <= 1, `${portrait}: bad x`);
      assert.ok(anchor.y >= 0 && anchor.y <= 1, `${portrait}: bad y`);
      assert.ok(anchor.faceW > 0.03 && anchor.faceW <= 0.2, `${portrait}: bad face width`);
      assert.equal(anchor.figure.length, 4, `${portrait}: bad figure bounds`);
      if (hasLocalImages) {
        assert.ok(
          fs.existsSync(`public${portrait}`),
          `${portrait}: portrait image missing from the local mirror`,
        );
      }
    });
    assert.equal(portraitCount, 1889);
  });

  test('Type 89 and other wide sprites use the real face, not a prop cluster', () => {
    const type89 = allStories.find((story) => story.name === 'Howa Type 89');
    assert.ok(type89);
    if (!type89) return;
    const anchor = anchors[media[type89.file].portrait!];
    assert.ok(Math.abs(anchor.x - 0.4893) < 0.02, `Type 89 face x drifted: ${anchor.x}`);
    assert.ok(Math.abs(anchor.y - 0.2118) < 0.02, `Type 89 face y drifted: ${anchor.y}`);
    assert.ok(Math.abs(anchor.faceW - 0.0977) < 0.02, `Type 89 face width drifted: ${anchor.faceW}`);
  });

  test('every doll story has a default cover from its own script background', () => {
    let coverCount = 0;
    allStories.forEach(({ file }) => {
      const cover = media[file]?.cover;
      if (!cover) return;
      coverCount += 1;
      if (hasLocalImages) {
        assert.ok(
          fs.existsSync(`public${cover}`),
          `${file}: default cover image missing: ${cover}`,
        );
      }
    });
    assert.equal(coverCount, 1891);
    assert.equal(media['letters/1.txt'].cover, '/images/background/bg-warehouseon.png');
    assert.equal(media['anniversary/1.txt'].cover, '/images/background/bg_base.png');
  });

  test('collection dolls use IOP canonical names', () => {
    const dollNames = new Set(COLLECTION_TYPES.flatMap((type) => (
      storiesOf(type).filter((story) => story.chapter === 'Dolls').map((story) => story.name)
    )));
    [
      'Type 4', 'Type 62', 'Type 100', 'Howa Type 64', 'Howa Type 89',
      'Glock 17', 'MAC-10', 'Simonov', 'Steyr ACR', 'USP Compact', 'Astra Revolver',
      'Colt Revolver', 'Nagant Revolver', 'HK416', 'Hanyang Type 88', 'Type 88',
    ].forEach((name) => assert.ok(dollNames.has(name), `missing canonical doll ${name}`));
    [
      '4 Shiki', '64 Shiki', '62 Shiki', '89 Shiki', '100 Shiki', '416', 'SAA',
      'Ingram', 'SKS', 'Astra', 'G17', 'FI M82', 'S-ACR', 'Am KSG', 'Am RFB',
      'Gr MG23', 'Gr HK33', 'Gr USPCompact', 'VM59', 'Model 99', 'Type03', 'Type59',
    ].forEach((old) => assert.equal(dollNames.has(old), false, `legacy name remains: ${old}`));
  });
});

describe('collection bust alignment on the home cards', () => {
  const orderSource = read('../src/components/simulator/ReadingOrderView.vue');
  const cardSource = read('../src/components/simulator/StoryCard.vue');
  const coversSource = read('../src/story/covers.ts');
  const simulatorSource = read('../src/components/simulator/StorySimulator.vue');

  test('expanded dolls are alphabetical and use the shared Skin Stories bust alignment', () => {
    assert.ok(orderSource.includes("left.story.name.localeCompare(right.story.name, 'en'"));
    assert.ok(orderSource.includes("sensitivity: 'base'"));
    assert.ok(orderSource.includes('numeric: true'));
    assert.ok(orderSource.includes(':art="collectionPortraitForStory(entry.key)"'));
    assert.ok(orderSource.includes(':art-face-width="COLLECTION_FACE_WIDTH_CQW"'));
    assert.ok(orderSource.includes('art-overflow'));
    assert.ok(orderSource.includes(
      ':cover="collectionCoverForStory(entry.key) ?? coverOfChapter(expandedChapter)"',
    ));
    assert.ok(cardSource.includes('skinArtStyle(props.art, props.artFaceWidth'));
    assert.ok(coversSource.includes('export const COLLECTION_FACE_WIDTH_CQW = 6.5;'));
    assert.ok(coversSource.includes('const size = keepFigureInCard ? Math.min(idealSize, maxSize) : idealSize;'));
  });

  test('the library header no longer prints a chapter count', () => {
    assert.ok(orderSource.includes('<p v-if="activeTab === \'skin\'">{{ skinCards.length }} skins</p>'));
    assert.equal(orderSource.includes("'skins' : 'chapters'"), false);
  });

  test('collection tabs do not infer read status from linear list position', () => {
    assert.ok(simulatorSource.includes('isIndependentCollectionChapter(target.chapter)'));
    assert.ok(simulatorSource.includes('isIndependentCollectionChapter(current.chapter)'));
    assert.ok(simulatorSource.includes('!isIndependentCollectionChapter(entry.chapter)'));
    assert.ok(simulatorSource.includes("'anniversary3', 'anniversary4', 'anniversary5', 'help'"));
    assert.ok(orderSource.includes('function chapterPercent(chapter: Chapter)'));
    assert.ok(orderSource.includes('Math.round((stats.read / stats.total) * 100)'));
  });

  test('reading one collection story counts as one story in the pool', () => {
    const dolls = navigation.chapters.anniversary?.find((chapter) => chapter.name === 'Dolls');
    if (!dolls) throw new Error('missing anniversary Dolls chapter');
    const target = 'anniversary/249.txt';
    setStoriesRead(navigation.chapterKeys(dolls), false);
    try {
      setStoriesRead([target], true);
      assert.deepEqual(
        nodeStatsFor(chapterNodes(dolls).map((node) => node.files)),
        {
          total: 383, read: 1, reading: 0, unread: 382,
        },
      );
      assert.deepEqual(
        statsFor(navigation.chapterKeys(dolls)),
        {
          total: 383, read: 1, reading: 0, unread: 382,
        },
      );
    } finally {
      setStoriesRead(navigation.chapterKeys(dolls), false);
    }
  });

  test('legacy chronological collection prefix is removed on load', () => {
    const dolls = navigation.chapters.anniversary?.find((chapter) => chapter.name === 'Dolls');
    if (!dolls) throw new Error('missing anniversary Dolls chapter');
    const keys = navigation.chapterKeys(dolls);
    const stories: Record<string, StoryProgress> = {};
    keys.slice(0, 241).forEach((key) => {
      stories[key] = { status: 'read', updatedAt: 1000 };
    });
    const actuallyRead = keys[241];
    stories[actuallyRead] = {
      status: 'read',
      updatedAt: 5000,
      save: '{}',
      snapshot: { text: 'read' } as StoryProgress['snapshot'],
    };
    assert.equal(repairLegacyCollectionProgress(stories), true);
    assert.deepEqual(Object.keys(stories), [actuallyRead]);
  });
});
