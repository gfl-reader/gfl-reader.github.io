import type { Chapter } from '../types/assets';

import jsonIopCovers from '../data/iop-covers.json';
import jsonCoverCrops from '../data/cover-crops.json';
import jsonCoverChoices from '../data/cover-choices.json';
import jsonCoverCandidates from '../data/chapter-cover-candidates.json';
import jsonModDolls from '../data/mod-dolls.json';
import jsonSkinFaceAnchors from '../data/skin-face-anchors.json';
import jsonCollectionFaceAnchors from '../data/collection-face-anchors.json';
import jsonCollectionPortraits from '../data/collection-portraits.json';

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

export interface SkinFaceAnchor {
  /** Midpoint between the eyes, as a fraction of the sprite width. */
  x: number;
  /** Midpoint between the eyes, as a fraction of the sprite height. */
  y: number;
  /** Width of the detected face box, as a fraction of the sprite width. */
  faceW: number;
  source: string;
  /** Visible opaque bounds [x0, y0, x1, y1] as fractions of the square canvas. */
  figure: [number, number, number, number];
}

const skinFaceAnchors = {
  ...(jsonSkinFaceAnchors as unknown as Record<string, SkinFaceAnchor>),
  ...(jsonCollectionFaceAnchors as unknown as Record<string, SkinFaceAnchor>),
};

interface CollectionStoryMedia {
  portrait?: string;
  cover?: string;
}

const collectionStoryMedia = (
  jsonCollectionPortraits as unknown as { stories: Record<string, CollectionStoryMedia> }
).stories;

/** Transparent in-chapter portrait for an anniversary/letters story card. */
export function collectionPortraitForStory(storyKey: string): string | undefined {
  return collectionStoryMedia[storyKey]?.portrait;
}

/** Default cover for an anniversary/letters story card (its chapter background). */
export function collectionCoverForStory(storyKey: string): string | undefined {
  return collectionStoryMedia[storyKey]?.cover;
}

/** Face line for SKIN bust cards, as a percentage of card width (same as MOD). */
export const SKIN_FACE_LINE = 68;
/** Every skin face centre sits at this percentage of the card height. */
const SKIN_FACE_HEIGHT = 40;
/** On a 964px-wide card this makes the detected face box about 38px wide. */
const SKIN_FACE_WIDTH_CQW = 3.94;
/** Anniversary/letters use the same bust alignment with a larger, fuller bust. */
export const COLLECTION_FACE_WIDTH_CQW = 6.5;
/** Keep about 5px between the opaque art and the card's right edge. */
const SKIN_RIGHT_MARGIN_CQW = 0.52;

const roundCqw = (value: number) => Math.round(value * 100) / 100;

/**
 * Placement for a transparent doll bust (Skin Stories and the anniversary /
 * letters doll cards). Full-body illustrations are scaled per artwork: the
 * square sprite is sized from its detected face width so every face is about
 * the same size, while `left` + `translateX` put the eye midpoint on the face
 * line (68% of card width) and `top` puts it at 40% of the card height. The
 * bottom of the figure is cropped by the card as a bust; the opaque figure is
 * never pushed past the right edge. Lengths use cqw (1% of the card width), so
 * the artwork keeps its proportions and stays aligned in any card width.
 */
export function skinArtStyle(
  url?: string,
  faceWidthCqw = SKIN_FACE_WIDTH_CQW,
  keepFigureInCard = true,
): Record<string, string> | undefined {
  const anchor = url ? skinFaceAnchors[url] : undefined;
  if (!anchor || anchor.faceW <= 0) {
    return undefined;
  }
  const [, , x1] = anchor.figure;
  // Square sprite side in cqw: face width on screen = faceW * size.
  const idealSize = faceWidthCqw / anchor.faceW;
  // Do not let any opaque pixel reach the right edge of the card.
  const horizontalRoom = 100 - SKIN_FACE_LINE - SKIN_RIGHT_MARGIN_CQW;
  const maxSize = horizontalRoom / Math.max(0.0001, x1 - anchor.x);
  // Anniversary/letters use the same face size for every doll even when a
  // wide weapon or trailing costume would extend past the card's right edge.
  const size = keepFigureInCard ? Math.min(idealSize, maxSize) : idealSize;
  // Move the sprite up so its eye midpoint lands at SKIN_FACE_HEIGHT.
  const faceOffsetCqw = anchor.y * size;
  return {
    left: `${SKIN_FACE_LINE}%`,
    right: 'auto',
    top: `calc(${SKIN_FACE_HEIGHT}% - ${roundCqw(faceOffsetCqw)}cqw)`,
    height: `${roundCqw(size)}cqw`,
    width: 'auto',
    transform: `translateX(-${Math.round(anchor.x * 1000) / 10}%)`,
  };
}
