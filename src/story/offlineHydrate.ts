import {
  offlineChapters, persistOfflineState,
} from './offlineState';
import {
  canonicalCacheUrl, deleteSlotUrls, loadSlotUrls, pinOfflineUrls, saveSlotUrls,
} from './offlineCache';
import {
  getOfflineManifest, loadOfflineManifest, unitAssetUrls,
} from './offlineManifest';
import { settings } from './settings';

const LEGACY_COMPOSITE_PATTERN = /^(reading:|reading-arc:|tab:|(anniversary|anniversary3|anniversary4|anniversary5|help):[^:]+$)/;

let hydration: Promise<void> | undefined;

/**
 * Load saved URL manifests from CacheStorage, convert legacy composite
 * downloads (arc/tab/entry) into modern atomic units, and re-establish pins.
 */
export function hydrateOfflineUrls(): Promise<void> {
  if (hydration) {
    return hydration;
  }
  hydration = (async () => {
    if (typeof caches === 'undefined') {
      return;
    }
    const urlsToPin = new Set<string>();
    let changed = false;
    const entries = Object.entries(offlineChapters)
      .filter(([, state]) => state.status === 'saved' || state.status === 'saving');
    const needsMigrationCheck = entries.some(([key, state]) => (
      state.status === 'saved' && !key.includes(':story:') && LEGACY_COMPOSITE_PATTERN.test(key)
    ));
    const { language } = settings;
    let manifest = getOfflineManifest();
    if (!manifest && needsMigrationCheck) {
      manifest = await loadOfflineManifest().catch(() => undefined);
    }
    const unitKeys = manifest
      ? new Set(Object.keys(manifest.units[language] ?? {}))
      : undefined;
    let atomicUnitsLookup: ((slotKey: string) => string[]) | undefined;

    for (let index = 0; index < entries.length; index += 1) {
      const [key, state] = entries[index];
      // eslint-disable-next-line no-await-in-loop
      const stored = await loadSlotUrls(key);
      if (stored) {
        state.urls = stored;
      } else if (state.urls && state.urls.length > 0) {
        // Migrate legacy localStorage URL lists into CacheStorage.
        // eslint-disable-next-line no-await-in-loop
        await saveSlotUrls(key, state.urls);
        changed = true;
      }
      if (state.status === 'saved' && state.urls && manifest
        && unitKeys && !unitKeys.has(key)) {
        if (!atomicUnitsLookup) {
          // Load slot composition lazily only for legacy composite entries.
          // eslint-disable-next-line no-await-in-loop
          atomicUnitsLookup = (await import('./offlineSlots')).atomicUnitsForKey;
        }
        const units = atomicUnitsLookup(key);
        if (units.length > 0 && !(units.length === 1 && units[0] === key)) {
          const legacyCanonical = new Set(state.urls.map(canonicalCacheUrl));
          const conversions: { key: string; urls: string[] }[] = [];
          let canConvert = true;
          units.forEach((unit) => {
            if (!canConvert) {
              return;
            }
            const urls = unitAssetUrls(unit, language);
            if (!urls || !unitKeys.has(unit)
              || !urls.every((url) => legacyCanonical.has(canonicalCacheUrl(url)))) {
              canConvert = false;
              return;
            }
            conversions.push({ key: unit, urls });
          });
          if (canConvert) {
            delete offlineChapters[key];
            // eslint-disable-next-line no-await-in-loop
            await deleteSlotUrls(key);
            for (let unitIndex = 0; unitIndex < conversions.length; unitIndex += 1) {
              const conversion = conversions[unitIndex];
              offlineChapters[conversion.key] = {
                status: 'saved',
                done: conversion.urls.length,
                total: conversion.urls.length,
                urls: conversion.urls,
              };
              conversion.urls.forEach((url) => urlsToPin.add(url));
              // eslint-disable-next-line no-await-in-loop
              await saveSlotUrls(conversion.key, conversion.urls);
            }
            changed = true;
            // eslint-disable-next-line no-continue
            continue;
          }
        }
      }
      state.urls?.forEach((url) => urlsToPin.add(url));
    }
    if (changed) {
      persistOfflineState();
    }
    await pinOfflineUrls([...urlsToPin]);
  })().catch(() => undefined);
  return hydration;
}

export default hydrateOfflineUrls;
