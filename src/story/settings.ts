import { reactive, watch } from 'vue';

import { storage } from '../db/storage';

const STORAGE_KEY = 'viewer-settings';

export type StoryLanguage = 'en' | 'zh';

export interface ViewerSettings {
  /** Explicit text box height in pixels; null means the responsive default. */
  textHeight: number | null;
  /** Explicit dialog width in pixels; null means the responsive default. */
  textWidth: number | null;
  textboxHidden: boolean;
  /** Force a landscape layout on phones, for browsers without orientation lock. */
  landscapeLock: boolean;
  /** Typewriter/text reveal speed, 50% (slow) to 500% (fast); 100% is normal. */
  textSpeed: number;
  /** Base pause after a line finishes before Auto advances, in seconds. */
  autoDelay: number;
  /** Master BGM/SFX volume, 0..1. */
  volume: number;
  /** Language of the story text. */
  language: StoryLanguage;
}

export const DEFAULT_SETTINGS: Readonly<ViewerSettings> = Object.freeze({
  textHeight: null,
  textWidth: null,
  textboxHidden: false,
  landscapeLock: false,
  textSpeed: 100,
  autoDelay: 0.8,
  volume: 0.5,
  language: 'en',
});

export const settings = reactive<ViewerSettings>({ ...DEFAULT_SETTINGS });

let loaded = false;
let applyingStored = false;
let loadPromise: Promise<void> | undefined;
let revision = 0;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function finiteNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function optionalPixel(value: unknown, fallback: number | null, min: number): number | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.round(value));
}

/**
 * Validates settings read from disk or a backup file. Unknown keys are
 * dropped and invalid values fall back to defaults instead of poisoning the
 * reactive reader state.
 */
export function normalizeSettings(raw: unknown): ViewerSettings {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  return {
    textHeight: optionalPixel(value.textHeight, DEFAULT_SETTINGS.textHeight, 72),
    textWidth: optionalPixel(value.textWidth, DEFAULT_SETTINGS.textWidth, 280),
    textboxHidden: typeof value.textboxHidden === 'boolean'
      ? value.textboxHidden : DEFAULT_SETTINGS.textboxHidden,
    landscapeLock: typeof value.landscapeLock === 'boolean'
      ? value.landscapeLock : DEFAULT_SETTINGS.landscapeLock,
    textSpeed: finiteNumber(value.textSpeed, DEFAULT_SETTINGS.textSpeed, 50, 500),
    autoDelay: finiteNumber(value.autoDelay, DEFAULT_SETTINGS.autoDelay, 0.2, 4),
    volume: finiteNumber(value.volume, DEFAULT_SETTINGS.volume, 0, 1),
    language: value.language === 'zh' ? 'zh' : 'en',
  };
}

function writeNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  storage.set(STORAGE_KEY, { ...settings }).catch(() => {
    // Storage may be unavailable (private mode/quota); the in-memory state still works.
  });
}

/** Applies a complete, validated settings object (used by backup import). */
export function applyImportedSettings(raw: unknown) {
  if (!raw || typeof raw !== 'object') {
    return;
  }
  applyingStored = true;
  try {
    Object.assign(settings, normalizeSettings(raw));
  } finally {
    applyingStored = false;
  }
  revision += 1;
  if (loaded) {
    writeNow();
  }
}

function scheduleSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(writeNow, 250);
}

/** Writes a pending debounced change immediately (page hide, visibility change). */
export function flushSettings() {
  if (saveTimer) {
    writeNow();
  }
}

watch(settings, () => {
  if (applyingStored) {
    return;
  }
  revision += 1;
  if (loaded) {
    scheduleSave();
  }
}, { deep: true, flush: 'sync' });

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSettings);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushSettings();
    }
  });
}

export function loadSettings(): Promise<void> {
  if (loadPromise) {
    return loadPromise;
  }
  loadPromise = (async () => {
    const cached = storage.getCached<unknown>(STORAGE_KEY);
    if (cached) {
      applyingStored = true;
      try {
        Object.assign(settings, normalizeSettings(cached));
      } finally {
        applyingStored = false;
      }
    }
    loaded = true;
    const startRevision = revision;
    const stored = await storage.get<unknown>(STORAGE_KEY);
    if (stored && revision === startRevision) {
      applyingStored = true;
      try {
        Object.assign(settings, normalizeSettings(stored));
      } finally {
        applyingStored = false;
      }
    }
  })();
  return loadPromise;
}
