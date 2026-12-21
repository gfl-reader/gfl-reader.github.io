import { reactive, ref } from 'vue';

import type { SelectLine } from '@brocatel/mdc';

import { storage } from '../db/storage';

export type StoryStatus = 'reading' | 'read';

export interface SavedSprite {
  key: string;
  effects?: string[];
}

export interface SavedBgm {
  src: string;
  time: number;
  paused: boolean;
}

/**
 * Everything the viewer needs to redraw the current line without replaying the
 * story. Saved together with the interpreter state.
 */
export interface StorySnapshot {
  background: string;
  style: string;
  classes: string[];
  narrator: string;
  narratorColor: string;
  sprites: SavedSprite[];
  remote: string[];
  text: string;
  options: SelectLine['select'];
  ended: boolean;
  bgm?: SavedBgm;
}

export interface SavedHistoryLine {
  narrator: string;
  narratorColor?: string;
  line: string;
}

export interface StoryProgress {
  status: StoryStatus;
  /** Language of the saved interpreter state, so it is not resumed across languages. */
  language?: string;
  /** Serialized interpreter state, produced by StoryRunner.save(). */
  save?: string;
  snapshot?: StorySnapshot;
  history?: SavedHistoryLine[];
  updatedAt: number;
}

export interface ProgressState {
  version: 1;
  stories: Record<string, StoryProgress>;
  lastStory?: string;
}

const STORAGE_KEY = 'reading-progress';
const MAX_HISTORY = 300;

export const progress = reactive<ProgressState>({
  version: 1,
  stories: {},
});

export const progressReady = ref(false);

let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function write() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  // storage.set mirrors synchronously into localStorage before awaiting
  // IndexedDB, so not awaiting still protects against a page close.
  storage.set(STORAGE_KEY, {
    version: progress.version,
    stories: progress.stories,
    lastStory: progress.lastStory,
  } satisfies ProgressState).catch(() => { /* storage may be unavailable */ });
}

function scheduleWrite() {
  if (!loaded) {
    return;
  }
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(write, 500);
}

/** Writes pending progress immediately (call on pagehide). */
export function flushProgress() {
  if (saveTimer) {
    write();
  }
}

export async function loadProgress() {
  const cached = storage.getCached<ProgressState>(STORAGE_KEY);
  if (cached?.version === 1) {
    progress.stories = cached.stories ?? {};
    progress.lastStory = cached.lastStory;
  }
  const stored = await storage.get<ProgressState>(STORAGE_KEY);
  if (stored?.version === 1) {
    progress.stories = stored.stories ?? {};
    progress.lastStory = stored.lastStory;
  }
  loaded = true;
  progressReady.value = true;
}

export function getStoryProgress(key: string): StoryProgress | undefined {
  return progress.stories[key];
}

export function isStoryRead(key: string): boolean {
  return progress.stories[key]?.status === 'read';
}

export function isStoryStarted(key: string): boolean {
  return progress.stories[key] !== undefined;
}

export function setLastStory(key: string) {
  progress.lastStory = key;
  scheduleWrite();
}

/**
 * Saves the current position of a story. Called after every displayed line.
 */
export function recordStoryState(
  key: string,
  state: {
    save: string;
    snapshot: StorySnapshot;
    history: SavedHistoryLine[];
    language?: string;
  },
) {
  const previous = progress.stories[key];
  progress.stories[key] = {
    status: state.snapshot.ended || previous?.status === 'read' ? 'read' : 'reading',
    language: state.language,
    save: state.save,
    snapshot: state.snapshot,
    history: state.history.slice(-MAX_HISTORY),
    updatedAt: Date.now(),
  };
  progress.lastStory = key;
  scheduleWrite();
}

export function markStoryFinished(key: string) {
  const record = progress.stories[key];
  if (!record) {
    progress.stories[key] = { status: 'read', updatedAt: Date.now() };
  } else {
    record.status = 'read';
    record.updatedAt = Date.now();
  }
  scheduleWrite();
}

/**
 * Manually marks a set of stories as read or unread, without playing them.
 */
export function setStoriesRead(keys: string[], read: boolean) {
  keys.forEach((key) => {
    if (read) {
      progress.stories[key] = { status: 'read', updatedAt: Date.now() };
    } else {
      delete progress.stories[key];
    }
  });
  if (progress.lastStory && keys.includes(progress.lastStory) && !read) {
    progress.lastStory = undefined;
  }
  scheduleWrite();
}

export function clearStoryProgress(key: string) {
  delete progress.stories[key];
  if (progress.lastStory === key) {
    progress.lastStory = undefined;
  }
  scheduleWrite();
}

export interface ProgressStats {
  total: number;
  read: number;
  reading: number;
  unread: number;
}

export function statsFor(keys: string[]): ProgressStats {
  let read = 0;
  let reading = 0;
  keys.forEach((key) => {
    const status = progress.stories[key]?.status;
    if (status === 'read') {
      read += 1;
    } else if (status === 'reading') {
      reading += 1;
    }
  });
  return {
    total: keys.length,
    read,
    reading,
    unread: keys.length - read - reading,
  };
}

export function exportProgress(): string {
  return JSON.stringify({
    version: progress.version,
    stories: progress.stories,
    lastStory: progress.lastStory,
  } satisfies ProgressState, null, 2);
}

export async function importProgress(json: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(json) as ProgressState;
    if (parsed.version !== 1 || typeof parsed.stories !== 'object' || parsed.stories === null) {
      return false;
    }
    progress.stories = parsed.stories;
    progress.lastStory = parsed.lastStory;
    write();
    return true;
  } catch {
    return false;
  }
}
