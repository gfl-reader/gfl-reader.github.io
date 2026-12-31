/**
 * Legacy compiled `.fade-in` animation state for one story turn. A native
 * BlackMask/white cue on the first paragraph of a raw line suppresses the CSS
 * fade, but later paragraphs of that same raw line retain `.fade-in` with no
 * new native cue. Keeping suppression for the whole class episode prevents
 * the CSS fade from starting late on the second paragraph.
 */
// eslint-disable-next-line import/prefer-default-export
export function nextCompiledFadeSuppression(
  previous: boolean,
  hasCompiledFadeClass: boolean,
  nativeMaskCueThisTurn: boolean,
): boolean {
  return hasCompiledFadeClass && (previous || nativeMaskCueThisTurn);
}
