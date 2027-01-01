/**
 * Homepage artwork preload for offline/PWA use.
 *
 * Every cover, MOD doll sprite and character portrait that can appear on the
 * home screen (reading order including bonus, every library tab card, Skins
 * cards, and expanded anniversary/letters collection entries) is collected
 * from the same helpers the components use and cached in the runtime cache.
 * `ensureHomeArtwork` is idempotent, shares one in-flight pass and leaves a
 * failed pass retryable on a later online visit.
 */
import type { Chapter } from '../types/assets';
import {
  collectionCoverForStory, collectionPortraitForStory, coverForChapter, coverForChapters,
  cropForChapter, loadCollectionMedia, modDollForChapter,
} from './covers';
import { protectHomeArtworkUrls } from './homeArtworkKeep';
import { HOME_SKIN_CARDS, HOME_TABS, homeLibraryChapters } from './homeCatalog';
import { navigation } from './navigation';
import {
  CACHE_NAME, PIN_CACHE, cacheAssetUrl, canonicalCacheUrl,
} from './offlineCache';
import { COLLECTION_TABS } from './offlineSlots';
import { isUsableAssetPath, resolveMediaUrl } from './remote';

function addUsableUrl(urls: Set<string>, raw: string | undefined) {
  const value = raw?.trim();
  if (!value || !isUsableAssetPath(value)) {
    return;
  }
  urls.add(resolveMediaUrl(value));
}

/** Add the visible MOD doll sprite for a card, matching StoryCard.vue. */
function addChapterDoll(urls: Set<string>, chapter: Chapter) {
  const crop = cropForChapter(chapter);
  if (crop?.dollHidden) {
    return;
  }
  const doll = modDollForChapter(chapter);
  if (!doll || doll.sprites.length === 0) {
    return;
  }
  addUsableUrl(urls, crop?.dollUrl ?? doll.sprites[0]?.url);
}

/** Every homepage artwork URL, deduplicated and resolved for caching. */
export async function collectHomeArtworkUrls(): Promise<string[]> {
  const urls = new Set<string>();
  const add = (raw: string | undefined) => addUsableUrl(urls, raw);

  // Reading order entries, including the Pre-GFL2 bonus saga.
  navigation.readingOrder.forEach((entry) => {
    add(coverForChapters(entry.chapters));
    const firstChapter = entry.chapters[0];
    if (firstChapter) {
      addChapterDoll(urls, firstChapter);
    }
  });

  // Library tab chapter cards (collection tabs included).
  HOME_TABS.forEach((tab) => {
    if (tab.key === 'reading' || tab.key === 'skin') {
      return;
    }
    homeLibraryChapters(tab.key).forEach((chapter) => {
      add(coverForChapter(chapter));
      addChapterDoll(urls, chapter);
    });
  });

  // Skins cards show both a chapter cover and the featured portrait artwork.
  HOME_SKIN_CARDS.forEach((skin) => {
    add(skin.cover);
    add(skin.url);
  });

  // Expanded anniversary/letters entry cards, once their media is lazy-loaded.
  await loadCollectionMedia();
  HOME_TABS.forEach((tab) => {
    if (!COLLECTION_TABS.includes(tab.key)) {
      return;
    }
    homeLibraryChapters(tab.key).forEach((chapter) => {
      navigation.entriesForChapter(chapter).forEach((entry) => {
        add(collectionPortraitForStory(entry.key));
        add(collectionCoverForStory(entry.key));
      });
    });
  });

  return [...urls];
}

async function mapLimit<T>(items: readonly T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      // eslint-disable-next-line no-await-in-loop
      await work(items[index]);
    }
  });
  await Promise.all(workers);
}

let ensurePromise: Promise<void> | undefined;
let rerunRequested = false;

function shouldPreload(): boolean {
  if (typeof navigator === 'undefined') {
    return true;
  }
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return navigator.onLine !== false && !connection?.saveData;
}

async function cacheHomeArtwork(): Promise<boolean> {
  if (typeof caches === 'undefined') {
    return true;
  }
  const urls = await collectHomeArtworkUrls();
  const cache = await caches.open(CACHE_NAME);
  const pins = await caches.open(PIN_CACHE);
  const pinned = new Set((await pins.keys()).map((request) => request.url));
  let hadFailure = false;
  await mapLimit(urls, 6, async (url) => {
    try {
      await cacheAssetUrl(cache, url);
      const stored = await cache.match(url);
      if (!stored) {
        // cacheAssetUrl skips 404s and HTML SPA fallbacks; never pin a stub.
        hadFailure = true;
        return;
      }
      // Pin immediately so the service worker's runtime budget can neither
      // evict this image mid-pass nor later treat a missing URL as pinned.
      const pinKey = canonicalCacheUrl(url);
      if (!pinned.has(pinKey)) {
        await pins.put(url, new Response('offline'));
        pinned.add(pinKey);
      }
      protectHomeArtworkUrls([url]);
    } catch {
      // One missing/blocked image should not stop the rest of the home artwork,
      // but a failed pass should be retryable on the next online visit.
      hadFailure = true;
    }
  });
  return !hadFailure;
}

export function ensureHomeArtwork(): Promise<void> {
  if (!shouldPreload()) {
    return Promise.resolve();
  }
  if (ensurePromise) {
    rerunRequested = true;
    return ensurePromise;
  }
  ensurePromise = (async () => {
    let complete = false;
    try {
      complete = await cacheHomeArtwork();
    } catch {
      complete = false;
    }
    ensurePromise = undefined;
    if (rerunRequested) {
      rerunRequested = false;
      if (!complete && shouldPreload()) {
        await ensureHomeArtwork();
      }
    }
  })();
  return ensurePromise;
}
