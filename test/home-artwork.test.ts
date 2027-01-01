import {
  describe, expect, test,
} from 'vitest';

import {
  collectionCoverForStory, collectionPortraitForStory, coverForChapter, coverForChapters,
  cropForChapter, modDollForChapter,
} from '../src/story/covers';
import { HOME_SKIN_CARDS, HOME_TABS, homeLibraryChapters } from '../src/story/homeCatalog';
import { collectHomeArtworkUrls } from '../src/story/homeArtwork';
import { isProtectedHomeArtworkUrl, protectHomeArtworkUrls } from '../src/story/homeArtworkKeep';
import { navigation } from '../src/story/navigation';
import { COLLECTION_TABS } from '../src/story/offlineSlots';
import { READING_ORDER_BONUS_SAGA } from '../src/story/readingOrder';
import { REMOTE_MEDIA_ORIGIN, isUsableAssetPath, resolveMediaUrl } from '../src/story/remote';

describe('homepage artwork preload', () => {
  test('collects resolved, deduplicated artwork for every home tab kind', async () => {
    const urls = await collectHomeArtworkUrls();
    expect(urls.length).toBeGreaterThan(0);
    expect(new Set(urls).size).toBe(urls.length);
    urls.forEach((url) => {
      const local = url.startsWith(REMOTE_MEDIA_ORIGIN)
        ? url.slice(REMOTE_MEDIA_ORIGIN.length)
        : url;
      expect(isUsableAssetPath(local)).toBe(true);
      expect(resolveMediaUrl(local)).toBe(url);
    });

    const readingEntries = navigation.readingOrder.filter((entry) => entry.chapters.length > 0);
    expect(readingEntries.length).toBeGreaterThan(0);
    expect(readingEntries.some((entry) => entry.saga === READING_ORDER_BONUS_SAGA)).toBe(true);
    readingEntries.forEach((entry) => {
      const cover = coverForChapters(entry.chapters);
      if (cover) {
        expect(urls).toContain(resolveMediaUrl(cover));
      }
      const chapter = entry.chapters[0];
      const crop = cropForChapter(chapter);
      const doll = modDollForChapter(chapter);
      if (doll && doll.sprites.length > 0 && !crop?.dollHidden) {
        expect(urls).toContain(resolveMediaUrl(crop?.dollUrl ?? doll.sprites[0].url));
      }
    });

    const libraryTabs = HOME_TABS.filter((tab) => tab.key !== 'reading' && tab.key !== 'skin');
    const libraryChapters = libraryTabs.flatMap((tab) => homeLibraryChapters(tab.key));
    expect(libraryChapters.length).toBeGreaterThan(0);
    libraryChapters.forEach((chapter) => {
      const cover = coverForChapter(chapter);
      if (cover) {
        expect(urls).toContain(resolveMediaUrl(cover));
      }
      const crop = cropForChapter(chapter);
      const doll = modDollForChapter(chapter);
      if (doll && doll.sprites.length > 0 && !crop?.dollHidden) {
        expect(urls).toContain(resolveMediaUrl(crop?.dollUrl ?? doll.sprites[0].url));
      }
    });
    const cropDollOverride = libraryChapters
      .map((chapter) => ({ crop: cropForChapter(chapter), doll: modDollForChapter(chapter) }))
      .find(({ crop, doll }) => (
        crop?.dollUrl && !crop.dollHidden && doll
        && crop.dollUrl !== doll.sprites[0]?.url
      ));
    expect(cropDollOverride).toBeDefined();
    if (cropDollOverride?.crop?.dollUrl) {
      expect(urls).toContain(resolveMediaUrl(cropDollOverride.crop.dollUrl));
    }

    expect(HOME_SKIN_CARDS.length).toBeGreaterThan(0);
    HOME_SKIN_CARDS.forEach((skin) => {
      expect(urls).toContain(resolveMediaUrl(skin.url));
      if (skin.cover) {
        expect(urls).toContain(resolveMediaUrl(skin.cover));
      }
    });

    const collectionTabs = HOME_TABS.filter((tab) => COLLECTION_TABS.includes(tab.key));
    expect(collectionTabs.length).toBe(COLLECTION_TABS.length);
    let portraitCount = 0;
    collectionTabs.forEach((tab) => {
      homeLibraryChapters(tab.key).forEach((chapter) => {
        navigation.entriesForChapter(chapter).forEach((entry) => {
          const portrait = collectionPortraitForStory(entry.key);
          const cover = collectionCoverForStory(entry.key);
          if (portrait) {
            portraitCount += 1;
            expect(urls).toContain(resolveMediaUrl(portrait));
          }
          if (cover) {
            expect(urls).toContain(resolveMediaUrl(cover));
          }
        });
      });
    });
    expect(portraitCount).toBeGreaterThan(0);
  });

  test('successfully cached home artwork is protected from download deletion', () => {
    const url = '/images/test-home-artwork.png';
    expect(isProtectedHomeArtworkUrl(url)).toBe(false);
    protectHomeArtworkUrls([url]);
    expect(isProtectedHomeArtworkUrl(url)).toBe(true);
  });
});
