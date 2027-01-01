import { reactive } from 'vue';

/** Lightweight state shared between the home screen and the lazily loaded downloader. */
export type OfflineStatus = 'saving' | 'saved' | 'error';

export interface OfflineState {
  status: OfflineStatus;
  done: number;
  total: number;
  /** Bytes downloaded for this unit on top of what was already local. */
  bytes?: number;
  /** Transient byte progress while this unit is saving. */
  bytesTotal?: number;
  bytesDone?: number;
  /** Exact cache keys populated for this download (used for clean removal). */
  urls?: string[];
}

export interface StoredOfflineState {
  total: number;
  bytes?: number;
  urls?: string[];
}

export const STORAGE_KEY = 'gfstory:offline-chapters';
export const DOWNLOAD_BYTES_KEY = 'gfstory:offline-download-bytes';

function readSaved(): Record<string, OfflineState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) as Record<string, number | StoredOfflineState> : {};
    const result: Record<string, OfflineState> = {};
    Object.entries(saved).forEach(([key, value]) => {
      if (typeof value === 'number') {
        result[key] = { status: 'saved', done: value, total: value };
        return;
      }
      if (!value || typeof value.total !== 'number') {
        return;
      }
      const urls = Array.isArray(value.urls)
        ? value.urls.filter((url): url is string => typeof url === 'string')
        : undefined;
      result[key] = {
        status: 'saved',
        done: value.total,
        total: value.total,
        ...(typeof value.bytes === 'number' ? { bytes: value.bytes } : {}),
        ...(urls ? { urls } : {}),
      };
    });
    return result;
  } catch {
    return {};
  }
}

function readSlotDownloadBytes(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DOWNLOAD_BYTES_KEY);
    const parsed = raw ? JSON.parse(raw) as unknown : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, number> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([key, value]) => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        result[key] = value;
      }
    });
    return result;
  } catch {
    return {};
  }
}

export const offlineChapters = reactive<Record<string, OfflineState>>(readSaved());
/** Bytes downloaded by the last completed click for each slot key. */
export const offlineSlotDownloadBytes = reactive<Record<string, number>>(
  readSlotDownloadBytes(),
);
export interface SlotByteProgress {
  done: number;
  total: number;
  /** Atomic units active in this download click (for overlapping parent slots). */
  units?: string[];
  /** Owning download operation id, so cancelled operations cannot clobber a retry. */
  id?: number;
}

/** Transient byte progress while a slot's download click is running. */
export const offlineSlotByteProgress = reactive<Record<string, SlotByteProgress>>({});

export function persistOfflineState() {
  try {
    const saved: Record<string, StoredOfflineState> = {};
    Object.entries(offlineChapters).forEach(([key, state]) => {
      if (state.status === 'saved') {
        // Full URL lists live in CacheStorage; localStorage stays tiny even
        // after downloading whole arcs/tabs.
        saved[key] = {
          total: state.total,
          ...(typeof state.bytes === 'number' ? { bytes: state.bytes } : {}),
        };
      }
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    localStorage.setItem(DOWNLOAD_BYTES_KEY, JSON.stringify(offlineSlotDownloadBytes));
  } catch {
    // Offline state is a convenience; cache contents remain usable.
  }
}
