import { reactive } from 'vue';

/** Lightweight state shared between the home screen and the lazily loaded downloader. */
export type OfflineStatus = 'saving' | 'saved' | 'error';

export interface OfflineState {
  status: OfflineStatus;
  done: number;
  total: number;
  /** Exact cache keys populated for this download (used for clean removal). */
  urls?: string[];
}

export interface StoredOfflineState {
  total: number;
  urls?: string[];
}

export const STORAGE_KEY = 'gfstory:offline-chapters';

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
        ...(urls ? { urls } : {}),
      };
    });
    return result;
  } catch {
    return {};
  }
}

export const offlineChapters = reactive<Record<string, OfflineState>>(readSaved());
