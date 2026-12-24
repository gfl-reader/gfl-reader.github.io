import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, normalizeSettings } from '../src/story/settings';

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
      volume: 0.85,
      textSize: 125,
      lineSpacing: 1.7,
      readingFont: 'Georgia',
      language: 'zh',
      animateTextbox: false,
      animatePortraits: false,
      ambientEffects: false,
      reduceMotion: true,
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
      volume: 0.85,
      textSize: 125,
      lineSpacing: 1.7,
      readingFont: 'Georgia',
      language: 'zh',
      animateTextbox: false,
      animatePortraits: false,
      ambientEffects: false,
      reduceMotion: true,
      animationSpeed: 175,
      enableGamepad: false,
    });
    expect('textboxHidden' in normalized).toBe(false);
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
      lineSpacing: 2.2,
      readingFont: 'Badfont',
    });
    expect(normalizeSettings({ textHeight: null, textWidth: null }))
      .toMatchObject({ textHeight: null, textWidth: null });
    expect(normalizeSettings({ volume: Number.NaN, textSpeed: Infinity }).volume)
      .toBe(DEFAULT_SETTINGS.volume);
    expect(normalizeSettings({ reduceMotion: 'yes' }).reduceMotion).toBe(false);
    expect(normalizeSettings({ reduceMotion: true }).reduceMotion).toBe(true);
    expect(normalizeSettings({ enableGamepad: 'yes' }).enableGamepad).toBe(true);
    expect(normalizeSettings({ enableGamepad: false }).enableGamepad).toBe(false);
    expect(normalizeSettings({ enableGamepad: true }).enableGamepad).toBe(true);
    expect(DEFAULT_SETTINGS.enableGamepad).toBe(true);
    expect(normalizeSettings({ textSize: 5 }).textSize).toBe(30);
    expect(normalizeSettings({ textHeight: 8 }).textHeight).toBe(24);
  });
});
