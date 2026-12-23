import overrideData from '../data/sprite-scale-overrides.json';

/**
 * Numeric `<Scale>` overrides extracted from the original story scripts.
 *
 * The mirrored Markdown kept only effect tag names (`scale`), losing values
 * such as 1.27 or 0.9. The cutscene interpreter applies those values with
 * `portraitImg.style.scale = shouldScale`. Keys are story filenames, then the
 * zero-based `:sprites[...]` occurrence in that script; values align with the
 * portraits inside the occurrence (null = no explicit scale).
 */
type ScaleOverrideTable = Record<string, Record<string, (number | null)[]>>;
const scaleOverrides = overrideData as ScaleOverrideTable;

export interface ParsedSpriteEffects {
  /** CSS effect class names only. */
  names: string[];
  /** Positive original `<Scale>` override, when present. */
  scale?: number;
}

/** Parse the `/effect,effect=value` suffix of an interpreter sprite token. */
export function parseSpriteEffects(raw: string | undefined): ParsedSpriteEffects {
  const names: string[] = [];
  let scale: number | undefined;
  (raw ?? '').split(',').filter(Boolean).forEach((token) => {
    const separator = token.indexOf('=');
    const name = separator === -1 ? token : token.slice(0, separator);
    if (name !== '') {
      names.push(name);
    }
    if (name === 'scale' && separator !== -1) {
      const value = Number(token.slice(separator + 1));
      if (Number.isFinite(value) && value > 0) {
        scale = value;
      }
    }
  });
  return scale === undefined ? { names } : { names, scale };
}

function attachScale(token: string, scale: number): string {
  const parts = token.split('/');
  if (parts.length < 2 || parts[0] === '') {
    return token;
  }
  const effects = (parts[2] ?? '').split(',').filter(Boolean)
    .map((effect) => (effect === 'scale' ? `scale=${scale}` : effect));
  if (!effects.some((effect) => effect.startsWith('scale='))) {
    effects.push(`scale=${scale}`);
  }
  return `${parts[0]}/${parts[1]}/${effects.join(',')}`;
}

/**
 * Enrich a story's Markdown in memory before compilation, preserving the
 * original per-portrait scales without changing the mirrored script files.
 */
export function applySpriteScaleOverrides(markdown: string, storyKey: string): string {
  const overrides = scaleOverrides[storyKey];
  if (!overrides) {
    return markdown;
  }
  let occurrence = 0;
  return markdown.replace(/:sprites\[([^\]]*)\]/g, (whole, contents: string) => {
    const scales = overrides[String(occurrence)];
    occurrence += 1;
    if (!scales) {
      return whole;
    }
    const tokens = contents.split('|').map((token, index) => {
      const scale = scales[index];
      return typeof scale === 'number' ? attachScale(token, scale) : token;
    });
    return `:sprites[${tokens.join('|')}]`;
  });
}
