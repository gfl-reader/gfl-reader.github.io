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

export function readingEntryKicker(entry: ResolvedReadingEntry): string {
  if (entry.chapterType === 'upgrading') {
    return 'Neural Upgrade';
  }
  if (entry.title === 'Maze Guess' || entry.title === 'Lost in Thoughts') {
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
  if (entry.chapterType === 'upgrading') {
    return entry.title;
  }
  const chapter = entry.chapters[0];
  return chapter ? chapterShortTitle(chapter.name) : entry.title;
}

/** "Chapter 10.5 - Singularity" or "Neural Upgrade - ST AR-15 MOD" */
export function readingEntryLabel(entry: ResolvedReadingEntry): string {
  return `${readingEntryKicker(entry)} - ${readingEntryTitle(entry)}`;
}

export function chapterCardKicker(chapter: Chapter, type: ChapterType): string {
  const number = chapterNumberOf(chapter.name);
  if (number) {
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
  return chapterShortTitle(chapter.name);
}
