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

/** CSS-pixel value equivalent to one design vmin, normalized by device size. */
export function readerDialogVmin(
  viewportWidth: number,
  viewportHeight: number,
): number {
  const longEdge = Math.max(
    Number.isFinite(viewportWidth) ? viewportWidth : 0,
    Number.isFinite(viewportHeight) ? viewportHeight : 0,
  );
  return Math.max(READER_DIALOG_MIN_VMIN_PX, longEdge * READER_DIALOG_VMIN_SLOPE);
}

/** Default dialogue text viewport height in CSS pixels. */
export function defaultReaderTextHeight(
  viewportWidth: number,
  viewportHeight: number,
): number {
  return READER_DEFAULT_TEXT_VMIN * readerDialogVmin(viewportWidth, viewportHeight);
}
