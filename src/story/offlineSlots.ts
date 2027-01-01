/**
 * Slot definitions shared by the home screen and the offline size generator.
 * A slot is one downloadable unit (a chapter, reading-order entry, arc, whole
 * tab, skin story or expanded collection story) with its chapters, story keys
 * and any card-only artwork.
 */
import type { Chapter, ChapterType } from '../types/assets';
import type { StorySection } from '../components/simulator/chapterLabels';
import { navigation, type StoryEntry } from './navigation';
import {
  HOME_SKIN_CARDS, HOME_TABS, homeLibraryChapters, type HomeSkinCard,
} from './homeCatalog';
import { READING_ORDER_SAGAS, type ResolvedReadingEntry } from './readingOrder';
import { collectionCoverForStory, collectionPortraitForStory } from './covers';

export const COLLECTION_TABS: readonly StorySection[] = [
  'anniversary', 'anniversary3', 'anniversary4', 'anniversary5', 'help',
];

export interface OfflineSlot {
  key: string;
  chapters: Chapter[];
  keys: string[];
  extraUrls: string[];
}

export function chapterSlotKey(section: StorySection, chapter: Chapter): string {
  return `${section}:${chapter.name}`;
}

export function entrySlotKey(entry: ResolvedReadingEntry): string {
  return `reading:${entry.index}`;
}

export function arcSlotKey(sagaName: string): string {
  return `reading-arc:${sagaName}`;
}

export function tabSlotKey(section: StorySection): string {
  return `tab:${section}`;
}

export function skinSlotKey(skin: HomeSkinCard): string {
  return `skin:${skin.key}`;
}

export function collectionEntrySlotKey(
  section: StorySection,
  chapter: Chapter,
  storyKey: string,
): string {
  return `${section}:${chapter.name}:story:${storyKey}`;
}

function mergeSlots(key: string, slots: readonly OfflineSlot[]): OfflineSlot {
  const chapters = new Map<string, Chapter>();
  const keys = new Set<string>();
  const extraUrls = new Set<string>();
  slots.forEach((slot) => {
    slot.chapters.forEach((chapter) => chapters.set(chapter.name, chapter));
    slot.keys.forEach((storyKey) => {
      if (storyKey !== '') {
        keys.add(storyKey);
      }
    });
    slot.extraUrls.forEach((url) => {
      if (url !== '') {
        extraUrls.add(url);
      }
    });
  });
  return {
    key,
    chapters: [...chapters.values()],
    keys: [...keys],
    extraUrls: [...extraUrls],
  };
}

export function entrySlot(entry: ResolvedReadingEntry): OfflineSlot {
  return {
    key: entrySlotKey(entry),
    chapters: [...entry.chapters],
    keys: [...entry.keys],
    extraUrls: [],
  };
}

export function skinSlot(skin: HomeSkinCard): OfflineSlot {
  const entry = navigation.getEntry(skin.key);
  const keys = navigation.storyPartEntries(skin.key).map((part) => part.key);
  return {
    key: skinSlotKey(skin),
    chapters: entry ? [entry.chapter] : [],
    keys: keys.length > 0 ? keys : [skin.key],
    extraUrls: [skin.cover ?? '', skin.url],
  };
}

export function collectionEntrySlot(
  section: StorySection,
  chapter: Chapter,
  entry: StoryEntry,
): OfflineSlot {
  return {
    key: collectionEntrySlotKey(section, chapter, entry.key),
    chapters: [chapter],
    keys: [entry.key],
    extraUrls: [
      collectionCoverForStory(entry.key) ?? '',
      collectionPortraitForStory(entry.key) ?? '',
    ],
  };
}

export function chapterSlot(section: StorySection, chapter: Chapter): OfflineSlot {
  const key = chapterSlotKey(section, chapter);
  if (COLLECTION_TABS.includes(section)) {
    const entries = navigation.entriesForChapter(chapter);
    if (entries.length > 0) {
      return mergeSlots(key, entries.map((entry) => collectionEntrySlot(section, chapter, entry)));
    }
  }
  return {
    key,
    chapters: [chapter],
    keys: navigation.chapterKeys(chapter),
    extraUrls: [],
  };
}

export function sagaEntries(sagaName: string): ResolvedReadingEntry[] {
  return navigation.readingOrder.filter((entry) => entry.saga === sagaName);
}

export function arcSlot(sagaName: string): OfflineSlot {
  return mergeSlots(arcSlotKey(sagaName), sagaEntries(sagaName).map(entrySlot));
}

export function tabSlot(section: StorySection): OfflineSlot {
  if (section === 'reading') {
    return mergeSlots(tabSlotKey(section), navigation.readingOrder.map(entrySlot));
  }
  if (section === 'skin') {
    return mergeSlots(tabSlotKey(section), HOME_SKIN_CARDS.map(skinSlot));
  }
  return mergeSlots(
    tabSlotKey(section),
    homeLibraryChapters(section).map((chapter) => chapterSlot(section, chapter)),
  );
}

function chaptersForSection(section: StorySection): Chapter[] {
  if (section === 'reading') {
    return [];
  }
  return navigation.chapters[section as ChapterType] ?? [];
}

const CHAPTER_SECTIONS = new Map<Chapter, StorySection>();
(Object.keys(navigation.chapters) as ChapterType[]).forEach((section) => {
  chaptersForSection(section as StorySection).forEach((chapter) => {
    CHAPTER_SECTIONS.set(chapter, section as StorySection);
  });
});

/** Atomic units are the smallest independently saved/removed downloads. */
export function chapterAtomicUnitKeys(
  section: StorySection,
  chapter: Chapter,
): string[] {
  if (COLLECTION_TABS.includes(section)) {
    const entries = navigation.entriesForChapter(chapter);
    if (entries.length > 0) {
      return entries.map((entry) => collectionEntrySlotKey(section, chapter, entry.key));
    }
  }
  return [chapterSlotKey(section, chapter)];
}

export function entryAtomicUnitKeys(entry: ResolvedReadingEntry): string[] {
  const units = new Set<string>();
  entry.chapters.forEach((chapter) => {
    const section = CHAPTER_SECTIONS.get(chapter);
    if (section) {
      chapterAtomicUnitKeys(section, chapter).forEach((unit) => units.add(unit));
    }
  });
  return [...units];
}

export function skinAtomicUnitKeys(skin: HomeSkinCard): string[] {
  return [skinSlotKey(skin)];
}

export function collectionEntryAtomicUnitKeys(
  section: StorySection,
  chapter: Chapter,
  storyKey: string,
): string[] {
  return [collectionEntrySlotKey(section, chapter, storyKey)];
}

export function arcAtomicUnitKeys(sagaName: string): string[] {
  const units = new Set<string>();
  sagaEntries(sagaName).forEach((entry) => {
    entryAtomicUnitKeys(entry).forEach((unit) => units.add(unit));
  });
  return [...units];
}

export function tabAtomicUnitKeys(section: StorySection): string[] {
  const units = new Set<string>();
  if (section === 'reading') {
    navigation.readingOrder.forEach((entry) => {
      entryAtomicUnitKeys(entry).forEach((unit) => units.add(unit));
    });
    return [...units];
  }
  if (section === 'skin') {
    HOME_SKIN_CARDS.forEach((skin) => {
      skinAtomicUnitKeys(skin).forEach((unit) => units.add(unit));
    });
    return [...units];
  }
  homeLibraryChapters(section).forEach((chapter) => {
    chapterAtomicUnitKeys(section, chapter).forEach((unit) => units.add(unit));
  });
  return [...units];
}

const atomicUnitsBySlotKey = new Map<string, string[]>();

/** Resolve any UI slot key (chapter, entry, arc, tab, skin, story) to units. */
export function atomicUnitsForKey(slotKey: string): string[] {
  const cached = atomicUnitsBySlotKey.get(slotKey);
  if (cached) {
    return cached;
  }
  let units: string[];
  if (slotKey.startsWith('tab:')) {
    units = tabAtomicUnitKeys(slotKey.slice('tab:'.length) as StorySection);
  } else if (slotKey.startsWith('reading-arc:')) {
    units = arcAtomicUnitKeys(slotKey.slice('reading-arc:'.length));
  } else if (slotKey.startsWith('reading:')) {
    const index = Number(slotKey.slice('reading:'.length));
    const entry = navigation.readingOrder[index];
    units = entry ? entryAtomicUnitKeys(entry) : [slotKey];
  } else if (slotKey.startsWith('skin:')) {
    units = [slotKey];
  } else if (slotKey.includes(':story:')) {
    units = [slotKey];
  } else {
    const colon = slotKey.indexOf(':');
    if (colon > 0) {
      const section = slotKey.slice(0, colon) as StorySection;
      const name = slotKey.slice(colon + 1);
      const chapter = chaptersForSection(section).find((item) => item.name === name);
      units = chapter ? chapterAtomicUnitKeys(section, chapter) : [slotKey];
    } else {
      units = [slotKey];
    }
  }
  atomicUnitsBySlotKey.set(slotKey, units);
  return units;
}

/** Every atomic download unit, for manifest generation. */
export function allAtomicUnits(): OfflineSlot[] {
  const units: OfflineSlot[] = [];
  HOME_TABS.forEach(({ key: section }) => {
    if (section === 'reading') {
      return;
    }
    if (section === 'skin') {
      HOME_SKIN_CARDS.forEach((skin) => units.push(skinSlot(skin)));
      return;
    }
    const chapters = homeLibraryChapters(section);
    if (COLLECTION_TABS.includes(section)) {
      chapters.forEach((chapter) => {
        const entries = navigation.entriesForChapter(chapter);
        if (entries.length === 0) {
          units.push(chapterSlot(section, chapter));
        } else {
          entries.forEach((entry) => {
            units.push(collectionEntrySlot(section, chapter, entry));
          });
        }
      });
      return;
    }
    chapters.forEach((chapter) => units.push(chapterSlot(section, chapter)));
  });
  return units;
}

/** Every home slot, in the order the home UI can expose them. */
export function allOfflineSlots(): OfflineSlot[] {
  const slots: OfflineSlot[] = [];
  HOME_TABS.forEach(({ key: section }) => {
    slots.push(tabSlot(section));
    if (section === 'reading') {
      navigation.readingOrder.forEach((entry) => slots.push(entrySlot(entry)));
      READING_ORDER_SAGAS.forEach((saga) => slots.push(arcSlot(saga)));
      return;
    }
    if (section === 'skin') {
      HOME_SKIN_CARDS.forEach((skin) => slots.push(skinSlot(skin)));
      return;
    }
    const chapters = homeLibraryChapters(section);
    chapters.forEach((chapter) => slots.push(chapterSlot(section, chapter)));
    if (COLLECTION_TABS.includes(section)) {
      chapters.forEach((chapter) => {
        navigation.entriesForChapter(chapter).forEach((entry) => {
          slots.push(collectionEntrySlot(section, chapter, entry));
        });
      });
    }
  });
  return slots;
}
