/**
 * Shared cache helpers for explicit offline downloads and PWA font caching.
 *
 * Cache names must stay in sync with `public/sw.js`: the runtime cache holds
 * pinned downloads, the pin cache marks URLs that survive the opportunistic
 * LRU budget, and the slot cache stores each saved download's URL manifest
 * (too large for localStorage once a full arc/tab is downloaded).
 */
import { ref } from 'vue';

import { offlineChapters } from './offlineState';

export const CACHE_NAME = 'gfstory-v5-runtime';
export const PIN_CACHE = 'gfstory-v5-pins';
export const SLOT_CACHE = 'gfstory-v5-offline-slots';

const inFlight = new Map<string, Promise<void>>();

function isHtmlResponse(response: Response): boolean {
  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  return contentType.includes('text/html');
}

async function cancelBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel?.();
  } catch {
    // A synthetic Response may have no stream body.
  }
}

function abortedError() {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

async function fetchIntoCache(
  cache: Cache,
  url: string,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) {
    throw abortedError();
  }
  const existing = await cache.match(url);
  if (existing) {
    // Static hosts answer unknown paths with an HTML SPA fallback; never keep
    // those stubs or reuse them as offline media.
    if (!isHtmlResponse(existing)) {
      return;
    }
    await cache.delete(url).catch(() => false);
  }
  if (signal?.aborted) {
    throw abortedError();
  }
  const options: RequestInit = url.startsWith('/')
    ? { signal }
    : { mode: 'cors', signal };
  const response = await fetch(url, options);
  if (signal?.aborted) {
    await cancelBody(response);
    throw abortedError();
  }
  if (!response.ok && response.type !== 'opaque') {
    // A few catalog references (e.g. removed local films) can 404; skip them
    // instead of failing an entire chapter download.
    if (response.status === 404 || response.status === 410) {
      await cancelBody(response);
      return;
    }
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  if (isHtmlResponse(response)) {
    await cancelBody(response);
    return;
  }
  await cache.put(url, response.clone());
}

/** Cache one URL once, sharing an in-flight fetch across concurrent downloads. */
export function cacheAssetUrl(
  cache: Cache,
  url: string,
  signal?: AbortSignal,
): Promise<void> {
  if (url === '') {
    return Promise.resolve();
  }
  if (signal) {
    // Abortable downloads own their fetch so cancelling cannot poison a
    // shared in-flight request needed elsewhere.
    if (signal.aborted) {
      return Promise.reject(abortedError());
    }
    return fetchIntoCache(cache, url, signal);
  }
  const existing = inFlight.get(url);
  if (existing) {
    return existing;
  }
  const pending = fetchIntoCache(cache, url).finally(() => {
    if (inFlight.get(url) === pending) {
      inFlight.delete(url);
    }
  });
  inFlight.set(url, pending);
  return pending;
}

/** Normalize a collected/local URL to the absolute key CacheStorage uses. */
export function canonicalCacheUrl(url: string): string {
  if (typeof window !== 'undefined' && /^(\/|https?:\/\/)/.test(url)) {
    try {
      return new URL(url, window.location.origin).href;
    } catch {
      // Fall through to the raw value in unusual environments.
    }
  }
  return url;
}

/** Reactive set of asset URLs currently stored locally (cache + downloads). */
let presentUrls = new Set<string>();
const cacheUrlsVersion = ref(0);
let refreshing: Promise<void> | undefined;

export function refreshOfflineCacheUrls(): Promise<void> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const next = new Set<string>();
        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(CACHE_NAME);
            const keys = await cache.keys();
            keys.forEach((request) => next.add(canonicalCacheUrl(request.url)));
          } catch {
            // Cache API unavailable: fall back to tracked download URLs.
          }
        }
        Object.values(offlineChapters).forEach((state) => {
          state.urls?.forEach((url) => next.add(canonicalCacheUrl(url)));
        });
        presentUrls = next;
        cacheUrlsVersion.value += 1;
      } finally {
        refreshing = undefined;
      }
    })();
  }
  return refreshing;
}

export function offlineCacheUrlsRevision(): number {
  return cacheUrlsVersion.value;
}

/** Whether an asset URL is already available locally. */
export function isUrlPresentLocally(url: string): boolean {
  return presentUrls.has(canonicalCacheUrl(url));
}

/** Mark explicitly downloaded URLs as pinned so runtime LRU eviction skips them. */
export async function pinOfflineUrls(urls: string[]) {
  if (typeof caches === 'undefined' || urls.length === 0) {
    return;
  }
  try {
    const pins = await caches.open(PIN_CACHE);
    const existing = new Set((await pins.keys()).map((request) => canonicalCacheUrl(request.url)));
    const missing = [...new Set(urls)]
      .filter((url) => !existing.has(canonicalCacheUrl(url)));
    if (missing.length > 0) {
      await Promise.all(missing.map((url) => pins.put(url, new Response('offline'))));
    }
  } catch {
    // Offline data remains usable even if pin bookkeeping is unavailable.
  }
}

export async function unpinOfflineUrls(urls: string[]) {
  if (typeof caches === 'undefined' || urls.length === 0) {
    return;
  }
  try {
    const pins = await caches.open(PIN_CACHE);
    await Promise.all(urls.map((url) => pins.delete(url)));
  } catch {
    // Best-effort cleanup; the cache entry itself is already removed.
  }
}

function slotMetaUrl(key: string): string {
  return `/__gfstory_offline_slot__/${encodeURIComponent(key)}`;
}

export async function saveSlotUrls(key: string, urls: string[]) {
  if (typeof caches === 'undefined') {
    return;
  }
  try {
    const cache = await caches.open(SLOT_CACHE);
    await cache.put(slotMetaUrl(key), new Response(JSON.stringify(urls), {
      headers: { 'Content-Type': 'application/json' },
    }));
  } catch {
    // The localStorage metadata still lists the download; sharing cleanup
    // falls back to recomputing URLs.
  }
}

export async function loadSlotUrls(key: string): Promise<string[] | undefined> {
  if (typeof caches === 'undefined') {
    return undefined;
  }
  try {
    const cache = await caches.open(SLOT_CACHE);
    const stored = await cache.match(slotMetaUrl(key));
    if (!stored) {
      return undefined;
    }
    const parsed = await stored.json() as unknown;
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    return parsed.filter((url): url is string => typeof url === 'string');
  } catch {
    return undefined;
  }
}

export async function deleteSlotUrls(key: string) {
  if (typeof caches === 'undefined') {
    return;
  }
  try {
    const cache = await caches.open(SLOT_CACHE);
    await cache.delete(slotMetaUrl(key));
  } catch {
    // Best effort; the cache contents themselves are already handled.
  }
}
