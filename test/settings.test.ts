import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SETTINGS, effectiveBgmVolume, effectivePvVolume, effectiveSfxVolume,
  normalizeSettings,
} from '../src/story/settings';

describe('reader settings normalization', () => {
  it('returns complete defaults for missing or non-object input', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('broken')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values and drops unknown keys', () => {
    const normalized = normalizeSettings({
      textHeight: 170,
      textWidth: 1016,
      // Legacy persisted field: hiding the box is transient UI state now.
      textboxHidden: true,
      landscapeLock: true,
      zoomBackgrounds: true,
      zoomCgs: true,
      cgVisible: 85,
      textSpeed: 180,
      autoDelay: 2.3,
      holdToSkim: false,
      volume: 0.85,
      bgmVolume: 0.4,
      sfxVolume: 0.7,
      pvVolume: 0.9,
      textSize: 125,
      uiSize: 80,
      controlSize: 130,
      textboxSize: 65,
      lineSpacing: 1.7,
      readingFont: 'Georgia',
      language: 'zh',
      animateTextbox: false,
      animatePortraits: false,
      ambientEffects: false,
      reduceMotion: true,
      // Removed speed config from older backups is dropped, not persisted.
      animationSpeed: 175,
      enableGamepad: false,
      injected: 'ignored',
    });
    expect(normalized).toEqual({
      textHeight: 170,
      textWidth: 1016,
      landscapeLock: true,
      zoomBackgrounds: true,
      zoomCgs: true,
      cgVisible: 85,
      textSpeed: 180,
      autoDelay: 2.3,
      holdToSkim: false,
      volume: 0.85,
      bgmVolume: 0.4,
      sfxVolume: 0.7,
      pvVolume: 0.9,
      textSize: 125,
      controlSize: 130,
      textboxSize: 65,
      lineSpacing: 1.7,
      readingFont: 'Georgia',
      language: 'zh',
      animateTextbox: false,
      animatePortraits: false,
      ambientEffects: false,
      reduceMotion: true,
      animationEffects: {},
      enableGamepad: false,
      disableKeyboardBinds: false,
      pauseAudioOnBlur: true,
    });
    expect('textboxHidden' in normalized).toBe(false);
    expect('animationSpeed' in normalized).toBe(false);
  });

  it('clamps numeric ranges and rejects wrong types', () => {
    expect(normalizeSettings({
      textHeight: 12,
      textWidth: 10,
      textSpeed: 9999,
      autoDelay: -5,
      volume: 4,
      textboxHidden: 'yes',
      landscapeLock: 1,
      language: 'fr',
      textSize: 500,
      uiSize: 1000,
      lineSpacing: 9,
      readingFont: 'Bad"font<>',
    })).toEqual({
      ...DEFAULT_SETTINGS,
      textHeight: 24,
      textWidth: 180,
      textSpeed: 500,
      autoDelay: 0.2,
      volume: 1,
      textSize: 180,
      controlSize: 150,
      textboxSize: 150,
      lineSpacing: 2.2,
      readingFont: 'Badfont',
    });
    expect(normalizeSettings({ textHeight: null, textWidth: null }))
      .toMatchObject({ textHeight: null, textWidth: null });
    expect(normalizeSettings({ volume: Number.NaN, textSpeed: Infinity }).volume)
      .toBe(DEFAULT_SETTINGS.volume);
    expect(normalizeSettings({ bgmVolume: 4, sfxVolume: -1, pvVolume: 'loud' }))
      .toMatchObject({ bgmVolume: 1, sfxVolume: 0, pvVolume: DEFAULT_SETTINGS.pvVolume });
    expect(normalizeSettings({ reduceMotion: 'yes' }).reduceMotion).toBe(false);
    expect(normalizeSettings({ reduceMotion: true }).reduceMotion).toBe(true);
    expect(normalizeSettings({ enableGamepad: 'yes' }).enableGamepad).toBe(true);
    expect(normalizeSettings({ enableGamepad: false }).enableGamepad).toBe(false);
    expect(normalizeSettings({ enableGamepad: true }).enableGamepad).toBe(true);
    expect(DEFAULT_SETTINGS.enableGamepad).toBe(true);
    expect(DEFAULT_SETTINGS.disableKeyboardBinds).toBe(false);
    expect(normalizeSettings({ disableKeyboardBinds: 'yes' }).disableKeyboardBinds).toBe(false);
    expect(normalizeSettings({ disableKeyboardBinds: true }).disableKeyboardBinds).toBe(true);
    expect(DEFAULT_SETTINGS.pauseAudioOnBlur).toBe(true);
    expect(normalizeSettings({ pauseAudioOnBlur: false }).pauseAudioOnBlur).toBe(false);
    expect(normalizeSettings({ pauseAudioOnBlur: 'yes' }).pauseAudioOnBlur).toBe(true);
    expect(DEFAULT_SETTINGS.holdToSkim).toBe(true);
    expect(normalizeSettings({ holdToSkim: 'yes' }).holdToSkim).toBe(true);
    expect(normalizeSettings({ holdToSkim: false }).holdToSkim).toBe(false);
    expect(normalizeSettings({ textSize: 5 }).textSize).toBe(60);
    expect(normalizeSettings({ textSize: 30 }).textSize).toBe(60);
    expect(DEFAULT_SETTINGS.controlSize).toBe(100);
    expect(DEFAULT_SETTINGS.textboxSize).toBe(100);
    expect(normalizeSettings({ controlSize: 10 }).controlSize).toBe(50);
    expect(normalizeSettings({ textboxSize: 999 }).textboxSize).toBe(150);
    expect(normalizeSettings({ uiSize: 1 }))
      .toMatchObject({ controlSize: 50, textboxSize: 50 });
    expect(normalizeSettings({ uiSize: 'big' }))
      .toMatchObject({ controlSize: 100, textboxSize: 100 });
    expect(normalizeSettings({ textHeight: 8 }).textHeight).toBe(24);
  });

  it('multiplies master and category buses for BGM, SFX and PV', () => {
    expect(effectiveBgmVolume({ volume: 0.5, bgmVolume: 0.4 })).toBeCloseTo(0.2);
    expect(effectiveSfxVolume({ volume: 0.5, sfxVolume: 0.7 })).toBeCloseTo(0.35);
    expect(effectivePvVolume({ volume: 0.5, pvVolume: 1 })).toBeCloseTo(0.5);
    expect(effectiveSfxVolume({ volume: 0, sfxVolume: 1 })).toBe(0);
  });

  it('normalizes sparse per-effect animation overrides', () => {
    expect(DEFAULT_SETTINGS.animationEffects).toEqual({});
    expect(normalizeSettings({
      animationEffects: {
        textbox: { enabled: false, speed: 50, injected: 'ignored' },
        'camera-shake': { speed: 9999 },
        credits: { enabled: 'yes', speed: Number.NaN },
        video: { enabled: false },
        unknown: { enabled: false },
      },
    }).animationEffects).toEqual({
      textbox: { enabled: false },
    });
    // Legacy settings/backups without per-effect data normalize to an empty map.
    expect(normalizeSettings({
      reduceMotion: false,
      animationSpeed: 100,
      animateTextbox: false,
      animatePortraits: true,
      ambientEffects: false,
    }).animationEffects).toEqual({});
  });
});
