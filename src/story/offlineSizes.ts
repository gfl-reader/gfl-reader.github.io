import SIZES from '../data/offline-sizes.json';
import {
  isUrlPresentLocally, offlineCacheUrlsRevision, refreshOfflineCacheUrls,
} from './offlineCache';
import { getOfflineManifest, loadOfflineManifest, offlineManifestVersion } from './offlineManifest';
import { atomicUnitsForKey } from './offlineSlots';
import { offlineChapters, offlineSlotDownloadBytes } from './offlineState';

interface OfflineSizeData {
  schemaVersion: number;
  sizes: Record<'en' | 'zh', Record<string, number>>;
}

const DATA = SIZES as unknown as OfflineSizeData;

/** Estimated full download bytes for one slot, generated from local mirrors. */
export function slotDownloadBytes(slotKey: string, language: 'en' | 'zh'): number | undefined {
  const value = DATA.sizes[language]?.[slotKey];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function formatDownloadSize(bytes: number): string {
  if (bytes < 1024) {
    return `${Math.max(0, Math.round(bytes))} B`;
  }
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  let digits = 2;
  if (value >= 100) {
    digits = 0;
  } else if (value >= 10) {
    digits = 1;
  }
  return `${value.toFixed(digits)} ${units[index]}`;
}

export function slotSizeLabel(slotKey: string, language: 'en' | 'zh'): string | undefined {
  const bytes = slotDownloadBytes(slotKey, language);
  return bytes === undefined ? undefined : formatDownloadSize(bytes);
}

const remainingCache = new Map<string, { revision: string; bytes: number | undefined }>();

/**
 * Bytes that still need downloading for this slot: its URL union minus every
 * asset already stored locally (from any download or opportunistic cache).
 */
export function slotRemainingBytes(
  slotKey: string,
  language: 'en' | 'zh',
): number | undefined {
  const revision = `${offlineManifestVersion.value}:${offlineCacheUrlsRevision()}`;
  const cacheKey = `${language}:${slotKey}`;
  const cached = remainingCache.get(cacheKey);
  if (cached && cached.revision === revision) {
    return cached.bytes;
  }
  let result = slotDownloadBytes(slotKey, language);
  const manifest = getOfflineManifest();
  if (manifest) {
    const units = atomicUnitsForKey(slotKey);
    const unitMap = manifest.units[language];
    if (units.length > 0 && unitMap) {
      const indices = new Set<number>();
      let found = 0;
      units.forEach((unit) => {
        const list = unitMap[unit];
        if (!list) {
          return;
        }
        found += 1;
        list.forEach((index) => indices.add(index));
      });
      if (found === units.length) {
        let total = 0;
        indices.forEach((index) => {
          const url = manifest.assets[index];
          const size = manifest.sizes[index] ?? 0;
          if (!url || isUrlPresentLocally(url)) {
            return;
          }
          total += size;
        });
        result = total;
      }
    }
  }
  remainingCache.set(cacheKey, { revision, bytes: result });
  return result;
}

export function slotRemainingSizeLabel(
  slotKey: string,
  language: 'en' | 'zh',
): string | undefined {
  const bytes = slotRemainingBytes(slotKey, language);
  return bytes === undefined ? undefined : formatDownloadSize(bytes);
}

/** Bytes downloaded by this slot on top of what was already local. */
export function slotSavedSizeLabel(
  slotKey: string,
  language: 'en' | 'zh',
): string | undefined {
  const recorded = offlineSlotDownloadBytes[slotKey];
  if (typeof recorded === 'number') {
    return formatDownloadSize(recorded);
  }
  const units = atomicUnitsForKey(slotKey);
  let total = 0;
  let found = 0;
  units.forEach((unit) => {
    const bytes = offlineChapters[unit]?.bytes;
    if (typeof bytes === 'number') {
      total += bytes;
      found += 1;
    }
  });
  if (units.length > 0 && found === units.length) {
    return formatDownloadSize(total);
  }
  // Preserve a size for legacy downloads recorded before byte tracking.
  return slotSizeLabel(slotKey, language);
}

let warmed: Promise<void> | undefined;

/** Load manifest + stored state lazily on the first download-button hover. */
export function warmOfflineDownloads(): Promise<void> {
  if (!warmed) {
    warmed = (async () => {
      const manifest = await loadOfflineManifest();
      if (!manifest) {
        return;
      }
      // CacheStorage keys already cover saved downloads; manifest migration /
      // pin rehydration stays deferred to the delete/download actions.
      await refreshOfflineCacheUrls();
    })().catch(() => undefined);
  }
  return warmed;
}
