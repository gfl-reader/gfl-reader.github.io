/**
 * Shared offline-availability checks for homepage cards, menus and resume/next
 * navigation. Accepts both atomic-unit downloads and legacy composite records
 * stored directly under a slot key.
 */
import type { Chapter } from '../types/assets';
import type { StorySection } from '../components/simulator/chapterLabels';
import { navigation } from './navigation';
import { offlineChapters } from './offlineState';
import { slotOfflineStatus } from './offlineStatus';
import {
  COLLECTION_TABS, chapterSlotKey, collectionEntrySlotKey, entrySlotKey,
} from './offlineSlots';
import type { ResolvedReadingEntry } from './readingOrder';

export function slotSavedOffline(slotKey: string): boolean {
  if (slotOfflineStatus(slotKey) === 'saved') {
    return true;
  }
  return offlineChapters[slotKey]?.status === 'saved';
}

export function readingEntrySavedOffline(entry: ResolvedReadingEntry): boolean {
  return slotSavedOffline(entrySlotKey(entry));
}

export function collectionChapterSavedOffline(
  section: StorySection,
  chapter: Chapter,
): boolean {
  if (slotSavedOffline(chapterSlotKey(section, chapter))) {
    return true;
  }
  const entries = navigation.entriesForChapter(chapter);
  if (entries.length === 0) {
    return false;
  }
  return entries.some((entry) => (
    slotSavedOffline(collectionEntrySlotKey(section, chapter, entry.key))
  ));
}

export function chapterSavedOffline(section: StorySection, chapter: Chapter): boolean {
  if (COLLECTION_TABS.includes(section)) {
    return collectionChapterSavedOffline(section, chapter);
  }
  return slotSavedOffline(chapterSlotKey(section, chapter));
}

/** Whether one story key is available from a downloaded offline slot. */
export function storyKeySavedOffline(key: string): boolean {
  const entry = navigation.getEntry(key);
  if (!entry) {
    return slotSavedOffline(key);
  }
  const section = entry.chapterType as StorySection;
  if (section === 'skin') {
    return slotSavedOffline(`skin:${entry.key}`) || slotSavedOffline(`skin:${key}`);
  }
  if (COLLECTION_TABS.includes(section)) {
    return slotSavedOffline(collectionEntrySlotKey(section, entry.chapter, entry.key))
      || slotSavedOffline(collectionEntrySlotKey(section, entry.chapter, key))
      || slotSavedOffline(chapterSlotKey(section, entry.chapter));
  }
  const slots = [chapterSlotKey(section, entry.chapter)];
  const reading = navigation.readingEntryForChapter(entry.chapter);
  if (reading) {
    slots.push(entrySlotKey(reading));
  }
  return slots.some((slotKey) => slotSavedOffline(slotKey));
}
