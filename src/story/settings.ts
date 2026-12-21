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
  /** Typewriter/text reveal speed, 50% (slow) to 300% (fast); 100% is normal. */
  textSpeed: number;
  /** Base pause after a line finishes before Auto advances, in seconds. */
  autoDelay: number;
  /** Master BGM/SFX volume, 0..1. */
  volume: number;
  /** Language of the story text. */
  language: StoryLanguage;
}

export const settings = reactive<ViewerSettings>({
  textHeight: null,
  textWidth: null,
  textboxHidden: false,
  landscapeLock: false,
  textSpeed: 100,
  autoDelay: 0.8,
  volume: 0.5,
  language: 'en',
});

let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function save() {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    storage.set(STORAGE_KEY, { ...settings })
      .catch(() => { /* storage may be unavailable */ });
  }, 250);
}

watch(settings, () => {
  if (loaded) {
    save();
  }
}, { deep: true });

export async function loadSettings() {
  const cached = storage.getCached<Partial<ViewerSettings>>(STORAGE_KEY);
  if (cached) {
    Object.assign(settings, cached);
  }
  const stored = await storage.get<Partial<ViewerSettings>>(STORAGE_KEY);
  if (stored) {
    Object.assign(settings, stored);
  }
  if (settings.language !== 'en' && settings.language !== 'zh') {
    settings.language = 'en';
  }
  if (!(settings.textSpeed >= 50 && settings.textSpeed <= 500)) {
    settings.textSpeed = 100;
  }
  loaded = true;
}
