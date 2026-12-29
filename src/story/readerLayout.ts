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
import { readerViewportScale, UI_REFERENCE_VMIN } from './viewport';

/** 10.8px / 1920px: design vmin per CSS pixel of the 1920x1080 reference. */
export const READER_DIALOG_VMIN_SLOPE = UI_REFERENCE_VMIN / 1920;
/** 0.2778 * 10.8px: readability floor for degenerate/tiny viewports. */
export const READER_DIALOG_MIN_VMIN_PX = 3;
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
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 0;
  const height = Number.isFinite(viewportHeight) ? viewportHeight : 0;
  return Math.max(
    READER_DIALOG_MIN_VMIN_PX,
    UI_REFERENCE_VMIN * readerViewportScale(width, height),
  );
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

export const COMPACT_LAYOUT_MAX_WIDTH = 700;
export const COMPACT_LAYOUT_MAX_HEIGHT = 540;

export function isCompactViewport(width: number, height: number): boolean {
  return (Number.isFinite(width) && width <= COMPACT_LAYOUT_MAX_WIDTH)
    || (Number.isFinite(height) && height <= COMPACT_LAYOUT_MAX_HEIGHT);
}

/**
 * The reader uses one long-edge normalized unit at every viewport size and
 * orientation (1920x1080 reference), so both portrait and landscape phones
 * keep identical UI proportions; only the box geometry stays horizontal in
 * landscape. Kept for callers/tests of the legacy layout helper.
 */
export function readerUsesNormalizedLayout(): boolean {
  return true;
}
