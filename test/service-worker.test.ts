import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import {
  beforeEach, describe, expect, test,
} from 'vitest';

const ORIGIN = 'https://reader.test';
const SOURCE = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
const MiB = 1024 * 1024;

function normalizeKey(input: string | URL | Request): string {
  if (typeof input === 'string') {
    return new URL(input, ORIGIN).href;
  }
  return input instanceof URL ? input.href : input.url;
}

class MemoryCache {
  store = new Map<string, Response>();

  async put(input: string | URL | Request, response: Response) {
    this.store.set(normalizeKey(input), response);
  }

  async match(input: string | URL | Request): Promise<Response | undefined> {
    return this.store.get(normalizeKey(input))?.clone();
  }

  async keys(): Promise<Request[]> {
    return [...this.store.keys()].map((url) => new Request(url));
  }

  async delete(input: string | URL | Request): Promise<boolean> {
    return this.store.delete(normalizeKey(input));
  }

  async addAll(inputs: string[]) {
    inputs.forEach((input) => {
      this.store.set(normalizeKey(input), new Response('shell'));
    });
  }
}

type FetchHandler = (url: string, init?: RequestInit) => Response | Promise<Response>;

function createHarness() {
  const cachesByName = new Map<string, MemoryCache>();
  const listeners: Record<string, ((event: Record<string, unknown>) => void)[]> = {};
  const calls: { url: string; init?: RequestInit }[] = [];
  let handler: FetchHandler = () => new Response('ok');
  let now = 1_000_000;
  let quota = 2 * 1024 * MiB;
  let background: Promise<unknown>[] = [];

  const caches = {
    async open(name: string) {
      if (!cachesByName.has(name)) {
        cachesByName.set(name, new MemoryCache());
      }
      return cachesByName.get(name) as MemoryCache;
    },
    async keys() {
      return [...cachesByName.keys()];
    },
    async delete(name: string) {
      return cachesByName.delete(name);
    },
    async match(input: string | URL | Request) {
      const stores = [...cachesByName.values()];
      for (let index = 0; index < stores.length; index += 1) {
        // eslint-disable-next-line no-await-in-loop
        const found = await stores[index].match(input);
        if (found) {
          return found;
        }
      }
      return undefined;
    },
  };

  const self = {
    location: { origin: ORIGIN },
    navigator: {
      storage: {
        estimate: async () => ({ quota, usage: 0 }),
      },
    },
    clients: { claim: async () => undefined },
    skipWaiting: async () => undefined,
    addEventListener(type: string, callback: (event: Record<string, unknown>) => void) {
      listeners[type] = listeners[type] ?? [];
      listeners[type].push(callback);
    },
  };

  const sandbox = {
    self,
    caches,
    Headers,
    Request,
    Response,
    URL,
    Date: { now: () => now },
    setTimeout,
    clearTimeout,
    console,
    fetch: async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : normalizeKey(input);
      calls.push({ url, init });
      return handler(url, init);
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(SOURCE, sandbox);
  const api = (self as unknown as {
    gfstoryCache: {
      runtimeBudget: () => Promise<number>;
      parseRange: (header: string, total: number) => unknown;
      flushMeta: () => Promise<void>;
      snapshot: () => Promise<{
        entries: Record<string, { size: number; hits: number; frequent?: boolean }>;
        usage: Record<string, { hits: number; lastUsed: number }>;
      }>;
    };
  }).gfstoryCache;

  async function dispatch(input: string, init?: RequestInit) {
    const request = new Request(new URL(input, ORIGIN).href, init);
    let responded: Promise<Response> | undefined;
    const event = {
      request,
      respondWith(promise: Promise<Response>) {
        responded = Promise.resolve(promise);
      },
      waitUntil(promise: Promise<unknown>) {
        background.push(Promise.resolve(promise).catch(() => undefined));
      },
    };
    listeners.fetch.forEach((callback) => callback(event));
    if (!responded) {
      throw new Error('fetch event was not handled');
    }
    const response = await responded;
    return {
      response,
      settle: async () => {
        const pending = background;
        background = [];
        await Promise.all(pending);
        await api.flushMeta();
      },
    };
  }

  return {
    api,
    caches,
    calls,
    dispatch,
    setHandler(next: FetchHandler) {
      handler = next;
    },
    setQuota(next: number) {
      quota = next;
    },
    advanceClock(ms: number) {
      now += ms;
    },
    async sendMessage(data: unknown) {
      const pending: Promise<unknown>[] = [];
      (listeners.message ?? []).forEach((callback) => callback({
        data,
        waitUntil(promise: Promise<unknown>) {
          pending.push(Promise.resolve(promise));
        },
      }));
      await Promise.all(pending);
      await api.flushMeta();
    },
  };
}

let harness: ReturnType<typeof createHarness>;
beforeEach(() => {
  harness = createHarness();
});

const runtime = () => harness.caches.open('gfstory-v5-runtime');
const pins = () => harness.caches.open('gfstory-v5-pins');

describe('bounded service worker cache', () => {
  test('adaptive budget stays modest: fraction of quota clamped to 32–128 MiB', async () => {
    expect(await harness.api.runtimeBudget()).toBe(Math.floor(2 * 1024 * MiB * 0.06));
    harness.setQuota(500 * MiB);
    expect(await harness.api.runtimeBudget()).toBe(32 * MiB);
    harness.setQuota(10 * 1024 * MiB);
    expect(await harness.api.runtimeBudget()).toBe(128 * MiB);
    harness.setQuota(300 * MiB);
    expect(await harness.api.runtimeBudget()).toBe(32 * MiB);
  });

  test('concurrent identical media requests share one network fetch and hit cache afterwards', async () => {
    let resolveFetch: ((response: Response) => void) | undefined;
    harness.setHandler(() => new Promise<Response>((resolve) => { resolveFetch = resolve; }));
    const url = 'https://gfstory-o3o.pages.dev/images/background/test.png';
    const first = harness.dispatch(url);
    const second = harness.dispatch(url);
    await new Promise<void>((resolve) => { setTimeout(resolve, 10); });
    expect(harness.calls).toHaveLength(1);
    expect(resolveFetch).toBeDefined();
    resolveFetch?.(new Response(new Uint8Array(4096), { headers: { 'Content-Type': 'image/png' } }));
    const [left, right] = await Promise.all([first, second]);
    expect(left.response.status).toBe(200);
    expect((await left.response.arrayBuffer()).byteLength).toBe(4096);
    expect((await right.response.arrayBuffer()).byteLength).toBe(4096);
    await left.settle();
    await right.settle();

    const cached = await harness.dispatch(url);
    expect((await cached.response.arrayBuffer()).byteLength).toBe(4096);
    await cached.settle();
    expect(harness.calls).toHaveLength(1);
    expect((await runtime()).store.has(url)).toBe(true);
    expect((await harness.api.snapshot()).entries[url]).toMatchObject({ size: 4096, hits: 2 });
  });

  test('audio byte-range requests are served from one cached full download', async () => {
    const bytes = Uint8Array.from({ length: 1000 }, (_, index) => index % 251);
    harness.setHandler(() => new Response(bytes, {
      headers: { 'Content-Type': 'audio/mp4', 'Accept-Ranges': 'bytes' },
    }));
    const url = 'https://gfstory-o3o.pages.dev/audio/bgm/test.m4a';
    const first = await harness.dispatch(url, { headers: { Range: 'bytes=10-19' } });
    expect(first.response.status).toBe(206);
    expect(first.response.headers.get('Content-Range')).toBe('bytes 10-19/1000');
    expect(Array.from(new Uint8Array(await first.response.arrayBuffer())))
      .toEqual(Array.from(bytes.slice(10, 20)));
    await first.settle();
    expect(harness.calls).toHaveLength(1);

    const second = await harness.dispatch(url, { headers: { Range: 'bytes=990-' } });
    expect(second.response.status).toBe(206);
    expect(second.response.headers.get('Content-Range')).toBe('bytes 990-999/1000');
    expect((await second.response.arrayBuffer()).byteLength).toBe(10);
    await second.settle();

    const full = await harness.dispatch(url);
    expect(full.response.status).toBe(200);
    expect((await full.response.arrayBuffer()).byteLength).toBe(1000);
    await full.settle();
    expect(harness.calls).toHaveLength(1);
    expect(harness.api.parseRange('bytes=500-', 1000)).toEqual({ start: 500, end: 999 });
    expect(harness.api.parseRange('bytes=1000-', 1000)).toEqual({ unsatisfiable: true });
  });

  test('LRU eviction stays under budget and keeps recently reused media', async () => {
    harness.setQuota(500 * MiB); // 6% = 30 MiB -> clamped to the 32 MiB minimum.
    harness.setHandler((url) => new Response(new Uint8Array(url.endsWith('.png') ? 10 * MiB : 1024)));
    const base = 'https://gfstory-o3o.pages.dev/images/background/';
    await ['a.png', 'b.png', 'c.png'].reduce(async (chain, name) => {
      await chain;
      const result = await harness.dispatch(`${base}${name}`);
      await result.settle();
    }, Promise.resolve());
    // Re-use A so B becomes the least recently used entry.
    const reused = await harness.dispatch(`${base}a.png`);
    await reused.settle();
    const fourth = await harness.dispatch(`${base}d.png`);
    await fourth.settle();

    const cache = await runtime();
    const keys = [...cache.store.keys()];
    expect(keys).toContain(`${base}a.png`);
    expect(keys).toContain(`${base}c.png`);
    expect(keys).toContain(`${base}d.png`);
    expect(keys).not.toContain(`${base}b.png`);
    const { entries } = await harness.api.snapshot();
    const used = Object.values(entries).reduce((sum, entry) => sum + entry.size, 0);
    expect(used).toBeLessThanOrEqual(32 * MiB);
    expect(used).toBe(30 * MiB);
    expect(harness.calls.filter((call) => call.url === `${base}b.png`)).toHaveLength(1);
  });

  test('pinned offline downloads are excluded from eviction and can be forgotten later', async () => {
    harness.setQuota(500 * MiB);
    harness.setHandler((url) => new Response(new Uint8Array(url.endsWith('.png') ? 10 * MiB : 8)));
    const base = 'https://gfstory-o3o.pages.dev/images/background/';
    const pinned = `${base}pinned.png`;
    const first = await harness.dispatch(pinned);
    await first.settle();
    // Same operations as the offline download manager: cache the full file and pin its URL.
    await (await pins()).put(pinned, new Response('offline'));
    await ['one.png', 'two.png', 'three.png'].reduce(async (chain, name) => {
      await chain;
      const result = await harness.dispatch(`${base}${name}`);
      await result.settle();
    }, Promise.resolve());
    // 10 MiB pinned + 30 MiB opportunistic remains under the 32 MiB runtime budget.
    expect((await runtime()).store.has(pinned)).toBe(true);
    expect((await runtime()).store.has(`${base}one.png`)).toBe(true);

    // The page's offline manager posts this after deleting its cache entries.
    await harness.sendMessage({ type: 'gfstory:forget', urls: [pinned] });
    expect((await harness.api.snapshot()).entries[pinned]).toBeUndefined();
    expect((await pins()).store.has(pinned)).toBe(true);
  });

  test('story text is stale-while-revalidate: fresh reads are free, stale reads refresh once', async () => {
    let version = 1;
    harness.setHandler(() => new Response(`story version ${version}`, {
      headers: { 'Content-Type': 'text/plain' },
    }));
    const url = 'https://reader.test/stories/test.txt';
    const first = await harness.dispatch(url);
    expect(await first.response.text()).toBe('story version 1');
    await first.settle();
    expect(harness.calls).toHaveLength(1);

    version = 2;
    const fresh = await harness.dispatch(url);
    expect(await fresh.response.text()).toBe('story version 1');
    await fresh.settle();
    expect(harness.calls).toHaveLength(1);

    harness.advanceClock(6 * 60 * 60 * 1000 + 1);
    const stale = await harness.dispatch(url);
    expect(await stale.response.text()).toBe('story version 1');
    await stale.settle();
    expect(harness.calls).toHaveLength(2);

    const refreshed = await harness.dispatch(url);
    expect(await refreshed.response.text()).toBe('story version 2');
    await refreshed.settle();
    expect(harness.calls).toHaveLength(2);
  });

  test('frequently reused media graduates to the long-term tier and survives one-off churn', async () => {
    harness.setQuota(500 * MiB); // 32 MiB budget, 20.8 MiB long-term tier.
    harness.setHandler((url) => new Response(new Uint8Array(
      url.endsWith('favorite.png') ? 6 * MiB : 10 * MiB,
    )));
    const base = 'https://gfstory-o3o.pages.dev/images/background/';
    const favorite = `${base}favorite.png`;
    const load = async (url: string) => {
      const result = await harness.dispatch(url);
      await result.settle();
    };
    // First load stores it; two further uses reach the promotion threshold.
    await load(favorite);
    await load(favorite);
    await load(favorite);
    expect(harness.calls).toHaveLength(1);
    let snapshot = await harness.api.snapshot();
    expect(snapshot.entries[favorite]).toMatchObject({ hits: 3, frequent: true });

    // Three 10 MiB one-off files exceed the 32 MiB budget. The old LRU entry
    // would have been evicted; the frequently used one is retained.
    await load(`${base}one-off-1.png`);
    await load(`${base}one-off-2.png`);
    await load(`${base}one-off-3.png`);
    snapshot = await harness.api.snapshot();
    expect(snapshot.entries[favorite]).toMatchObject({ hits: 3, frequent: true });
    expect((await runtime()).store.has(favorite)).toBe(true);
    expect(snapshot.entries[`${base}one-off-1.png`]).toBeUndefined();
    expect((await runtime()).store.has(`${base}one-off-2.png`)).toBe(true);
    const used = Object.values(snapshot.entries).reduce((sum, entry) => sum + entry.size, 0);
    expect(used).toBeLessThanOrEqual(32 * MiB);
  });

  test('long-term tier is capped so frequent items cannot consume the whole cache', async () => {
    harness.setQuota(500 * MiB); // 32 MiB budget, 20.8 MiB protected cap.
    harness.setHandler((url) => new Response(new Uint8Array(
      url.endsWith('.png') ? 8 * MiB : 8,
    )));
    const base = 'https://gfstory-o3o.pages.dev/images/background/';
    const names = ['a.png', 'b.png', 'c.png'];
    const load = async (url: string) => {
      const result = await harness.dispatch(url);
      await result.settle();
    };
    await names.reduce(async (chain, name) => {
      await chain;
      await load(`${base}${name}`);
    }, Promise.resolve());
    // Touch each twice more: all three reach three uses, but only two 8 MiB
    // entries fit in the protected 20.8 MiB tier.
    await names.reduce(async (chain, name) => {
      await chain;
      await load(`${base}${name}`);
      await load(`${base}${name}`);
    }, Promise.resolve());
    const { entries } = await harness.api.snapshot();
    const frequent = names.filter((name) => entries[`${base}${name}`]?.frequent);
    expect(frequent).toHaveLength(2);
    const protectedBytes = frequent.reduce((sum, name) => sum + entries[`${base}${name}`].size, 0);
    expect(protectedBytes).toBe(16 * MiB);
    expect(protectedBytes).toBeLessThanOrEqual(Math.floor(32 * MiB * 0.65));
    expect(names.some((name) => !entries[`${base}${name}`]?.frequent)).toBe(true);
  });

  test('usage history survives eviction so repeated later loads can still become long-term', async () => {
    harness.setQuota(500 * MiB);
    const base = 'https://gfstory-o3o.pages.dev/images/background/';
    const audio = 'https://gfstory-o3o.pages.dev/audio/bgm/recurring-theme.m4a';
    harness.setHandler((url) => new Response(new Uint8Array(
      url === audio ? 2 * MiB : 10 * MiB,
    )));
    const load = async (url: string) => {
      harness.advanceClock(10);
      const result = await harness.dispatch(url);
      await result.settle();
    };
    await load(audio);
    await ['f1', 'f2', 'f3', 'f4'].reduce(async (chain, name) => {
      await chain;
      await load(`${base}${name}.png`);
    }, Promise.resolve());
    let snapshot = await harness.api.snapshot();
    expect(snapshot.entries[audio]).toBeUndefined();
    expect(snapshot.usage[audio]).toMatchObject({ hits: 1 });
    expect(harness.calls.filter((call) => call.url === audio)).toHaveLength(1);

    // Second use still misses, but remembered frequency reaches two.
    await load(audio);
    snapshot = await harness.api.snapshot();
    expect(snapshot.entries[audio]).toMatchObject({ hits: 2 });
    expect(snapshot.entries[audio].frequent).toBeUndefined();
    expect(harness.calls.filter((call) => call.url === audio)).toHaveLength(2);

    // More one-off churn evicts it again; the usage record is retained.
    await ['f5', 'f6', 'f7', 'f8'].reduce(async (chain, name) => {
      await chain;
      await load(`${base}${name}.png`);
    }, Promise.resolve());
    snapshot = await harness.api.snapshot();
    expect(snapshot.entries[audio]).toBeUndefined();
    expect(snapshot.usage[audio]).toMatchObject({ hits: 2 });

    // Third use promotes it and further one-off churn no longer evicts it.
    await load(audio);
    await load(`${base}f9.png`);
    snapshot = await harness.api.snapshot();
    expect(snapshot.entries[audio]).toMatchObject({ hits: 3, frequent: true });
    expect((await runtime()).store.has(audio)).toBe(true);
    expect(harness.calls.filter((call) => call.url === audio)).toHaveLength(3);
  });
});

describe('injected-cue roots, font mirrors and accounted app code', () => {
  const roots = [
    '/common-fx/AVG_snow.png',
    '/cg-fx/CGframe.png',
    '/pv/2023SpringEd_2.mp4',
    '/fonts/native/MicrogrammaDMedExt.ttf',
    '/credits/old-ed/sprites/crop_1.png',
    '/live2d/william/model3.json',
    '/vendor/mils.js',
  ];

  test('every injected-cue root is cached with byte-range support and meta accounting', async () => {
    harness.setQuota(500 * MiB);
    harness.setHandler(() => new Response(new Uint8Array(2048), {
      headers: { 'Accept-Ranges': 'bytes' },
    }));
    await roots.reduce(async (chain, assetPath) => {
      await chain;
      const url = `https://reader.test${assetPath}`;
      const ranged = await harness.dispatch(url, { headers: { Range: 'bytes=4-11' } });
      expect(ranged.response.status, assetPath).toBe(206);
      await ranged.settle();
      const { entries } = await harness.api.snapshot();
      expect(entries[url], assetPath).toMatchObject({ size: 2048 });
      expect((await runtime()).store.has(url), assetPath).toBe(true);
    }, Promise.resolve());
    expect(harness.calls).toHaveLength(roots.length);
  });

  test('app code and Google Fonts mirrors are accounted and evicted under budget', async () => {
    harness.setQuota(500 * MiB); // 32 MiB budget
    harness.setHandler(() => new Response(new Uint8Array(12 * MiB)));
    const app = 'https://reader.test/assets/home-abc123.js';
    const font = 'https://fonts.googleapis.com/css2?family=Noto';
    const first = await harness.dispatch(app);
    await first.settle();
    expect((await harness.api.snapshot()).entries[app]).toMatchObject({ size: 12 * MiB });
    expect((await runtime()).store.has(app)).toBe(true);

    const second = await harness.dispatch(font);
    await second.settle();
    const { entries } = await harness.api.snapshot();
    expect(entries[font]).toMatchObject({ size: 12 * MiB });
    expect((await runtime()).store.has(font)).toBe(true);

    // Two more 12 MiB app chunks exceed 32 MiB; oldest accounted entries leave.
    const third = await harness.dispatch('https://reader.test/assets/reader-def456.js');
    await third.settle();
    const fourth = await harness.dispatch('https://fonts.gstatic.com/s/noto/v1/font.woff2');
    await fourth.settle();
    const snapshot = await harness.api.snapshot();
    const used = Object.values(snapshot.entries).reduce((sum, entry) => sum + entry.size, 0);
    expect(used).toBeLessThanOrEqual(32 * MiB);
    expect(snapshot.entries[app]).toBeUndefined();
    expect((await runtime()).store.has(app)).toBe(false);
    expect(Object.keys(snapshot.entries).sort()).toEqual(
      [...(await runtime()).store.keys()].sort(),
    );
  });

  test('HTML SPA fallbacks are never stored as offline media', async () => {
    harness.setHandler(() => new Response('<html>not an asset</html>', {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }));
    const url = 'https://gfstory-o3o.pages.dev/images/background/missing.png';
    const result = await harness.dispatch(url);
    await result.settle();
    expect((await runtime()).store.has(url)).toBe(false);
    expect((await harness.api.snapshot()).entries[url]).toBeUndefined();
  });

  test('source has no unaccounted RUNTIME.put outside storeManagedSnapshot', () => {
    expect(SOURCE.match(/\.put\(/g)).toHaveLength(2);
    expect(SOURCE).toContain('await cache.put(META_KEY,');
    expect(SOURCE).toContain('await cache.put(url, snapshotResponse(snapshot));');
    expect(SOURCE).not.toContain('cache.put(request, response.clone())');
  });
});
