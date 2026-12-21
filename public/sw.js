/**
 * Service worker for the gfStory progressive web app.
 *
 * The app shell is precached so the home page opens offline. Stories, images,
 * audio and covers are cached at runtime as they are visited, so previously
 * read chapters remain available without a connection.
 */

const VERSION = 'gfstory-v4';
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;

const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(SHELL_FILES).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('gfstory-') && key !== SHELL && key !== RUNTIME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

function isAsset(pathname) {
  return /\/(stories|stories-cn|images|audio|covers|icons|assets)\//.test(pathname);
}

async function networkFirst(request, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(RUNTIME);
      cache.put(request, response.clone());
    }
    return response;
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

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(RUNTIME);
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  const remoteMirrors = [
    'gfstory-o3o.pages.dev',
    'gfstory-en.pages.dev',
    'gfstory.pages.dev',
  ];
  if (url.origin !== self.location.origin && !remoteMirrors.includes(url.hostname)) {
    return;
  }
  if (request.headers.has('range')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
    return;
  }

  if (url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isAsset(url.pathname)) {
    // Media, icons and Vite's content-hashed bundles never change at the same
    // URL, so serve them from cache first; story text is network-first.
    if (/\/(images|audio|covers|icons|assets)\//.test(url.pathname)) {
      event.respondWith(cacheFirst(request));
    } else {
      // Stories and built assets: network first so updates arrive, cache fallback offline.
      event.respondWith(networkFirst(request));
    }
    return;
  }

  event.respondWith(networkFirst(request));
});
