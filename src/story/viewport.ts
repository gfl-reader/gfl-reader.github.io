/**
 * Logical viewport helpers for the Safari/iOS forced-landscape fallback.
 *
 * When the Screen Orientation API is unavailable, `html.force-landscape`
 * rotates `#app` 90 degrees in portrait so the app is laid out in landscape
 * dimensions. CSS viewport units still resolve against the physical portrait
 * viewport, and `window.innerWidth/innerHeight` are portrait dimensions too.
 * Every layout/fx calculation that needs the on-screen stage should go through
 * these helpers (or the matching --viewport-width/--viewport-height CSS vars).
 */
export interface ViewportSize {
  width: number;
  height: number;
}

/** True while the CSS-rotated fake landscape fallback is active. */
export function forceLandscapeActive(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  if (!document.documentElement.classList.contains('force-landscape')) {
    return false;
  }
  const app = typeof document !== 'undefined' ? document.getElementById('app') : null;
  if (app && typeof getComputedStyle === 'function') {
    // The rotation is applied to #app by CSS; check the element actually used
    // for logicalViewportSize() so JS and CSS can never disagree.
    const { transform } = getComputedStyle(app);
    if (transform && transform !== 'none') {
      return true;
    }
  }
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(orientation: portrait)').matches;
  }
  return window.innerHeight >= window.innerWidth;
}

/**
 * Viewport dimensions in the app's logical (unrotated) coordinate space.
 * Under fake landscape this is the rotated #app box: width/height swapped.
 */
export function logicalViewportSize(
  width: number = typeof window !== 'undefined' ? window.innerWidth : 0,
  height: number = typeof window !== 'undefined' ? window.innerHeight : 0,
): ViewportSize {
  if (!forceLandscapeActive()) {
    return { width, height };
  }
  const app = typeof document !== 'undefined' ? document.getElementById('app') : null;
  if (app && app.clientWidth > 0 && app.clientHeight > 0) {
    return { width: app.clientWidth, height: app.clientHeight };
  }
  return { width: height, height: width };
}

/**
 * Map a physical screen pointer coordinate into the logical, rotated #app box.
 * CSS applies `rotate(90deg) translateY(-100%)` from top left, so logical
 * (x, y) appears at screen (rect.left + logicalHeight - y, rect.top + x).
 */
export interface LogicalPoint {
  x: number;
  y: number;
}

export function rotatedScreenToLogicalPoint(
  clientX: number,
  clientY: number,
  appRect: { left: number; top: number },
  logicalHeight: number,
): LogicalPoint {
  return {
    x: clientY - appRect.top,
    y: appRect.left + logicalHeight - clientX,
  };
}

/** True on iOS/iPadOS Safari (including iPadOS pretending to be macOS). */
export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const touchPoints = navigator.maxTouchPoints || 0;
  return /iphone|ipad|ipod/i.test(ua)
    || (/macintosh/i.test(ua) && touchPoints > 1);
}

/** Touch hardware presence, independent of the primary-pointer media query. */
export function hasTouchInput(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
}

/**
 * Whether to show the landscape-lock toolbar button instead of Fullscreen.
 * Desktop Firefox can report touch hardware/coarse pointers on touchscreen
 * laptops, so never infer a phone from pointer capability alone: require a
 * phone-sized viewport with touch input, or an iOS device (iPad included).
 */
export function usesLandscapeLockControl(width: number, height: number): boolean {
  if (isIosDevice()) {
    return true;
  }
  const phone = width <= 700 || height <= 540;
  return phone && hasTouchInput();
}
