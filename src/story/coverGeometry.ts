import safeBoundsData from '../data/cover-safe-bounds.json';
import backgroundBoundsData from '../data/background-safe-bounds.json';

export interface CoverSafeBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CoverCropRequest {
  x: number;
  y: number;
  zoom: number;
}

export interface ResolvedCoverGeometry extends CoverCropRequest {}

/** Illustration/CG artwork uses the stricter content-preservation rules. */
export function isCgArtwork(url?: string): boolean {
  if (!url) {
    return false;
  }
  const filename = url.split(/[?#]/)[0].split('/').pop() ?? '';
  return /(?:cg|^div_t\d|^viscosity_bomb|^202404_angel_|^zlsr_leveltip)/i.test(filename);
}

const FULL_BOUNDS: CoverSafeBounds = {
  left: 0, top: 0, right: 1, bottom: 1,
};
const safeBounds = safeBoundsData as unknown as Record<string, CoverSafeBounds>;
const backgroundBounds = backgroundBoundsData as unknown as Record<string, CoverSafeBounds>;
const BACKGROUND_PREFIX = '/images/background/';

/** Resolve safe artwork bounds for local/remote cover or story-background URLs. */
export function safeBoundsForUrl(url?: string): CoverSafeBounds | undefined {
  if (!url) {
    return undefined;
  }
  let pathname = url;
  try {
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(url)) {
      pathname = new URL(url).pathname;
    }
    pathname = decodeURIComponent(pathname.split(/[?#]/)[0]);
  } catch {
    // Keep the raw string for a direct lookup below.
  }
  if (safeBounds[pathname]) {
    return safeBounds[pathname];
  }
  if (pathname.startsWith(BACKGROUND_PREFIX)) {
    return backgroundBounds[pathname.slice(BACKGROUND_PREFIX.length)];
  }
  return undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Clamp an object-position percentage so the visible window stays inside the
 * cover's real artwork. `visible` is the fraction of the source image shown on
 * that axis; 1 means the whole axis is visible and cannot be panned.
 */
function clampPosition(
  preferred: number,
  visible: number,
  start: number,
  end: number,
): number {
  if (visible >= 1 - 1e-9) {
    return preferred;
  }
  const min = start / (1 - visible);
  const max = (end - visible) / (1 - visible);
  return clamp(preferred, min, Math.max(min, max));
}

/**
 * Resolve the stored cover crop for the current rendered card size.
 *
 * The saved x/y/zoom remain the preference. For object-fit: cover cards whose
 * aspect ratio changes from desktop to phone, the visible slice of the source
 * changes too. We clamp the effective pan into the cover's safe artwork bounds
 * (so black letterbox padding never enters the card) and raise the zoom only
 * when necessary to keep that safe region fully framed. Promo covers with a
 * decorative frame therefore crop the frame consistently at every card size.
 */
export function resolveCoverGeometry(input: {
  url?: string;
  crop?: Partial<CoverCropRequest> & { dollUrl?: string };
  boxWidth: number;
  boxHeight: number;
  imageWidth: number;
  imageHeight: number;
}): ResolvedCoverGeometry {
  const requested: CoverCropRequest = {
    x: input.crop?.x ?? 50,
    y: input.crop?.y ?? 50,
    zoom: Math.max(1, input.crop?.zoom ?? 1),
  };
  const {
    boxWidth, boxHeight, imageWidth, imageHeight,
  } = input;
  if (boxWidth <= 0 || boxHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return requested;
  }
  const bounds = safeBoundsForUrl(input.url) ?? FULL_BOUNDS;
  const safeWidth = Math.max(0.0001, bounds.right - bounds.left);
  const safeHeight = Math.max(0.0001, bounds.bottom - bounds.top);
  // object-fit: cover scales the source to fill both axes.
  const scale = Math.max(boxWidth / imageWidth, boxHeight / imageHeight);
  const drawnWidth = imageWidth * scale;
  const drawnHeight = imageHeight * scale;
  // CSS transform scale around the same position used for transform-origin.
  const zoom = Math.max(
    requested.zoom,
    boxWidth / (drawnWidth * safeWidth),
    boxHeight / (drawnHeight * safeHeight),
  );
  const visibleX = boxWidth / (zoom * drawnWidth);
  const visibleY = boxHeight / (zoom * drawnHeight);
  const px = clampPosition(requested.x / 100, visibleX, bounds.left, bounds.right);
  const py = clampPosition(requested.y / 100, visibleY, bounds.top, bounds.bottom);
  return {
    x: Math.round(px * 1000000) / 10000,
    y: Math.round(py * 1000000) / 10000,
    zoom: Math.round(zoom * 1000000) / 1000000,
  };
}

export interface ContainedZoomGeometry {
  /** Total scale relative to the uncropped, as-is contain view. */
  zoom: number;
  /** CSS transform-origin percentages within the image element box. */
  originX: number;
  originY: number;
}

function clampCenter(
  preferred: number,
  visible: number,
  start: number,
  end: number,
): number {
  if (visible >= 1 - 1e-9) {
    return preferred;
  }
  const min = start + visible / 2;
  const max = end - visible / 2;
  if (min > max) {
    // The viewport still includes some baked padding. Keep the crop centred
    // on the artwork instead of hugging one edge.
    return (start + end) / 2;
  }
  return clamp(preferred, min, max);
}

/**
 * Story backgrounds and CG illustrations start from the whole image as-is
 * (object-fit: contain). Auto-zoom then scales toward filling the viewport
 * with real artwork, optionally clamped so a minimum share of the CG remains
 * visible. Returning zoom 1 means "leave it as-is".
 */
export function resolveContainedZoom(input: {
  url?: string;
  boxWidth: number;
  boxHeight: number;
  imageWidth: number;
  imageHeight: number;
  /** Optional maximum scale relative to the contained image (1 = no zoom). */
  maxZoom?: number;
}): ContainedZoomGeometry {
  const {
    boxWidth, boxHeight, imageWidth, imageHeight,
  } = input;
  if (boxWidth <= 0 || boxHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return { zoom: 1, originX: 50, originY: 50 };
  }
  const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
  const drawnWidth = imageWidth * scale;
  const drawnHeight = imageHeight * scale;
  const bounds = safeBoundsForUrl(input.url) ?? FULL_BOUNDS;
  const safeWidth = Math.max(0.0001, bounds.right - bounds.left);
  const safeHeight = Math.max(0.0001, bounds.bottom - bounds.top);
  const requiredZoom = Math.max(
    boxWidth / (drawnWidth * safeWidth),
    boxHeight / (drawnHeight * safeHeight),
  );
  const ceiling = input.maxZoom === undefined
    ? requiredZoom
    : Math.max(1, input.maxZoom);
  const zoom = Math.max(1, Math.min(requiredZoom, ceiling));
  const visibleX = Math.min(1, boxWidth / (drawnWidth * zoom));
  const visibleY = Math.min(1, boxHeight / (drawnHeight * zoom));
  const centerX = clampCenter(0.5, visibleX, bounds.left, bounds.right);
  const centerY = clampCenter(0.5, visibleY, bounds.top, bounds.bottom);
  if (Math.abs(zoom - 1) < 1e-9) {
    return { zoom: 1, originX: 50, originY: 50 };
  }
  // With a centred contain baseline, scale around an origin chosen so the
  // desired source point lands at the viewport centre on both axes.
  const baseX = (boxWidth - drawnWidth) / 2;
  const baseY = (boxHeight - drawnHeight) / 2;
  const originXPx = (
    boxWidth / 2 - centerX * drawnWidth * zoom - baseX * zoom
  ) / (1 - zoom);
  const originYPx = (
    boxHeight / 2 - centerY * drawnHeight * zoom - baseY * zoom
  ) / (1 - zoom);
  return {
    zoom: Math.round(zoom * 1000000) / 1000000,
    originX: Math.round((originXPx / boxWidth) * 1000000) / 10000,
    originY: Math.round((originYPx / boxHeight) * 1000000) / 10000,
  };
}
