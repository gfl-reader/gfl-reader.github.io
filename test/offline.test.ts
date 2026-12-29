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

  test('offline downloads use the same cue-injection pipeline as the live reader', async () => {
    const fs = await import('node:fs');
    const { annotateStoryMarkdown } = await import('../src/story/annotateStory');
    const { collectNodeAssetManifest } = await import('../src/story/nodeAssets');
    const raw = fs.readFileSync('public/stories/-1-1-1.txt', 'utf8');
    const annotated = await annotateStoryMarkdown(raw, '-1-1-1.txt', 'en', true);
    expect(annotated).toContain(':cg_effect[');
    expect(collectNodeAssetManifest(raw).images).not.toContain('/cg-fx/CGframe.png');
    expect(collectNodeAssetManifest(annotated).images).toContain('/cg-fx/CGframe.png');
    const offlineSource = fs.readFileSync('src/story/offline.ts', 'utf8');
    expect(offlineSource).toContain('annotateStoryMarkdown(');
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
