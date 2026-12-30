/**
 * In-memory audio cache for the current story node.
 *
 * StoryInterpreter preloads every audio URL a node can play and awaits it
 * before the first line is shown. Each file is fetched completely into a Blob
 * (so HTMLAudioElement can never issue a range request mid-node), then loaded
 * into a detached element ready for immediate playback. assetCache.ts manages
 * the lifecycle: entries shared with the next node stay resident, entries no
 * longer used are released on the node transition.
 */
import { resolveMediaUrl } from './remote';

const AUDIO_EXTENSION = /\.(m4a|mp3|ogg|oga|wav|aac|flac|opus)(?:[?#].*)?$/i;

export function isAudioResource(url: string): boolean {
  return url.startsWith('/audio/') || AUDIO_EXTENSION.test(url);
}

/**
 * Repair mirrored case mismatches and malformed tag remnants before lookup.
 * The same normalization is used by the collector and playback call sites so
 * their cache keys always agree.
 */
export function normalizeAudioPath(path: string): string {
  // Malformed nested tags (e.g. raw `<SE2><SE2>Gunfight</SE2></SE2>` in
  // -24-7-2.txt line 10) can leak `<SE2>` into the compiled path/preload list.
  let normalized = path.trim().replace(/<[^>]*>/g, '');
  if (normalized.endsWith('/Runstep.m4a')) {
    normalized = `${normalized.slice(0, -'Runstep.m4a'.length)}RunStep.m4a`;
  } else if (normalized.endsWith('/AVG_Gray_Hand_Mech.m4a')) {
    normalized = `${normalized.slice(0, -'AVG_Gray_Hand_Mech.m4a'.length)}AVG_Grey_Hand_Mech.m4a`;
  } else if (/\/GF_caf[eé]\.m4a$/i.test(normalized)) {
    // The remote mirror only carries the ASCII spelling used by the native
    // resource; mirrored scripts also contain accented/case variants.
    normalized = normalized.replace(/\/GF_caf[eé]\.m4a$/i, '/GF_Cafe.m4a');
  } else if (normalized.endsWith('/AVG_tinnitus.m4a')) {
    normalized = `${normalized.slice(0, -'AVG_tinnitus.m4a'.length)}AVG_Tinnitus.m4a`;
  } else if (normalized === '/audio/bgm/GF_Daily.m4a') {
    // Legacy skin/801 names the daily theme GF_Daily; the installed/mirrored
    // loop asset used by the rest of the daily stories is GF_Daily_01_loop.
    normalized = '/audio/bgm/GF_Daily_01_loop.m4a';
  }
  return normalized;
}

/** Lower-case filename stem of an audio path, used by SE control/loop checks. */
export function audioFileStem(raw: string): string {
  const path = normalizeAudioPath(raw.replace(/<[^>]*>/g, '').trim());
  const clean = path.split(/[?#]/)[0].replace(/\\/g, '/');
  const base = clean.slice(clean.lastIndexOf('/') + 1);
  return base.replace(/\.[A-Za-z0-9]+$/, '').toLowerCase();
}

/** Stop commands: Stop_AVG_loop clears every looping SE; stop_<name> targets one. */
export type SeAudioControl =
  | { stopAllLoops: true }
  | { stopAllLoops?: false; target: string };

export function seAudioControl(raw: string): SeAudioControl | null {
  const stem = audioFileStem(raw);
  if (stem === 'stop_avg_loop') {
    return { stopAllLoops: true };
  }
  if (stem.startsWith('stop_') && stem.length > 5) {
    return { target: stem.slice(5) };
  }
  return null;
}

/** Whether an SE path is an authored looping ambience (`..._loop.m4a`). */
export function isLoopingSeAudio(raw: string): boolean {
  const stem = audioFileStem(raw);
  return seAudioControl(raw) === null && stem.endsWith('_loop');
}

/** Pause/resume BGM and SE loop-stop tokens are controls, not preloaded files. */
export function isAudioControlPath(raw: string): boolean {
  const control = raw.trim().toLowerCase();
  return control === '/audio/bgm/bgm_pause.m4a'
    || control === '/audio/bgm/bgm_unpause.m4a'
    || seAudioControl(raw) !== null;
}

/** Resolve an audio script path to the stable key used by the cache. */
export function canonicalAudioUrl(raw: string): string {
  let path = normalizeAudioPath(raw.replace(/<[^>]*>/g, ''));
  if (path.startsWith('./')) {
    path = path.slice(1);
  }
  if (path !== '' && !path.startsWith('/') && !/^[a-z][a-z0-9+.-]*:/i.test(path)) {
    path = `/${path}`;
  }
  return resolveMediaUrl(path);
}

interface CachedAudio {
  element?: HTMLAudioElement;
  blobUrl?: string;
  controller?: AbortController;
  ready: Promise<HTMLAudioElement | undefined>;
}

const cache = new Map<string, CachedAudio>();

function waitForAudioReady(audio: HTMLAudioElement, source: string): Promise<HTMLAudioElement> {
  const media = audio;
  return new Promise<HTMLAudioElement>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(audio);
    };
    const timer = typeof setTimeout === 'function' ? setTimeout(finish, 5000) : undefined;
    const done = () => {
      if (timer !== undefined) clearTimeout(timer);
      finish();
    };
    media.addEventListener('canplaythrough', done, { once: true });
    media.addEventListener('loadeddata', done, { once: true });
    media.addEventListener('error', done, { once: true });
    media.addEventListener('abort', done, { once: true });
    media.src = source;
    media.load();
  });
}

async function loadAudioElement(
  entry: CachedAudio,
  url: string,
): Promise<HTMLAudioElement | undefined> {
  const record = entry;
  if (typeof Audio === 'undefined') {
    return undefined;
  }
  let source = url;
  let blobUrl: string | undefined;
  if (typeof fetch === 'function' && typeof URL !== 'undefined'
    && typeof URL.createObjectURL === 'function') {
    const controller = typeof AbortController !== 'undefined'
      ? new AbortController() : undefined;
    record.controller = controller;
    try {
      const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for audio ${url}`);
      }
      const blob = await response.blob();
      if (cache.get(url) !== entry) {
        return undefined;
      }
      blobUrl = URL.createObjectURL(blob);
      record.blobUrl = blobUrl;
      source = blobUrl;
    } catch {
      if (cache.get(url) !== entry) {
        return undefined;
      }
      // CORS/offline fetch failure: let the media element load the original
      // URL as a best-effort fallback instead of leaving the node unplayable.
      source = url;
    }
  }
  if (cache.get(url) !== entry) {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
    return undefined;
  }
  const audio = new Audio();
  audio.preload = 'auto';
  audio.loop = false;
  record.element = audio;
  const loaded = await waitForAudioReady(audio, source);
  return cache.get(url) === entry ? loaded : undefined;
}

/**
 * Load one audio file completely into memory and resolve once its detached
 * media element can play through. Already-cached URLs share one promise and
 * element.
 */
export function preloadAudio(rawUrl: string): Promise<HTMLAudioElement | undefined> {
  const url = canonicalAudioUrl(rawUrl);
  if (url === '') {
    return Promise.resolve(undefined);
  }
  const existing = cache.get(url);
  if (existing) {
    return existing.ready;
  }
  if (typeof Audio === 'undefined') {
    return Promise.resolve(undefined);
  }
  const entry = {} as CachedAudio;
  entry.ready = loadAudioElement(entry, url);
  cache.set(url, entry);
  return entry.ready;
}

export function getPreloadedAudio(rawUrl: string): HTMLAudioElement | undefined {
  const url = canonicalAudioUrl(rawUrl);
  return url === '' ? undefined : cache.get(url)?.element;
}

/** Immediately drop one cached element and abort/release its media resource. */
export function releaseAudio(rawUrl: string): void {
  const url = canonicalAudioUrl(rawUrl);
  const entry = cache.get(url);
  if (!entry) {
    return;
  }
  cache.delete(url);
  entry.controller?.abort();
  if (entry.element) {
    try {
      entry.element.pause();
      entry.element.removeAttribute('src');
      entry.element.load();
    } catch {
      // The detached element may already be closed by the browser.
    }
  }
  if (entry.blobUrl) {
    try {
      URL.revokeObjectURL(entry.blobUrl);
    } catch {
      // Object URL support can be absent in lightweight environments.
    }
  }
}

/** Keep only audio used by the active node; everything else is released. */
export function releaseAudioExcept(keep: ReadonlySet<string>): void {
  Array.from(cache.keys()).forEach((url) => {
    if (!keep.has(url)) {
      releaseAudio(url);
    }
  });
}

/**
 * Pauses reader audio on focus loss and resumes only what it paused.
 *
 * Reader audio lives on detached HTMLAudioElements (`new Audio()` and the
 * preload cache), so `isConnected` is always false and must not be used to
 * decide whether an element is active.
 */
type PlayableMedia = Pick<HTMLAudioElement, 'paused' | 'ended' | 'pause' | 'play'>;

export class FocusAudioPause {
  private paused: PlayableMedia[] = [];

  constructor(private readonly enabled: () => boolean) {}

  pause(active: Iterable<PlayableMedia>): void {
    if (!this.enabled()) {
      return;
    }
    const playing = Array.from(active).filter(
      (media) => !media.paused && !media.ended,
    );
    playing.forEach((media) => {
      try {
        media.pause();
      } catch (_) { /* detached media already closed */ }
    });
    // Union: blur + visibilitychange/pagehide must not drop media paused by
    // the first event, while newly started audio is picked up.
    this.paused = Array.from(new Set([...this.paused, ...playing]));
  }

  resume(force = false): void {
    if ((!force && !this.enabled()) || this.paused.length === 0) {
      return;
    }
    const { paused } = this;
    this.paused = [];
    paused.forEach((media) => {
      if (!media.paused || media.ended) {
        return;
      }
      try {
        const request = media.play();
        if (request && typeof request.catch === 'function') {
          request.catch(() => undefined);
        }
      } catch (_) { /* autoplay blocked until a user gesture */ }
    });
  }
}
