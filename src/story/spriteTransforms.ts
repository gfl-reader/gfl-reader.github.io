import overrideData from '../data/sprite-scale-overrides.json';
import positionData from '../data/sprite-position-overrides.json';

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
type PositionOverrideTable = Record<string, Record<string, ([number, number] | null)[]>>;
const positionOverrides = positionData as unknown as PositionOverrideTable;

export interface ParsedSpriteEffects {
  /** CSS effect class names only. */
  names: string[];
  /** Positive original `<Scale>` override, when present. */
  scale?: number;
  /** Original `<Position>x,y</Position>` layout offset, when present. */
  position?: [number, number];
}

/** Parse the `/effect,effect=value` suffix of an interpreter sprite token. */
export function parseSpriteEffects(raw: string | undefined): ParsedSpriteEffects {
  const names: string[] = [];
  let scale: number | undefined;
  let position: [number, number] | undefined;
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
    if (name === 'position' && separator !== -1) {
      const coordinates = token.slice(separator + 1).split(':').map(Number);
      if (coordinates.length === 2 && coordinates.every(Number.isFinite)) {
        position = [coordinates[0], coordinates[1]];
      }
    }
  });
  return {
    names,
    ...(scale !== undefined ? { scale } : {}),
    ...(position !== undefined ? { position } : {}),
  };
}

function attachValue(token: string, name: 'scale' | 'position', value: string): string {
  const parts = token.split('/');
  if (parts.length < 2 || parts[0] === '') {
    return token;
  }
  const effects = (parts[2] ?? '').split(',').filter(Boolean)
    .map((effect) => (effect === name ? `${name}=${value}` : effect));
  if (!effects.some((effect) => effect.startsWith(`${name}=`))) {
    effects.push(`${name}=${value}`);
  }
  return `${parts[0]}/${parts[1]}/${effects.join(',')}`;
}

/**
 * Enrich a story's Markdown in memory before compilation, preserving the
 * original per-portrait scales without changing the mirrored script files.
 */
export function applySpriteScaleOverrides(markdown: string, storyKey: string): string {
  const scalesByOccurrence = scaleOverrides[storyKey];
  const positionsByOccurrence = positionOverrides[storyKey];
  if (!scalesByOccurrence && !positionsByOccurrence) {
    return markdown;
  }
  let occurrence = 0;
  return markdown.replace(/:sprites\[([^\]]*)\]/g, (whole, contents: string) => {
    const key = String(occurrence);
    const scales = scalesByOccurrence?.[key];
    const positions = positionsByOccurrence?.[key];
    occurrence += 1;
    if (!scales && !positions) {
      return whole;
    }
    const tokens = contents.split('|').map((token, index) => {
      const scale = scales?.[index];
      const position = positions?.[index];
      let enriched = token;
      if (typeof scale === 'number') {
        enriched = attachValue(enriched, 'scale', String(scale));
      }
      if (position) {
        enriched = attachValue(enriched, 'position', `${position[0]}:${position[1]}`);
      }
      return enriched;
    });
    return `:sprites[${tokens.join('|')}]`;
  });
}
