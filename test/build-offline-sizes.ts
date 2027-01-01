/**
 * Regenerate src/data/offline-manifest.json and src/data/offline-sizes.json.
 *
 * The manifest stores every atomic download unit's asset URL list (EN/ZH) plus
 * per-asset byte sizes, which lets the UI show exact "what is left on top of
 * what is already local" sizes and connect chapter/arc/tab download states.
 * The sizes file keeps instant full-slot totals for first paint/fallback.
 *
 * Run with: pnpm build-offline-sizes
 */
/* eslint-disable no-restricted-syntax, no-console */
import fs from 'node:fs';
import path from 'node:path';

const nativeFetch = globalThis.fetch.bind(globalThis);
const store = new Map<string, Response>();
const cacheObj = {
  async put(url: string, response: Response) { store.set(url, response); },
  async delete(url: string) { return store.delete(url); },
  async match(url: string) { return store.get(url)?.clone(); },
  async keys() { return [...store.keys()].map((url) => new Request(url)); },
  async addAll() { /* no-op */ },
};
const caches = { async open() { return cacheObj; } };
const storage = new Map<string, string>();
const define = (key: string, value: unknown) => Object.defineProperty(globalThis, key, {
  value, configurable: true, writable: true,
});
define('window', { caches, addEventListener: () => undefined });
define('caches', caches);
define('navigator', {});
define('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
});
define('document', {
  addEventListener: () => undefined,
  visibilityState: 'visible',
  createElement: () => ({ style: {} }),
  documentElement: { style: { setProperty: () => undefined } },
});
define('matchMedia', () => ({
  matches: false,
  addEventListener: () => undefined,
  addListener: () => undefined,
}));

const { REMOTE_CHINESE_STORY_ORIGIN, REMOTE_MEDIA_ORIGIN } = await import('../src/story/remote');

function storyCandidate(url: string): string | undefined {
  if (url.startsWith('/stories/')) {
    return path.join('public', url);
  }
  if (url.startsWith(`${REMOTE_MEDIA_ORIGIN}/stories/`)) {
    return path.join('public', url.slice(REMOTE_MEDIA_ORIGIN.length));
  }
  if (url.startsWith(`${REMOTE_CHINESE_STORY_ORIGIN}/stories/`)) {
    const rel = url.slice(REMOTE_CHINESE_STORY_ORIGIN.length);
    const key = rel.slice('/stories/'.length);
    const cn = path.join('public', 'stories-cn', key);
    if (fs.existsSync(cn)) return cn;
    const en = path.join('public', 'stories', key);
    return fs.existsSync(en) ? en : cn;
  }
  if (url.startsWith('https://gfstory.pages.dev/stories/')) {
    const key = url.slice('https://gfstory.pages.dev/stories/'.length);
    const cn = path.join('public', 'stories-cn', key);
    if (fs.existsSync(cn)) return cn;
    return path.join('public', 'stories', key);
  }
  return undefined;
}

define('fetch', async (input: unknown) => {
  const url = typeof input === 'string' ? input : (input as { url?: string })?.url ?? String(input);
  const file = storyCandidate(url);
  if (file && fs.existsSync(file)) {
    return new Response(fs.readFileSync(file, 'utf8'), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  return new Response(null, { status: 404 });
});

const { settings } = await import('../src/story/settings');
const { loadCollectionMedia } = await import('../src/story/covers');
const { collectChapterUrls } = await import('../src/story/offline');
const {
  allAtomicUnits, allOfflineSlots, atomicUnitsForKey,
} = await import('../src/story/offlineSlots');

await loadCollectionMedia();
const units = allAtomicUnits();
const slots = allOfflineSlots();
console.log('atomic units', units.length, 'slots', slots.length);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function localFileForUrl(url: string): string | undefined {
  const clean = url.split(/[?#]/, 1)[0];
  if (clean.startsWith(`${REMOTE_MEDIA_ORIGIN}/`)) {
    return path.join('public', safeDecode(clean.slice(REMOTE_MEDIA_ORIGIN.length)));
  }
  if (clean.startsWith(`${REMOTE_CHINESE_STORY_ORIGIN}/stories/`)) {
    const key = safeDecode(clean.slice(`${REMOTE_CHINESE_STORY_ORIGIN}/stories/`.length));
    const cn = path.join('public', 'stories-cn', key);
    if (fs.existsSync(cn)) return cn;
    return path.join('public', 'stories', key);
  }
  if (clean.startsWith('/')) {
    return path.join('public', safeDecode(clean));
  }
  return undefined;
}

const remoteSizes = new Map<string, number>();
async function remoteAssetSize(url: string): Promise<number | undefined> {
  if (remoteSizes.has(url)) {
    return remoteSizes.get(url);
  }
  try {
    const response = await nativeFetch(url);
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    if (!response.ok || contentType.includes('text/html')) {
      remoteSizes.set(url, 0);
      return 0;
    }
    const buffer = await response.arrayBuffer();
    remoteSizes.set(url, buffer.byteLength);
    return buffer.byteLength;
  } catch {
    return undefined;
  }
}

const assets: string[] = [];
const assetBytes: number[] = [];
const assetIndex = new Map<string, number>();
const missing = new Map<string, Set<string>>();

async function ensureAsset(url: string, language: 'en' | 'zh', slotKey: string): Promise<number> {
  const existing = assetIndex.get(url);
  if (existing !== undefined) {
    return existing;
  }
  const index = assets.length;
  assets.push(url);
  assetIndex.set(url, index);
  let size = 0;
  const file = localFileForUrl(url);
  if (file && fs.existsSync(file)) {
    size = fs.statSync(file).size;
  } else if (url.startsWith(`${REMOTE_MEDIA_ORIGIN}/`)
    || url.startsWith(`${REMOTE_CHINESE_STORY_ORIGIN}/`)) {
    // Some mirrored assets exist only on the remote media host.
    const remoteSize = await remoteAssetSize(url);
    if (remoteSize && remoteSize > 0) {
      size = remoteSize;
    } else {
      if (!missing.has(language)) missing.set(language, new Set());
      missing.get(language)?.add(`${slotKey} -> ${url}`);
    }
  } else {
    if (!missing.has(language)) missing.set(language, new Set());
    missing.get(language)?.add(`${slotKey} -> ${url}`);
  }
  assetBytes[index] = size;
  return index;
}

const unitIndices: Record<'en' | 'zh', Record<string, number[]>> = { en: {}, zh: {} };

for (const language of ['en', 'zh'] as const) {
  settings.language = language;
  for (const unit of units) {
    // eslint-disable-next-line no-await-in-loop
    const urls = await collectChapterUrls(unit.chapters, unit.keys, unit.extraUrls);
    const indices = new Set<number>();
    for (const url of urls) {
      // eslint-disable-next-line no-await-in-loop
      const index = await ensureAsset(url, language, unit.key);
      indices.add(index);
    }
    unitIndices[language][unit.key] = [...indices].sort((left, right) => left - right);
  }
  console.log(`${language}: ${Object.keys(unitIndices[language]).length} units`);
}

const sizes: Record<'en' | 'zh', Record<string, number>> = { en: {}, zh: {} };
for (const language of ['en', 'zh'] as const) {
  const out: Record<string, number> = {};
  for (const slot of slots) {
    const indices = new Set<number>();
    atomicUnitsForKey(slot.key).forEach((unit) => {
      unitIndices[language][unit]?.forEach((index) => indices.add(index));
    });
    let total = 0;
    indices.forEach((index) => {
      total += assetBytes[index] ?? 0;
    });
    out[slot.key] = total;
  }
  sizes[language] = Object.fromEntries(
    Object.keys(out).sort().map((key) => [key, out[key]]),
  );
}

const sortedUnits = (language: 'en' | 'zh') => Object.fromEntries(
  Object.keys(unitIndices[language]).sort().map((key) => [key, unitIndices[language][key]]),
);

for (const [language, list] of missing.entries()) {
  console.log(`${language} missing ${list.size}:`);
  console.log([...list].slice(0, 80).join('\n'));
}

const manifest = {
  schemaVersion: 2,
  source: 'Generated by test/build-offline-sizes.ts from local public mirrors; rerun pnpm build-offline-sizes after catalog/script/assets changes.',
  assets,
  sizes: assetBytes,
  units: { en: sortedUnits('en'), zh: sortedUnits('zh') },
};
const sizesOutput = {
  schemaVersion: 2,
  source: manifest.source,
  sizes,
};

fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/offline-manifest.json', `${JSON.stringify(manifest)}\n`);
fs.writeFileSync('src/data/offline-sizes.json', `${JSON.stringify(sizesOutput)}\n`);
console.log(
  'wrote offline-manifest.json',
  fs.statSync('src/data/offline-manifest.json').size,
  'bytes; offline-sizes.json',
  fs.statSync('src/data/offline-sizes.json').size,
  'bytes; assets',
  assets.length,
);
