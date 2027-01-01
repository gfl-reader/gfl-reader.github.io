/**
 * Service worker for the gfStory progressive web app.
 *
 * The app shell is precached so the home page opens offline. Media is cached
 * opportunistically in a bounded LRU cache, while explicit offline downloads
 * are pinned and never evicted by that budget. Story text and catalogs are
 * served stale-while-revalidate so rereading within the freshness window does
 * not touch the mirrors at all. Concurrent requests for the same asset share
 * one network fetch, and byte-range audio requests are served from the cached
 * full file.
 */

// Runtime downloads and pins deliberately keep a stable cache version so an
// app-shell update never discards chapters the user explicitly saved offline.
const DATA_VERSION = 'gfstory-v5';
const SHELL_VERSION = 'gfstory-v6';
const SHELL = `${SHELL_VERSION}-shell`;
const RUNTIME = `${DATA_VERSION}-runtime`;
const PINS = `${DATA_VERSION}-pins`;
const META = `${DATA_VERSION}-cache-meta`;
const OFFLINE_SLOTS = `${DATA_VERSION}-offline-slots`;
const META_KEY = new URL('/__gfstory_runtime_cache_meta__', self.location.origin).href;

const RUNTIME_BUDGET_MAX = 128 * 1024 * 1024;
const RUNTIME_BUDGET_MIN = 32 * 1024 * 1024;
const RUNTIME_BUDGET_FALLBACK = 96 * 1024 * 1024;
const RUNTIME_QUOTA_FRACTION = 0.06;
const MAX_SINGLE_ENTRY = 12 * 1024 * 1024;
// Repeatedly used media graduates from the LRU pool into a long-term tier.
const FREQUENT_BUDGET_FRACTION = 0.65;
const FREQUENT_PROMOTION_HITS = 3;
const MAX_USAGE_RECORDS = 500;
const STORY_FRESH_MS = 6 * 60 * 60 * 1000;
const JSON_FRESH_MS = 15 * 60 * 1000;
const META_FLUSH_DELAY = 150;

const SHELL_FILES = [
  './',
  './index.html',
  './editor.html',
  './covers.html',
  './manifest.webmanifest',
  './favicon.ico?v=3',
  './icons/favicon-32.png?v=3',
  './icons/favicon-16.png?v=3',
  './icons/icon-192.png?v=3',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './covers/good-girl-tololo-titlebar.png',
  './covers/good-girl-tololo.png',
  './covers/gfl1-logo.png',
  './covers/manga-sangvis-ferri.jpg',
  './covers/gfl2-exilium.jpg',
  './covers/tololo-like.png',
];

const REMOTE_MIRRORS = [
  'gfstory-o3o.pages.dev',
  'gfstory-en.pages.dev',
  'gfstory.pages.dev',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
];

async function precacheShell() {
  const cache = await caches.open(SHELL);
  await cache.addAll(SHELL_FILES).catch(() => undefined);
  // Vite's production build emits sw-assets.json listing every hashed JS/CSS
  // chunk (including lazy reader/editor chunks) so the shell opens offline
  // before any second navigation has populated the opportunistic cache.
  try {
    const base = (self.registration && self.registration.scope)
      ? self.registration.scope
      : `${self.location.origin}/`;
    const manifestUrl = new URL('sw-assets.json', base).href;
    const response = await fetch(manifestUrl, { cache: 'no-store' });
    if (response.ok) {
      const list = await response.json();
      if (Array.isArray(list)) {
        const assets = list
          .filter((name) => typeof name === 'string' && !name.includes('..'))
          .map((name) => new URL(name, base).href);
        if (assets.length > 0) {
          await cache.addAll([...new Set(assets)]).catch(() => undefined);
        }
      }
    }
  } catch {
    // Development/non-generated builds simply fall back to runtime caching.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheShell()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('gfstory-')
          && ![SHELL, RUNTIME, PINS, META, OFFLINE_SLOTS].includes(key))
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

function isAsset(pathname) {
  return /\/(stories|stories-cn|images|audio|covers|icons|assets|common-fx|cg-fx|pv|fonts|credits|live2d|vendor)\//.test(pathname);
}

function isManagedMedia(pathname) {
  return /\/(images|audio|covers|common-fx|cg-fx|pv|fonts|credits|live2d|vendor)\//.test(pathname);
}

function isAppCode(pathname) {
  return /\/(assets|icons)\//.test(pathname);
}

function isMirror(url) {
  return url.origin === self.location.origin || REMOTE_MIRRORS.includes(url.hostname);
}

function isFontMirror(url) {
  return url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
}

// ---------------------------------------------------------------------------
// Runtime cache metadata (sizes + recency) and pin awareness
// ---------------------------------------------------------------------------

let metaState = null;
let metaLoading = null;
let metaDirty = false;
let metaFlushTimer;

async function loadMeta() {
  if (metaState) {
    return metaState;
  }
  if (!metaLoading) {
    metaLoading = (async () => {
      try {
        const cache = await caches.open(META);
        const stored = await cache.match(META_KEY);
        const parsed = stored ? await stored.json() : null;
        if (parsed && parsed.entries && typeof parsed.entries === 'object') {
          metaState = parsed;
          metaState.version = 2;
          if (!metaState.usage || typeof metaState.usage !== 'object') {
            metaState.usage = {};
          }
          return metaState;
        }
      } catch {
        // A corrupt/missing index starts empty; media itself stays usable.
      }
      metaState = { version: 2, entries: {}, usage: {} };
      return metaState;
    })();
  }
  return metaLoading;
}

async function flushMeta() {
  if (metaFlushTimer) {
    clearTimeout(metaFlushTimer);
    metaFlushTimer = undefined;
  }
  if (!metaState || !metaDirty) {
    return;
  }
  metaDirty = false;
  try {
    const cache = await caches.open(META);
    await cache.put(META_KEY, new Response(JSON.stringify(metaState), {
      headers: { 'Content-Type': 'application/json' },
    }));
  } catch {
    metaDirty = true;
  }
}

function scheduleMetaFlush() {
  if (metaFlushTimer) {
    return;
  }
  metaFlushTimer = setTimeout(() => {
    metaFlushTimer = undefined;
    flushMeta().catch(() => undefined);
  }, META_FLUSH_DELAY);
}

async function pinnedUrls() {
  const cache = await caches.open(PINS);
  return new Set((await cache.keys()).map((request) => request.url));
}

async function isPinned(url) {
  const cache = await caches.open(PINS);
  return Boolean(await cache.match(url));
}

async function runtimeBudget() {
  try {
    const estimate = await self.navigator?.storage?.estimate?.();
    const quota = estimate?.quota ?? 0;
    if (quota > 0) {
      return Math.min(
        RUNTIME_BUDGET_MAX,
        Math.max(RUNTIME_BUDGET_MIN, Math.floor(quota * RUNTIME_QUOTA_FRACTION)),
      );
    }
  } catch {
    // Storage estimates are unavailable in some browsers.
  }
  return RUNTIME_BUDGET_FALLBACK;
}

async function touchRuntime(url) {
  const meta = await loadMeta();
  const entry = meta.entries[url];
  if (!entry) {
    return;
  }
  const now = Date.now();
  entry.lastUsed = now;
  entry.hits = (entry.hits ?? 0) + 1;
  if (!entry.frequent && entry.hits >= FREQUENT_PROMOTION_HITS) {
    entry.frequent = true;
    entry.promotedAt = now;
    const budget = await runtimeBudget();
    const pins = await pinnedUrls();
    await enforceFrequentCap(meta, pins, budget, url);
  }
  metaDirty = true;
  // Safari terminates the SW quickly after waitUntil settles; persist now.
  await flushMeta().catch(() => undefined);
}

/** Keep a small frequency history for evicted URLs so occasional eviction does not reset usage. */
function rememberUsage(meta, url, entry) {
  meta.usage[url] = {
    hits: entry.hits ?? 0,
    lastUsed: entry.lastUsed ?? Date.now(),
  };
  const urls = Object.keys(meta.usage);
  if (urls.length > MAX_USAGE_RECORDS) {
    urls.sort((left, right) => (meta.usage[left].lastUsed ?? 0) - (meta.usage[right].lastUsed ?? 0));
    urls.slice(0, urls.length - MAX_USAGE_RECORDS).forEach((oldUrl) => {
      delete meta.usage[oldUrl];
    });
  }
}

/**
 * The long-term tier is capped as a share of the total runtime budget. If too
 * many items qualify, the least-used/oldest frequent entries are demoted back
 * to the normal LRU pool rather than letting the protected tier grow forever.
 */
async function enforceFrequentCap(meta, pins, budget, protectedUrl) {
  const cap = Math.floor(budget * FREQUENT_BUDGET_FRACTION);
  const frequent = Object.entries(meta.entries)
    .filter(([url, entry]) => entry.frequent && !pins.has(url));
  let total = frequent.reduce((sum, [, entry]) => sum + (entry.size ?? 0), 0);
  if (total <= cap) {
    return;
  }
  frequent.sort((left, right) => (
    (left[1].hits ?? 0) - (right[1].hits ?? 0)
    || (left[1].lastUsed ?? 0) - (right[1].lastUsed ?? 0)
  ));
  const now = Date.now();
  for (let index = 0; index < frequent.length && total > cap; index += 1) {
    const [url, entry] = frequent[index];
    if (url !== protectedUrl) {
      entry.frequent = false;
      entry.demotedAt = now;
      total -= entry.size ?? 0;
      metaDirty = true;
    }
  }
}

async function evictToBudget(meta, pins, budget, protectedUrl) {
  const { entries } = meta;
  let total = 0;
  Object.entries(entries).forEach(([url, entry]) => {
    if (!pins.has(url)) {
      total += entry.size ?? 0;
    }
  });
  if (total <= budget) {
    return;
  }
  const cache = await caches.open(RUNTIME);
  let remaining = total;
  const evict = async (url, entry) => {
    // eslint-disable-next-line no-await-in-loop
    await cache.delete(url);
    delete entries[url];
    rememberUsage(meta, url, entry);
    remaining -= entry.size ?? 0;
    metaDirty = true;
  };
  // Normal one-off/recent media leaves first, oldest first.
  const probation = Object.entries(entries)
    .filter(([url, entry]) => !entry.frequent && !pins.has(url) && url !== protectedUrl)
    .sort((left, right) => (
      (left[1].lastUsed ?? 0) - (right[1].lastUsed ?? 0)
      || (left[1].hits ?? 0) - (right[1].hits ?? 0)
    ));
  for (let index = 0; index < probation.length && remaining > budget; index += 1) {
    const [url, entry] = probation[index];
    // eslint-disable-next-line no-await-in-loop
    await evict(url, entry);
  }
  // Only if frequent media alone exceeds the whole budget do we evict the
  // least-used/oldest long-term entries (never the one just stored).
  const longTerm = Object.entries(entries)
    .filter(([url, entry]) => entry.frequent && !pins.has(url) && url !== protectedUrl)
    .sort((left, right) => (
      (left[1].hits ?? 0) - (right[1].hits ?? 0)
      || (left[1].lastUsed ?? 0) - (right[1].lastUsed ?? 0)
    ));
  for (let index = 0; index < longTerm.length && remaining > budget; index += 1) {
    const [url, entry] = longTerm[index];
    // eslint-disable-next-line no-await-in-loop
    await evict(url, entry);
  }
}

async function forgetUrls(urls) {
  if (!Array.isArray(urls) || urls.length === 0) {
    return;
  }
  const meta = await loadMeta();
  let changed = false;
  urls.forEach((url) => {
    if (typeof url === 'string') {
      if (meta.entries[url] || meta.usage[url]) {
        delete meta.entries[url];
        delete meta.usage[url];
        changed = true;
      }
    }
  });
  if (changed) {
    metaDirty = true;
    await flushMeta();
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'gfstory:forget') {
    return;
  }
  event.waitUntil(forgetUrls(data.urls));
});

// ---------------------------------------------------------------------------
// Network snapshots: one fetch per URL, reusable bodies for every waiter
// ---------------------------------------------------------------------------

const inFlight = new Map();

function sharedFetch(key, operation) {
  const existing = inFlight.get(key);
  if (existing) {
    return existing;
  }
  const pending = Promise.resolve().then(operation).finally(() => {
    if (inFlight.get(key) === pending) {
      inFlight.delete(key);
    }
  });
  inFlight.set(key, pending);
  return pending;
}

async function fetchSnapshot(url) {
  const target = new URL(url);
  const options = target.origin === self.location.origin
    ? { credentials: 'same-origin' }
    : { mode: 'cors', credentials: 'omit' };
  const response = await fetch(target.href, options);
  if (response.type === 'opaque') {
    throw new Error('Opaque asset cannot be measured for the bounded cache');
  }
  const blob = await response.blob();
  const headers = new Headers(response.headers);
  headers.delete('content-encoding');
  headers.set('Content-Length', String(blob.size));
  return {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    headers,
    blob,
    size: blob.size,
  };
}

function snapshotResponse(snapshot) {
  return new Response(snapshot.blob, {
    status: snapshot.status,
    statusText: snapshot.statusText,
    headers: new Headers(snapshot.headers),
  });
}

function snapshotFor(url) {
  return sharedFetch(`asset:${url}`, () => fetchSnapshot(url));
}

async function storeManagedSnapshot(url, snapshot, kind) {
  if (!snapshot.ok || snapshot.status !== 200 || snapshot.size <= 0) {
    return;
  }
  // Static hosts answer missing paths with an HTML SPA fallback; never cache
  // that stub as an image/audio/video asset.
  if ((snapshot.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
    return;
  }
  if (snapshot.size > MAX_SINGLE_ENTRY) {
    return;
  }
  if (await isPinned(url)) {
    // Explicit offline downloads already occupy this cache entry and are
    // intentionally outside the opportunistic budget.
    return;
  }
  const meta = await loadMeta();
  const now = Date.now();
  const previous = meta.entries[url];
  const priorUsage = meta.usage[url];
  const hits = (previous?.hits ?? priorUsage?.hits ?? 0) + 1;
  const entry = {
    size: snapshot.size,
    storedAt: previous?.storedAt ?? now,
    lastUsed: now,
    updatedAt: now,
    hits,
    kind,
    ...(previous?.frequent || hits >= FREQUENT_PROMOTION_HITS
      ? { frequent: true, promotedAt: previous?.promotedAt ?? now }
      : {}),
  };
  meta.entries[url] = entry;
  delete meta.usage[url];
  metaDirty = true;
  const rollback = () => {
    if (previous) {
      meta.entries[url] = previous;
    } else {
      delete meta.entries[url];
      if (priorUsage) {
        meta.usage[url] = priorUsage;
      }
    }
  };
  const budget = await runtimeBudget();
  if (snapshot.size > budget) {
    rollback();
    await flushMeta();
    return;
  }
  const pins = await pinnedUrls();
  await enforceFrequentCap(meta, pins, budget, url);
  await evictToBudget(meta, pins, budget, url);
  try {
    const cache = await caches.open(RUNTIME);
    await cache.put(url, snapshotResponse(snapshot));
  } catch {
    rollback();
  }
  await flushMeta();
}

async function refreshManaged(url, kind) {
  return sharedFetch(`refresh:${url}`, async () => {
    const snapshot = await snapshotFor(url);
    await storeManagedSnapshot(url, snapshot, kind);
    return snapshot;
  });
}

// ---------------------------------------------------------------------------
// Strategies
// ---------------------------------------------------------------------------

async function networkFirst(request, fallbackUrl) {
  try {
    // No unaccounted RUNTIME.put: HTML navigations fall back to the precached
    // shell, and all other cacheable responses go through storeManagedSnapshot.
    return await fetch(request);
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    if (fallbackUrl) {
      const shell = await caches.match(fallbackUrl);
      if (shell) {
        return shell;
      }
    }
    throw error;
  }
}

async function cacheFirstManaged(request, event, kind) {
  const url = request.url;
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(url);
  if (cached) {
    event.waitUntil(touchRuntime(url).catch(() => undefined));
    return cached;
  }
  if (kind === 'app') {
    // Lazy JS/CSS chunks are precached in SHELL during install; keep them
    // available offline even before the first online request puts them in
    // RUNTIME. Without this, going offline before opening a lazy feature can
    // poison module loading until a reload.
    const shell = await caches.open(SHELL);
    const precached = await shell.match(url);
    if (precached) {
      return precached;
    }
  }
  const snapshot = await refreshManaged(url, kind);
  return snapshotResponse(snapshot);
}

async function staleWhileRevalidate(request, event, kind, freshMs) {
  const url = request.url;
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(url);
  if (cached) {
    event.waitUntil((async () => {
      const meta = await loadMeta();
      const updatedAt = meta.entries[url]?.updatedAt ?? 0;
      await touchRuntime(url);
      if (Date.now() - updatedAt > freshMs) {
        await refreshManaged(url, kind).catch(() => undefined);
      }
    })());
    return cached;
  }
  const snapshot = await refreshManaged(url, kind);
  return snapshotResponse(snapshot);
}

// ---------------------------------------------------------------------------
// Byte-range audio support from the cached full file
// ---------------------------------------------------------------------------

function parseRange(header, total) {
  const match = /^bytes=(\d*)-(\d*)$/.exec((header ?? '').trim());
  if (!match || (match[1] === '' && match[2] === '')) {
    return null;
  }
  let start;
  let end;
  if (match[1] === '') {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return { unsatisfiable: true };
    }
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? total - 1 : Math.min(Number(match[2]), total - 1);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= total || end < start) {
    return { unsatisfiable: true };
  }
  return { start, end };
}

function partialResponse(blob, headers, rangeHeader) {
  const total = blob.size;
  const headersOut = new Headers(headers);
  headersOut.set('Accept-Ranges', 'bytes');
  headersOut.set('Content-Length', String(total));
  const range = parseRange(rangeHeader, total);
  if (!range) {
    return new Response(blob, { status: 200, headers: headersOut });
  }
  if (range.unsatisfiable) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }
  const chunk = blob.slice(range.start, range.end + 1);
  headersOut.set('Content-Range', `bytes ${range.start}-${range.end}/${total}`);
  headersOut.set('Content-Length', String(chunk.size));
  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: headersOut,
  });
}

async function serveRange(request, event) {
  const url = request.url;
  const rangeHeader = request.headers.get('range');
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(url);
  if (cached) {
    const blob = await cached.blob();
    if (blob.size > 0) {
      event.waitUntil(touchRuntime(url).catch(() => undefined));
      if (rangeHeader?.includes(',')) {
        return new Response(blob, { status: 200, headers: cached.headers });
      }
      return partialResponse(blob, cached.headers, rangeHeader);
    }
  }
  const snapshot = await refreshManaged(url, 'audio');
  if (rangeHeader?.includes(',')) {
    return new Response(snapshot.blob, { status: 200, headers: snapshot.headers });
  }
  return partialResponse(snapshot.blob, snapshot.headers, rangeHeader);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (!isMirror(url)) {
    return;
  }
  if (request.headers.has('range')) {
    if (isManagedMedia(url.pathname)) {
      event.respondWith(serveRange(request, event));
    }
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
    return;
  }

  if (isFontMirror(url)) {
    event.respondWith(cacheFirstManaged(request, event, 'font'));
    return;
  }

  if (url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(staleWhileRevalidate(request, event, 'json', JSON_FRESH_MS));
    return;
  }

  if (isAsset(url.pathname)) {
    if (isAppCode(url.pathname)) {
      // Content-hashed Vite bundles and icons are immutable app code, but still
      // accounted in meta.entries so the 32–128 MiB budget applies to them too.
      event.respondWith(cacheFirstManaged(request, event, 'app'));
    } else if (isManagedMedia(url.pathname)) {
      const kind = url.pathname.startsWith('/audio/') ? 'audio' : 'image';
      event.respondWith(cacheFirstManaged(request, event, kind));
    } else {
      // Story text is stale-while-revalidate with a bounded freshness window.
      event.respondWith(staleWhileRevalidate(request, event, 'story', STORY_FRESH_MS));
    }
    return;
  }

  event.respondWith(networkFirst(request));
});

// Small read-only surface for unit tests and diagnostics from the page console.
self.gfstoryCache = {
  runtimeBudget,
  parseRange,
  flushMeta,
  snapshot: async () => {
    const meta = await loadMeta();
    return JSON.parse(JSON.stringify(meta));
  },
};
