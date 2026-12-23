import prefabData from '../data/portrait-prefabs.json';

interface NativePrefab {
  /** Root RectTransform localScale.x when no per-picture override applies. */
  scale: number;
  /** Root RectTransform sizeDelta.x in native canvas units (normally 1024). */
  size: number;
  /** Root RectTransform pivot. */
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
  size: number;
  pivot: [number, number];
  position: [number, number];
  directory: string;
  picture: string;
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
  };
}

/**
 * Native SetScale(scale>0) multiplies the script value by defaultScale, the
 * prefab root localScale. With no script value, sparse orderScale wins over
 * the root. 1536px prefabs normalize as 1.5× the standard 1024 canvas.
 */
export function effectivePortraitScale(imageSrc: string, scriptScale: number): number {
  const prefab = resolvePortraitPrefab(imageSrc, scriptScale);
  if (!prefab) {
    return scriptScale > 0 ? scriptScale : 1;
  }
  const localScale = prefab.scriptScale !== undefined
    ? prefab.scriptScale * prefab.rootScale
    : prefab.scale;
  return localScale * (prefab.size / 1024);
}
