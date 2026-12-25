import type { Chapter, ChapterType, Story } from '../types/assets';
import type { ResolvedReadingEntry } from './readingOrder';

/** "EP. 10.5 Singularity" -> "10.5" */
export function chapterNumberOf(name: string): string | undefined {
  const match = /^EP\.\s*(\d+(?:\.\d+)?)(?:\s|$)/i.exec(name);
  return match ? match[1] : undefined;
}

/** "EP. 10.5 Singularity" -> "Singularity" */
export function chapterShortTitle(name: string): string {
  const stripped = name.replace(/^EP\.\s*[\d.]+\s*/i, '').trim();
  return stripped === '' ? name : stripped;
}

/** "EP. 10.5 Singularity" -> "Chapter 10.5 Singularity" */
export function chapterDisplayName(name: string): string {
  const match = /^EP\.\s*(\d+(?:\.\d+)?)(?:\s+(.*))?$/i.exec(name.trim());
  if (!match) {
    return name;
  }
  const rest = (match[2] ?? '').trim();
  if (rest === '' || rest.toLowerCase() === `chapter ${match[1]}`.toLowerCase()) {
    return `Chapter ${match[1]}`;
  }
  return `Chapter ${match[1]} - ${rest}`;
}

/** "EP. 10.5 Singularity" -> "Chapter 10.5 - Singularity" */
export function chapterLabel(name: string): string {
  const number = chapterNumberOf(name);
  return number ? `Chapter ${number} - ${chapterShortTitle(name)}` : name;
}

// Node labels sit underneath the chapter heading in the reader, timeline and
// stage selector, so they must not repeat the chapter name. Most collisions
// leave a usable subtitle after the chapter phrase is removed. These are the
// exceptions where removal would leave nothing or a dangling character name.
const STORY_NODE_TITLE_ALIASES: Readonly<Record<string, string>> = {
  '-77-1-1.txt': 'Prologue',
  'battleavg/-suke-huanhu.txt': 'Voice Fragments',
  '-8-4-1.txt': 'Finale',
  'memoir/13_1.txt': 'Memoir 1',
  'memoir/13_2.txt': 'Memoir 2',
  'memoir/13_3.txt': 'Memoir 3',
  'memoir/13_4.txt': 'Memoir 4',
  'memoir/66_1.txt': 'A · Memoir 1',
  'memoir/66_2.txt': 'A · Memoir 2',
  'memoir/66_3.txt': 'A · Memoir 3',
  'memoir/66_4.txt': 'A · Memoir 4',
  'skin/2407.txt': '50 Days',
  'skin/3802.txt': 'Burning-Eyed',
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The label of a story node without its chapter name. This is a display title
 * only: catalog names stay intact for source audits and progress identity.
 */
export function storyNodeTitle(chapterName: string, story: Pick<Story, 'name' | 'files'>): string {
  const firstFile = story.files[0];
  const fileKey = typeof firstFile === 'string' ? firstFile : firstFile?.[0];
  if (fileKey && STORY_NODE_TITLE_ALIASES[fileKey]) {
    return STORY_NODE_TITLE_ALIASES[fileKey];
  }
  const chapterForms = [...new Set([
    chapterName.trim(),
    chapterShortTitle(chapterName),
    chapterDisplayName(chapterName),
  ])]
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);
  let title = story.name;
  chapterForms.forEach((form) => {
    const phrase = new RegExp(
      `(^|[^A-Za-z0-9])${escapeRegExp(form)}(?:['’]s)?(?![A-Za-z0-9])`,
      'gi',
    );
    title = title.replace(phrase, '$1 ');
  });
  title = title
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:|·–—-]+|[\s,;:|·–—-]+$/g, '');
  return /[A-Za-z0-9]/.test(title) ? title : 'Story';
}

/** Optional side entries, MOD stories and event backstories hang off the spine. */
export function readingEntryIsSideBranch(
  entry: Pick<ResolvedReadingEntry, 'chapterType' | 'title' | 'nightStage' | 'optional' | 'bonus'>,
): boolean {
  if (entry.nightStage || entry.optional || entry.bonus) {
    return true;
  }
  if (entry.chapterType === 'upgrading') {
    return true;
  }
  return entry.title === 'Maze Guess' || entry.title === 'Lost in Thoughts';
}

/**
 * True only for an actual Night Battle side chapter. `nightStage` also marks
 * other optional side entries (Audio Files) that share the blue branch look.
 */
export function readingEntryIsNightStage(
  entry: Pick<ResolvedReadingEntry, 'nightStage' | 'chapters'>,
): boolean {
  if (!entry.nightStage) {
    return false;
  }
  const chapter = entry.chapters[0];
  return !!chapter && /night stage$/i.test(chapter.name);
}

/** Deep Dive's optional Audio Files chapter shares the night-stage tier of
 * optional side content (blue branch card, skipped by the main next-chapter
 * chain) without being labelled "NIGHT". */
export function readingEntryIsAudioFiles(
  entry: Pick<ResolvedReadingEntry, 'nightStage' | 'chapters'>,
): boolean {
  if (!entry.nightStage) {
    return false;
  }
  const chapter = entry.chapters[0];
  return !!chapter && /audio files$/i.test(chapter.name);
}

export function readingEntryKicker(entry: ResolvedReadingEntry): string {
  if (readingEntryIsNightStage(entry)) {
    const chapter = entry.chapters[0];
    const number = chapter ? chapterNumberOf(chapter.name) : undefined;
    return number ? `Chapter ${number} NIGHT` : 'NIGHT';
  }
  if (readingEntryIsAudioFiles(entry)) {
    const chapter = entry.chapters[0];
    const number = chapter ? chapterNumberOf(chapter.name) : undefined;
    return number ? `Chapter ${number}` : 'Audio Files';
  }
  if (entry.chapterType === 'upgrading') {
    return 'Neural Upgrade';
  }
  if (readingEntryIsSideBranch(entry)) {
    return 'Minor Event - Backstory';
  }
  const chapter = entry.chapters[0];
  const number = chapter ? chapterNumberOf(chapter.name) : undefined;
  if (number) {
    return `Chapter ${number}`;
  }
  return entry.chapters.length === 0 ? 'Not available yet' : '';
}

export function readingEntryTitle(entry: ResolvedReadingEntry): string {
  if (readingEntryIsNightStage(entry) || readingEntryIsAudioFiles(entry)) {
    return entry.title;
  }
  if (entry.chapterType === 'upgrading') {
    const chapter = entry.chapters[0];
    // Use the same canonical "<gun name> MOD" label as the Neural Upgrade tab.
    return chapter ? `${chapter.name} MOD` : entry.title;
  }
  const chapter = entry.chapters[0];
  return chapter ? chapterShortTitle(chapter.name) : entry.title;
}

/** "Chapter 10.5 - Singularity" or "Neural Upgrade - ST AR-15 MOD" */
export function readingEntryLabel(entry: ResolvedReadingEntry): string {
  return `${readingEntryKicker(entry)} - ${readingEntryTitle(entry)}`;
}

/** Franchise/game pairing shown above each collaboration's title. */
const COLLAB_KICKERS: Record<string, string> = {
  'Operation Rabbit Hunt': 'BlazBlue & Guilty Gear x Girls\' Frontline',
  'Only Master': 'Houkai Gakuen 2 x Girls\' Frontline',
  'Glory Day': 'DJMAX RESPECT x Girls\' Frontline',
  Valhalla: 'VA-11 HALL-A x Girls\' Frontline',
  'Dream Theater': 'Gunslinger Girl x Girls\' Frontline',
  'Bounty Feast': 'The Division x Girls\' Frontline',
  'My Devil\'s Frontline': 'Dropkick on My Devil! x Girls\' Frontline',
  'The Glistening Bloom': 'Zombie Land Saga x Girls\' Frontline',
  'Through the Looking-Glass': 'Ghost in the Shell x Girls\' Frontline',
  'Lorenz Butterfly': 'Arena Breakout x Girls\' Frontline',
};

export function isNightStageChapter(chapter: Pick<Chapter, 'name'>): boolean {
  return /night stage$/i.test(chapter.name);
}

const NIGHT_CHAPTER_CARD_TITLES: Record<string, string> = {
  'EP. 1 Night Stage': 'Petite Courier',
  'EP. 8 Night Stage': 'Eagle and the Jackdaw',
};

export function chapterCardKicker(chapter: Chapter, type: ChapterType): string {
  if (type === 'colab') {
    return COLLAB_KICKERS[chapter.name] ?? 'Collaboration';
  }
  const number = chapterNumberOf(chapter.name);
  if (number) {
    if (isNightStageChapter(chapter)) {
      return `Chapter ${number} NIGHT`;
    }
    return `Chapter ${number}`;
  }
  if (type === 'upgrading') {
    return 'Neural Upgrade';
  }
  return '';
}

export function chapterCardTitle(chapter: Chapter, type: ChapterType): string {
  if (type === 'upgrading') {
    return `${chapter.name} MOD`;
  }
  if (isNightStageChapter(chapter)) {
    if (NIGHT_CHAPTER_CARD_TITLES[chapter.name]) {
      return NIGHT_CHAPTER_CARD_TITLES[chapter.name];
    }
    const first = chapter.stories[0]?.name ?? chapterShortTitle(chapter.name);
    return first.replace(/\s+(I|II|III|IV|V|VI|VII|VIII|IX|X)$/, '').trim();
  }
  return chapterShortTitle(chapter.name);
}
