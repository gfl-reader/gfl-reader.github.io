/**
 * Node-scoped in-memory asset cache.
 *
 * - StoryInterpreter awaits loadNodeAssets(manifest) before the node's first
 *   line, so network/decode work never happens while the node is playing.
 * - Assets shared with the next node stay in memory; only assets unused by the
 *   next node are released at the start of that transition.
 * - disposeNodeAssets() releases everything when the reader unmounts.
 */
import {
  canonicalAudioUrl, preloadAudio, releaseAudioExcept,
} from './audio';
import type { NodeAssetManifest } from './nodeAssets';
import { isUsableAssetPath, resolveMediaUrl } from './remote';

interface PendingImage {
  element: HTMLImageElement;
  promise: Promise<HTMLImageElement>;
}

interface CachedVideo {
  blobUrl?: string;
  ready: Promise<string | undefined>;
}

const loadedImages = new Map<string, HTMLImageElement>();
const pendingImages = new Map<string, PendingImage>();
const videos = new Map<string, CachedVideo>();
let targetKeys = new Set<string>();
let activeKeys = new Set<string>();
let generation = 0;

function canonicalRootUrl(raw: string): string {
  let path = raw.trim();
  if (path === '' || path.startsWith('data:') || path.startsWith('blob:')) {
    return '';
  }
  if (path.startsWith('./')) {
    path = path.slice(1);
  }
  if (!path.startsWith('/') && !/^[a-z][a-z0-9+.-]*:/i.test(path)) {
    path = `/${path}`;
  }
  if (!isUsableAssetPath(path)) {
    return '';
  }
  return resolveMediaUrl(path);
}

export function canonicalImageUrl(raw: string): string {
  return canonicalRootUrl(raw);
}

function releaseImageElement(image: HTMLImageElement): void {
  const element = image;
  element.onload = null;
  element.onerror = null;
  try {
    element.removeAttribute('src');
  } catch {
    // A detached image in a test/browser stub may not expose DOM attributes.
  }
}

function releaseImage(key: string): void {
  const image = loadedImages.get(key);
  if (!image) {
    return;
  }
  loadedImages.delete(key);
  releaseImageElement(image);
}

function releaseImagesExcept(keep: ReadonlySet<string>): void {
  Array.from(loadedImages.keys()).forEach((key) => {
    if (!keep.has(key)) {
      releaseImage(key);
    }
  });
}

function releaseVideo(key: string): void {
  const entry = videos.get(key);
  if (!entry) {
    return;
  }
  videos.delete(key);
  if (entry.blobUrl) {
    try {
      URL.revokeObjectURL(entry.blobUrl);
    } catch {
      // Object URL support can be absent in lightweight environments.
    }
  }
}

function releaseVideosExcept(keep: ReadonlySet<string>): void {
  Array.from(videos.keys()).forEach((key) => {
    if (!keep.has(key)) {
      releaseVideo(key);
    }
  });
}

function preloadImage(key: string): Promise<HTMLImageElement> {
  const loaded = loadedImages.get(key);
  if (loaded) {
    return Promise.resolve(loaded);
  }
  const pending = pendingImages.get(key);
  if (pending) {
    return pending.promise;
  }
  if (typeof Image === 'undefined') {
    return Promise.resolve(undefined as unknown as HTMLImageElement);
  }
  const image = new Image();
  image.decoding = 'async';
  let startLoad = () => undefined as void;
  const entry = {} as PendingImage;
  const promise = new Promise<HTMLImageElement>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      if (pendingImages.get(key) === entry) {
        pendingImages.delete(key);
      }
      image.onload = null;
      image.onerror = null;
      // A superseded/disposed load must not keep its bitmap resident.
      if (!targetKeys.has(key)) {
        releaseImageElement(image);
        resolve(image);
        return;
      }
      loadedImages.set(key, image);
      resolve(image);
    };
    image.onload = () => {
      if (typeof image.decode === 'function') {
        image.decode().catch(() => undefined).then(finish);
      } else {
        finish();
      }
    };
    image.onerror = () => {
      try {
        image.classList.add('failed');
      } catch {
        // Image-like test doubles may not expose classList.
      }
      finish();
    };
    startLoad = () => {
      image.src = key;
    };
  });
  entry.element = image;
  entry.promise = promise;
  pendingImages.set(key, entry);
  startLoad();
  return promise;
}

/** Cap full-file video blobs: large MP4s stream via <video> byte ranges. */
const MAX_VIDEO_PRELOAD_BYTES = 2 * 1024 * 1024;

function preloadVideo(key: string): Promise<string | undefined> {
  const existing = videos.get(key);
  if (existing) {
    return existing.ready;
  }
  if (typeof fetch === 'undefined' || typeof URL === 'undefined'
    || typeof URL.createObjectURL !== 'function') {
    return Promise.resolve(undefined);
  }
  const entry = {} as CachedVideo;
  entry.ready = (async () => {
    try {
      const response = await fetch(key);
      if (!response.ok) {
        return undefined;
      }
      const declaredSize = Number(response.headers?.get('content-length') || 0);
      if (declaredSize > MAX_VIDEO_PRELOAD_BYTES) {
        await response.body?.cancel?.().catch(() => undefined);
        return undefined;
      }
      const blob = await response.blob();
      if (blob.size > MAX_VIDEO_PRELOAD_BYTES) {
        return undefined;
      }
      if (!targetKeys.has(key) || videos.get(key) !== entry) {
        return undefined;
      }
      const blobUrl = URL.createObjectURL(blob);
      if (!targetKeys.has(key) || videos.get(key) !== entry) {
        URL.revokeObjectURL(blobUrl);
        return undefined;
      }
      entry.blobUrl = blobUrl;
      return blobUrl;
    } catch {
      return undefined;
    }
  })();
  videos.set(key, entry);
  return entry.ready;
}

function uniqueKeys(urls: string[], canonicalize: (url: string) => string): string[] {
  const keys = new Set<string>();
  urls.forEach((url) => {
    const key = canonicalize(url);
    if (key !== '') {
      keys.add(key);
    }
  });
  return [...keys];
}

/**
 * Preload and commit one node's manifest. Returns false when a newer
 * transition superseded this call. The previous node's unused assets are
 * released as soon as the next manifest is known; shared assets are retained
 * and never reloaded.
 */
export async function loadNodeAssets(manifest: NodeAssetManifest): Promise<boolean> {
  const token = generation + 1;
  generation = token;
  const imageKeys = uniqueKeys(manifest.images, canonicalImageUrl);
  const audioKeys = uniqueKeys(manifest.audio, canonicalAudioUrl);
  const videoKeys = uniqueKeys(manifest.videos, canonicalImageUrl);
  const nextKeys = new Set<string>([...imageKeys, ...audioKeys, ...videoKeys]);
  targetKeys = nextKeys;

  // Unload only what the next node does not use. Shared assets stay resident.
  releaseImagesExcept(targetKeys);
  releaseAudioExcept(new Set(audioKeys));
  releaseVideosExcept(targetKeys);

  await Promise.all([
    ...imageKeys.map(preloadImage),
    ...audioKeys.map(preloadAudio),
    ...videoKeys.map(preloadVideo),
  ]);

  if (token !== generation) {
    return false;
  }
  activeKeys = nextKeys;
  return true;
}

/** Loaded bitmap for canvas/effect consumers; undefined when not resident. */
export function getCachedImage(rawUrl: string): HTMLImageElement | undefined {
  const key = canonicalImageUrl(rawUrl);
  return key === '' ? undefined : loadedImages.get(key);
}

/** Blob URL for a preloaded native movie, or the original URL as fallback. */
export function preloadedVideoUrl(rawUrl: string): string {
  const key = canonicalImageUrl(rawUrl);
  return (key !== '' && videos.get(key)?.blobUrl) || rawUrl;
}

/** Release every asset; called when the reader unmounts. */
export function disposeNodeAssets(): void {
  generation += 1;
  targetKeys = new Set<string>();
  activeKeys = new Set<string>();
  releaseImagesExcept(targetKeys);
  releaseAudioExcept(targetKeys);
  releaseVideosExcept(targetKeys);
}

/** Keys committed for the current node (useful for cache diagnostics/tests). */
export function activeNodeAssetKeys(): ReadonlySet<string> {
  return activeKeys;
}
