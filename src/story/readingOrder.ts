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
  /** Night Battle ("Midnight") side chapter, matched to its own Night Stage chapter. */
  nightStage?: boolean;
  /** Optional side entry: skipped by automatic progression and excluded from read %. */
  optional?: boolean;
  /**
   * Pre-GFL2 bonus content: listed after the GFL2 sequel notice on the home
   * page and skipped by automatic next-chapter / next-unread suggestions.
   */
  bonus?: boolean;
}

type OrderEntry = Omit<ReadingOrderEntry, 'saga'>;

export const READING_ORDER_ARC_SAGAS = [
  'Sangvis Ferri Arc',
  'KCCO Arc',
  'Berlin Arc',
  'Avernus Arc',
  'Frankfurt Arc',
] as const;

export const READING_ORDER_BONUS_SAGA = 'Pre-GFL2 Bonus Content';

export const READING_ORDER_SAGAS = [
  ...READING_ORDER_ARC_SAGAS,
  READING_ORDER_BONUS_SAGA,
] as const;

/** Optional side content: shown blue and never required for the reading %. */
export function readingEntryIsOptional(
  entry: Pick<ReadingOrderEntry, 'optional' | 'bonus'>,
): boolean {
  return entry.optional === true || entry.bonus === true;
}

/** File keys that count toward the reading percentage (optional entries do not). */
export function mandatoryReadingKeys(
  entries: readonly Pick<ResolvedReadingEntry, 'keys' | 'optional' | 'bonus'>[],
): string[] {
  return [...new Set(
    entries
      .filter((entry) => !readingEntryIsOptional(entry))
      .flatMap((entry) => entry.keys),
  )];
}

/**
 * Where the Next chapter action points: the latest mandatory reading-order
 * entry that has been started but not finished, rather than the next unstarted
 * chapter. If every started chapter is complete, falls back to the first
 * mandatory entry with unread content.
 */
export function nextUnfinishedReadingEntry<
  T extends Pick<ResolvedReadingEntry, 'keys' | 'optional' | 'bonus'>,
>(
  entries: readonly T[],
  isRead: (key: string) => boolean,
): T | undefined {
  const mandatory = entries.filter((entry) => !readingEntryIsOptional(entry));
  for (let i = mandatory.length - 1; i >= 0; i -= 1) {
    const entry = mandatory[i];
    if (entry.keys.some((key) => isRead(key))
      && entry.keys.some((key) => !isRead(key))) {
      return entry;
    }
  }
  return mandatory.find((entry) => entry.keys.some((key) => !isRead(key)));
}

function main(title: string, chapter: number, note?: string): OrderEntry {
  return { title, chapterNumber: chapter, note };
}

/** Night Battle ("Midnight") side chapter, matched to its own Night Stage chapter. */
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

const BONUS_ENTRY = { bonus: true } as const;
const bonusNight = (title: string, chapter: number): OrderEntry => ({
  ...night(title, chapter),
  ...BONUS_ENTRY,
});
const bonusMod = (name: string): OrderEntry => ({
  ...mod(`${name} MOD`, name),
  ...BONUS_ENTRY,
});

const SANGFIS: OrderEntry[] = [
  { title: 'Prologue', chapterNames: ['Prologue'] },
  main('Chapter 1', 1),
  main('Chapter 2', 2),
  main('Chapter 3', 3),
  main('Chapter 4', 4),
  main('Chapter 0', 0),
  main('Chapter 5', 5),
  main('Operation Cube', 5.5, '5.5'),
  main('Chapter 6', 6),
  night('One-Week Teammates', 4),
  main('Chapter 7', 7),
  { ...main('Arctic Warfare', 7.5, '7.5'), mangaBundle: false },
  { ...main('Operation Cube+', 7.75, '7.75'), mangaBundle: false },
  main('Chapter 8', 8),
  main('Chapter 9', 9),
  main('Deep Dive', 8.5, '8.5'),
  {
    title: 'Audio Files',
    chapterNames: ['EP. 8.5 Audio Files'],
    mangaBundle: false,
    nightStage: true,
  },
  main('Chapter 10', 10),
  { ...main('Singularity', 10.5, '10.5'), mangaBundle: false },
  mod('ST AR-15 MOD', 'ST AR-15'),
  mod('M4A1 MOD', 'M4A1'),
];

const KCCO: OrderEntry[] = [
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
];

const BERLIN: OrderEntry[] = [
  main('Chapter 13', 13),
  mod('RO635 MOD', 'RO635'),
  main('Dual Randomness', 13.25, '13.25'),
  mod('G11 MOD', 'Gr G11', 'G11'),
  main('Mirror Stage', 13.5, '13.5'),
  main('Poincaré Recurrence', 13.75, '13.75'),
  mod('AN-94 MOD', 'AN-94'),
  mod('AK-15 MOD', 'AK-15'),
  main('Fixed Point', 13.8, '13.8'),
];

const AVERNUS: OrderEntry[] = [
  main('Longitudinal Strain', 13.9, '13.9'),
  main('Eclipses & Saros', 13.95, '13.95'),
  { title: 'Maze Guess', chapterNames: ['Maze Guess'], chapterType: 'event' },
  main('Slow Shock', 14, '14'),
];

const FRANKFURT: OrderEntry[] = [
  { title: 'Lost in Thoughts', chapterNames: ['Lost in Thoughts'], chapterType: 'event' },
  main('The Summer Garden of Forking Paths', 15.1, '15.1'),
  main('Cartesian Theater', 15.2, '15.2'),
  main('Zero Charge', 15.3, '15.3'),
  mod('AK-12 MOD', 'AK-12'),
  main('Angular Gyrus', 15.4, '15.4'),
  main('Isolation Forest', 15.5, '15.5'),
  main('Convolutional Kernel', 15.6, '15.6'),
  main('Roche Limit', 15.7, '15.7'),
  mod('Tokarev MOD', 'Tokarev'),
  main('Virtual Pair', 15.8, '15.8'),
  main('Quantum Fluctuation', 15.9, '15.9'),
];

/**
 * Pre-GFL2 bonus material, ordered by the featured character's first GFL2
 * appearance (CN release) and then by original GFL1 release order when
 * characters debuted together:
 * - 2023-12 launch: Groza/Nagant/Mosin-Nagant → Night 3; Mosin-Nagant &
 *   Nagant Revolver MODs (GFL2 batch 2, Apr 2018); Stechkin MOD (batch 7,
 *   Dec 2019); Sabrina/SPAS-12 → SPAS-12 MOD (released after batch 18).
 * - 2024-01 Centaureissi/G36 → G36 MOD (batch 4, Nov 2018).
 * - 2024-04 Makiatto/WA2000 → Night 1 (2016-09-22) then Night 10 (2019-11-07).
 * - 2024-07 Dushevnaya/KSVK → KSVK MOD (batch 8, Apr 2020).
 * - 2024-08 Papasha/PPSh-41 → PPSh-41 MOD (batch 14, Jan 2022).
 * - Suomi debuted 2024-06 but her MOD story features Papasha's and
 *   Mosin-Nagant's released MOD material, so Suomi MOD (batch 15) follows
 *   PPSh-41 MOD by exception.
 * - 2024-12 Peri/MP5 → MP5 MOD (batch 6, Aug 2019).
 * - 2025-01 Qiuhua/Type 97 Shotgun → Night 5 (2017-02-23) then Type 97
 *   Shotgun MOD (batch 9, Aug 2020; its older Type 64 MOD reference is not
 *   part of the GFL2 bonus list).
 * - 2025-09 Helen/DP-12 → DP-12 MOD (batch 17, 2023); the Stechkin MOD
 *   material it references is already listed earlier.
 * - 2026-05 Welrod → Night 8 (2018-05-24) then Welrod MkII MOD (batch 11,
 *   Feb 2021).
 * Only GFL2 playable returnees not already in the five arcs are included.
 * M1895 appears as the Nagant Revolver chapter.
 */
const BONUS: OrderEntry[] = [
  bonusNight('Anonymous Rescue', 3),
  bonusMod('Mosin-Nagant'),
  bonusMod('Nagant Revolver'),
  bonusMod('Stechkin'),
  bonusMod('SPAS-12'),
  bonusMod('G36'),
  bonusNight('Petite Courier', 1),
  bonusNight('The Battlefield without Her', 10),
  bonusMod('KSVK'),
  bonusMod('PPSh-41'),
  bonusMod('Suomi'),
  bonusMod('MP5'),
  bonusNight('Peculiar Vendor', 5),
  bonusMod('Type 97 Shotgun'),
  bonusMod('DP-12'),
  bonusNight('Eagle and the Jackdaw', 8),
  bonusMod('Welrod MkII'),
];

function withSaga(entries: OrderEntry[], saga: string): ReadingOrderEntry[] {
  return entries.map((entry) => ({ ...entry, saga }));
}

export const READING_ORDER: ReadingOrderEntry[] = [
  ...withSaga(SANGFIS, READING_ORDER_ARC_SAGAS[0]),
  ...withSaga(KCCO, READING_ORDER_ARC_SAGAS[1]),
  ...withSaga(BERLIN, READING_ORDER_ARC_SAGAS[2]),
  ...withSaga(AVERNUS, READING_ORDER_ARC_SAGAS[3]),
  ...withSaga(FRANKFURT, READING_ORDER_ARC_SAGAS[4]),
  ...withSaga(BONUS, READING_ORDER_BONUS_SAGA),
];

/**
 * File keys covered by the official Sangvis Ferri manga bundle. Side
 * campaigns explicitly opted out (Arctic Warfare, Operation Cube+ / Blindfold
 * Theorem) and Neural Upgrade stories are not part of the manga read action.
 */
export function mangaBundleKeys(entries: readonly ResolvedReadingEntry[]): string[] {
  return entries
    .filter((entry) => entry.saga === READING_ORDER_ARC_SAGAS[0]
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
      let candidates = (chapters.main ?? []).filter(
        (chapter) => parseChapterNumber(chapter.name) === entry.chapterNumber,
      );
      if (entry.nightStage) {
        const nightCandidates = candidates.filter((chapter) => (
          /night stage$/i.test(chapter.name)
        ));
        if (nightCandidates.length > 0) {
          candidates = nightCandidates;
        }
      }
      matched = candidates.find((chapter) => !used.has(chapter)) ?? candidates[0];
    } else if (entry.chapterNames) {
      const types: ChapterType[] = entry.chapterType
        ? [entry.chapterType]
        : (['main', 'event', 'colab', 'upgrading', 'bonding'] as ChapterType[]);
      const pool = types.flatMap((type) => chapters[type] ?? []);
      // Prefer an exact chapter-name match before fuzzy alias matching, so
      // e.g. "G36" never resolves to the shorter "G3" chapter.
      for (let i = 0; i < entry.chapterNames.length && !matched; i += 1) {
        const target = normalizeName(entry.chapterNames[i]);
        matched = pool.find(
          (chapter) => !used.has(chapter) && normalizeName(chapter.name) === target,
        );
      }
      for (let i = 0; i < entry.chapterNames.length; i += 1) {
        if (matched) {
          break;
        }
        const alias = entry.chapterNames[i];
        matched = pool.find(
          (chapter) => !used.has(chapter) && nameMatches(chapter.name, alias),
        );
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
