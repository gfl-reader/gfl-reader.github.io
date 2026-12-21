import type { Chapter } from '../types/assets';

import jsonIopCovers from '../data/iop-covers.json';
import jsonCoverCrops from '../data/cover-crops.json';
import jsonCoverChoices from '../data/cover-choices.json';
import jsonCoverCandidates from '../data/chapter-cover-candidates.json';
import jsonModDolls from '../data/mod-dolls.json';

export interface CoverCrop {
  /** Horizontal object position, 0-100. */
  x: number;
  /** Vertical object position, 0-100. */
  y: number;
  /** Scale above 1 zooms into the cover. */
  zoom: number;
  /** Optional MOD doll overlay, positioned as bottom-centre anchor. */
  dollX?: number;
  dollY?: number;
  dollScale?: number;
  dollUrl?: string;
  dollHidden?: boolean;
}

export interface ModDoll {
  character: string;
  sprites: { id: string; url: string }[];
}

const modDolls = jsonModDolls as Record<string, ModDoll>;

const iopCovers = jsonIopCovers as Record<string, string>;
export const savedCoverCrops = jsonCoverCrops as Record<string, CoverCrop>;
export const savedCoverChoices = jsonCoverChoices as Record<string, string>;
const coverCandidates = jsonCoverCandidates as Record<string, { url: string }[]>;

interface CoverDraft {
  choices?: Record<string, string>;
  crops?: Record<string, CoverCrop>;
}

/**
 * Choices made on the cover audit page are kept in localStorage so they show
 * up in the reader before they are exported and committed.
 */
function readAuditDraft(): CoverDraft {
  try {
    return JSON.parse(localStorage.getItem('cover-audit-draft') ?? '{}') as CoverDraft;
  } catch {
    return {};
  }
}
const auditDraft = readAuditDraft();

const coverModules = import.meta.glob('../assets/chapter-images.json', { eager: true });
function readGeneratedCovers(): Record<string, string> {
  const first = Object.values(coverModules)[0] as
    | Record<string, string>
    | undefined;
  if (!first) {
    return {};
  }
  const wrapped = (first as { default?: unknown }).default;
  if (wrapped && typeof wrapped === 'object') {
    return wrapped as Record<string, string>;
  }
  return first;
}
const generatedCovers = readGeneratedCovers();

/**
 * The best cover for a chapter: an official promotional image when available,
 * otherwise the first background used by the chapter's stories.
 */
export function coverForChapter(chapter: Chapter): string | undefined {
  const chosen = auditDraft.choices?.[chapter.name]
    ?? savedCoverChoices[chapter.name]
    ?? iopCovers[chapter.name];
  if (chosen) {
    return chosen;
  }
  const candidates = coverCandidates[chapter.name];
  return candidates && candidates.length > 0 ? candidates[0].url : generatedCovers[chapter.name];
}

/** The official promotional / login art from IOP Wiki, if one was mirrored. */
export function promotionalCoverForChapter(chapter: Chapter): string | undefined {
  return iopCovers[chapter.name];
}

export function coverForChapters(chapters: Chapter[]): string | undefined {
  return chapters.map(coverForChapter).find(Boolean);
}

export function cropForChapter(chapter: Chapter): CoverCrop | undefined {
  return auditDraft.crops?.[chapter.name] ?? savedCoverCrops[chapter.name];
}

export function hasPromotionalCover(chapter: Chapter): boolean {
  return iopCovers[chapter.name] !== undefined;
}

export function modDollForChapter(chapter: Chapter): ModDoll | undefined {
  return modDolls[chapter.name];
}
