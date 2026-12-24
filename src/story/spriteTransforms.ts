import overrideData from '../data/sprite-scale-overrides.json';
import positionData from '../data/sprite-position-overrides.json';
import cnOverrideData from '../data/cn-sprite-overrides.json';
import portraitGradientData from '../data/portrait-gradient-cues.json';
import cnPortraitGradientData from '../data/cn-portrait-gradient-cues.json';
import portraitShakeDelayData from '../data/portrait-shake-delays.json';
import cnPortraitShakeDelayData from '../data/cn-portrait-shake-delays.json';
import portraitDelayData from '../data/portrait-delay-cues.json';
import cnPortraitDelayData from '../data/cn-portrait-delay-cues.json';
import { portraitGradientDurationMarker } from './portraitGradient';
import { portraitShakeDelayMarker } from './portraitEffects';
import { portraitDelayMarker } from './portraitDelay';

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

interface CnSpriteOverrideStory {
  scales?: Record<string, (number | null)[]>;
  positions?: Record<string, ([number, number] | null)[]>;
}
interface CnSpriteOverrideFile {
  stories: Record<string, CnSpriteOverrideStory>;
}
const cnSpriteOverrides = (cnOverrideData as unknown as CnSpriteOverrideFile).stories;

interface PortraitGradientCue {
  /** 1-based physical line in the compiled mirror. */
  line: number;
  /** 1-based raw US script line carrying the picture-prefix gradient tag. */
  rawLine?: number;
  kind: 'show' | 'hide';
  /** Native AVGEffect.delayTime / TweenColor duration in seconds. */
  value: number;
}
interface PortraitGradientFile {
  stories: Record<string, PortraitGradientCue[]>;
}
const portraitGradients = (portraitGradientData as unknown as PortraitGradientFile).stories;
const cnPortraitGradients = (cnPortraitGradientData as unknown as PortraitGradientFile).stories;

interface PortraitShakeCue {
  /** 1-based physical line in the compiled mirror. */
  line: number;
  /** 1-based raw US script line carrying the picture-prefix Shake tag. */
  rawLine?: number;
  /**
   * Native AVGEffect.delayTime seconds for every `shake` token on this line,
   * in portrait order. Zero/non-positive entries keep the plain token.
   */
  delays: number[];
}
interface PortraitShakeFile {
  stories: Record<string, PortraitShakeCue[]>;
}
const portraitShakeDelays = (portraitShakeDelayData as unknown as PortraitShakeFile).stories;
const cnPortraitShakeDelays = (cnPortraitShakeDelayData as unknown as PortraitShakeFile).stories;

interface PortraitDelayCue {
  /** 1-based physical line in the compiled mirror. */
  line: number;
  /** 1-based raw US script line carrying the picture-prefix Delay tag. */
  rawLine?: number;
  /**
   * Native AVGEffect.delayTime seconds for every `delay` token on this line,
   * in portrait order. Zero (bare `<Delay>`) keeps the plain token.
   */
  delays: number[];
}
interface PortraitDelayFile {
  stories: Record<string, PortraitDelayCue[]>;
}
const portraitDelayCues = (portraitDelayData as unknown as PortraitDelayFile).stories;
const cnPortraitDelayCues = (cnPortraitDelayData as unknown as PortraitDelayFile).stories;

export interface ParsedSpriteEffects {
  /**
   * CSS effect class names. Numeric gradient durations and recovered Shake
   * delays are carried as additional `gradient-duration-<seconds>` and
   * `shake-delay-<seconds>` tokens (see portraitGradient.ts and
   * portraitEffects.ts).
   */
  names: string[];
  /** Positive original `<Scale>` override, when present. */
  scale?: number;
  /** Original `<Position>x,y</Position>` layout offset, when present. */
  position?: [number, number];
}

/**
 * Split one compiled `:sprites[...]` entry into character/variant/effects.
 * A transpiler bug left one EN portrait entry (`-69-a-6.txt:258`) with extra
 * `/0/position/` path segments before `,shake`; native raw source there is a
 * valid bare `<Shake>`. Recover the effect words from such malformed tails
 * instead of silently discarding a shake the original script requested.
 */
export function parseCompiledSpriteToken(raw: string): {
  name: string;
  variant: string;
  effectsRaw: string;
} {
  const parts = raw.split('/');
  const [name = '', variant = '', ...rest] = parts;
  if (rest.length <= 1) {
    return { name, variant, effectsRaw: rest[0] ?? '' };
  }
  const seen = new Set<string>();
  const recovered: string[] = [];
  rest.forEach((part) => {
    if (part === '' || Number.isFinite(Number(part))) return;
    part.split(',').filter(Boolean).forEach((effect) => {
      if (seen.has(effect)) return;
      seen.add(effect);
      recovered.push(effect);
    });
  });
  return { name, variant, effectsRaw: recovered.join(',') };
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
    if ((name === 'gradientshow' || name === 'gradienthide') && separator !== -1) {
      const value = Number(token.slice(separator + 1));
      if (Number.isFinite(value) && value > 0) {
        names.push(portraitGradientDurationMarker(value));
      }
    }
    if (name === 'shake' && separator !== -1) {
      const value = Number(token.slice(separator + 1));
      if (Number.isFinite(value) && value > 0) {
        names.push(portraitShakeDelayMarker(value));
      }
    }
    if (name === 'delay' && separator !== -1) {
      const value = Number(token.slice(separator + 1));
      if (Number.isFinite(value) && value > 0) {
        names.push(portraitDelayMarker(value));
      }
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
 * Re-attach native gradient durations to the compiled `:sprites[...]` tokens
 * on the physical lines recorded in src/data/portrait-gradient-cues.json.
 * A compiled line has one gradient effect per affected portrait, in raw order.
 */
function applyGradientDurations(
  markdown: string,
  storyKey: string,
  table: Record<string, PortraitGradientCue[]>,
): string {
  const cues = table[storyKey];
  if (!cues || cues.length === 0) {
    return markdown;
  }
  const byLine = new Map<number, PortraitGradientCue[]>();
  cues.forEach((cue) => {
    const list = byLine.get(cue.line) ?? [];
    list.push(cue);
    byLine.set(cue.line, list);
  });
  const lines = markdown.split('\n');
  byLine.forEach((lineCues, physicalLine) => {
    const index = physicalLine - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const match = /:sprites\[([^\]]*)\]/.exec(lines[index]);
    if (!match) {
      return;
    }
    // `position`/`scale` overrides may already have rewritten this token;
    // gradient names themselves are never changed by those transforms.
    const tokenTexts = match[1].split('|');
    const cuesByKind = new Map<string, PortraitGradientCue[]>();
    lineCues.forEach((cue) => {
      const name = cue.kind === 'show' ? 'gradientshow' : 'gradienthide';
      const list = cuesByKind.get(name) ?? [];
      list.push(cue);
      cuesByKind.set(name, list);
    });
    const used = new Map<string, number>();
    const enriched = tokenTexts.map((token) => {
      const parts = token.split('/');
      if (parts.length < 3) {
        return token;
      }
      const effects = parts[2].split(',').filter(Boolean).map((effect) => {
        const name = effect.split('=')[0];
        if (name !== 'gradientshow' && name !== 'gradienthide') {
          return effect;
        }
        const queue = cuesByKind.get(name) ?? [];
        const cursor = used.get(name) ?? 0;
        const cue = queue[cursor];
        if (!cue) {
          return effect;
        }
        used.set(name, cursor + 1);
        return `${name}=${cue.value}`;
      });
      return `${parts[0]}/${parts[1]}/${effects.join(',')}`;
    });
    lines[index] = `${lines[index].slice(0, match.index)}:sprites[${enriched.join('|')}]${lines[index].slice(match.index + match[0].length)}`;
  });
  return lines.join('\n');
}

/** EN mirror: raw-recovered native gradient durations for every mapped token. */
export function applyPortraitGradientDurations(markdown: string, storyKey: string): string {
  return applyGradientDurations(markdown, storyKey, portraitGradients);
}

/** CN mirror: EN durations relocated through structural line alignment. */
export function applyPortraitGradientDurationsCn(markdown: string, storyKey: string): string {
  return applyGradientDurations(markdown, storyKey, cnPortraitGradients);
}

/**
 * Re-attach native PicShake delays (`<Shake>N</Shake>`) to the compiled
 * `:sprites[...]` tokens on the physical lines recorded in a cue table.
 * `delays` aligns with that line's `shake` tokens in portrait order; a
 * positive value becomes `shake=N` and zero keeps the plain token.
 */
function applyShakeDelays(
  markdown: string,
  storyKey: string,
  table: Record<string, PortraitShakeCue[]>,
): string {
  const cues = table[storyKey];
  if (!cues || cues.length === 0) {
    return markdown;
  }
  const byLine = new Map<number, number[]>();
  cues.forEach((cue) => {
    byLine.set(cue.line, cue.delays);
  });
  const lines = markdown.split('\n');
  byLine.forEach((delays, physicalLine) => {
    const index = physicalLine - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const match = /:sprites\[([^\]]*)\]/.exec(lines[index]);
    if (!match) {
      return;
    }
    let cursor = 0;
    const enriched = match[1].split('|').map((token) => {
      const parts = token.split('/');
      if (parts.length < 3) {
        return token;
      }
      const effects = parts[2].split(',').filter(Boolean).map((effect) => {
        if (effect.split('=')[0] !== 'shake') {
          return effect;
        }
        const delay = delays[cursor];
        cursor += 1;
        return typeof delay === 'number' && delay > 0 ? `shake=${delay}` : 'shake';
      });
      return `${parts[0]}/${parts[1]}/${effects.join(',')}`;
    });
    lines[index] = `${lines[index].slice(0, match.index)}:sprites[${enriched.join('|')}]${lines[index].slice(match.index + match[0].length)}`;
  });
  return lines.join('\n');
}

/**
 * EN mirror: raw-recovered native PicShake delays on the physical lines in
 * src/data/portrait-shake-delays.json.
 */
export function applyPortraitShakeDelays(markdown: string, storyKey: string): string {
  return applyShakeDelays(markdown, storyKey, portraitShakeDelays);
}

/**
 * CN mirror: EN native PicShake delays relocated onto CN physical lines by
 * structural alignment in src/data/cn-portrait-shake-delays.json. Divergent
 * or portrait/token-mismatched cues are omitted there and stay immediate.
 */
export function applyPortraitShakeDelaysCn(markdown: string, storyKey: string): string {
  return applyShakeDelays(markdown, storyKey, cnPortraitShakeDelays);
}

/**
 * Re-attach native PicDelay seconds (`<Delay>N</Delay>`) to the compiled
 * `:sprites[...]` tokens on the physical lines recorded in a cue table.
 * `delays` aligns with that line's `delay` tokens in portrait order; a
 * positive value becomes `delay=N` and zero/bare keeps the plain token.
 */
function applyPortraitDelayDurations(
  markdown: string,
  storyKey: string,
  table: Record<string, PortraitDelayCue[]>,
): string {
  const cues = table[storyKey];
  if (!cues || cues.length === 0) {
    return markdown;
  }
  const byLine = new Map<number, number[]>();
  cues.forEach((cue) => {
    byLine.set(cue.line, cue.delays);
  });
  const lines = markdown.split('\n');
  byLine.forEach((delays, physicalLine) => {
    const index = physicalLine - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const match = /:sprites\[([^\]]*)\]/.exec(lines[index]);
    if (!match) {
      return;
    }
    let cursor = 0;
    const enriched = match[1].split('|').map((token) => {
      const parts = token.split('/');
      if (parts.length < 3) {
        return token;
      }
      const effects = parts[2].split(',').filter(Boolean).map((effect) => {
        if (effect.split('=')[0] !== 'delay') {
          return effect;
        }
        const delay = delays[cursor];
        cursor += 1;
        return typeof delay === 'number' && delay > 0 ? `delay=${delay}` : 'delay';
      });
      return `${parts[0]}/${parts[1]}/${effects.join(',')}`;
    });
    lines[index] = `${lines[index].slice(0, match.index)}:sprites[${enriched.join('|')}]${lines[index].slice(match.index + match[0].length)}`;
  });
  return lines.join('\n');
}

/**
 * EN mirror: raw-recovered native PicDelay seconds on the physical lines in
 * src/data/portrait-delay-cues.json.
 */
export function applyPortraitDelayCues(markdown: string, storyKey: string): string {
  return applyPortraitDelayDurations(markdown, storyKey, portraitDelayCues);
}

/**
 * CN mirror: EN native PicDelay seconds relocated onto CN physical lines by
 * structural alignment in src/data/cn-portrait-delay-cues.json. Unmapped or
 * portrait/token-mismatched cues are omitted there and stay immediate.
 */
export function applyPortraitDelayCuesCn(markdown: string, storyKey: string): string {
  return applyPortraitDelayDurations(markdown, storyKey, cnPortraitDelayCues);
}

function applyOccurrenceOverrides(
  markdown: string,
  scalesByOccurrence: Record<string, (number | null)[]> | undefined,
  positionsByOccurrence: Record<string, ([number, number] | null)[]> | undefined,
): string {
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

/**
 * Enrich a story's Markdown in memory before compilation, preserving the
 * original per-portrait scales without changing the mirrored script files.
 */
export function applySpriteScaleOverrides(markdown: string, storyKey: string): string {
  const withScale = applyOccurrenceOverrides(
    markdown,
    scaleOverrides[storyKey],
    positionOverrides[storyKey],
  );
  const withShakeDelays = applyPortraitShakeDelays(withScale, storyKey);
  const withGradientDurations = applyPortraitGradientDurations(withShakeDelays, storyKey);
  return applyPortraitDelayCues(withGradientDurations, storyKey);
}

/**
 * Chinese-backend equivalent. `src/data/cn-sprite-overrides.json` relocates
 * the EN per-portrait overrides onto CN `:sprites[...]` occurrence ordinals
 * through structural line alignment; unmapped/divergent occurrences have no
 * entry and are left untouched.
 */
export function applySpriteScaleOverridesCn(markdown: string, storyKey: string): string {
  const story = cnSpriteOverrides[storyKey];
  const withOverrides = story
    ? applyOccurrenceOverrides(markdown, story.scales, story.positions)
    : markdown;
  const withShakeDelays = applyPortraitShakeDelaysCn(withOverrides, storyKey);
  const withGradientDurations = applyPortraitGradientDurationsCn(withShakeDelays, storyKey);
  return applyPortraitDelayCuesCn(withGradientDurations, storyKey);
}
