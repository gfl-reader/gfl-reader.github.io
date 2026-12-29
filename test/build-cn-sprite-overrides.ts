/**
 * Build src/data/cn-sprite-overrides.json: per-portrait EN Scale/Position
 * overrides relocated onto CN `:sprites[...]` occurrence ordinals through the
 * structural EN -> CN compiled-line alignment.
 *
 * Run: pnpm exec vite-node test/build-cn-sprite-overrides.ts
 */
import fs from 'node:fs';
import scaleData from '../src/data/sprite-scale-overrides.json';
import positionData from '../src/data/sprite-position-overrides.json';
import {
  alignCompiledStories,
  dialogueLengthCorrelation,
  parseCompiledStory,
  type AlignedPair,
  type StoryRecord,
} from '../src/story/cnLineAlignment';

type ScaleRow = (number | null)[];
type PositionRow = ([number, number] | null)[];

// Context-verified manual anchors where translation merges EN pages on one CN line.
const MANUAL_RELOCATIONS: Record<string, Record<number, number>> = {
  '-64-3-4.txt': { 23: 72 },
};

const scaleOverrides = scaleData as Record<string, Record<string, ScaleRow>>;
const positionOverrides = positionData as unknown as Record<string, Record<string, PositionRow>>;

interface SpriteOccurrence {
  ordinal: number;
  /** 1-based physical line in the compiled markdown file. */
  line: number;
  tokens: string[];
  /** Token character slot: `char/id/effects` -> `char`. */
  chars: string[];
  /** Character + sprite variant: `char/id/effects` -> `char/id`. */
  cleaned: string[];
}

interface TokenMapping {
  /** EN token index -> CN token index, or null when not provably corresponding. */
  mapping: number[] | null;
  kind: string;
  reason?: string;
}

interface UnmappedOccurrence {
  enOccurrence: number;
  enLine: number;
  reason: string;
}

interface StoryEntry {
  scales: Record<string, ScaleRow>;
  positions: Record<string, PositionRow>;
  unmapped: UnmappedOccurrence[];
}

function occurrences(text: string): SpriteOccurrence[] {
  const lineStarts: number[] = [0];
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\n') {
      lineStarts.push(index + 1);
    }
  }
  const lineOf = (offset: number): number => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (lineStarts[mid] <= offset) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low + 1;
  };
  const result: SpriteOccurrence[] = [];
  const pattern = /:sprites\[([^\]]*)\]/g;
  let match = pattern.exec(text);
  while (match !== null) {
    const tokens = match[1].split('|');
    result.push({
      ordinal: result.length,
      line: lineOf(match.index),
      tokens,
      chars: tokens.map((token) => token.split('/')[0]),
      cleaned: tokens.map((token) => token.split('/').slice(0, 2).join('/')),
    });
    match = pattern.exec(text);
  }
  return result;
}

/**
 * Match EN portrait tokens to CN tokens in the same aligned line. Exact
 * character slots are matched in order; the same character with a different
 * CN sprite variant id (e.g. ART556/0 -> ART556/4) still corresponds to the
 * same dialogue portrait. Reordered characters are matched only when each
 * character is unique on the line. Any other shape is left unmapped.
 */
function mapSpriteTokens(en: SpriteOccurrence, cn: SpriteOccurrence): TokenMapping {
  if (en.tokens.length !== cn.tokens.length) {
    return { mapping: null, kind: 'token-count-mismatch', reason: 'token-count-mismatch' };
  }
  const count = en.tokens.length;
  // Empty character slots (`/0/`) map only to the same placeholder; the
  // runtime never enriches them, but the occurrence itself is still aligned.
  const sameChars = en.chars.every((char, index) => char === cn.chars[index]);
  if (sameChars) {
    const mapping = Array.from({ length: count }, (_, index) => index);
    const sameRaw = en.tokens.every((token, index) => token === cn.tokens[index]);
    if (sameRaw) {
      return { mapping, kind: 'exact' };
    }
    const sameCleaned = en.cleaned.every((token, index) => token === cn.cleaned[index]);
    return {
      mapping,
      kind: sameCleaned ? 'same-cleaned-different-effects' : 'same-character-different-variant',
    };
  }
  const mapping = Array.from({ length: count }, () => -1);
  const used = new Set<number>();
  for (let enIndex = 0; enIndex < count; enIndex += 1) {
    const char = en.chars[enIndex];
    if (char === '') {
      return { mapping: null, kind: 'sprite-character-mismatch', reason: 'sprite-character-mismatch' };
    }
    const candidates: number[] = [];
    cn.chars.forEach((cnChar, cnIndex) => {
      if (cnChar === char) {
        candidates.push(cnIndex);
      }
    });
    if (candidates.length !== 1 || used.has(candidates[0])) {
      return { mapping: null, kind: 'sprite-character-mismatch', reason: 'sprite-character-mismatch' };
    }
    const [cnIndex] = candidates;
    mapping[enIndex] = cnIndex;
    used.add(cnIndex);
  }
  return { mapping, kind: 'reordered-characters' };
}

function sameRow<T>(a: readonly (T | null)[], b: readonly (T | null)[]): boolean {
  return a.length === b.length && a.every((value, index) => {
    const other = b[index];
    if (Array.isArray(value) && Array.isArray(other)) {
      return value.length === other.length
        && value.every((part, partIndex) => part === other[partIndex]);
    }
    return value === other;
  });
}

function normalizedScales(
  row: ScaleRow | undefined,
  mapping: readonly number[],
  tokenCount: number,
): ScaleRow {
  const result = Array.from<null | number>({ length: tokenCount }).fill(null);
  mapping.forEach((cnIndex, enIndex) => {
    const value = row?.[enIndex];
    result[cnIndex] = typeof value === 'number' ? value : null;
  });
  return result;
}

function normalizedPositions(
  row: PositionRow | undefined,
  mapping: readonly number[],
  tokenCount: number,
): PositionRow {
  const result = Array.from<[number, number] | null>({ length: tokenCount }).fill(null);
  mapping.forEach((cnIndex, enIndex) => {
    const value = row?.[enIndex];
    result[cnIndex] = value ? [value[0], value[1]] : null;
  });
  return result;
}

function countValues(rows: Iterable<ScaleRow | PositionRow>): number {
  let total = 0;
  Array.from(rows).forEach((row) => {
    row.forEach((value) => {
      if (value !== null) {
        total += 1;
      }
    });
  });
  return total;
}

function hasValues<T>(row: readonly (T | null)[]): boolean {
  return row.some((value) => value !== null);
}

/**
 * Same divergence guard as the CN cue relocation generator: when EN and CN
 * scripts are structurally far apart, whole-story line alignment is not
 * trustworthy enough to relocate visual overrides.
 */
function isDivergent(
  enRecords: readonly StoryRecord[],
  cnRecords: readonly StoryRecord[],
  pairs: readonly AlignedPair[],
): boolean {
  const enDialogues = enRecords.filter((record) => record.kind === 'dialogue').length;
  const cnDialogues = cnRecords.filter((record) => record.kind === 'dialogue').length;
  const correlation = dialogueLengthCorrelation(pairs);
  const dialoguePairs = pairs.filter((pair) => pair.en.kind === 'dialogue' && pair.cn.kind === 'dialogue');
  const ratio = enDialogues > 0 ? cnDialogues / enDialogues : 1;
  // Match the CN effect relocation guard: moderate splits/merges align reliably.
  return (enDialogues >= 5 && (ratio < 0.5 || ratio > 2))
    || (dialoguePairs.length >= 20 && correlation !== null && correlation < 0.55);
}

function sortedNumericRecord<T>(record: Record<string, T>): Record<string, T> {
  const result: Record<string, T> = {};
  Object.keys(record).sort((a, b) => Number(a) - Number(b)).forEach((key) => {
    result[key] = record[key];
  });
  return result;
}

function main() {
  const storyKeys = new Set([...Object.keys(scaleOverrides), ...Object.keys(positionOverrides)]);
  const storiesByKey = [...storyKeys].sort();
  const stories: Record<string, StoryEntry> = {};
  const reasons: Record<string, number> = {};
  const matchKinds: Record<string, number> = {};
  const counts = {
    stories: storiesByKey.length,
    mappedStories: 0,
    storiesWithUnmapped: 0,
    overrideOccurrences: 0,
    mappedOccurrences: 0,
    unmappedOccurrences: 0,
    mappedSourceValues: 0,
    generatedValues: 0,
  };
  storiesByKey.forEach((story) => {
    const enOverrideKeys = [...new Set([
      ...Object.keys(scaleOverrides[story] ?? {}),
      ...Object.keys(positionOverrides[story] ?? {}),
    ])].sort((a, b) => Number(a) - Number(b));
    const entry: StoryEntry = { scales: {}, positions: {}, unmapped: [] };
    stories[story] = entry;
    counts.overrideOccurrences += enOverrideKeys.length;

    const enPath = `public/stories/${story}`;
    const cnPath = `public/stories-cn/${story}`;
    const enSource = fs.readFileSync(enPath, 'utf8');
    const enOccurrences = occurrences(enSource);
    if (!fs.existsSync(cnPath)) {
      enOverrideKeys.forEach((key) => {
        const enOrdinal = Number(key);
        entry.unmapped.push({
          enOccurrence: enOrdinal,
          enLine: enOccurrences[enOrdinal]?.line ?? 0,
          reason: 'no-cn-counterpart-story',
        });
      });
      return;
    }
    const cnSource = fs.readFileSync(cnPath, 'utf8');
    const cnOccurrences = occurrences(cnSource);
    const enRecords = parseCompiledStory(enSource);
    const cnRecords = parseCompiledStory(cnSource);
    const pairs = alignCompiledStories(enRecords, cnRecords);
    const pairByEn = new Map<number, AlignedPair>();
    pairs.forEach((pair) => {
      if (!pairByEn.has(pair.en.physical)) {
        pairByEn.set(pair.en.physical, pair);
      }
    });
    const divergent = isDivergent(enRecords, cnRecords, pairs);

    enOverrideKeys.forEach((ordinalKey) => {
      const enOrdinal = Number(ordinalKey);
      const reject = (reason: string, enLine: number) => {
        entry.unmapped.push({ enOccurrence: enOrdinal, enLine, reason });
      };
      const en = enOccurrences[enOrdinal];
      if (!en) {
        reject('source-occurrence-not-found', 0);
        return;
      }
      if (divergent) {
        reject('divergent-cn-counterpart', en.line);
        return;
      }
      const pair = pairByEn.get(en.line);
      if (!pair) {
        reject('no-corresponding-cn-line', en.line);
        return;
      }
      if (pair.en.kind !== 'dialogue' || pair.cn.kind !== 'dialogue') {
        reject('target-kind-mismatch', en.line);
        return;
      }
      if (pair.score < 18) {
        reject('low-confidence-alignment', en.line);
        return;
      }
      const manualCnLine = MANUAL_RELOCATIONS[story]?.[enOrdinal];
      const cnAtLine = cnOccurrences.filter(
        (occurrence) => occurrence.line === (manualCnLine ?? pair.cn.physical),
      );
      if (cnAtLine.length === 0) {
        reject('target-occurrence-missing', en.line);
        return;
      }
      if (cnAtLine.length > 1) {
        reject('target-occurrence-ambiguous', en.line);
        return;
      }
      const cn = cnAtLine[0];
      const tokenMapping = mapSpriteTokens(en, cn);
      if (!tokenMapping.mapping) {
        reject(tokenMapping.reason ?? 'token-mapping-failed', en.line);
        return;
      }
      const enScales = scaleOverrides[story]?.[ordinalKey];
      const enPositions = positionOverrides[story]?.[ordinalKey];
      const tokenMap = tokenMapping.mapping;
      const targetScales = normalizedScales(enScales, tokenMap, cn.tokens.length);
      const targetPositions = normalizedPositions(enPositions, tokenMap, cn.tokens.length);
      const targetKey = String(cn.ordinal);
      const conflicts = (
        hasValues(targetScales) && entry.scales[targetKey] !== undefined
        && !sameRow(entry.scales[targetKey], targetScales)
      ) || (
        hasValues(targetPositions) && entry.positions[targetKey] !== undefined
        && !sameRow(entry.positions[targetKey], targetPositions)
      );
      if (conflicts) {
        reject('conflicting-overrides', en.line);
        return;
      }
      // Several EN lines can collapse onto one CN dialogue line; only
      // identical per-token overrides merge safely.
      if (hasValues(targetScales)) {
        entry.scales[targetKey] = targetScales;
        counts.mappedSourceValues += targetScales.filter((value) => value !== null).length;
      }
      if (hasValues(targetPositions)) {
        entry.positions[targetKey] = targetPositions;
        counts.mappedSourceValues += targetPositions.filter((value) => value !== null).length;
      }
      counts.mappedOccurrences += 1;
      matchKinds[tokenMapping.kind] = (matchKinds[tokenMapping.kind] ?? 0) + 1;
    });
  });

  Object.keys(stories).forEach((story) => {
    const entry = stories[story];
    const scales = sortedNumericRecord(entry.scales);
    const positions = sortedNumericRecord(entry.positions);
    stories[story] = { scales, positions, unmapped: entry.unmapped };
    counts.generatedValues += countValues(Object.values(scales));
    counts.generatedValues += countValues(Object.values(positions));
    if (Object.keys(scales).length > 0 || Object.keys(positions).length > 0) {
      counts.mappedStories += 1;
    }
    if (entry.unmapped.length > 0) {
      counts.storiesWithUnmapped += 1;
      entry.unmapped.forEach((item) => {
        reasons[item.reason] = (reasons[item.reason] ?? 0) + 1;
      });
    }
  });
  counts.unmappedOccurrences = counts.overrideOccurrences - counts.mappedOccurrences;

  const data = {
    schemaVersion: 1,
    source: 'Generated by test/build-cn-sprite-overrides.ts from EN Scale/Position override tables + structural EN->CN line alignment.',
    counts: {
      ...counts,
      unmappedReasons: reasons,
      tokenMatchKinds: matchKinds,
    },
    stories,
  };
  fs.writeFileSync('src/data/cn-sprite-overrides.json', JSON.stringify(data));
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(data.counts, null, 1));
}

main();
