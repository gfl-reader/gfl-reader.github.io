/**
 * Warms the browser's audio cache for the current story.
 *
 * Loading an audio file only when it is first played causes a noticeable
 * stutter on mobile (network fetch + demux + decode on the main thread while
 * the text is being displayed). Preloading every audio resource of the stage
 * in the background spreads that work out and makes playback immediate.
 */

const AUDIO_EXTENSION = /\.(m4a|mp3|ogg|oga|wav|aac|flac|opus)(?:[?#].*)?$/i;

export function isAudioResource(url: string): boolean {
  return url.startsWith('/audio/') || AUDIO_EXTENSION.test(url);
}

const cache = new Map<string, HTMLAudioElement>();
const queued = new Set<string>();
const queue: string[] = [];
let active = 0;
const MAX_CONCURRENT = 4;
const MAX_CACHED = 160;
let pumpHandle: ReturnType<typeof setTimeout> | undefined;

function priority(url: string): number {
  if (url.includes('/bgm/')) {
    return 0;
  }
  if (url.includes('/voice/')) {
    return 2;
  }
  return 1;
}

function remember(url: string, audio: HTMLAudioElement) {
  cache.set(url, audio);
  while (cache.size > MAX_CACHED) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined || oldest === url) {
      break;
    }
    cache.delete(oldest);
  }
}

function load(url: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'auto';
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve();
    };
    audio.addEventListener('canplaythrough', finish, { once: true });
    audio.addEventListener('loadeddata', () => setTimeout(finish, 0), { once: true });
    audio.addEventListener('error', finish, { once: true });
    remember(url, audio);
    audio.src = url;
    audio.load();
  });
}

function pump() {
  const done = () => {
    active -= 1;
    pump();
  };
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const url = queue.shift() as string;
    queued.delete(url);
    if (!cache.has(url)) {
      active += 1;
      load(url).finally(done);
    }
  }
}

/**
 * Queues audio resources for background preloading. Music is loaded first,
 * then sound effects. Already cached URLs are skipped.
 */
export function preloadAudioResources(urls: string[]) {
  const unique = [...new Set(urls.filter(isAudioResource))]
    .sort((a, b) => priority(a) - priority(b));
  unique.forEach((url) => {
    if (cache.has(url) || queued.has(url)) {
      return;
    }
    queued.add(url);
    queue.push(url);
  });
  if (pumpHandle === undefined && queue.length > 0) {
    // Let the first line render before competing for bandwidth.
    pumpHandle = setTimeout(() => {
      pumpHandle = undefined;
      pump();
    }, 50);
  }
}

export function getPreloadedAudio(url: string): HTMLAudioElement | undefined {
  return cache.get(url);
}
