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

/** Single UI reference frame: 1920x1080 (1vmin = 10.8px there). */
export const UI_REFERENCE_LONG_EDGE = 1920;
export const UI_REFERENCE_SHORT_EDGE = 1080;
export const UI_REFERENCE_VMIN = 10.8;
/** Readability floor equivalent to 3px in the reference frame. */
export const UI_MIN_VIEWPORT_SCALE = 3 / UI_REFERENCE_VMIN;

/**
 * Uniform short-edge UI scale relative to 1920x1080: 1x at 1920x1080, 2x at
 * 3840x2160, and identical across phone rotation (390x844 vs 844x390). Using
 * the short edge keeps the default dialogue box height proportional on phones
 * instead of growing with the tall portrait axis.
 */
export function readerViewportScale(width: number, height: number): number {
  return Math.max(
    UI_MIN_VIEWPORT_SCALE,
    Math.min(width, height) / UI_REFERENCE_SHORT_EDGE,
  );
}

/** True while the CSS-rotated fake landscape fallback is active. */
export function forceLandscapeActive(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  if (!document.documentElement.classList.contains('force-landscape')) {
    return false;
  }
  const app = document.getElementById('app');
  if (app && typeof getComputedStyle === 'function') {
    // Prefer the computed transform of #app (the same element
    // logicalViewportSize uses) over the physical orientation media query:
    // native landscape lock leaves an identity transform even while the class
    // is present, whereas CSS applies rotate(90deg) in the fallback.
    const { transform } = getComputedStyle(app);
    return Boolean(transform) && transform !== 'none'
      && !/^matrix\(1,\s*0,\s*0,\s*1,\s*0,\s*0\)$/.test(transform);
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

let cachedBahnschrift: boolean | undefined;

/** True when Bahnschrift is installed (Windows); other platforms need a native condensed stack. */
export function hasBahnschrift(): boolean {
  if (cachedBahnschrift !== undefined) {
    return cachedBahnschrift;
  }
  if (typeof document === 'undefined') {
    return false;
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return false;
  }
  const sample = 'MENU LOG AUTO HIDE';
  const width = (font: string) => {
    ctx.font = font;
    return ctx.measureText(sample).width;
  };
  // Compare against two independent generic fallbacks: without Bahnschrift,
  // `72px Bahnschrift` resolves to the browser default (not monospace), which
  // would otherwise false-positive on Safari and Android Chromium.
  cachedBahnschrift = Math.abs(width('72px Bahnschrift, monospace') - width('72px monospace')) > 1
    && Math.abs(width('72px Bahnschrift, serif') - width('72px serif')) > 1;
  return cachedBahnschrift;
}

/** CSS 100lvh minus the currently visible viewport height (Safari bottom chrome). */
export function browserChromeGuard(): number {
  if (typeof document === 'undefined') {
    return 0;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;height:100lvh;width:0;pointer-events:none;';
  document.body.appendChild(probe);
  const lvh = probe.getBoundingClientRect().height;
  probe.remove();
  return Number.isFinite(lvh) ? Math.max(0, lvh - window.innerHeight) : 0;
}

/** True on WebKit/Safari without a Chromium engine (UI font double-condense guard). */
export function usesWebkitFontEngine(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent;
  return /Safari/i.test(ua)
    && !/Chrome|Chromium|Edg\/|OPR\/|SamsungBrowser/i.test(ua);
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
