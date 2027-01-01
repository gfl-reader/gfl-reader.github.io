/**
 * Local font cache for offline/PWA use.
 *
 * All self-hosted `/fonts/` faces plus Google's Noto Sans SC subsets are cached
 * and pinned in the runtime cache so dialogue, credits and UI typography keep
 * rendering without the network. `ensureOfflineFonts` is idempotent and runs
 * from the PWA bootstrap and from explicit chapter downloads.
 */
import { CACHE_NAME, cacheAssetUrl, pinOfflineUrls } from './offlineCache';

export const OFFLINE_FONT_STYLESHEET = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap';

export const LOCAL_OFFLINE_FONTS: readonly string[] = Object.freeze([
  '/fonts/free/Barlow-Light.ttf',
  '/fonts/free/Barlow-Medium.ttf',
  '/fonts/free/BarlowCondensed-Light.ttf',
  '/fonts/free/BarlowCondensed-Medium.ttf',
  '/fonts/free/D-DIN.otf',
  '/fonts/free/Gelasio.ttf',
  '/fonts/free/LiberationSansNarrow-Regular.ttf',
  '/fonts/free/NunitoSans.ttf',
  '/fonts/free/RobotoCondensed.ttf',
  '/fonts/free/Tinos-Regular.ttf',
  '/fonts/free/texgyreheros-regular.otf',
  '/fonts/free/texgyreheroscn-regular.otf',
  '/fonts/native/EngraversMT.ttf',
  '/fonts/native/JDJSCU-Cusong.ttf',
  '/fonts/native/JDJYX-Xiyuan.ttf',
  '/fonts/native/MicrogrammaDMedExt.ttf',
  '/fonts/native/Novecentowide-Book.otf',
  '/fonts/native/Novecentowide-Medium.otf',
  '/fonts/old-ed/OldEd-Borda.otf',
  '/fonts/old-ed/OldEd-FZYaSong.ttf',
  '/fonts/old-ed/OldEd-Mohave.otf',
  '/fonts/old-ed/OldEd-NotoDemi.otf',
  '/fonts/slow-shock/SlowShock-NotoRegular.otf',
]);

const FONT_URL_PATTERN = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g;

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

async function cacheFonts(): Promise<boolean> {
  if (typeof caches === 'undefined') {
    return true;
  }
  const cache = await caches.open(CACHE_NAME);
  const urls = new Set<string>(LOCAL_OFFLINE_FONTS);
  let cssText: string | undefined;
  const cachedStylesheet = await cache.match(OFFLINE_FONT_STYLESHEET);
  if (cachedStylesheet) {
    cssText = await cachedStylesheet.clone().text();
    urls.add(OFFLINE_FONT_STYLESHEET);
  } else {
    try {
      await cacheAssetUrl(cache, OFFLINE_FONT_STYLESHEET);
      const stored = await cache.match(OFFLINE_FONT_STYLESHEET);
      if (stored) {
        cssText = await stored.clone().text();
        urls.add(OFFLINE_FONT_STYLESHEET);
      }
    } catch {
      // Offline before the first stylesheet download: local fonts still cache.
    }
  }
  if (cssText) {
    Array.from(cssText.matchAll(FONT_URL_PATTERN)).forEach((match) => {
      if (match[1]) {
        urls.add(match[1]);
      }
    });
  }
  const list = [...urls];
  let hadFailure = false;
  await mapLimit(list, 6, async (url) => {
    try {
      await cacheAssetUrl(cache, url);
    } catch {
      // One blocked/missing face should not break the rest of the font cache,
      // but a failed pass should be retryable on the next online visit.
      hadFailure = true;
    }
  });
  await pinOfflineUrls(list);
  return cssText !== undefined && !hadFailure;
}

export function ensureOfflineFonts(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      const complete = await cacheFonts();
      if (!complete) {
        // Allow a later online visit/retry to fetch the stylesheet.
        ensurePromise = undefined;
      }
    })().catch(() => {
      ensurePromise = undefined;
    });
  }
  return ensurePromise;
}
