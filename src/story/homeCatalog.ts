import type { Chapter, ChapterType } from '../types/assets';
import type { StorySection } from '../components/simulator/chapterLabels';
import skinCoverData from '../data/skin-covers.json';
import { navigation } from './navigation';
import { READING_ORDER_SAGAS } from './readingOrder';
import {
  chapterCardKicker, chapterCardTitle, readingEntryLabel,
} from './display';

export interface HomeTab {
  key: StorySection;
  label: string;
}

/** The home page's tabs, shared with the reader's story-selection drawer. */
export const HOME_TABS: readonly HomeTab[] = [
  { key: 'reading', label: 'Reading order' },
  { key: 'main', label: 'Main story' },
  { key: 'event', label: 'Minor events' },
  { key: 'colab', label: 'Collabs' },
  { key: 'upgrading', label: 'Neural upgrade' },
  { key: 'bonding', label: 'Griffin memories' },
  { key: 'anniversary3', label: '3rd anniversary' },
  { key: 'anniversary4', label: '4th anniversary' },
  { key: 'anniversary5', label: '5th anniversary' },
  { key: 'anniversary', label: '6th anniversary' },
  { key: 'help', label: 'Letters' },
  { key: 'skin', label: 'Skins' },
];

export function homeTabLabel(section: StorySection): string {
  return HOME_TABS.find((tab) => tab.key === section)?.label ?? section;
}

export interface HomeSkinCard {
  key: string;
  chapter: string;
  title: string;
  url: string;
  cover?: string;
}

interface SkinsData {
  chapter: string;
  title: string;
  url: string;
  cover?: string;
}

/** One card per skin story, in the same order as the home Skins tab. */
export const HOME_SKIN_CARDS: readonly HomeSkinCard[] = Object.entries(
  skinCoverData as Record<string, SkinsData>,
)
  .filter(([key]) => navigation.getEntry(key) !== undefined)
  .map(([key, info]) => ({ key, ...info }))
  .sort((left, right) => (
    left.chapter.localeCompare(right.chapter, 'en', { sensitivity: 'base', numeric: true })
    || left.title.localeCompare(right.title, 'en', { sensitivity: 'base', numeric: true })
  ));

/**
 * Chapter cards shown on a home library tab. Neural Upgrade is alphabetical,
 * every other tab keeps the generated catalog order; Skins are individual
 * story cards rather than character chapters.
 */
export function homeLibraryChapters(section: StorySection): Chapter[] {
  if (section === 'reading' || section === 'skin') {
    return [];
  }
  const list = navigation.chapters[section] ?? [];
  if (section !== 'upgrading') {
    return list;
  }
  return [...list].sort((left, right) => (
    left.name.localeCompare(right.name, 'en', { sensitivity: 'base', numeric: true })
  ));
}

/** "Chapter 1 NIGHT - Petite Courier", matching the card's kicker and title. */
export function homeChapterLabel(chapter: Chapter, section: ChapterType): string {
  const kicker = chapterCardKicker(chapter, section);
  const title = chapterCardTitle(chapter, section);
  return kicker ? `${kicker} - ${title}` : title;
}

/** "Colt Revolver - Wish Upon A Star", matching a Skin Stories card. */
export function homeSkinLabel(skin: Pick<HomeSkinCard, 'chapter' | 'title'>): string {
  return `${skin.chapter} - ${skin.title}`;
}

export interface HomeMenuNode {
  key: string;
  label: string;
  type?: 'group';
  disabled?: boolean;
  progressKeys?: string[];
  children?: HomeMenuNode[];
}

function readingOrderMenu(): HomeMenuNode {
  return {
    type: 'group',
    key: 'reading-order-group',
    label: homeTabLabel('reading'),
    children: READING_ORDER_SAGAS.map((saga, sagaIndex) => ({
      saga,
      sagaIndex,
      entries: navigation.readingOrder.filter((entry) => entry.saga === saga),
    })).filter((saga) => saga.entries.length > 0).map((saga) => ({
      key: `reading-saga|${saga.sagaIndex}`,
      label: saga.saga,
      progressKeys: [...new Set(saga.entries.flatMap((entry) => entry.keys))],
      children: saga.entries.map((entry) => ({
        key: `reading|${entry.index}`,
        label: readingEntryLabel(entry),
        progressKeys: entry.keys,
        disabled: entry.chapters.length === 0,
      })),
    })),
  };
}

function chapterMenu(section: ChapterType): HomeMenuNode {
  return {
    type: 'group',
    key: `home-section|${section}`,
    label: homeTabLabel(section),
    children: homeLibraryChapters(section).map((chapter, index) => ({
      key: `home-chapter|${section}|${index}`,
      label: homeChapterLabel(chapter, section),
      progressKeys: navigation.chapterKeys(chapter),
    })),
  };
}

function skinMenu(): HomeMenuNode {
  return {
    type: 'group',
    key: 'home-section|skin',
    label: homeTabLabel('skin'),
    children: HOME_SKIN_CARDS.map((skin) => ({
      key: skin.key,
      label: homeSkinLabel(skin),
      progressKeys: [skin.key],
    })),
  };
}

/** The drawer's tree for one home tab; `all` lists every home tab in order. */
export function homeMenu(section: StorySection | 'all'): HomeMenuNode[] {
  if (section === 'all') {
    return HOME_TABS.map((tab) => homeMenu(tab.key)[0]);
  }
  if (section === 'reading') {
    return [readingOrderMenu()];
  }
  if (section === 'skin') {
    return [skinMenu()];
  }
  return [chapterMenu(section)];
}
