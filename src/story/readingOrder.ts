import type { Chapter, ChapterType, GfChaptersInfo } from '../types/assets';

/**
 * The recommended reading order, curated by the project owner. Each entry is
 * matched against the generated chapter index at runtime; unmatched entries
 * (for content that is not unpacked yet) are still shown, just without links.
 */
export interface ReadingOrderEntry {
  /** Display title. */
  title: string;
  /** Saga heading this entry belongs to. */
  saga: string;
  /** Extra text shown after the title, e.g. the stage number. */
  note?: string;
  /** Campaign number, matched against the "EP. <n> ..." chapter name. */
  chapterNumber?: number;
  /** Names to look for when there is no campaign number. */
  chapterNames?: string[];
  /** Restrict the search to one chapter category. */
  chapterType?: ChapterType;
  /**
   * Whether this entry belongs to the Sangvis Ferri manga bundle used by
   * "I read the manga" (default true; set false for side campaigns that the
   * official manga does not cover).
   */
  mangaBundle?: boolean;
  /** Night Battle ("Midnight") side chapter - main story, optional, shown blue. */
  nightStage?: boolean;
}

type OrderEntry = Omit<ReadingOrderEntry, 'saga'>;

export const READING_ORDER_TITLE = 'GFL1 Reader';

export const READING_ORDER_SAGAS = [
  'Sangvis Ferri Arc',
  'KCCO Arc',
  'Berlin Arc',
  'Frankfurt Arc',
] as const;

function main(title: string, chapter: number, note?: string): OrderEntry {
  return { title, chapterNumber: chapter, note };
}

/** Night Battle ("Midnight") side chapter placed right after its parent chapter. */
function night(title: string, chapter: number): OrderEntry {
  return {
    title,
    chapterNumber: chapter,
    note: 'Night Stage',
    nightStage: true,
    mangaBundle: false,
  };
}

function mod(title: string, ...names: string[]): OrderEntry {
  return { title, chapterType: 'upgrading', chapterNames: names };
}

const BEGINNING: OrderEntry[] = [
  { title: 'Opening', chapterNames: ['Prologue'] },
  main('Chapter 0', 0),
  main('Chapter 1', 1),
  main('Chapter 2', 2),
  main('Chapter 3', 3),
  night('Anonymous Rescue', 3),
  main('Chapter 4', 4),
  night('One-Week Teammates', 4),
  main('Chapter 5', 5),
  main('Operation Cube', 5.5, '5.5'),
  main('Chapter 6', 6),
  main('Chapter 7', 7),
  { ...main('Arctic Warfare', 7.5, '7.5'), mangaBundle: false },
  { ...main('Operation Cube+', 7.75, '7.75'), mangaBundle: false },
  main('Chapter 8', 8),
  main('Deep Dive', 8.5, '8.5'),
  { title: 'Audio Files', chapterNames: ['EP. 8.5 Audio Files'], mangaBundle: false, nightStage: true },
  main('Chapter 9', 9),
  main('Chapter 10', 10),
  night('The Battlefield without Her', 10),
  mod('ST AR-15 MOD', 'ST AR-15'),
  main('Singularity', 10.5, '10.5'),
];

const SINGULARITY: OrderEntry[] = [
  mod('M4A1 MOD', 'M4A1'),
  main('Continuum Turbulence', 10.75, '10.75'),
  mod('UMP45 MOD', 'UMP45'),
  mod('M4 SOPMOD II MOD', 'M4 SOPMOD II', 'SOPMOD II'),
  main('Chapter 11', 11),
  main('Isomer', 11.5, '11.5'),
  mod('UMP9 MOD', 'UMP9'),
  mod('HK416 MOD', '416', 'HK416'),
  main('Shattered Connexion', 11.75, '11.75'),
  main('Chapter 12', 12),
  main('Polarized Light', 12.5, '12.5'),
  mod('M950A MOD', 'M950A'),
  mod('M500 MOD', 'M500'),
  main('Chapter 13', 13),
  mod('RO635 MOD', 'RO635'),
];

const LATER: OrderEntry[] = [
  main('Dual Randomness', 13.25, '13.25'),
  mod('G11 MOD', 'Gr G11', 'G11'),
  main('Mirror Stage', 13.5, '13.5'),
  main('Poincaré Recurrence', 13.75, '13.75'),
  mod('AN-94 MOD', 'AN-94'),
  mod('AK-15 MOD', 'AK-15'),
  main('Fixed Point', 13.8, '13.8'),
  main('Longitudinal Strain', 13.9, '13.9'),
  main('Eclipses & Saros', 13.95, '13.95'),
  { title: 'Maze Guess', chapterNames: ['Maze Guess'], chapterType: 'event' },
  main('Slow Shock', 14, '14'),
  { title: 'Lost in Thoughts', chapterNames: ['Lost in Thoughts'], chapterType: 'event' },
];

const FRANKFURT: OrderEntry[] = [
  main('The Summer Garden of Forking Paths', 15.1, '15.1'),
  main('Cartesian Theater', 15.2, '15.2'),
  main('Zero Charge', 15.3, '15.3'),
  mod('AK-12 MOD', 'AK-12'),
  main('Angular Gyrus', 15.4, '15.4'),
  main('Isolation Forest', 15.5, '15.5'),
  main('Convolutional Kernel', 15.6, '15.6'),
  main('Roche Limit', 15.7, '15.7'),
  main('Virtual Pair', 15.8, '15.8'),
  main('Quantum Fluctuation', 15.9, '15.9'),
];

function withSaga(entries: OrderEntry[], saga: string): ReadingOrderEntry[] {
  return entries.map((entry) => ({ ...entry, saga }));
}

export const READING_ORDER: ReadingOrderEntry[] = [
  ...withSaga(BEGINNING, READING_ORDER_SAGAS[0]),
  ...withSaga(SINGULARITY, READING_ORDER_SAGAS[1]),
  ...withSaga(LATER, READING_ORDER_SAGAS[2]),
  ...withSaga(FRANKFURT, READING_ORDER_SAGAS[3]),
];

/**
 * File keys covered by the official Sangvis Ferri manga bundle. Side
 * campaigns explicitly opted out (Arctic Warfare, Operation Cube+ / Blindfold
 * Theorem) and Neural Upgrade stories are not part of the manga read action.
 */
export function mangaBundleKeys(entries: readonly ResolvedReadingEntry[]): string[] {
  return entries
    .filter((entry) => entry.saga === READING_ORDER_SAGAS[0]
      && entry.chapterType !== 'upgrading'
      && entry.mangaBundle !== false)
    .flatMap((entry) => entry.keys);
}

export function normalizeName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim();
}

function parseChapterNumber(name: string): number | undefined {
  const match = /^EP\.\s*(\d+(?:\.\d+)?)\s/i.exec(name);
  return match ? Number(match[1]) : undefined;
}

function nameMatches(chapterName: string, alias: string): boolean {
  const left = normalizeName(chapterName);
  const right = normalizeName(alias);
  if (right.length < 3) {
    return false;
  }
  return left.includes(right) || right.includes(left);
}

export interface ResolvedReadingEntry extends ReadingOrderEntry {
  index: number;
  chapters: Chapter[];
  /** All playable file keys covered by this entry. */
  keys: string[];
}

function fileKeys(chapter: Chapter): string[] {
  return chapter.stories.flatMap(
    (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
  );
}

/**
 * Matches the curated reading order against the generated chapter index.
 * Every chapter is used at most once.
 */
export function resolveReadingOrder(chapters: GfChaptersInfo): ResolvedReadingEntry[] {
  const used = new Set<Chapter>();
  return READING_ORDER.map((entry, index) => {
    let matched: Chapter | undefined;
    if (entry.chapterNumber !== undefined) {
      const candidates = (chapters.main ?? []).filter(
        (chapter) => parseChapterNumber(chapter.name) === entry.chapterNumber,
      );
      matched = candidates.find((chapter) => !used.has(chapter)) ?? candidates[0];
    } else if (entry.chapterNames) {
      const types: ChapterType[] = entry.chapterType
        ? [entry.chapterType]
        : (['main', 'event', 'colab', 'upgrading', 'bonding'] as ChapterType[]);
      const pool = types.flatMap((type) => chapters[type] ?? []);
      for (let i = 0; i < entry.chapterNames.length; i += 1) {
        const alias = entry.chapterNames[i];
        matched = pool.find(
          (chapter) => !used.has(chapter) && nameMatches(chapter.name, alias),
        );
        if (matched) {
          break;
        }
      }
    }
    const matchedChapters = matched ? [matched] : [];
    matchedChapters.forEach((chapter) => used.add(chapter));
    return {
      ...entry,
      index,
      chapters: matchedChapters,
      keys: matchedChapters.flatMap(fileKeys),
    };
  });
}

/** Chapters that are not covered by the reading order, grouped as before. */
export function additionalChapters(
  chapters: GfChaptersInfo,
  readingOrder: ResolvedReadingEntry[],
): { type: ChapterType; chapters: Chapter[] }[] {
  const covered = new Set(readingOrder.flatMap((entry) => entry.chapters));
  const types: ChapterType[] = [
    'main', 'event', 'colab', 'upgrading', 'bonding',
    'anniversary', 'anniversary5', 'anniversary4', 'anniversary3', 'help', 'skin',
  ];
  return types
    .map((type) => ({
      type,
      chapters: (chapters[type] ?? []).filter((chapter) => !covered.has(chapter)),
    }))
    .filter((group) => group.chapters.length > 0);
}
