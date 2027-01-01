import { ref } from 'vue';

export interface OfflineManifest {
  schemaVersion: number;
  source?: string;
  /** Collected asset URLs; canonicalized to CacheStorage keys at use time. */
  assets: string[];
  /** Parallel byte sizes for `assets`. */
  sizes: number[];
  /** Atomic unit key -> asset indices for each supported language. */
  units: Record<'en' | 'zh', Record<string, number[]>>;
}

let manifest: OfflineManifest | undefined;
let assetSizeLookup: Map<string, number> | undefined;
let loading: Promise<OfflineManifest | undefined> | undefined;

/** Reactive version counter so size tooltips update when the manifest loads. */
export const offlineManifestVersion = ref(0);

export function getOfflineManifest(): OfflineManifest | undefined {
  return manifest;
}

export function loadOfflineManifest(): Promise<OfflineManifest | undefined> {
  if (manifest) {
    return Promise.resolve(manifest);
  }
  if (!loading) {
    loading = import('../data/offline-manifest.json')
      .then((module) => {
        const data = ((module.default ?? module) as unknown) as OfflineManifest;
        if (!data || !Array.isArray(data.assets) || !Array.isArray(data.sizes)
          || !data.units) {
          loading = undefined;
          return undefined;
        }
        manifest = data;
        assetSizeLookup = new Map<string, number>();
        data.assets.forEach((url, index) => {
          const size = data.sizes[index];
          if (typeof size === 'number' && !assetSizeLookup?.has(url)) {
            assetSizeLookup?.set(url, size);
          }
        });
        offlineManifestVersion.value += 1;
        return manifest;
      })
      .catch(() => {
        // Offline/transient chunk failures must be retryable once back online.
        loading = undefined;
        return undefined;
      });
  }
  return loading;
}

/** Byte size of one manifest asset URL, when known. */
export function assetSizeForUrl(url: string): number | undefined {
  return assetSizeLookup?.get(url);
}

/** Asset URLs for one atomic download unit in the active language. */
export function unitAssetUrls(
  unitKey: string,
  language: 'en' | 'zh',
): string[] | undefined {
  const data = manifest;
  if (!data) {
    return undefined;
  }
  const indices = data.units[language]?.[unitKey];
  if (!indices) {
    return undefined;
  }
  const urls: string[] = [];
  indices.forEach((index) => {
    const url = data.assets[index];
    if (url) {
      urls.push(url);
    }
  });
  return urls;
}
