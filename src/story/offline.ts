import type { Chapter } from '../types/assets';
import {
  offlineChapters, offlineSlotByteProgress, offlineSlotDownloadBytes, persistOfflineState,
  type OfflineState, type OfflineStatus,
} from './offlineState';
import {
  CACHE_NAME, PIN_CACHE, SLOT_CACHE, cacheAssetUrl, deleteSlotUrls, isUrlPresentLocally,
  loadSlotUrls, pinOfflineUrls, refreshOfflineCacheUrls, saveSlotUrls, unpinOfflineUrls,
} from './offlineCache';
import { assetSizeForUrl, loadOfflineManifest, unitAssetUrls } from './offlineManifest';
import {
  REMOTE_CHINESE_STORY_ORIGIN, REMOTE_MEDIA_ORIGIN, USE_REMOTE_MEDIA,
  isUsableAssetPath, resolveMediaUrl,
} from './remote';
import { settings } from './settings';
import { collectNodeAssetManifest } from './nodeAssets';
import { getStoryVideoCues, isLocalStoryVideo } from './pvCues';
import {
  findBossCutinDefinition, getBossCutinLineCues, getBossCutinsForStory,
  getBossCutinSoundEvents,
} from './bossCutins';
import { getCreditsSequence, getStoryCreditsCues } from './storyCredits';
import {
  getNativeOldEd, NATIVE_OLD_ED, NATIVE_OLD_ED_IDS,
  type NativeOldEdId,
} from './nativeOldEd';
import { POINCARE_LOGO_LAYERS } from './poincareLogoAnimation';
import { SLOW_SHOCK_CREDITS, isSlowShockStory } from './slowShockCredits';
import { NATIVE_INPUT_BOX_ASSETS, NATIVE_INPUT_BOX_CUES } from './nativeInputBox';
import { SHOOT_PANEL_LIVE2D_FILES, SHOOT_PANEL_LIVE2D_RUNTIME } from './shootPanelAssets';
import {
  POINCARE_STAGE_BGM_PATHS, hasPoincareGameplayMap, poincareGameplay,
} from './poincareGameplay';
import { flashBackgroundPath, getGlobalVisualEffectCues } from './globalVisualEffects';
import { normalizeStoryKeyWithExtension } from './storyKeys';
import { ensureOfflineFonts } from './offlineFonts';
import { isProtectedHomeArtworkUrl } from './homeArtworkKeep';
import type { OfflineSlot } from './offlineSlots';

export { offlineChapters, type OfflineState, type OfflineStatus };

export const CACHE_NAMES = {
  runtime: CACHE_NAME,
  pins: PIN_CACHE,
  slots: SLOT_CACHE,
} as const;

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
 * Paths may contain spaces and parentheses (e.g. `NPC-MrsGray(3).png`,
 * `m4 sopmod iimod/pic_M4 SOPMOD IIMod.png`), and escaped JSON strings stop at
 * the backslash/quote delimiter instead of truncating the filename.
 */
const MEDIA_PATTERN = new RegExp(
  String.raw`(?:^|[\s"'<(,[\[=])(/(?:${ROOT_ALTERNATION})/[^"'<>|\\\r\n]+)`,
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
    const path = match[1]
      ?.trim()
      .replace(/[),;]+$/, '');
    if (path && isStaticAssetPath(path)) {
      urls.add(resolveMediaUrl(path));
    }
  });
  return [...urls];
}

function notifyCacheWorker(message: { type: string; urls: string[] }) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage(message))
    .catch(() => undefined);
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

async function fetchStoryText(key: string): Promise<{ text: string; url: string }> {
  const { language } = settings;
  const primary = storyUrl(key, language);
  const tries = [primary];
  if (language === 'zh') {
    tries.push(`/stories-cn/${key}`, `/stories/${key}`);
  } else {
    tries.push(`${REMOTE_MEDIA_ORIGIN}/stories/${key}`);
  }
  for (let i = 0; i < tries.length; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(tries[i]);
      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
      if (response.ok && !contentType.includes('text/html')) {
        // eslint-disable-next-line no-await-in-loop
        const text = await response.text();
        return { text, url: tries[i] };
      }
      // eslint-disable-next-line no-await-in-loop
      await response.body?.cancel?.().catch(() => undefined);
    } catch {
      // Try the next mirror.
    }
  }
  throw new Error(`Unable to read story ${key}`);
}

async function fetchStoryTexts(keys: string[]) {
  const results: { text: string; url: string }[] = new Array(keys.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(6, Math.max(1, keys.length)) }, async () => {
    while (next < keys.length) {
      const index = next;
      next += 1;
      // eslint-disable-next-line no-await-in-loop
      results[index] = await fetchStoryText(keys[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

function collectStringAssetPaths(value: unknown, add: (url: string) => void) {
  if (!value || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectStringAssetPaths(item, add));
    return;
  }
  Object.values(value).forEach((entry) => {
    if (typeof entry === 'string' && entry.startsWith('/')) {
      add(entry);
    } else {
      collectStringAssetPaths(entry, add);
    }
  });
}

/** Collect every asset used by a chapter/story selection plus extra card art. */
export async function collectChapterUrls(
  chapters: Chapter[],
  keys: string[],
  extraUrls: string[] = [],
): Promise<string[]> {
  const urls = new Set<string>();
  const addUrl = (raw: string) => {
    const value = raw.trim();
    if (value === '') {
      return;
    }
    if (/^https?:\/\//i.test(value)) {
      urls.add(value);
      return;
    }
    if (isStaticAssetPath(value)) {
      urls.add(resolveMediaUrl(value));
    }
  };
  const addStatic = (raw: string) => {
    if (isStaticAssetPath(raw)) {
      urls.add(resolveMediaUrl(raw));
    }
  };
  extraUrls.forEach(addUrl);

  const { coverForChapter, cropForChapter, modDollForChapter } = await import('./covers');
  chapters.forEach((chapter) => {
    const cover = coverForChapter(chapter);
    if (cover) {
      addUrl(cover);
    }
    const doll = modDollForChapter(chapter);
    if (doll) {
      const spriteUrl = cropForChapter(chapter)?.dollUrl ?? doll.sprites[0]?.url;
      if (!cropForChapter(chapter)?.dollHidden && spriteUrl) {
        addUrl(spriteUrl);
      }
    }
  });

  const storyTexts = await fetchStoryTexts(keys);
  storyTexts.forEach(({ url }) => {
    urls.add(url);
  });

  const oldEdCollected = new Set<NativeOldEdId>();
  const addNativeOldEd = (endingId: NativeOldEdId) => {
    if (oldEdCollected.has(endingId)) {
      return;
    }
    oldEdCollected.add(endingId);
    collectStringAssetPaths(getNativeOldEd(endingId), addStatic);
    Object.values(NATIVE_OLD_ED.fonts).forEach((font) => {
      addStatic(`/fonts/old-ed/${font.file}`);
    });
    if (endingId === '2021summer') {
      Object.values(POINCARE_LOGO_LAYERS).forEach((layer) => {
        addStatic(layer.src);
      });
    }
  };
  const addSlowShockCredits = () => {
    collectStringAssetPaths(SLOW_SHOCK_CREDITS, addStatic);
    [
      '/credits/old-ed/sprites/crop_11_9072735847254559280.png',
      '/credits/old-ed/sprites/crop_11_7315840765538143355.png',
      '/fonts/old-ed/OldEd-Borda.otf',
      '/fonts/old-ed/OldEd-FZYaSong.ttf',
      '/fonts/old-ed/OldEd-NotoDemi.otf',
      '/fonts/old-ed/OldEd-Mohave.otf',
      '/fonts/slow-shock/SlowShock-NotoRegular.otf',
      '/pv/2023SpringEd_2.mp4',
    ].forEach(addStatic);
  };

  let usesSlowShock = false;
  let usesShootPanel = false;
  let usesHeatDistortion = false;
  const inputBoxStories = new Set(NATIVE_INPUT_BOX_CUES.map((cue) => cue.story));
  let usesInputBox = false;

  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    const text = storyTexts[index]?.text ?? '';
    // Every effect, shake, BGM delay, video, credits and ED marker cue is
    // already baked into the mirrored script's directives.
    const manifest = collectNodeAssetManifest(text);
    [...manifest.images, ...manifest.audio, ...manifest.videos].forEach((path) => {
      addStatic(path);
    });
    extractStaticAssetUrls(text).forEach((url) => urls.add(url));

    const normalized = normalizeStoryKeyWithExtension(key);
    if (inputBoxStories.has(normalized)) {
      usesInputBox = true;
    }
    if (isSlowShockStory(key)) {
      usesSlowShock = true;
    }
    if (text.includes('shoot-panel:')) {
      usesShootPanel = true;
    }
    if (text.includes('common_fx:AVG_niuqubw')) {
      usesHeatDistortion = true;
    }

    getStoryVideoCues(key).forEach((cue) => {
      if (cue.runtime === 'native-old-ed') {
        const ending = NATIVE_OLD_ED_IDS.find((id) => getNativeOldEd(id).rawCode === cue.video);
        if (ending) {
          addNativeOldEd(ending);
        }
        return;
      }
      if (isLocalStoryVideo(cue.video)) {
        addStatic(`/pv/${cue.video}.mp4`);
      }
    });
    getStoryCreditsCues(key).forEach((cue) => {
      if (cue.nativeEndingId
        && (NATIVE_OLD_ED_IDS as readonly string[]).includes(cue.nativeEndingId)) {
        addNativeOldEd(cue.nativeEndingId as NativeOldEdId);
        return;
      }
      const sequence = getCreditsSequence(cue.missionId);
      if (sequence?.bgm) {
        addStatic(sequence.bgm);
      }
    });
    getBossCutinsForStory(key).forEach((cue) => {
      if (findBossCutinDefinition(cue.video)) {
        addStatic(`/pv/${cue.video}.mp4`);
        getBossCutinSoundEvents(cue.video).forEach((event) => {
          if (/^[A-Za-z0-9_]+\.m4a$/.test(event.asset)) {
            addStatic(`/audio/se/${event.asset}`);
          }
        });
      }
    });
    getBossCutinLineCues(key).forEach((cue) => {
      if (findBossCutinDefinition(cue.video)) {
        addStatic(`/pv/${cue.video}.mp4`);
      }
    });
    getGlobalVisualEffectCues(key).forEach((cue) => {
      cue.cgFrames?.forEach((id) => {
        const path = flashBackgroundPath(id);
        if (path) {
          addStatic(path);
        }
      });
    });
  }

  if (usesSlowShock) {
    addSlowShockCredits();
  }
  if (usesShootPanel) {
    SHOOT_PANEL_LIVE2D_FILES.forEach(addStatic);
    addStatic(SHOOT_PANEL_LIVE2D_RUNTIME);
  }
  if (usesHeatDistortion) {
    addStatic('/common-fx/jzs_shui_bw02.png');
  }
  if (usesInputBox) {
    NATIVE_INPUT_BOX_ASSETS.forEach(addStatic);
  }
  if (chapters.some((chapter) => hasPoincareGameplayMap(chapter.name))) {
    poincareGameplay.missions.forEach((mission) => {
      mission.layers.forEach((layer) => {
        addStatic(layer.image);
      });
    });
    POINCARE_STAGE_BGM_PATHS.forEach(addStatic);
  }

  return [...urls];
}

interface UnitDownloadOptions {
  bytes?: number;
  costsLocal?: number[];
  costsSlot?: number[];
  recordSlotKey?: string;
  progressId?: number;
  signal?: AbortSignal;
}

interface ActiveDownload {
  id: number;
  controller: AbortController;
  units: Set<string>;
  progressKey?: string;
}

let downloadOperationSeq = 0;
const activeDownloads = new Set<ActiveDownload>();

async function downloadUnitUrls(
  unitKey: string,
  urls: string[],
  options?: UnitDownloadOptions,
) {
  const cache = await caches.open(CACHE_NAME);
  let next = 0;
  let failed = false;
  const signal = options?.signal;
  const workers = Array.from({ length: Math.min(4, urls.length) }, async () => {
    while (!failed && !signal?.aborted && next < urls.length) {
      const index = next;
      next += 1;
      try {
        // eslint-disable-next-line no-await-in-loop
        await cacheAssetUrl(cache, urls[index], signal);
      } catch (error) {
        failed = true;
        throw error;
      }
      if (!failed && !signal?.aborted) {
        const state = offlineChapters[unitKey];
        if (state && state.status === 'saving') {
          state.done = Math.min(state.total, state.done + 1);
          if (typeof state.bytesTotal === 'number') {
            const localCost = options?.costsLocal?.[index] ?? 0;
            state.bytesDone = Math.min(
              state.bytesTotal,
              (state.bytesDone ?? 0) + localCost,
            );
          }
        }
        if (options?.recordSlotKey) {
          const progress = offlineSlotByteProgress[options.recordSlotKey];
          if (progress && progress.id === options.progressId) {
            progress.done += options.costsSlot?.[index] ?? 0;
          }
        }
      }
    }
  });
  const results = await Promise.allSettled(workers);
  if (signal?.aborted) {
    throw new Error('Download cancelled');
  }
  if (failed || results.some((result) => result.status === 'rejected')) {
    throw new Error('Offline asset download failed');
  }
  offlineChapters[unitKey] = {
    status: 'saved',
    done: urls.length,
    total: urls.length,
    ...(typeof options?.bytes === 'number' ? { bytes: options.bytes } : {}),
    urls: [...urls],
  };
  await saveSlotUrls(unitKey, urls);
  persistOfflineState();
  await pinOfflineUrls(urls);
}

function startFontCache(): Promise<void> {
  return (typeof navigator !== 'undefined' && 'serviceWorker' in navigator)
    ? ensureOfflineFonts().catch(() => undefined)
    : Promise.resolve();
}

async function downloadUnits(
  unitKeys: string[],
  fontPromise: Promise<void>,
  fallbackUrls?: Map<string, string[]>,
  recordSlotKey?: string,
) {
  const missing = unitKeys.filter((unit) => {
    const state = offlineChapters[unit];
    return state?.status !== 'saved' && state?.status !== 'saving';
  });
  if (missing.length === 0) {
    await fontPromise;
    await refreshOfflineCacheUrls();
    return;
  }
  const { language } = settings;
  // Refresh local-presence data before measuring what this click really needs.
  await refreshOfflineCacheUrls();
  const claimed = new Set<string>();
  const prepared: {
    key: string;
    urls: string[];
    bytes: number;
    exclusiveBytes: number;
    costsLocal: number[];
    costsSlot: number[];
  }[] = [];
  missing.forEach((unit) => {
    const urls = unitAssetUrls(unit, language) ?? fallbackUrls?.get(unit);
    if (!urls) {
      offlineChapters[unit] = { status: 'error', done: 0, total: 0 };
      return;
    }
    let bytes = 0;
    let exclusiveBytes = 0;
    const costsLocal: number[] = [];
    const costsSlot: number[] = [];
    urls.forEach((url) => {
      if (isUrlPresentLocally(url)) {
        costsLocal.push(0);
        costsSlot.push(0);
        return;
      }
      const size = assetSizeForUrl(url) ?? 0;
      costsLocal.push(size);
      bytes += size;
      if (!claimed.has(url)) {
        claimed.add(url);
        costsSlot.push(size);
        exclusiveBytes += size;
      } else {
        costsSlot.push(0);
      }
    });
    offlineChapters[unit] = {
      status: 'saving',
      done: 0,
      total: urls.length,
      bytesTotal: bytes,
      bytesDone: 0,
      urls: [...urls],
    };
    prepared.push({
      key: unit, urls, bytes, exclusiveBytes, costsLocal, costsSlot,
    });
  });
  if (prepared.length === 0) {
    await fontPromise;
    await refreshOfflineCacheUrls();
    return;
  }
  const controller = new AbortController();
  downloadOperationSeq += 1;
  const operation: ActiveDownload = {
    id: downloadOperationSeq,
    controller,
    units: new Set(prepared.map((item) => item.key)),
  };
  activeDownloads.add(operation);
  if (recordSlotKey) {
    const totalBytes = prepared.reduce((sum, item) => sum + item.exclusiveBytes, 0);
    operation.progressKey = recordSlotKey;
    offlineSlotByteProgress[recordSlotKey] = {
      done: 0,
      total: totalBytes,
      units: [...operation.units],
      id: operation.id,
    };
  }
  let actionBytes = 0;
  let succeeded = 0;
  try {
    for (let index = 0; index < prepared.length; index += 1) {
      if (controller.signal.aborted) {
        break;
      }
      const item = prepared[index];
      try {
        // eslint-disable-next-line no-await-in-loop
        await downloadUnitUrls(item.key, item.urls, {
          bytes: item.bytes,
          costsLocal: item.costsLocal,
          costsSlot: item.costsSlot,
          recordSlotKey,
          progressId: operation.id,
          signal: controller.signal,
        });
        if (controller.signal.aborted) {
          break;
        }
        actionBytes += item.exclusiveBytes;
        succeeded += 1;
      } catch {
        if (controller.signal.aborted) {
          break;
        }
        offlineChapters[item.key] = {
          status: 'error', done: 0, total: item.urls.length,
        };
      }
    }
  } finally {
    activeDownloads.delete(operation);
    if (operation.progressKey) {
      const progress = offlineSlotByteProgress[operation.progressKey];
      if (progress?.id === operation.id) {
        delete offlineSlotByteProgress[operation.progressKey];
      }
    }
    // Cancelled/unstarted units are not downloads; completed units keep their
    // saved state and already-downloaded entries are never touched.
    prepared.forEach((item) => {
      if (offlineChapters[item.key]?.status === 'saving') {
        delete offlineChapters[item.key];
      }
    });
    if (recordSlotKey && succeeded > 0 && !controller.signal.aborted) {
      offlineSlotDownloadBytes[recordSlotKey] = actionBytes;
      persistOfflineState();
    }
  }
  await fontPromise;
  await refreshOfflineCacheUrls();
}

/** Download one direct-URL unit (legacy/test path when no manifest entry exists). */
export async function preloadChapters(
  slotKey: string,
  chapters: Chapter[],
  keys: string[],
  extraUrls: string[] = [],
) {
  if (offlineChapters[slotKey]?.status === 'saving') {
    return;
  }
  const controller = new AbortController();
  downloadOperationSeq += 1;
  const operation: ActiveDownload = {
    id: downloadOperationSeq,
    controller,
    units: new Set([slotKey]),
  };
  activeDownloads.add(operation);
  offlineChapters[slotKey] = { status: 'saving', done: 0, total: 0 };
  try {
    if (typeof caches === 'undefined') {
      throw new Error('Cache API unavailable');
    }
    const fontPromise = startFontCache();
    const urls = await collectChapterUrls(chapters, keys, extraUrls);
    if (controller.signal.aborted) {
      delete offlineChapters[slotKey];
      return;
    }
    offlineChapters[slotKey] = {
      status: 'saving', done: 0, total: urls.length, urls: [...urls],
    };
    await downloadUnitUrls(slotKey, urls, { signal: controller.signal });
    await fontPromise;
    await refreshOfflineCacheUrls();
  } catch {
    if (!controller.signal.aborted) {
      offlineChapters[slotKey] = { status: 'error', done: 0, total: 0 };
    } else if (offlineChapters[slotKey]?.status === 'saving') {
      delete offlineChapters[slotKey];
    }
  } finally {
    activeDownloads.delete(operation);
  }
}

/** Download one library chapter, keyed independently from reading-order cards. */
export function preloadChapter(slotKey: string, chapter: Chapter, keys: string[]) {
  return preloadChapters(slotKey, [chapter], keys);
}

/**
 * Cancel the active download step covering this slot. Units that already
 * finished downloading stay saved; interrupted/unstarted units return to the
 * normal download state so they can be retried.
 */
export async function cancelSlotDownload(slot: OfflineSlot) {
  const { atomicUnitsForKey } = await import('./offlineSlots');
  const slotUnits = new Set(atomicUnitsForKey(slot.key));
  const matched: ActiveDownload[] = [];
  activeDownloads.forEach((operation) => {
    let overlaps = false;
    operation.units.forEach((unit) => {
      if (slotUnits.has(unit)) {
        overlaps = true;
      }
    });
    if (overlaps) {
      matched.push(operation);
    }
  });
  matched.forEach((operation) => {
    operation.controller.abort();
    if (operation.progressKey) {
      const progress = offlineSlotByteProgress[operation.progressKey];
      if (progress?.id === operation.id) {
        delete offlineSlotByteProgress[operation.progressKey];
      }
    }
    operation.units.forEach((unit) => {
      if (offlineChapters[unit]?.status === 'saving') {
        delete offlineChapters[unit];
      }
    });
  });
  if (matched.length > 0) {
    return;
  }
  // Stale saving state from an interrupted/reloaded tab: clear it so the next
  // click can start a fresh download.
  slotUnits.forEach((unit) => {
    if (offlineChapters[unit]?.status === 'saving') {
      delete offlineChapters[unit];
    }
  });
  if (slot.key in offlineSlotByteProgress) {
    delete offlineSlotByteProgress[slot.key];
  }
}

export async function preloadSlot(slot: OfflineSlot) {
  const { atomicUnitsForKey } = await import('./offlineSlots');
  const units = atomicUnitsForKey(slot.key);
  const manifest = await loadOfflineManifest();
  const { language } = settings;
  const manifestReady = manifest && units.length > 0
    && units.every((unit) => Boolean(manifest.units[language]?.[unit]));
  if (!manifestReady) {
    if (units.length === 1 && units[0] === slot.key) {
      await preloadChapters(slot.key, slot.chapters, slot.keys, slot.extraUrls);
      return;
    }
    // Composite slots (tab/arc) derive status from atomic units. Surface an
    // error there so a transient offline manifest failure stays retryable
    // instead of writing state under an unrelated composite key.
    units.forEach((unit) => {
      offlineChapters[unit] = { status: 'error', done: 0, total: 0 };
    });
    return;
  }
  if (typeof caches === 'undefined') {
    units.forEach((unit) => {
      offlineChapters[unit] = { status: 'error', done: 0, total: 0 };
    });
    return;
  }
  const fontPromise = startFontCache();
  await downloadUnits(units, fontPromise, undefined, slot.key);
}

async function removeUnits(
  unitKeys: string[],
  fallbackUrls?: Map<string, string[]>,
) {
  if (unitKeys.length === 0) {
    return;
  }
  const { hydrateOfflineUrls } = await import('./offlineHydrate');
  await hydrateOfflineUrls();
  const targets: { key: string; state: OfflineState; urls?: string[] }[] = [];
  unitKeys.forEach((key) => {
    const state = offlineChapters[key];
    if (!state || state.status === 'saving') {
      return;
    }
    targets.push({ key, state, urls: state.urls ?? fallbackUrls?.get(key) });
  });
  if (targets.length === 0) {
    return;
  }
  for (let index = 0; index < targets.length; index += 1) {
    const target = targets[index];
    if (!target.urls) {
      // eslint-disable-next-line no-await-in-loop
      target.urls = await loadSlotUrls(target.key);
    }
  }
  targets.forEach((target) => {
    delete offlineChapters[target.key];
  });
  persistOfflineState();
  for (let index = 0; index < targets.length; index += 1) {
    // eslint-disable-next-line no-await-in-loop
    await deleteSlotUrls(targets[index].key);
  }
  try {
    if (typeof caches !== 'undefined') {
      const savedTargets = targets.filter((target) => target.state.status === 'saved');
      if (savedTargets.length > 0) {
        const otherDownloads = Object.entries(offlineChapters)
          .filter(([, state]) => state.status === 'saved' || state.status === 'saving');
        // Unknown other downloads keep the cache intact rather than risk
        // deleting an asset they still need.
        if (!otherDownloads.some(([, state]) => !state.urls)) {
          const keep = new Set<string>();
          otherDownloads.forEach(([, state]) => {
            state.urls?.forEach((url) => keep.add(url));
          });
          const removableSet = new Set<string>();
          savedTargets.forEach((target) => {
            target.urls?.forEach((url) => {
              if (!keep.has(url) && !isProtectedHomeArtworkUrl(url)) {
                removableSet.add(url);
              }
            });
          });
          const removable = [...removableSet];
          if (removable.length > 0) {
            const cache = await caches.open(CACHE_NAME);
            await Promise.all(removable.map((url) => cache.delete(url)));
            await unpinOfflineUrls(removable);
            notifyCacheWorker({ type: 'gfstory:forget', urls: removable });
          }
        }
      }
    }
  } catch {
    // The download is already removed from the library even if cache cleanup fails.
  }
  await refreshOfflineCacheUrls();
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
  extraUrls: string[] = [],
) {
  const state = offlineChapters[slotKey];
  if (!state || state.status === 'saving') {
    return;
  }
  if (slotKey in offlineSlotDownloadBytes) {
    delete offlineSlotDownloadBytes[slotKey];
    persistOfflineState();
  }
  let urls = state.urls ?? await loadSlotUrls(slotKey);
  if (!urls && chapters.length > 0 && keys.length > 0) {
    try {
      urls = await collectChapterUrls(chapters, keys, extraUrls);
    } catch {
      // Offline legacy entry: at least drop its story texts from the cache.
      urls = keys.map((key) => storyUrl(key, settings.language));
    }
  }
  const fallback = new Map<string, string[]>();
  if (urls) {
    fallback.set(slotKey, urls);
  }
  await removeUnits([slotKey], fallback);
}

export async function removeSlot(slot: OfflineSlot) {
  const { atomicUnitsForKey } = await import('./offlineSlots');
  if (slot.key in offlineSlotDownloadBytes) {
    delete offlineSlotDownloadBytes[slot.key];
    persistOfflineState();
  }
  return removeUnits(atomicUnitsForKey(slot.key));
}
