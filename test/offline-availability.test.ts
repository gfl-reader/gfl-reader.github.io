import { describe, expect, test } from 'vitest';

import {
  chapterSavedOffline, collectionChapterSavedOffline, readingEntrySavedOffline,
  slotSavedOffline, storyKeySavedOffline,
} from '../src/story/offlineAvailability';
import { navigation } from '../src/story/navigation';
import { offlineChapters } from '../src/story/offlineState';
import {
  chapterSlotKey, collectionEntrySlotKey, entrySlotKey,
} from '../src/story/offlineSlots';

const savedState = { status: 'saved' as const, done: 1, total: 1 };

describe('offline availability checks', () => {
  test('legacy composite downloads still unlock reading entries', () => {
    const reading = navigation.readingOrder.find((entry) => (
      entry.chapters.length > 0
      && entry.keys.length > 0
      && navigation.readingEntryForChapter(entry.chapters[0]) === entry
    ));
    expect(reading).toBeDefined();
    if (!reading) return;
    const key = entrySlotKey(reading);
    offlineChapters[key] = savedState;
    try {
      expect(slotSavedOffline(key)).toBe(true);
      expect(readingEntrySavedOffline(reading)).toBe(true);
      expect(storyKeySavedOffline(reading.keys[0])).toBe(true);
    } finally {
      delete offlineChapters[key];
    }
  });

  test('collection chapters unlock by chapter or per-story saved units', () => {
    const section = 'anniversary';
    const chapter = navigation.chapters[section]?.find((item) => (
      navigation.entriesForChapter(item).length > 0
    ));
    expect(chapter).toBeDefined();
    if (!chapter) return;
    const entry = navigation.entriesForChapter(chapter)[0];
    const chapterKey = chapterSlotKey(section, chapter);
    offlineChapters[chapterKey] = savedState;
    try {
      expect(collectionChapterSavedOffline(section, chapter)).toBe(true);
      expect(chapterSavedOffline(section, chapter)).toBe(true);
    } finally {
      delete offlineChapters[chapterKey];
    }
    const entryKey = collectionEntrySlotKey(section, chapter, entry.key);
    offlineChapters[entryKey] = savedState;
    try {
      expect(collectionChapterSavedOffline(section, chapter)).toBe(true);
      expect(chapterSavedOffline(section, chapter)).toBe(true);
      expect(storyKeySavedOffline(entry.key)).toBe(true);
    } finally {
      delete offlineChapters[entryKey];
    }
  });
});
