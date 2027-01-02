import { reactive, watch } from 'vue';

import { storage } from '../db/storage';
import {
  animationCssVariables,
  normalizeAnimationEffects,
  type AnimationEffectSettings,
} from './animationControls';

export {
  animationCssVariables,
  effectiveEffectDurationMs,
  effectiveTypewriterIntervalMs,
  NATIVE_ANIMATION_SPEED,
  resolveAnimationControls,
} from './animationControls';
export type {
  AnimationControlPreferences,
  AnimationEffectId,
  AnimationEffectOverride,
  AnimationEffectSettings,
  EffectiveAnimationControls,
  ResolvedEffectControl,
} from './animationControls';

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
  /** Holding Space/Enter (or gamepad A) repeats fast reading after a short delay. */
  holdToSkim: boolean;
  /** Master BGM/SFX/Video volume, 0..1. */
  volume: number;
  /** BGM bus volume multiplier, 0..1. */
  bgmVolume: number;
  /** SFX/SE bus volume multiplier, 0..1. */
  sfxVolume: number;
  /** Video bus volume multiplier, 0..1 (persisted legacy `pvVolume` key). */
  pvVolume: number;
  /** Dialogue text size multiplier, percentage of the base reading size. */
  textSize: number;
  /** Controls size multiplier (toolbox, timeline, G.F. System, spinner), percent. */
  controlSize: number;
  /** Textbox size multiplier (frame, speaker tab and header space), percent. */
  textboxSize: number;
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
  /** Draw procedural ambient/common_effect overlays when motion is allowed. */
  ambientEffects: boolean;
  /**
   * "Disable animations" master switch. While on it disables every
   * presentation animation layer and overrides animateTextbox/
   * animatePortraits/ambientEffects/animationEffects. Those finer preferences
   * stay persisted and take effect again when this master switch is off.
   */
  reduceMotion: boolean;
  /**
   * Sparse per-effect overrides (enabled). Absent entries inherit the
   * legacy coarse flags above for old settings/backups; master reduceMotion
   * still overrides every entry without erasing it.
   */
  animationEffects: AnimationEffectSettings;
  /** Poll standard-mapping gamepads for reader navigation. */
  enableGamepad: boolean;
  /** Ignore optional reader button shortcut keys (Space/Enter still advance). */
  disableKeyboardBinds: boolean;
  /** Pause active audio while the reader window/tab is out of focus. */
  pauseAudioOnBlur: boolean;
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
  holdToSkim: true,
  volume: 0.5,
  bgmVolume: 1,
  sfxVolume: 1,
  pvVolume: 1,
  textSize: 100,
  controlSize: 100,
  textboxSize: 100,
  lineSpacing: 1.4,
  readingFont: '',
  language: 'en',
  animateTextbox: true,
  animatePortraits: true,
  ambientEffects: true,
  reduceMotion: false,
  animationEffects: Object.freeze({}),
  enableGamepad: true,
  disableKeyboardBinds: false,
  pauseAudioOnBlur: true,
});

/** The reactive store owns a fresh nested map so defaults stay immutable. */
export const settings = reactive<ViewerSettings>({
  ...DEFAULT_SETTINGS,
  animationEffects: {},
});

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

/** Effective BGM volume = master × BGM bus. */
export function effectiveBgmVolume(source: Pick<ViewerSettings, 'volume' | 'bgmVolume'> = settings): number {
  return clampUnit(source.volume) * clampUnit(source.bgmVolume);
}

/** Effective SFX/SE volume = master × SFX bus. */
export function effectiveSfxVolume(source: Pick<ViewerSettings, 'volume' | 'sfxVolume'> = settings): number {
  return clampUnit(source.volume) * clampUnit(source.sfxVolume);
}

/** Effective video volume = master × Video bus. */
export function effectivePvVolume(source: Pick<ViewerSettings, 'volume' | 'pvVolume'> = settings): number {
  return clampUnit(source.volume) * clampUnit(source.pvVolume);
}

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
  // Old backups had one "UI size" slider; seed both split sliders from it.
  const legacyUiSize = finiteNumber(value.uiSize, DEFAULT_SETTINGS.controlSize, 50, 150);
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
    holdToSkim: typeof value.holdToSkim === 'boolean'
      ? value.holdToSkim : DEFAULT_SETTINGS.holdToSkim,
    volume: finiteNumber(value.volume, DEFAULT_SETTINGS.volume, 0, 1),
    bgmVolume: finiteNumber(value.bgmVolume, DEFAULT_SETTINGS.bgmVolume, 0, 1),
    sfxVolume: finiteNumber(value.sfxVolume, DEFAULT_SETTINGS.sfxVolume, 0, 1),
    pvVolume: finiteNumber(value.pvVolume, DEFAULT_SETTINGS.pvVolume, 0, 1),
    textSize: finiteNumber(value.textSize, DEFAULT_SETTINGS.textSize, 60, 180),
    controlSize: finiteNumber(value.controlSize, legacyUiSize, 50, 150),
    textboxSize: finiteNumber(value.textboxSize, legacyUiSize, 50, 150),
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
    ambientEffects: typeof value.ambientEffects === 'boolean'
      ? value.ambientEffects : DEFAULT_SETTINGS.ambientEffects,
    reduceMotion: typeof value.reduceMotion === 'boolean'
      ? value.reduceMotion : DEFAULT_SETTINGS.reduceMotion,
    animationEffects: normalizeAnimationEffects(value.animationEffects),
    enableGamepad: typeof value.enableGamepad === 'boolean'
      ? value.enableGamepad : DEFAULT_SETTINGS.enableGamepad,
    disableKeyboardBinds: typeof value.disableKeyboardBinds === 'boolean'
      ? value.disableKeyboardBinds : DEFAULT_SETTINGS.disableKeyboardBinds,
    pauseAudioOnBlur: typeof value.pauseAudioOnBlur === 'boolean'
      ? value.pauseAudioOnBlur : DEFAULT_SETTINGS.pauseAudioOnBlur,
  };
}

export interface MotionPreferences {
  reduceMotion: boolean;
  /** Legacy-only speed input; new settings do not persist or expose it. */
  animationSpeed?: number;
  animateTextbox: boolean;
  animatePortraits: boolean;
  ambientEffects: boolean;
}

/** Motion capabilities after the master reduced-motion switch is applied. */
export interface EffectiveMotion {
  /** Master result: false whenever reduceMotion is on or speed is non-positive. */
  enabled: boolean;
  /** Effective animation percentage; 0 while master motion is disabled. */
  animationSpeed: number;
  /** Effective per-effect capabilities; never true while master motion is off. */
  textbox: boolean;
  portraits: boolean;
  ambient: boolean;
}

/**
 * Single source of truth for tied motion controls. reduceMotion is the master
 * off switch: it overrides every per-effect preference without erasing the
 * stored values, so turning it off restores the reader's earlier choices.
 */
export function resolveMotion(prefs: MotionPreferences): EffectiveMotion {
  const requestedSpeed = prefs.animationSpeed === undefined ? 100 : prefs.animationSpeed;
  const speed = Number.isFinite(requestedSpeed) && requestedSpeed > 0
    ? requestedSpeed : 0;
  const enabled = !prefs.reduceMotion && speed > 0;
  return {
    enabled,
    animationSpeed: enabled ? speed : 0,
    textbox: enabled && prefs.animateTextbox,
    portraits: enabled && prefs.animatePortraits,
    ambient: enabled && prefs.ambientEffects,
  };
}

/** Applies accessibility and reading typography settings to the live page. */
/** Proprietary reading fonts get exactly one self-hosted free fallback. */
const FREE_READING_FALLBACKS: Record<string, string> = {
  Bahnschrift: 'Barlow',
  'Arial Narrow': 'Liberation Sans Narrow',
  'Avenir Next Condensed': 'Nunito Sans Condensed',
  'Times New Roman': 'Tinos',
  Times: 'Tinos',
  Georgia: 'Gelasio',
  'Helvetica Neue': 'TeX Gyre Heros',
  'Helvetica Neue Condensed': 'TeX Gyre Heros Condensed',
};

export function fontStackForReadingFont(name: string): string {
  const fallback = FREE_READING_FALLBACKS[name];
  return fallback
    ? `"${name}", '${fallback}', sans-serif`
    : `"${name}", 'Noto Sans SC', sans-serif`;
}

export function applyAppearance() {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.style.setProperty('--reader-text-scale', String(settings.textSize / 100));
  root.style.setProperty('--reader-ui-scale', String(settings.textboxSize / 100));
  root.style.setProperty('--reader-textbox-scale', String(settings.textboxSize / 100));
  root.style.setProperty('--reader-line-height', String(settings.lineSpacing));
  const variables = animationCssVariables(settings);
  (Object.keys(variables) as (keyof typeof variables)[]).forEach((name) => {
    root.style.setProperty(name, variables[name]);
  });
  root.style.setProperty(
    '--reader-font',
    settings.readingFont
      ? fontStackForReadingFont(settings.readingFont)
      : "'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif",
  );
}

function writeNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  storage.set(STORAGE_KEY, {
    ...settings,
    // Strip Vue reactivity proxies so IndexedDB's structured clone accepts
    // the nested per-effect map (the localStorage mirror is JSON-based).
    animationEffects: normalizeAnimationEffects(settings.animationEffects),
  }).catch(() => {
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
