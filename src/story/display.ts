import type { Chapter, ChapterType } from '../types/assets';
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

/** MOD keys, night stages and event backstories hang off the spine as side branches. */
export function readingEntryIsSideBranch(
  entry: Pick<ResolvedReadingEntry, 'chapterType' | 'title' | 'nightStage'>,
): boolean {
  if (entry.nightStage) {
    return true;
  }
  if (entry.chapterType === 'upgrading') {
    return true;
  }
  return entry.title === 'Maze Guess' || entry.title === 'Lost in Thoughts';
}

export function readingEntryKicker(entry: ResolvedReadingEntry): string {
  if (entry.nightStage) {
    const chapter = entry.chapters[0];
    const number = chapter ? chapterNumberOf(chapter.name) : undefined;
    return number ? `Chapter ${number} NIGHT` : 'NIGHT';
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
  if (entry.nightStage) {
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

function isNightChapter(chapter: Chapter): boolean {
  return /night stage/i.test(chapter.name);
}

export function chapterCardKicker(chapter: Chapter, type: ChapterType): string {
  if (type === 'colab') {
    return COLLAB_KICKERS[chapter.name] ?? 'Collaboration';
  }
  const number = chapterNumberOf(chapter.name);
  if (number) {
    if (isNightChapter(chapter)) {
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
  if (isNightChapter(chapter)) {
    const first = chapter.stories[0]?.name ?? chapterShortTitle(chapter.name);
    return first.replace(/\s+(I|II|III|IV|V|VI|VII|VIII|IX|X)$/, '').trim();
  }
  return chapterShortTitle(chapter.name);
}
