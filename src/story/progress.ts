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
  /**
   * Restore points for "Back to the choice" on branch splits that are no
   * longer the last-read node. These never drive reading resume; only the
   * single saved position on the last-read node does.
   */
  checkpoints: Record<string, StoryCheckpoint>;
  /** Event PV/ED media keys that have already been played, so they are skipped on re-visit. */
  playedMedia: string[];
}

const STORAGE_KEY = 'reading-progress';
const MAX_HISTORY = 300;

export const progress = reactive<ProgressState>({
  version: 1,
  stories: {},
  lastStory: undefined,
  checkpoints: {},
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
    checkpoints: progress.checkpoints,
    playedMedia: progress.playedMedia,
  } satisfies ProgressState).catch(() => { /* storage may be unavailable */ });
}

function checkpointsMap(): Record<string, StoryCheckpoint> {
  if (!progress.checkpoints) {
    progress.checkpoints = {};
  }
  return progress.checkpoints;
}

/**
 * Remove the resumable reading position from a record. A choice/branch restore
 * point is moved to the separate checkpoint map so explicit "Back to the
 * choice" still works without keeping a resume position on every node.
 */
function stripSavedPosition(record: StoryProgress): {
  record: StoryProgress;
  checkpoint?: StoryCheckpoint;
} {
  const {
    save, snapshot, history, checkpoint, ...stripped
  } = record;
  return {
    record: stripped,
    ...(checkpoint ? { checkpoint } : {}),
  };
}

/**
 * Keep a saved reading position only on `keepKey` (the last-read node); every
 * other record keeps just its read/reading status. Branch restore points are
 * preserved separately.
 */
function keepOnlySavedPosition(keepKey: string | undefined) {
  const checkpoints = checkpointsMap();
  Object.entries(progress.stories).forEach(([key, record]) => {
    if (!record) {
      return;
    }
    if (key === keepKey) {
      if (record.checkpoint) {
        delete checkpoints[key];
      }
      return;
    }
    const stripped = stripSavedPosition(record);
    if (stripped.checkpoint) {
      checkpoints[key] = stripped.checkpoint;
    }
    progress.stories[key] = stripped.record;
  });
}

function cloneRecord(record: StoryProgress | undefined): StoryProgress | undefined {
  if (!record) {
    return undefined;
  }
  return {
    ...record,
    ...(record.checkpoint
      ? {
        checkpoint: {
          ...record.checkpoint,
          history: [...(record.checkpoint.history ?? [])],
        },
      }
      : {}),
  };
}

/**
 * Loaded/imported progress may come from an older build that kept a saved
 * position on every visited node. Retain only the last-read node's position
 * (falling back to the newest saved node for legacy data without lastStory)
 * and move all branch checkpoints to the separate map.
 */
function normalizeStoredProgress(
  data: Partial<ProgressState> | undefined,
): Pick<ProgressState, 'stories' | 'lastStory' | 'checkpoints' | 'playedMedia'> {
  const rawStories = data?.stories && typeof data.stories === 'object' ? data.stories : {};
  const stories: Record<string, StoryProgress> = {};
  Object.entries(rawStories).forEach(([key, record]) => {
    const cloned = cloneRecord(record);
    if (cloned) {
      stories[key] = cloned;
    }
  });
  const checkpoints: Record<string, StoryCheckpoint> = {};
  Object.entries(data?.checkpoints ?? {}).forEach(([key, checkpoint]) => {
    if (checkpoint?.save && checkpoint.snapshot) {
      checkpoints[key] = {
        ...checkpoint,
        history: [...(checkpoint.history ?? [])],
      };
    }
  });
  let lastStory = typeof data?.lastStory === 'string' ? data.lastStory : undefined;
  if (lastStory === undefined) {
    let latest: { key: string; updatedAt: number } | undefined;
    Object.entries(stories).forEach(([key, record]) => {
      if (!record.save && !record.snapshot) {
        return;
      }
      const updatedAt = record.updatedAt ?? 0;
      if (latest === undefined || updatedAt >= latest.updatedAt) {
        latest = { key, updatedAt };
      }
    });
    lastStory = latest?.key;
  }
  Object.entries(stories).forEach(([key, record]) => {
    if (key === lastStory) {
      if (record.checkpoint) {
        delete checkpoints[key];
      }
      return;
    }
    const stripped = stripSavedPosition(record);
    if (stripped.checkpoint) {
      checkpoints[key] = stripped.checkpoint;
    }
    stories[key] = stripped.record;
  });
  const playedMedia = Array.isArray(data?.playedMedia)
    ? data?.playedMedia.filter((key): key is string => typeof key === 'string') ?? []
    : [];
  return {
    stories,
    lastStory,
    checkpoints,
    playedMedia,
  };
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
      const normalized = normalizeStoredProgress(cached);
      progress.stories = normalized.stories;
      progress.lastStory = normalized.lastStory;
      progress.checkpoints = normalized.checkpoints;
      progress.playedMedia = normalized.playedMedia;
    }
    loaded = true;
    progressReady.value = true;
    const startRevision = revision;
    const stored = await storage.get<ProgressState>(STORAGE_KEY);
    // Never overwrite changes the reader made while IndexedDB was opening.
    if (stored?.version === 1 && revision === startRevision) {
      const normalized = normalizeStoredProgress(stored);
      progress.stories = normalized.stories;
      progress.lastStory = normalized.lastStory;
      progress.checkpoints = normalized.checkpoints;
      progress.playedMedia = normalized.playedMedia;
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
  keepOnlySavedPosition(key);
  scheduleWrite();
}

/** Choice/branch restore point for a node, including non-last-read splits. */
export function getStoryCheckpoint(key: string): StoryCheckpoint | undefined {
  return progress.stories[key]?.checkpoint ?? progress.checkpoints?.[key];
}

/**
 * Forget a node's saved reading position. Used when the reader chooses
 * "Start over" so the prompt does not return and the node restarts cleanly.
 */
export function clearSavedPosition(key: string) {
  const record = progress.stories[key];
  if (record) {
    delete record.save;
    delete record.snapshot;
    delete record.history;
    delete record.checkpoint;
    delete record.language;
  }
  if (progress.checkpoints && key in progress.checkpoints) {
    delete progress.checkpoints[key];
  }
  revision += 1;
  if (loaded) {
    write();
  }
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
  keepOnlySavedPosition(key);
  if (state.checkpoint) {
    delete checkpointsMap()[key];
  }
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
  keepOnlySavedPosition(progress.lastStory);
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
  // A finished PV is a one-time milestone; persist it immediately instead of
  // waiting for the debounced progress flush so a quick refresh cannot replay it.
  revision += 1;
  if (loaded) {
    write();
  }
}

/**
 * Manually marks a set of stories as read or unread, without playing them.
 */
export function setStoriesRead(keys: string[], read: boolean) {
  keys.forEach((key) => {
    if (read) {
      const previous = progress.stories[key];
      if (previous) {
        // Marking a visited step read preserves its record and status; only
        // the last-read node keeps a saved reading position.
        previous.status = 'read';
        previous.updatedAt = Date.now();
      } else {
        progress.stories[key] = { status: 'read', updatedAt: Date.now() };
      }
    } else {
      delete progress.stories[key];
      delete progress.checkpoints?.[key];
    }
  });
  if (progress.lastStory && keys.includes(progress.lastStory) && !read) {
    progress.lastStory = undefined;
  }
  keepOnlySavedPosition(progress.lastStory);
  revision += 1;
  if (loaded) {
    write();
  }
}

export function clearStoryProgress(key: string) {
  delete progress.stories[key];
  if (progress.checkpoints) {
    delete progress.checkpoints[key];
  }
  if (progress.lastStory === key) {
    progress.lastStory = undefined;
  }
  keepOnlySavedPosition(progress.lastStory);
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

/**
 * Progress over visible story nodes. Each node owns one or more script files
 * (parts); it counts as read only after every part is read, and as reading as
 * soon as any part has progress. This matches the reader chapter timeline.
 */
export function nodeStatsFor(nodes: readonly (readonly string[])[]): ProgressStats {
  let read = 0;
  let reading = 0;
  nodes.forEach((files) => {
    if (files.length === 0) {
      return;
    }
    const records = files.map((key) => progress.stories[key]);
    if (records.every((record) => record?.status === 'read')) {
      read += 1;
    } else if (records.some(Boolean)) {
      reading += 1;
    }
  });
  return {
    total: nodes.length,
    read,
    reading,
    unread: nodes.length - read - reading,
  };
}

export function exportProgress(): string {
  return JSON.stringify({
    version: progress.version,
    stories: progress.stories,
    lastStory: progress.lastStory,
    checkpoints: progress.checkpoints,
    playedMedia: progress.playedMedia,
  } satisfies ProgressState, null, 2);
}

export async function importProgress(json: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(json) as ProgressState;
    if (parsed.version !== 1 || typeof parsed.stories !== 'object' || parsed.stories === null) {
      return false;
    }
    const normalized = normalizeStoredProgress(parsed);
    progress.stories = normalized.stories;
    progress.lastStory = normalized.lastStory;
    progress.checkpoints = normalized.checkpoints;
    progress.playedMedia = normalized.playedMedia;
    revision += 1;
    write();
    return true;
  } catch {
    return false;
  }
}
