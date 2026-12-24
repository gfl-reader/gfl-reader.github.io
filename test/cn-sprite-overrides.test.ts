import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import cnOverrideData from '../src/data/cn-sprite-overrides.json';
import {
  applySpriteScaleOverrides,
  applySpriteScaleOverridesCn,
} from '../src/story/spriteTransforms';

interface CnStoryOverrides {
  scales: Record<string, (number | null)[]>;
  positions: Record<string, ([number, number] | null)[]>;
  unmapped: { enOccurrence: number; enLine: number; reason: string }[];
}

interface CnOverrideFile {
  counts: {
    stories: number;
    mappedStories: number;
    overrideOccurrences: number;
    mappedOccurrences: number;
    unmappedOccurrences: number;
    unmappedReasons: Record<string, number>;
    tokenMatchKinds: Record<string, number>;
  };
  stories: Record<string, CnStoryOverrides>;
}

const cnData = cnOverrideData as unknown as CnOverrideFile;

function readCn(rel: string): string {
  return fs.readFileSync(`public/stories-cn/${rel}`, 'utf8');
}

interface Occurrence {
  ordinal: number;
  line: number;
  raw: string;
}

function occurrences(text: string): Occurrence[] {
  const result: Occurrence[] = [];
  text.split('\n').forEach((line, index) => {
    const pattern = /:sprites\[([^\]]*)\]/g;
    let match = pattern.exec(line);
    while (match !== null) {
      result.push({ ordinal: result.length, line: index + 1, raw: match[0] });
      match = pattern.exec(line);
    }
  });
  return result;
}

describe('CN sprite scale/position overrides', () => {
  it('relocates 16016 of 16098 EN override occurrences onto 529 stories', () => {
    const { counts } = cnData;
    expect(counts.stories).toBe(533);
    expect(counts.mappedStories).toBe(529);
    expect(counts.overrideOccurrences).toBe(16098);
    expect(counts.mappedOccurrences).toBe(16016);
    expect(counts.unmappedOccurrences).toBe(82);
    expect(counts.unmappedReasons).toEqual({
      'divergent-cn-counterpart': 79,
      'sprite-character-mismatch': 1,
      'no-cn-counterpart-story': 2,
    });
    expect(counts.tokenMatchKinds).toEqual({
      exact: 15958,
      'same-character-different-variant': 19,
      'same-cleaned-different-effects': 39,
    });
  });

  it('applies both scale and position per portrait on a same-structure CN story and preserves null tokens', () => {
    const story = '-52-e-5.txt';
    const source = readCn(story);
    const result = applySpriteScaleOverridesCn(source, story);
    const sourceLines = source.split('\n');
    const resultLines = result.split('\n');
    expect(resultLines.length).toBe(sourceLines.length);
    const cnOccurrences = occurrences(source);
    const entry = cnData.stories[story];
    expect(entry.scales['78']).toEqual([0.9]);
    expect(entry.positions['78']).toEqual([[0, 60]]);
    expect(entry.scales['158']).toEqual([null, 0.9]);
    expect(entry.positions['158']).toEqual([null, [0, 60]]);
    expect(resultLines[cnOccurrences[78].line - 1])
      .toContain(':sprites[KAC/4/scale=0.9,position=0:60]');
    // The first portrait has null overrides and must keep its original token.
    expect(resultLines[cnOccurrences[158].line - 1])
      .toContain(':sprites[DP12/4/|KAC/3/scale=0.9,position=0:60]');
    expect(resultLines[cnOccurrences[263].line - 1])
      .toContain(':sprites[KAC/3/scale=0.9,position=0:60]');

    const mappedLines = new Set(
      Object.keys(entry.positions).map((key) => cnOccurrences[Number(key)].line - 1),
    );
    resultLines.forEach((line, index) => {
      if (!mappedLines.has(index)) {
        expect(line).toBe(sourceLines[index]);
      }
    });
    const changed = resultLines.filter((line, index) => line !== sourceLines[index]);
    expect(changed.length).toBe(mappedLines.size);

    expect(applySpriteScaleOverridesCn(result, story)).toBe(result);
  });

  it('uses CN occurrence mapping for shifted lines instead of the EN occurrence ordinal', () => {
    const story = '-26-14-2end.txt';
    const source = readCn(story);
    const entry = cnData.stories[story];
    // EN occurrence 43 maps to CN occurrence 44, EN 52 maps to CN 53.
    expect(entry.positions['43']).toBeUndefined();
    expect(entry.positions['44']).toEqual([[0, 50]]);
    expect(entry.positions['52']).toBeUndefined();
    expect(entry.positions['53']).toEqual([[0, 50]]);

    const result = applySpriteScaleOverridesCn(source, story);
    const cnOccurrences = occurrences(source);
    const resultOccurrences = occurrences(result);
    expect(resultOccurrences[43].raw).toBe(cnOccurrences[43].raw);
    expect(resultOccurrences[43].raw).toBe(':sprites[/0/]');
    expect(resultOccurrences[44].raw)
      .toBe(':sprites[NytoWhite/0/position=0:50]');
    expect(resultOccurrences[53].raw)
      .toBe(':sprites[NytoWhite/0/position=0:50]');

    // Applying the EN table by ordinal to the CN script hits only the
    // placeholder lines at 43/52 and misses the real portraits at 44/53.
    const enOrdinalResult = applySpriteScaleOverrides(source, story);
    const enOrdinalOccurrences = occurrences(enOrdinalResult);
    expect(enOrdinalOccurrences[43].raw).toBe(':sprites[/0/]');
    expect(enOrdinalOccurrences[52].raw).toBe(':sprites[/0/]');
    expect(enOrdinalOccurrences[44].raw).toBe(cnOccurrences[44].raw);
    expect(enOrdinalOccurrences[53].raw).toBe(cnOccurrences[53].raw);
    expect(result).not.toBe(source);
    expect(result.split('\n').length).toBe(source.split('\n').length);
    expect(applySpriteScaleOverridesCn(result, story)).toBe(result);
  });

  it('keeps divergent and missing-CN-counterpart stories untouched', () => {
    const divergent = '-38-5-1first.txt';
    const divergentSource = readCn(divergent);
    expect(cnData.stories[divergent].scales).toEqual({});
    expect(cnData.stories[divergent].positions).toEqual({});
    expect(cnData.stories[divergent].unmapped.length).toBe(6);
    expect(cnData.stories[divergent].unmapped.every((item) => (
      item.reason === 'divergent-cn-counterpart'
    ))).toBe(true);
    expect(applySpriteScaleOverridesCn(divergentSource, divergent)).toBe(divergentSource);

    const secondDivergent = '-69-a-4.txt';
    expect(cnData.stories[secondDivergent].unmapped.length).toBe(73);
    expect(cnData.stories[secondDivergent].unmapped.every((item) => (
      item.reason === 'divergent-cn-counterpart'
    ))).toBe(true);

    const marker = ':sprites[KAC/4/scale,position] <p>Line.</p>';
    expect(applySpriteScaleOverridesCn(marker, '-75-ext-04.txt')).toBe(marker);
    expect(applySpriteScaleOverridesCn(marker, '-76-ext-02.txt')).toBe(marker);
    expect(cnData.stories['-75-ext-04.txt'].unmapped).toEqual([
      { enOccurrence: 0, enLine: 6, reason: 'no-cn-counterpart-story' },
    ]);
    expect(cnData.stories['-76-ext-02.txt'].unmapped).toEqual([
      { enOccurrence: 0, enLine: 6, reason: 'no-cn-counterpart-story' },
    ]);
  });

  it('skips the one misaligned portrait token whose CN line has no matching character', () => {
    const story = '-64-3-4.txt';
    const entry = cnData.stories[story];
    expect(entry.unmapped).toEqual([
      { enOccurrence: 23, enLine: 72, reason: 'sprite-character-mismatch' },
    ]);
    // The CN line that does carry NPC-HK433/3 still gets the same offset
    // from the accepted mapped occurrence; no placeholder gains an effect.
    expect(entry.positions['23']).toEqual([[0, 130]]);
    const result = applySpriteScaleOverridesCn(readCn(story), story);
    occurrences(result).forEach((occurrence) => {
      if (occurrence.raw.startsWith(':sprites[/0/')) {
        expect(occurrence.raw).toBe(':sprites[/0/]');
      }
    });
    expect(occurrences(result)[23].raw)
      .toBe(':sprites[NPC-HK433/3/position=0:130]');
    expect(applySpriteScaleOverridesCn(result, story)).toBe(result);
  });

  it('matches CN sprite variant ids for the same character on aligned lines', () => {
    const story = '-35-1-2end.txt';
    const source = readCn(story);
    const cnOccurrences = occurrences(source);
    expect(cnOccurrences[28].raw).toBe(':sprites[ART556/4/position]');
    expect(cnData.stories[story].positions['28']).toEqual([[0, 150]]);
    const result = applySpriteScaleOverridesCn(source, story);
    expect(occurrences(result)[28].raw).toBe(':sprites[ART556/4/position=0:150]');
    expect(occurrences(result).filter((occurrence) => (
      occurrence.raw.includes('scale=')
    ))).toEqual([]);
  });

  it('merges identical overrides when EN lines collapse onto one CN line', () => {
    const story = '-40-1-2end.txt';
    const source = readCn(story);
    const entry = cnData.stories[story];
    expect(entry.positions['45']).toEqual([null, [0, 100]]);
    expect(entry.unmapped).toEqual([]);
    const result = applySpriteScaleOverridesCn(source, story);
    const sourceOccurrences = occurrences(source);
    const resultOccurrences = occurrences(result);
    expect(sourceOccurrences[45].raw).toBe(':sprites[R93/2/|P38/2/position]');
    expect(resultOccurrences[45].raw)
      .toBe(':sprites[R93/2/|P38/2/position=0:100]');
    expect(result.split('\n').length).toBe(source.split('\n').length);
    expect(applySpriteScaleOverridesCn(result, story)).toBe(result);
  });

  it('never enriches placeholder /0/ tokens even when an override targets them', () => {
    const story = '-57-3-2.txt';
    const source = readCn(story);
    expect(cnData.stories[story].scales['34']).toEqual([1.3]);
    expect(cnData.stories[story].positions['34']).toEqual([[0, -180]]);
    expect(occurrences(source)[34].raw).toBe(':sprites[/0/]');
    const result = applySpriteScaleOverridesCn(source, story);
    const sourceLine = source.split('\n')[occurrences(source)[34].line - 1];
    const resultLine = result.split('\n')[occurrences(source)[34].line - 1];
    expect(resultLine).toBe(sourceLine);
    expect(occurrences(result)[34].raw).toBe(':sprites[/0/]');
  });

  it('leaves non-sprite lines and unknown story keys unchanged', () => {
    const marker = ':sprites[KAC/4/scale,position] <p>Line.</p>';
    expect(applySpriteScaleOverridesCn(marker, 'not-a-story.txt')).toBe(marker);
    const story = '-52-e-5.txt';
    const source = readCn(story);
    const result = applySpriteScaleOverridesCn(source, story);
    source.split('\n').forEach((line, index) => {
      if (!line.includes(':sprites[')) {
        expect(result.split('\n')[index]).toBe(line);
      }
    });
  });
});
