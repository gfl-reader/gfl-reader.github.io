/**
 * Some mirrored portrait PNGs carry a baked, near-transparent white glow in
 * their four canvas corners (alpha 1..4/255). It is invisible in some viewers
 * and a faint corner haze over dark scenes/cards in others. Rather than edit
 * the remote/mirrored PNGs, clamp those low alpha values to zero at render
 * time with an SVG component-transfer filter; real antialiased edges (alpha
 * above 8/255) are left byte-exact.
 */
export const PORTRAIT_GLOW_FILTER_ID = 'portrait-glow-cleanup';
export const PORTRAIT_GLOW_ALPHA_CUTOFF = 8;
export const PORTRAIT_GLOW_FILTER_CSS = `url(#${PORTRAIT_GLOW_FILTER_ID})`;
export const PORTRAIT_GLOW_TABLE_VALUES = Array.from(
  { length: 256 },
  (_, index) => (index <= PORTRAIT_GLOW_ALPHA_CUTOFF ? '0' : (index / 255).toFixed(6)),
).join(' ');
