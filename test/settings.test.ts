import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, normalizeSettings } from '../src/story/settings';

describe('reader settings normalization', () => {
  it('returns complete defaults for missing or non-object input', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('broken')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values and drops unknown keys', () => {
    expect(normalizeSettings({
      textHeight: 170,
      textWidth: 1016,
      textboxHidden: true,
      landscapeLock: true,
      textSpeed: 180,
      autoDelay: 2.3,
      volume: 0.85,
      textSize: 125,
      uiScale: 115,
      lineSpacing: 1.7,
      readingFont: 'Georgia',
      language: 'zh',
      injected: 'ignored',
    })).toEqual({
      textHeight: 170,
      textWidth: 1016,
      textboxHidden: true,
      landscapeLock: true,
      textSpeed: 180,
      autoDelay: 2.3,
      volume: 0.85,
      textSize: 125,
      uiScale: 115,
      lineSpacing: 1.7,
      readingFont: 'Georgia',
      language: 'zh',
    });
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
      uiScale: 10,
      lineSpacing: 9,
      readingFont: 'Bad"font<>',
    })).toEqual({
      ...DEFAULT_SETTINGS,
      textHeight: 72,
      textWidth: 280,
      textSpeed: 500,
      autoDelay: 0.2,
      volume: 1,
      textSize: 180,
      uiScale: 80,
      lineSpacing: 2.2,
      readingFont: 'Badfont',
    });
    expect(normalizeSettings({ textHeight: null, textWidth: null }))
      .toMatchObject({ textHeight: null, textWidth: null });
    expect(normalizeSettings({ volume: Number.NaN, textSpeed: Infinity }).volume)
      .toBe(DEFAULT_SETTINGS.volume);
  });
});
