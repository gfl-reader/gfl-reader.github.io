import {
  afterEach, describe, expect, test, vi,
} from 'vitest';

import { REMOTE_MEDIA_ORIGIN } from '../src/story/remote';

// CI sets VITE_REMOTE_MEDIA=1, so mirrored /images and /audio URLs are
// resolved against the community origin. Compare their local paths.
const localUrl = (url: string) => url.replace(REMOTE_MEDIA_ORIGIN, '');

const NODE_ASSETS = {
  images: [
    '/common-fx/AVG_snow.png',
    '/cg-fx/CGframe.png',
    '/credits/old-ed/sprites/crop_1.png',
    '/live2d/william/model3.json',
    '/fonts/native/MicrogrammaDMedExt.ttf',
    '/images/background/.png',
  ],
  audio: ['/audio/bgm/BGM_Room.m4a'],
  videos: ['/pv/2023SpringEd_2.mp4'],
};

const CHUNK = [
  `extern.preloadResources(${JSON.stringify(JSON.stringify([
    '/images/background/cg.5-6.png', '/audio/bgm/BGM_Room.m4a',
  ]))})`,
  ':background[] :classes[] /images/background/cg.5-6.png',
  `extern.defineNodeAssets(${JSON.stringify(JSON.stringify(NODE_ASSETS))})`,
  "background-image: url('/fonts/old-ed/OldEd-NotoDemi.otf')",
  'remote https://gfstory-o3o.pages.dev/images/background/remote.png',
  'remote https://fonts.googleapis.com/css2?family=Test',
  'remote //cdn.example.com/pv/protocol-relative.mp4',
].join('\n');

function stubBrowser(fetchImpl: typeof fetch) {
  const store = new Map<string, Response>();
  const caches = {
    async open() {
      return {
        async put(url: string, response: Response) {
          store.set(url, response);
        },
        async delete(url: string) {
          return store.delete(url);
        },
        async match(url: string) {
          return store.get(url);
        },
        async keys() {
          return [...store.keys()];
        },
      };
    },
  };
  const storage = new Map<string, string>();
  vi.stubGlobal('window', { caches, addEventListener: () => undefined });
  vi.stubGlobal('document', {
    addEventListener: () => undefined,
    visibilityState: 'visible',
    createElement: () => ({ style: {} }),
    documentElement: { style: { setProperty: () => undefined } },
  });
  vi.stubGlobal('caches', caches);
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
  });
  vi.stubGlobal('fetch', fetchImpl);
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('offline chapter URL collection', () => {
  test('extracts every static asset root from compiled chunk text without remote origins or stubs', async () => {
    stubBrowser(async () => new Response('ok'));
    const { extractStaticAssetUrls, STATIC_ASSET_ROOTS } = await import('../src/story/offline');

    expect(STATIC_ASSET_ROOTS).toEqual(expect.arrayContaining([
      '/images/', '/audio/', '/common-fx/', '/cg-fx/', '/pv/',
      '/fonts/', '/credits/', '/live2d/',
    ]));
    const urls = extractStaticAssetUrls(CHUNK);
    expect(urls.map(localUrl)).toEqual(expect.arrayContaining([
      '/images/background/cg.5-6.png',
      '/audio/bgm/BGM_Room.m4a',
      '/common-fx/AVG_snow.png',
      '/cg-fx/CGframe.png',
      '/pv/2023SpringEd_2.mp4',
      '/fonts/native/MicrogrammaDMedExt.ttf',
      '/fonts/old-ed/OldEd-NotoDemi.otf',
      '/credits/old-ed/sprites/crop_1.png',
      '/live2d/william/model3.json',
    ]));
    expect(urls.some((url) => /^https?:\/\//.test(url) && !url.startsWith(REMOTE_MEDIA_ORIGIN)))
      .toBe(false);
    expect(urls.map(localUrl)).not.toContain('/images/background/.png');
  });

  test('offline downloads collect assets from baked cue directives directly', async () => {
    const fs = await import('node:fs');
    const { collectNodeAssetManifest } = await import('../src/story/nodeAssets');
    const baked = fs.readFileSync('public/stories/-1-1-1.txt', 'utf8');
    expect(baked).toContain(':cg_effect[');
    expect(collectNodeAssetManifest(baked).images).toContain('/cg-fx/CGframe.png');
    const offlineSource = fs.readFileSync('src/story/offline.ts', 'utf8');
    expect(offlineSource).not.toContain('annotateStoryMarkdown(');
    expect(offlineSource).toContain('collectNodeAssetManifest(text)');
  });

  test('keeps spaced and parenthesised media paths without truncated duplicates', async () => {
    stubBrowser(async () => new Response('ok'));
    const { extractStaticAssetUrls } = await import('../src/story/offline');
    const text = [
      'extern.defineCharacters("[{\\"name\\":\\"NPC\\",\\"sprites\\":[{\\"name\\":\\"3\\",\\"url\\":\\"/images/npc-mrsgray/NPC-MrsGray(3).png\\"}]}]")',
      ':background[] :classes[!night] /images/background/19winter_ hole_2.png',
      'extern.defineNodeAssets("{\\"images\\":[\\"/images/m4 sopmod iimod/pic_M4 SOPMOD IIMod.png\\"]}")',
    ].join('\n');
    const urls = extractStaticAssetUrls(text).map(localUrl);
    expect(urls).toEqual(expect.arrayContaining([
      '/images/npc-mrsgray/NPC-MrsGray(3).png',
      '/images/background/19winter_ hole_2.png',
      '/images/m4 sopmod iimod/pic_M4 SOPMOD IIMod.png',
    ]));
    expect(urls).not.toContain('/images/npc-mrsgray/NPC-MrsGray(3');
    expect(urls).not.toContain('/images/background/19winter_');
  });

  test('reuses shared cached assets across downloads and keeps them for other saved slots', async () => {
    const fetchCounts = new Map<string, number>();
    const otherChunk = CHUNK.replace(
      /\/images\/background\/cg\.5-6\.png/g,
      '/images/background/other-chapter.png',
    );
    const store = stubBrowser(async (input) => {
      let url = String(input);
      if (typeof input !== 'string') {
        url = input instanceof URL ? input.href : input.url;
      }
      fetchCounts.set(url, (fetchCounts.get(url) ?? 0) + 1);
      if (url.startsWith('/stories/')) {
        return new Response(url.endsWith('-2.txt') ? otherChunk : CHUNK, {
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'Content-Type': 'application/octet-stream' },
      });
    });
    const { preloadChapters, removeOfflineChapters } = await import('../src/story/offline');
    await preloadChapters('slot-a', [], ['-1-1-1.txt']);
    await preloadChapters('slot-b', [], ['-1-1-2.txt']);

    const shared = '/common-fx/AVG_snow.png';
    const onlyA = '/images/background/cg.5-6.png';
    const cachedPaths = () => [...store.keys()].map(localUrl);
    const fetchCount = (path: string) => [...fetchCounts.entries()]
      .filter(([url]) => localUrl(url) === path)
      .reduce((sum, [, count]) => sum + count, 0);
    expect(fetchCount(shared)).toBe(1);
    expect(cachedPaths()).toContain(shared);
    expect(cachedPaths()).toContain(onlyA);

    await removeOfflineChapters('slot-a', [], ['-1-1-1.txt']);
    expect(cachedPaths()).toContain(shared);
    expect(cachedPaths()).not.toContain(onlyA);
  });

  test('baked video directives skip mirrors that are absent or rendered natively', async () => {
    const fs = await import('node:fs');
    const { collectNodeAssetManifest } = await import('../src/story/nodeAssets');
    const fixedPoint = fs.readFileSync('public/stories/-51-4-14.txt', 'utf8');
    expect(fixedPoint).toContain('video:2022Winter_Credit');
    expect(collectNodeAssetManifest(fixedPoint).videos)
      .not.toContain('/pv/2022Winter_Credit.mp4');
    const quantum = fs.readFileSync('public/stories/-77-a-46.txt', 'utf8');
    expect(quantum).toContain('video:202509Activity_ED1');
    expect(collectNodeAssetManifest(quantum).videos)
      .not.toContain('/pv/202509Activity_ED1.mp4');
    const poincare = fs.readFileSync('public/stories/-48-1-0.txt', 'utf8');
    expect(collectNodeAssetManifest(poincare).videos)
      .toContain('/pv/DoomsdayClock01.mp4');
  });

  test('offline cache names match the service worker data cache version', async () => {
    const fs = await import('node:fs');
    const cacheSource = fs.readFileSync('src/story/offlineCache.ts', 'utf8');
    const swSource = fs.readFileSync('public/sw.js', 'utf8');
    expect(cacheSource).toContain("CACHE_NAME = 'gfstory-v5-runtime'");
    expect(cacheSource).toContain("PIN_CACHE = 'gfstory-v5-pins'");
    expect(swSource).toContain("const DATA_VERSION = 'gfstory-v5';");
    expect(swSource).toContain('const RUNTIME = ');
    expect(swSource).toContain('const PINS = ');
    expect(swSource).toContain('DATA_VERSION}-runtime');
    expect(swSource).toContain('DATA_VERSION}-pins');
  });

  test('offline font cache stores self-hosted faces and Google Noto Sans SC subsets', async () => {
    const fontFiles = [
      'https://fonts.gstatic.com/s/notosanssc/v41/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.4.woff2',
      'https://fonts.gstatic.com/s/notosanssc/v41/k3kXo84MPvpLmixcA63oeALhLOCT-xWNm8Hqd37g1OkDRZe7lR4sg1IzSy-MNbE9VH8V.5.woff2',
    ];
    const store = stubBrowser(async (input) => {
      let url = String(input);
      if (typeof input !== 'string') {
        url = input instanceof URL ? input.href : input.url;
      }
      if (url.startsWith('https://fonts.googleapis.com/')) {
        return new Response(
          `@font-face{font-family:'Noto Sans SC';src:url(${fontFiles[0]}) format('woff2');}`
          + `@font-face{font-family:'Noto Sans SC';src:url(${fontFiles[1]}) format('woff2');}`,
          { headers: { 'Content-Type': 'text/css; charset=utf-8' } },
        );
      }
      return new Response('font-bytes', { headers: { 'Content-Type': 'font/woff2' } });
    });
    const { OFFLINE_FONT_STYLESHEET, ensureOfflineFonts } = await import('../src/story/offlineFonts');
    await ensureOfflineFonts();
    expect(store.has(OFFLINE_FONT_STYLESHEET)).toBe(true);
    expect(store.has('/fonts/old-ed/OldEd-NotoDemi.otf')).toBe(true);
    expect(store.has('/fonts/slow-shock/SlowShock-NotoRegular.otf')).toBe(true);
    expect(fontFiles.every((url) => store.has(url))).toBe(true);
  });

  test('preloadChapters caches injected-cue roots and skips HTML fallback stubs', async () => {
    const store = stubBrowser(async (input) => {
      let url = String(input);
      if (typeof input !== 'string') {
        url = input instanceof URL ? input.href : input.url;
      }
      if (url.startsWith('/stories/')) {
        return new Response(CHUNK, { headers: { 'Content-Type': 'text/plain' } });
      }
      if (url.endsWith('/.png')) {
        return new Response('<html>fallback</html>', { headers: { 'Content-Type': 'text/html' } });
      }
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'Content-Type': 'application/octet-stream' },
      });
    });
    const { preloadChapters } = await import('../src/story/offline');
    await preloadChapters('test-slot', [], ['-1-1-1.txt']);

    const cached = [...store.keys()].map(localUrl);
    expect(cached).toEqual(expect.arrayContaining([
      '/stories/-1-1-1.txt',
      '/images/background/cg.5-6.png',
      '/audio/bgm/BGM_Room.m4a',
      '/common-fx/AVG_snow.png',
      '/cg-fx/CGframe.png',
      '/pv/2023SpringEd_2.mp4',
      '/fonts/old-ed/OldEd-NotoDemi.otf',
      '/credits/old-ed/sprites/crop_1.png',
      '/live2d/william/model3.json',
    ]));
    expect(cached).not.toContain('/images/background/.png');
    expect([...store.keys()].some((url) => url.includes('https://')
      && !url.startsWith(REMOTE_MEDIA_ORIGIN))).toBe(false);
  });
});
