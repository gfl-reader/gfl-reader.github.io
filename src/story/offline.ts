import { reactive } from 'vue';

import type { Chapter } from '../types/assets';
import { coverForChapter, cropForChapter, modDollForChapter } from './covers';
import {
  REMOTE_CHINESE_STORY_ORIGIN, REMOTE_MEDIA_ORIGIN, USE_REMOTE_MEDIA, resolveMediaUrl,
} from './remote';
import { settings } from './settings';

export type OfflineStatus = 'saving' | 'saved' | 'error';

export interface OfflineState {
  status: OfflineStatus;
  done: number;
  total: number;
}

const STORAGE_KEY = 'gfstory:offline-chapters';
const CACHE_NAME = 'gfstory-v4-runtime';
const MEDIA_PATTERN = /\/images\/[^\s"'<>\\]+|\/audio\/[^\s"'<>\\]+/g;

function readSaved(): Record<string, OfflineState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) as Record<string, number> : {};
    return Object.fromEntries(
      Object.entries(saved).map(([key, total]) => [key, { status: 'saved', done: total, total }]),
    );
  } catch {
    return {};
  }
}

export const offlineChapters = reactive<Record<string, OfflineState>>(readSaved());

function persist() {
  try {
    const saved = Object.fromEntries(
      Object.entries(offlineChapters)
        .filter(([, state]) => state.status === 'saved')
        .map(([key, state]) => [key, state.total]),
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Offline state is a convenience; cache contents remain usable.
  }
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

async function fetchStoryText(key: string): Promise<string> {
  const { language } = settings;
  const primary = storyUrl(key, language);
  const tries = [primary];
  if (language === 'zh' && !USE_REMOTE_MEDIA) {
    tries.push(`/stories/${key}`);
  } else if (language === 'en') {
    tries.push(`${REMOTE_MEDIA_ORIGIN}/stories/${key}`);
  }
  for (let i = 0; i < tries.length; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(tries[i]);
      if (response.ok) {
        // eslint-disable-next-line no-await-in-loop
        return await response.text();
      }
    } catch {
      // Try the next mirror.
    }
  }
  throw new Error(`Unable to read story ${key}`);
}

/** Collect every URL needed to read a chapter offline (text, images, audio). */
async function collectChapterUrls(chapters: Chapter[], keys: string[]) {
  const urls = new Set<string>();
  const storyUrls = keys.map((key) => storyUrl(key, settings.language));
  storyUrls.forEach((url) => urls.add(url));
  chapters.forEach((chapter) => {
    const cover = coverForChapter(chapter);
    if (cover) {
      urls.add(resolveMediaUrl(cover));
    }
    const doll = modDollForChapter(chapter);
    if (doll) {
      const spriteUrl = cropForChapter(chapter)?.dollUrl ?? doll.sprites[0]?.url;
      if (!cropForChapter(chapter)?.dollHidden && spriteUrl) {
        urls.add(resolveMediaUrl(spriteUrl));
      }
    }
  });
  const texts = await Promise.all(keys.map(fetchStoryText));
  texts.forEach((text) => {
    const matches = text.match(MEDIA_PATTERN) ?? [];
    matches.forEach((raw) => urls.add(resolveMediaUrl(raw)));
  });
  return [...urls];
}

async function cacheUrl(cache: Cache, url: string) {
  const response = await fetch(url, url.startsWith('/') ? undefined : { mode: 'cors' });
  if (!response.ok && response.type !== 'opaque') {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  await cache.put(url, response.clone());
}

/** Download and cache all assets of a chapter, reporting progress reactively. */
export async function preloadChapters(slotKey: string, chapters: Chapter[], keys: string[]) {
  if (offlineChapters[slotKey]?.status === 'saving') {
    return;
  }
  offlineChapters[slotKey] = { status: 'saving', done: 0, total: 0 };
  try {
    if (!('caches' in window)) {
      throw new Error('Cache API unavailable');
    }
    const urls = await collectChapterUrls(chapters, keys);
    const cache = await caches.open(CACHE_NAME);
    offlineChapters[slotKey] = { status: 'saving', done: 0, total: urls.length };
    let next = 0;
    const workers = Array.from({ length: Math.min(4, urls.length) }, async () => {
      while (next < urls.length) {
        const index = next;
        next += 1;
        // eslint-disable-next-line no-await-in-loop
        await cacheUrl(cache, urls[index]);
        const state = offlineChapters[slotKey];
        if (state) {
          state.done = Math.min(state.total, state.done + 1);
        }
      }
    });
    await Promise.all(workers);
    offlineChapters[slotKey] = { status: 'saved', done: urls.length, total: urls.length };
    persist();
  } catch {
    offlineChapters[slotKey] = { status: 'error', done: 0, total: 0 };
  }
}

/** Download one library chapter, keyed independently from reading-order cards. */
export function preloadChapter(slotKey: string, chapter: Chapter, keys: string[]) {
  return preloadChapters(slotKey, [chapter], keys);
}
