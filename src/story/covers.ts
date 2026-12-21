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
  sprites: {
    id: string;
    url: string;
    /** Midpoint between the eyes, as a fraction of sprite width. */
    faceX?: number;
    /** Midpoint between the eyes, as a fraction of sprite height. */
    faceY?: number;
    /** How the anchor was obtained: "yunet" or "manual". */
    faceSource?: string;
  }[];
  metrics?: {
    width: number;
    height: number;
    bbox: number[];
    centroid?: [number, number] | undefined;
    rows?: number[][];
    skinRows?: number[][];
  };
}

const modDolls = jsonModDolls as unknown as Record<string, ModDoll>;

/**
 * Per-background default crops. Only listed backgrounds get a custom Y;
 * every other uncropped cover centres at 50%.
 */
const BACKGROUND_CROP_DEFAULTS: Record<string, Partial<CoverCrop>> = {
  '/images/background/bg_base.png': { y: 57 },
};

export function backgroundDefaultCrop(url?: string): Partial<CoverCrop> {
  return (url ? BACKGROUND_CROP_DEFAULTS[url] : undefined) ?? {};
}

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

/**
 * Default placement of the MOD doll on a cover. `x` is the percentage of the
 * cover width where the visible face (eye midpoint) should sit; the sprite is
 * shifted horizontally by its own face anchor so every face lines up.
 * Vertical placement and zoom keep the top-anchored defaults, relative to the
 * existing metrics.
 */
export function defaultDollPlacement(doll: ModDoll): { x: number; y: number; scale: number } {
  const { metrics } = doll;
  if (!metrics || metrics.height <= 0) {
    return { x: 54, y: 0, scale: 400 };
  }
  const [, top, , bottom] = metrics.bbox;
  const visible = Math.max(0.01, (bottom - top) / metrics.height);
  const rawScale = 100 / (0.3 * visible);
  const scale = Math.min(900, Math.max(100, Math.round(rawScale)));
  const y = Math.round(-((top / metrics.height) * scale) - 2);
  return { x: 54, y, scale };
}

/**
 * Horizontal density centre (fraction of the image width) of the top 42% of
 * opaque pixels that are actually visible inside the cover for the given top
 * offset and sprite height (both in percent of the cover height). Focusing on
 * the topmost visible pixels tracks the head/face even when large weapons or
 * bodies shift the overall pixel mass sideways.
 */
export function visibleDensityCenterX(
  doll: ModDoll,
  topPercent: number,
  heightPercent: number,
): number {
  const rows = doll.metrics?.rows;
  const width = doll.metrics?.width ?? 0;
  if (!rows || width <= 0 || heightPercent <= 0) {
    return 0.5;
  }
  const top = topPercent / 100;
  const scale = heightPercent / 100;
  const visibleStart = Math.max(0, -top / scale);
  const visibleEnd = Math.min(1, (1 - top) / scale);
  if (visibleEnd <= visibleStart) {
    return 0.5;
  }
  const bands = rows.length;
  const centroidOf = (source: number[][], fraction: number) => {
    const overlaps = source.map((row, index) => {
      const start = index / bands;
      const end = (index + 1) / bands;
      const overlap = Math.max(0, Math.min(end, visibleEnd) - Math.max(start, visibleStart));
      return overlap * row[0];
    });
    const total = overlaps.reduce((sum, value) => sum + value, 0);
    if (total <= 0) {
      return undefined;
    }
    const target = total * fraction;
    let accumulated = 0;
    let weight = 0;
    let weightedX = 0;
    for (let index = 0; index < source.length && accumulated < target; index += 1) {
      const row = source[index];
      const take = Math.min(overlaps[index], target - accumulated);
      if (take > 0 && row[0] > 0) {
        accumulated += take;
        weight += take;
        weightedX += (row[1] / row[0]) * take;
      }
    }
    return weight > 0 ? weightedX / weight / width : undefined;
  };
  // Skin-tone pixels in the visible frame locate the face even when weapons,
  // capes or long hair shift the overall pixel density. Fall back to the
  // topmost visible pixels when no skin is in view.
  const skinRows = doll.metrics?.skinRows;
  if (skinRows) {
    const skin = centroidOf(skinRows, 0.7);
    if (skin !== undefined) {
      return skin;
    }
  }
  return centroidOf(rows, 0.42) ?? 0.5;
}

/**
 * Horizontal anchor (fraction of the sprite width) of the visible face for the
 * sprite actually rendered on a card. MOD sprites carry a detected face point
 * (midpoint between the eyes) in mod-dolls.json; when a sprite has none, fall
 * back to the visible skin/density heuristic inside the crop window.
 */
export function dollFaceAnchorX(
  doll: ModDoll | undefined,
  spriteUrl: string | undefined,
  topPercent: number,
  heightPercent: number,
): number {
  if (!doll) {
    return 0.5;
  }
  const sprite = doll.sprites.find((candidate) => candidate.url === spriteUrl);
  if (sprite && typeof sprite.faceX === 'number' && Number.isFinite(sprite.faceX)) {
    return sprite.faceX;
  }
  return visibleDensityCenterX(doll, topPercent, heightPercent);
}
