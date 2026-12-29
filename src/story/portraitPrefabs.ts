import prefabData from '../data/portrait-prefabs.json';
import artworkData from '../data/portrait-artwork-normalization.json';

interface ArtworkNormalization {
  /** Reader-only multiplier that equalizes painted-figure scale across repacked canvases. */
  scale: number;
  /** Reader-only logical stage recentering right/up (x right, y up). */
  offsetX?: number;
  offsetY?: number;
  /** Reader-only clockwise rotation in degrees that aligns the painted artwork. */
  rotationDeg?: number;
}

const artworkTable = artworkData as unknown as Record<string, ArtworkNormalization>;

interface NativePrefab {
  /** Root RectTransform localScale.x when no per-picture override applies. */
  scale: number;
  /**
   * Donor prefab root RectTransform sizeDelta.x. Kept as extracted metadata;
   * the visible runtime Image lives on the fixed 1024×1024 controller rect.
   */
  size: number;
  /**
   * Donor prefab root RectTransform pivot. AVGPicController draws on its own
   * centre-pivoted template RectTransform, so this metadata does not affect
   * portrait placement.
   */
  pivot: [number, number];
  /** Serialized root anchoredPosition, when non-zero. */
  position?: [number, number];
  /** Sparse orderScale entries: [effectiveScale, avgOffsetX, avgOffsetY]. */
  overrides?: Record<string, [number, number, number]>;
}

const prefabs = prefabData as unknown as Record<string, NativePrefab>;

export interface EffectivePortraitPrefab {
  /** Unmodified prefab root localScale (native defaultScale). */
  rootScale: number;
  /** LocalScale selected before scripted overrides (orderScale else root). */
  scale: number;
  /** Scripted native scale override, when present. */
  scriptScale?: number;
  offset: [number, number];
  /** Donor prefab root sizeDelta.x; informational, never used for scale. */
  size: number;
  pivot: [number, number];
  position: [number, number];
  directory: string;
  picture: string;
  /**
   * Reader artwork normalization on top of the native prefab scale. 1 for
   * native-consistent assets; see artworkTable for the exceptions.
   */
  artworkScale: number;
  /** Painted-figure recentering in logical stage units, [x, y] y-up. */
  artworkOffset: [number, number];
  /** Painted-figure rotation in degrees, clockwise on screen. */
  artworkRotation: number;
}

/**
 * Resolve the original DialoguePicHolder metadata for a mirrored portrait.
 * Image URL directories correspond one-to-one with native prefab names;
 * orderScale is keyed by the original picture name and may be sparse.
 */
export function resolvePortraitPrefab(
  imageSrc: string,
  scriptScale?: number,
): EffectivePortraitPrefab | undefined {
  let pathname = imageSrc;
  try {
    pathname = new URL(imageSrc, 'http://local.invalid').pathname;
  } catch {
    return undefined;
  }
  const match = /\/images\/([^/]+)\/([^/?#]+)$/.exec(pathname);
  if (!match) {
    return undefined;
  }
  let directory: string;
  let picture: string;
  try {
    directory = decodeURIComponent(match[1]).toLowerCase();
    picture = decodeURIComponent(match[2]).replace(/\.[^.]+$/, '').toLowerCase();
  } catch {
    return undefined;
  }
  const prefab = prefabs[directory];
  if (!prefab) {
    return undefined;
  }
  const override = prefab.overrides?.[picture];
  const scripted = typeof scriptScale === 'number' && scriptScale > 0 ? scriptScale : undefined;
  const artwork = artworkTable[`${directory}/${picture}`];
  return {
    rootScale: prefab.scale,
    scale: override ? override[0] : prefab.scale,
    ...(scripted !== undefined ? { scriptScale: scripted } : {}),
    offset: override ? [override[1], override[2]] : [0, 0],
    size: prefab.size,
    pivot: prefab.pivot,
    position: prefab.position ?? [0, 0],
    directory,
    picture,
    artworkScale: artwork?.scale ?? 1,
    artworkOffset: [artwork?.offsetX ?? 0, artwork?.offsetY ?? 0],
    artworkRotation: artwork?.rotationDeg ?? 0,
  };
}

/**
 * Native UpdatePic copies only the donor prefab root localScale onto the
 * controller template's own fixed 1024×1024 RectTransform and records it as
 * defaultScale. A sparse orderScale entry replaces that controller scale;
 * with no script value it wins over the root. SetScale(q) for q>0 then sets
 * q × defaultScale (the root localScale), replacing an orderScale override
 * rather than multiplying it. Donor sizeDelta (1024, 1536, …) is never copied
 * to the controller and must not enter the effective scale.
 */
export function effectivePortraitScale(imageSrc: string, scriptScale: number): number {
  const prefab = resolvePortraitPrefab(imageSrc, scriptScale);
  if (!prefab) {
    return scriptScale > 0 ? scriptScale : 1;
  }
  // Artwork normalization is a reader-side correction for assets whose canvas
  // padding differs from their native-consistent reference artwork. It scales
  // both the orderScale/root result and positive script Scale uniformly.
  const nativeScale = prefab.scriptScale !== undefined
    ? prefab.scriptScale * prefab.rootScale
    : prefab.scale;
  return nativeScale * prefab.artworkScale;
}
