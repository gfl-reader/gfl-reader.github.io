/**
 * Device-normalized geometry for the reader's dialogue box.
 *
 * The native reference frame is 1264x711, where one design vmin is 7.11px.
 * Scaling by the long viewport edge keeps that default pixel size on 16:9
 * desktops (exactly 7.11px at 1264x711) while both orientations of a phone
 * share the same logical size instead of shrinking by the shorter edge:
 *   - 844-long phone: 844 / 1264 = 0.6677 -> 1vmin-equivalent = 4.7475px
 *     (body text 17.31px, native-proportional 125.5px outer box height).
 *   - 390-long portrait phone: same 4.7475px; width is clamped by the safe
 *     side margins instead of being stretched edge-to-edge.
 * A small floor keeps very narrow tiny screens readable.
 */
export const READER_REFERENCE_WIDTH = 1264;
export const READER_REFERENCE_HEIGHT = 711;
/** 7.11px / 1264px: design vmin per CSS pixel of the long viewport edge. */
export const READER_DIALOG_VMIN_SLOPE = 0.005625;
/** 0.65 design px * 7.11px: readability floor for very small viewports. */
export const READER_DIALOG_MIN_VMIN_PX = 4.6215;
/** Native default text viewport height in design vmin units. */
export const READER_DEFAULT_TEXT_VMIN = 17.914;
/** Native raised speaker/name tab height in design vmin units. */
export const READER_NARRATOR_VMIN = 3.657;
/** Native gap between the speaker tab row and dialogue text, design vmin. */
export const READER_TEXT_TOP_MARGIN_VMIN = 4.45;
/** Header space above the text that scales with the UI size setting. */
export const READER_HEADER_VMIN = READER_NARRATOR_VMIN + READER_TEXT_TOP_MARGIN_VMIN;
export type ReaderDialogScaleMode = 'normalized' | 'native';

/** CSS-pixel value equivalent to one design vmin, normalized by device size. */
export function readerDialogVmin(
  viewportWidth: number,
  viewportHeight: number,
  mode: ReaderDialogScaleMode = 'normalized',
): number {
  if (mode === 'native') {
    const width = Number.isFinite(viewportWidth) ? viewportWidth : 0;
    const height = Number.isFinite(viewportHeight) ? viewportHeight : 0;
    return Math.min(width, height) / 100;
  }
  const longEdge = Math.max(
    Number.isFinite(viewportWidth) ? viewportWidth : 0,
    Number.isFinite(viewportHeight) ? viewportHeight : 0,
  );
  return Math.max(READER_DIALOG_MIN_VMIN_PX, longEdge * READER_DIALOG_VMIN_SLOPE);
}

/**
 * Default dialogue text viewport height in CSS pixels. The outer dialogue box
 * keeps its native height while the speaker tab and its top margin shrink with
 * `uiScale`, so the text viewport reclaims that space and starts higher up.
 */
export function defaultReaderTextHeight(
  viewportWidth: number,
  viewportHeight: number,
  mode: ReaderDialogScaleMode = 'normalized',
  uiScale: number = 1,
): number {
  const scale = Number.isFinite(uiScale) ? Math.min(1.5, Math.max(0.5, uiScale)) : 1;
  const header = READER_HEADER_VMIN * (1 - scale);
  return (READER_DEFAULT_TEXT_VMIN + header)
    * readerDialogVmin(viewportWidth, viewportHeight, mode);
}

/** CSS media-query condition for the normalized (phone/compact) layout.
 * Viewport geometry only: desktop Firefox can report `(pointer: coarse)` on
 * touch-capable hardware, which must not switch the whole app to phone layout. */
export const READER_NORMALIZED_LAYOUT_QUERY = '(max-width: 700px), (max-height: 540px)';
export const COMPACT_LAYOUT_MAX_WIDTH = 700;
export const COMPACT_LAYOUT_MAX_HEIGHT = 540;

export function isCompactViewport(width: number, height: number): boolean {
  return (Number.isFinite(width) && width <= COMPACT_LAYOUT_MAX_WIDTH)
    || (Number.isFinite(height) && height <= COMPACT_LAYOUT_MAX_HEIGHT);
}

export function readerUsesNormalizedLayout(
  width?: number,
  height?: number,
): boolean {
  if (width === undefined && height === undefined && typeof window === 'undefined') {
    return false;
  }
  const w = width ?? window.innerWidth;
  const h = height ?? window.innerHeight;
  // Landscape phones (including Safari's forced-landscape fallback) use the
  // native horizontal vmin dialogue geometry, not the taller portrait-phone
  // long-edge normalization.
  if (w > h) {
    return false;
  }
  return isCompactViewport(w, h);
}
