import { reactive, ref } from 'vue';

import type { SelectLine } from '@brocatel/mdc';

import { storage } from '../db/storage';

export type StoryStatus = 'reading' | 'read';

export interface SavedSprite {
  key: string;
  effects?: string[];
  /** Original numeric `<Scale>` override for the currently displayed line. */
  scale?: number;
  /** Original scripted `<Position>` layout offset for the displayed line. */
  layoutPosition?: [number, number];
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

/** Exact interpreter state captured while a choice was on screen. */
export interface StoryCheckpoint {
  save: string;
  snapshot: StorySnapshot;
  history: SavedHistoryLine[];
  language?: string;
}

export interface StoryProgress {
  status: StoryStatus;
  /** Language of the saved interpreter state, so it is not resumed across languages. */
  language?: string;
  /** Serialized interpreter state, produced by StoryRunner.save(). */
  save?: string;
  snapshot?: StorySnapshot;
  history?: SavedHistoryLine[];
  /** Last choice shown in this story, so "back to the choice" can restore it. */
  checkpoint?: StoryCheckpoint;
  updatedAt: number;
}

export interface ProgressState {
  version: 1;
  stories: Record<string, StoryProgress>;
  lastStory?: string;
  /** Event PV/ED media keys that have already been played, so they are skipped on re-visit. */
  playedMedia: string[];
}

const STORAGE_KEY = 'reading-progress';
const MAX_HISTORY = 300;

export const progress = reactive<ProgressState>({
  version: 1,
  stories: {},
  playedMedia: [],
});

export const progressReady = ref(false);

let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let revision = 0;
let loadPromise: Promise<void> | undefined;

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
    playedMedia: progress.playedMedia,
  } satisfies ProgressState).catch(() => { /* storage may be unavailable */ });
}

function scheduleWrite() {
  revision += 1;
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

export function loadProgress(): Promise<void> {
  if (loadPromise) {
    return loadPromise;
  }
  loadPromise = (async () => {
    const cached = storage.getCached<ProgressState>(STORAGE_KEY);
    if (cached?.version === 1) {
      progress.stories = cached.stories ?? {};
      progress.lastStory = cached.lastStory;
      progress.playedMedia = cached.playedMedia ?? [];
    }
    loaded = true;
    progressReady.value = true;
    const startRevision = revision;
    const stored = await storage.get<ProgressState>(STORAGE_KEY);
    // Never overwrite changes the reader made while IndexedDB was opening.
    if (stored?.version === 1 && revision === startRevision) {
      progress.stories = stored.stories ?? {};
      progress.lastStory = stored.lastStory;
      progress.playedMedia = stored.playedMedia ?? [];
    }
  })();
  return loadPromise;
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
    checkpoint?: StoryCheckpoint;
  },
) {
  const previous = progress.stories[key];
  progress.stories[key] = {
    status: state.snapshot.ended || previous?.status === 'read' ? 'read' : 'reading',
    language: state.language,
    save: state.save,
    snapshot: state.snapshot,
    history: state.history.slice(-MAX_HISTORY),
    checkpoint: state.checkpoint
      ? {
        ...state.checkpoint,
        history: state.checkpoint.history.slice(-MAX_HISTORY),
      }
      : previous?.checkpoint,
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

/** Whether an event PV/ED media node has already been played. */
export function isMediaPlayed(key: string): boolean {
  return progress.playedMedia.includes(key);
}

/** Mark an event PV/ED media node as played so it is skipped on re-visit. */
export function markMediaPlayed(key: string) {
  if (progress.playedMedia.includes(key)) {
    return;
  }
  progress.playedMedia.push(key);
  scheduleWrite();
}

/**
 * Manually marks a set of stories as read or unread, without playing them.
 */
export function setStoriesRead(keys: string[], read: boolean) {
  keys.forEach((key) => {
    if (read) {
      const previous = progress.stories[key];
      if (previous) {
        // Marking a visited step read must not discard its saved position or
        // choice checkpoint (route navigation does this for earlier steps).
        previous.status = 'read';
        previous.updatedAt = Date.now();
      } else {
        progress.stories[key] = { status: 'read', updatedAt: Date.now() };
      }
    } else {
      delete progress.stories[key];
    }
  });
  if (progress.lastStory && keys.includes(progress.lastStory) && !read) {
    progress.lastStory = undefined;
  }
  revision += 1;
  if (loaded) {
    write();
  }
}

export function clearStoryProgress(key: string) {
  delete progress.stories[key];
  if (progress.lastStory === key) {
    progress.lastStory = undefined;
  }
  revision += 1;
  if (loaded) {
    write();
  }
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
    playedMedia: progress.playedMedia,
  } satisfies ProgressState, null, 2);
}

export async function importProgress(json: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(json) as ProgressState;
    if (parsed.version !== 1 || typeof parsed.stories !== 'object' || parsed.stories === null) {
      return false;
    }
    progress.stories = parsed.stories;
    progress.lastStory = typeof parsed.lastStory === 'string' ? parsed.lastStory : undefined;
    revision += 1;
    write();
    return true;
  } catch {
    return false;
  }
}
