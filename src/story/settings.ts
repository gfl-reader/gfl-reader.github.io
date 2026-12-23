import { reactive, watch } from 'vue';

import { storage } from '../db/storage';

const STORAGE_KEY = 'viewer-settings';

export type StoryLanguage = 'en' | 'zh';

export interface ViewerSettings {
  /** Explicit text box height in pixels; null means the responsive default. */
  textHeight: number | null;
  /** Explicit dialog width in pixels; null means the responsive default. */
  textWidth: number | null;
  /** Force a landscape layout on phones, for browsers without orientation lock. */
  landscapeLock: boolean;
  /** Auto-zoom scenery backgrounds so baked padding bars are not shown. */
  zoomBackgrounds: boolean;
  /** Auto-zoom CG illustrations (stricter content-preservation by default). */
  zoomCgs: boolean;
  /** Minimum percentage of a CG kept visible when auto-zooming. */
  cgVisible: number;
  /** Typewriter/text reveal speed, 50% (slow) to 500% (fast); 100% is normal. */
  textSpeed: number;
  /** Base pause after a line finishes before Auto advances, in seconds. */
  autoDelay: number;
  /** Master BGM/SFX volume, 0..1. */
  volume: number;
  /** Dialogue text size multiplier, percentage of the base reading size. */
  textSize: number;
  /** Dialogue line-height multiplier. */
  lineSpacing: number;
  /** Installed font family used for dialogue; empty uses the default. */
  readingFont: string;
  /** Language of the story text. */
  language: StoryLanguage;
  /** Play native speaker-change panel transition. */
  animateTextbox: boolean;
  /** Play native portrait focus/mute tween. */
  animatePortraits: boolean;
  /** Disable all presentation animations for reduced-motion preferences. */
  reduceMotion: boolean;
  /** Multiplier for presentation animations; 100% is native timing. */
  animationSpeed: number;
}

export const DEFAULT_SETTINGS: Readonly<ViewerSettings> = Object.freeze({
  textHeight: null,
  textWidth: null,
  landscapeLock: false,
  zoomBackgrounds: true,
  zoomCgs: true,
  cgVisible: 80,
  textSpeed: 100,
  autoDelay: 0.8,
  volume: 0.5,
  textSize: 100,
  lineSpacing: 1.4,
  readingFont: '',
  language: 'en',
  animateTextbox: true,
  animatePortraits: true,
  reduceMotion: false,
  animationSpeed: 100,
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
    textHeight: optionalPixel(value.textHeight, DEFAULT_SETTINGS.textHeight, 24),
    textWidth: optionalPixel(value.textWidth, DEFAULT_SETTINGS.textWidth, 180),
    landscapeLock: typeof value.landscapeLock === 'boolean'
      ? value.landscapeLock : DEFAULT_SETTINGS.landscapeLock,
    zoomBackgrounds: typeof value.zoomBackgrounds === 'boolean'
      ? value.zoomBackgrounds : DEFAULT_SETTINGS.zoomBackgrounds,
    zoomCgs: typeof value.zoomCgs === 'boolean'
      ? value.zoomCgs : DEFAULT_SETTINGS.zoomCgs,
    cgVisible: finiteNumber(value.cgVisible, DEFAULT_SETTINGS.cgVisible, 50, 100),
    textSpeed: finiteNumber(value.textSpeed, DEFAULT_SETTINGS.textSpeed, 50, 500),
    autoDelay: finiteNumber(value.autoDelay, DEFAULT_SETTINGS.autoDelay, 0.2, 4),
    volume: finiteNumber(value.volume, DEFAULT_SETTINGS.volume, 0, 1),
    textSize: finiteNumber(value.textSize, DEFAULT_SETTINGS.textSize, 30, 180),
    lineSpacing: finiteNumber(value.lineSpacing, DEFAULT_SETTINGS.lineSpacing, 1, 2.2),
    readingFont: typeof value.readingFont === 'string'
      ? [...value.readingFont]
        .filter((character) => character.charCodeAt(0) >= 32)
        .join('')
        .replace(/["'\\<>]/g, '')
        .trim()
        .slice(0, 80)
      : DEFAULT_SETTINGS.readingFont,
    language: value.language === 'zh' ? 'zh' : 'en',
    animateTextbox: typeof value.animateTextbox === 'boolean'
      ? value.animateTextbox : DEFAULT_SETTINGS.animateTextbox,
    animatePortraits: typeof value.animatePortraits === 'boolean'
      ? value.animatePortraits : DEFAULT_SETTINGS.animatePortraits,
    reduceMotion: typeof value.reduceMotion === 'boolean'
      ? value.reduceMotion : DEFAULT_SETTINGS.reduceMotion,
    animationSpeed: finiteNumber(value.animationSpeed, DEFAULT_SETTINGS.animationSpeed, 25, 300),
  };
}

/** Applies accessibility and reading typography settings to the live page. */
export function applyAppearance() {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.style.setProperty('--reader-text-scale', String(settings.textSize / 100));
  root.style.setProperty('--reader-line-height', String(settings.lineSpacing));
  const speed = settings.animationSpeed > 0 ? 100 / settings.animationSpeed : 0;
  const motionEnabled = !settings.reduceMotion && speed > 0;
  root.style.setProperty(
    '--reader-animation-scale',
    String(motionEnabled ? speed : 0),
  );
  root.style.setProperty(
    '--reader-portrait-duration',
    motionEnabled && settings.animatePortraits ? `${266.667 * speed}ms` : '0ms',
  );
  root.style.setProperty(
    '--reader-portrait-focus-delay',
    motionEnabled && settings.animatePortraits ? `${233.333 * speed}ms` : '0ms',
  );
  root.style.setProperty(
    '--reader-portrait-move-duration',
    motionEnabled && settings.animatePortraits ? `${233.333 * speed}ms` : '0ms',
  );
  root.style.setProperty(
    '--reader-textbox-duration',
    motionEnabled && settings.animateTextbox ? `${333.333 * speed}ms` : '0ms',
  );
  root.style.setProperty(
    '--reader-font',
    settings.readingFont
      ? `"${settings.readingFont}", 'Noto Sans SC', sans-serif`
      : "'Noto Sans SC', sans-serif",
  );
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
  applyAppearance();
  if (applyingStored) {
    return;
  }
  revision += 1;
  if (loaded) {
    scheduleSave();
  }
}, { deep: true, flush: 'sync' });

applyAppearance();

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
