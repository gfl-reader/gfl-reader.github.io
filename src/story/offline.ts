import type { Chapter } from '../types/assets';
import {
  offlineChapters, STORAGE_KEY, type OfflineState, type OfflineStatus,
  type StoredOfflineState,
} from './offlineState';
import {
  REMOTE_CHINESE_STORY_ORIGIN, REMOTE_MEDIA_ORIGIN, USE_REMOTE_MEDIA,
  isUsableAssetPath, resolveMediaUrl,
} from './remote';
import { settings } from './settings';

export { offlineChapters, type OfflineState, type OfflineStatus };

const CACHE_NAME = 'gfstory-v4-runtime';
const PIN_CACHE = 'gfstory-v4-pins';

/**
 * Static asset roots referenced by compiled chunks and the nodeAssets manifest.
 * Injected cues add /common-fx/, /cg-fx/, /pv/, /fonts/, /credits/ and /live2d/
 * on top of the script's /images/ and /audio/ paths.
 */
export const STATIC_ASSET_ROOTS = [
  '/images/', '/audio/', '/covers/', '/common-fx/', '/cg-fx/', '/pv/',
  '/fonts/', '/credits/', '/live2d/', '/vendor/',
] as const;

const ROOT_ALTERNATION = STATIC_ASSET_ROOTS.map((root) => root.slice(1, -1)).join('|');

/**
 * Match absolute local static paths only. Requiring a leading delimiter avoids
 * capturing `/images/...` out of a remote `https://host/images/...` URL.
 */
const MEDIA_PATTERN = new RegExp(
  String.raw`(?:^|[\s"'<(,[\[=])(/(?:${ROOT_ALTERNATION})/[^\s"'<>\\)\]},;]+)`,
  'g',
);

export function isStaticAssetPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//')) {
    return false;
  }
  if (!isUsableAssetPath(path)) {
    return false;
  }
  return STATIC_ASSET_ROOTS.some((root) => path.startsWith(root));
}

/** Extract local static asset URLs referenced anywhere in compiled chunk text. */
export function extractStaticAssetUrls(text: string): string[] {
  const urls = new Set<string>();
  Array.from(text.matchAll(MEDIA_PATTERN)).forEach((match) => {
    const path = match[1]?.replace(/\\$/, '');
    if (path && isStaticAssetPath(path)) {
      urls.add(resolveMediaUrl(path));
    }
  });
  return [...urls];
}

function notifyCacheWorker(message: { type: string; urls: string[] }) {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage(message))
    .catch(() => undefined);
}

/** Mark explicitly downloaded URLs as pinned so runtime LRU eviction skips them. */
async function pinOfflineUrls(urls: string[]) {
  if (!('caches' in window) || urls.length === 0) {
    return;
  }
  try {
    const pins = await caches.open(PIN_CACHE);
    await Promise.all(urls.map((url) => pins.put(url, new Response('offline'))));
  } catch {
    // Offline data remains usable even if pin bookkeeping is unavailable.
  }
}

async function unpinOfflineUrls(urls: string[]) {
  if (!('caches' in window) || urls.length === 0) {
    return;
  }
  try {
    const pins = await caches.open(PIN_CACHE);
    await Promise.all(urls.map((url) => pins.delete(url)));
  } catch {
    // Best-effort cleanup; the cache entry itself is already removed.
  }
}

// Re-establish pins for downloads saved before pinning existed (or if a pin
// write was interrupted). This is cheap: one tiny cache entry per URL.
const existingOfflineUrls = [...new Set(Object.values(offlineChapters)
  .filter((entry) => entry.status === 'saved')
  .flatMap((entry) => entry.urls ?? []))];
if (existingOfflineUrls.length > 0) {
  pinOfflineUrls(existingOfflineUrls).catch(() => undefined);
}

function persist() {
  try {
    const saved: Record<string, StoredOfflineState> = {};
    Object.entries(offlineChapters).forEach(([key, state]) => {
      if (state.status === 'saved') {
        saved[key] = { total: state.total, ...(state.urls ? { urls: state.urls } : {}) };
      }
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Offline state is a convenience; cache contents remain usable.
  }
}

function storyUrl(key: string, language: 'en' | 'zh') {
  if (language === 'zh') {
    if (USE_REMOTE_MEDIA) {
      return `${REMOTE_CHINESE_STORY_ORIGIN}/stories/${key}`;
    }
    return `/stories-cn/${key}`;
  }
  return `/stories/${key}`;
}

async function fetchStoryText(key: string): Promise<string> {
  const { language } = settings;
  const primary = storyUrl(key, language);
  const tries = [primary];
  if (language === 'zh' && !USE_REMOTE_MEDIA) {
    tries.push(`/stories/${key}`);
  } else if (language === 'en') {
    tries.push(`${REMOTE_MEDIA_ORIGIN}/stories/${key}`);
  }
  for (let i = 0; i < tries.length; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(tries[i]);
      if (response.ok) {
        // eslint-disable-next-line no-await-in-loop
        return await response.text();
      }
    } catch {
      // Try the next mirror.
    }
  }
  throw new Error(`Unable to read story ${key}`);
}

/** Collect every URL needed to read a chapter offline (text, images, audio, effects). */
async function collectChapterUrls(chapters: Chapter[], keys: string[]) {
  const urls = new Set<string>();
  const storyUrls = keys.map((key) => storyUrl(key, settings.language));
  storyUrls.forEach((url) => urls.add(url));
  const { coverForChapter, cropForChapter, modDollForChapter } = await import('./covers');
  chapters.forEach((chapter) => {
    const cover = coverForChapter(chapter);
    if (cover) {
      urls.add(resolveMediaUrl(cover));
    }
    const doll = modDollForChapter(chapter);
    if (doll) {
      const spriteUrl = cropForChapter(chapter)?.dollUrl ?? doll.sprites[0]?.url;
      if (!cropForChapter(chapter)?.dollHidden && spriteUrl) {
        urls.add(resolveMediaUrl(spriteUrl));
      }
    }
  });
  const [{ collectNodeAssetManifest, annotateStoryMarkdown }, texts] = await Promise.all([
    Promise.all([import('./nodeAssets'), import('./annotateStory')]).then(
      ([nodeAssets, annotate]) => ({
        collectNodeAssetManifest: nodeAssets.collectNodeAssetManifest,
        annotateStoryMarkdown: annotate.annotateStoryMarkdown,
      }),
    ),
    Promise.all(keys.map(fetchStoryText)),
  ]);
  for (let i = 0; i < texts.length; i += 1) {
    const text = texts[i];
    // Reproduce the reader's full cue-injection pipeline so every effect,
    // shake, BGM delay, video, credits and ED marker asset is downloaded,
    // not just the raw script's :background/:audio/:se references.
    // eslint-disable-next-line no-await-in-loop
    const annotated = await annotateStoryMarkdown(
      text,
      keys[i],
      settings.language,
      true,
    );
    const manifest = collectNodeAssetManifest(annotated);
    [...manifest.images, ...manifest.audio, ...manifest.videos].forEach((path) => {
      if (isStaticAssetPath(path)) {
        urls.add(resolveMediaUrl(path));
      }
    });
    extractStaticAssetUrls(annotated).forEach((url) => urls.add(url));
  }
  return [...urls];
}

async function cacheUrl(cache: Cache, url: string) {
  const response = await fetch(url, url.startsWith('/') ? undefined : { mode: 'cors' });
  if (!response.ok && response.type !== 'opaque') {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  // Static hosts answer unknown paths with an HTML SPA fallback; never store
  // those stubs as offline media.
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.toLowerCase().includes('text/html')) {
    return;
  }
  await cache.put(url, response.clone());
}

/** Download and cache all assets of a chapter, reporting progress reactively. */
export async function preloadChapters(slotKey: string, chapters: Chapter[], keys: string[]) {
  if (offlineChapters[slotKey]?.status === 'saving') {
    return;
  }
  offlineChapters[slotKey] = { status: 'saving', done: 0, total: 0 };
  try {
    if (!('caches' in window)) {
      throw new Error('Cache API unavailable');
    }
    const urls = await collectChapterUrls(chapters, keys);
    const cache = await caches.open(CACHE_NAME);
    offlineChapters[slotKey] = { status: 'saving', done: 0, total: urls.length };
    let next = 0;
    const workers = Array.from({ length: Math.min(4, urls.length) }, async () => {
      while (next < urls.length) {
        const index = next;
        next += 1;
        // eslint-disable-next-line no-await-in-loop
        await cacheUrl(cache, urls[index]);
        const state = offlineChapters[slotKey];
        if (state) {
          state.done = Math.min(state.total, state.done + 1);
        }
      }
    });
    await Promise.all(workers);
    offlineChapters[slotKey] = {
      status: 'saved',
      done: urls.length,
      total: urls.length,
      urls: [...urls],
    };
    persist();
    await pinOfflineUrls(urls);
    notifyCacheWorker({ type: 'gfstory:pin', urls: [...urls] });
  } catch {
    offlineChapters[slotKey] = { status: 'error', done: 0, total: 0 };
  }
}

/** Download one library chapter, keyed independently from reading-order cards. */
export function preloadChapter(slotKey: string, chapter: Chapter, keys: string[]) {
  return preloadChapters(slotKey, [chapter], keys);
}

/**
 * Delete one downloaded chapter/card. Cache entries shared with another saved
 * download are kept so removing a library copy cannot break an offline
 * reading-order copy (or two chapters using the same background/audio).
 */
export async function removeOfflineChapters(
  slotKey: string,
  chapters: Chapter[] = [],
  keys: string[] = [],
) {
  const state = offlineChapters[slotKey];
  if (!state || state.status === 'saving') {
    return;
  }
  delete offlineChapters[slotKey];
  persist();
  if (state.status !== 'saved' || !('caches' in window)) {
    return;
  }
  try {
    let { urls } = state;
    if (!urls && chapters.length > 0 && keys.length > 0) {
      try {
        urls = await collectChapterUrls(chapters, keys);
      } catch {
        // Offline legacy entry: at least drop its story texts from the cache.
        urls = keys.map((key) => storyUrl(key, settings.language));
      }
    }
    if (!urls || urls.length === 0) {
      return;
    }
    const otherDownloads = Object.values(offlineChapters).filter((entry) => entry.status === 'saved');
    // Pre-manifest downloads have unknown URLs; keep the cache intact rather
    // than risk deleting a shared asset another saved download still needs.
    if (otherDownloads.some((entry) => !entry.urls)) {
      return;
    }
    const keep = new Set<string>();
    otherDownloads.forEach((entry) => entry.urls?.forEach((url) => keep.add(url)));
    const removable = [...new Set(urls)].filter((url) => !keep.has(url));
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(removable.map((url) => cache.delete(url)));
    await unpinOfflineUrls(removable);
    notifyCacheWorker({ type: 'gfstory:forget', urls: removable });
  } catch {
    // The download is already removed from the library even if cache cleanup fails.
  }
}
