import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import cnOverrideData from '../src/data/cn-sprite-overrides.json';
import { applySpriteScaleOverrides } from '../src/story/spriteTransforms';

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

function expectNoDuplicateTokenOverrides(tokens: Occurrence[]) {
  tokens.forEach(({ raw, line }, ordinal) => {
    expect((raw.match(/scale=/g) ?? []).length, `scale:${ordinal}:${line}`).toBeLessThanOrEqual(1);
    expect((raw.match(/position=/g) ?? []).length, `position:${ordinal}:${line}`)
      .toBeLessThanOrEqual(1);
  });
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
  it('relocates 19748 of 19751 EN override occurrences onto 710 stories', () => {
    const { counts } = cnData;
    expect(counts.stories).toBe(712);
    expect(counts.mappedStories).toBe(710);
    expect(counts.overrideOccurrences).toBe(19751);
    expect(counts.mappedOccurrences).toBe(19749);
    expect(counts.unmappedOccurrences).toBe(2);
    expect(counts.unmappedReasons).toEqual({
      'no-cn-counterpart-story': 2,
    });
    expect(counts.tokenMatchKinds).toEqual({
      exact: 19691,
      'same-character-different-variant': 19,
      'same-cleaned-different-effects': 39,
    });
  });

  it('restores subfolder skin position overrides dropped by the transpiler', () => {
    const story = 'skin/3004.txt';
    const enSource = fs.readFileSync(`public/stories/${story}`, 'utf8');
    const enOcc = occurrences(applySpriteScaleOverrides(enSource, story));
    expect(enOcc[3].raw).toBe(':sprites[IWS2000/0/position=0:150]');
    expect(enOcc[21].raw).toBe(':sprites[IWS2000/4/position=0:150]');
    const cnEntry = cnData.stories[story];
    expect(cnEntry.positions['3']).toEqual([[0, 150]]);
    expect(cnEntry.positions['21']).toEqual([[0, 150]]);
    const cnOcc = occurrences(readCn(story));
    expect(cnOcc[3].raw).toBe(':sprites[IWS2000/0/position=0:150]');
    expectNoDuplicateTokenOverrides(cnOcc);
  });

  it('applies both scale and position per portrait on a same-structure CN story and preserves null tokens', () => {
    const story = '-52-e-5.txt';
    const lines = readCn(story).split('\n');
    const cnOccurrences = occurrences(lines.join('\n'));
    const entry = cnData.stories[story];
    expect(entry.scales['78']).toEqual([0.9]);
    expect(entry.positions['78']).toEqual([[0, 60]]);
    expect(entry.scales['158']).toEqual([null, 0.9]);
    expect(entry.positions['158']).toEqual([null, [0, 60]]);
    expect(lines[cnOccurrences[78].line - 1])
      .toContain(':sprites[KAC/4/scale=0.9,position=0:60]');
    // The first portrait has null overrides and must keep its original token.
    expect(lines[cnOccurrences[158].line - 1])
      .toContain(':sprites[DP12/4/|KAC/3/scale=0.9,position=0:60]');
    expect(lines[cnOccurrences[263].line - 1])
      .toContain(':sprites[KAC/3/scale=0.9,position=0:60]');

    const mapped = new Set([
      ...Object.keys(entry.scales),
      ...Object.keys(entry.positions),
    ].map(Number));
    const enriched = cnOccurrences.flatMap(({ raw }, ordinal) => (
      raw.includes('scale=') || raw.includes('position=') ? [ordinal] : []
    ));
    expect(enriched).toEqual([...mapped].sort((a, b) => a - b));
    expectNoDuplicateTokenOverrides(cnOccurrences);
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

    const cnOccurrences = occurrences(source);
    expect(cnOccurrences[43].raw).toBe(':sprites[/0/]');
    expect(cnOccurrences[52].raw).toBe(':sprites[/0/]');
    expect(cnOccurrences[44].raw)
      .toBe(':sprites[NytoWhite/0/position=0:50]');
    expect(cnOccurrences[53].raw)
      .toBe(':sprites[NytoWhite/0/position=0:50]');
    expectNoDuplicateTokenOverrides(cnOccurrences);
  });

  it('relocates moderate divergent counterparts and keeps missing-CN/mismatch untouched', () => {
    expect(Object.keys(cnData.stories['-38-5-1first.txt'].positions)).toHaveLength(6);
    expect(cnData.stories['-38-5-1first.txt'].unmapped).toEqual([]);
    expect(Object.keys(cnData.stories['-69-a-4.txt'].positions)).toHaveLength(73);
    expect(cnData.stories['-69-a-4.txt'].unmapped).toEqual([]);

    expect(cnData.stories['-75-ext-04.txt'].scales).toEqual({});
    expect(cnData.stories['-75-ext-04.txt'].positions).toEqual({});
    expect(cnData.stories['-76-ext-02.txt'].scales).toEqual({});
    expect(cnData.stories['-76-ext-02.txt'].positions).toEqual({});
    expect(cnData.stories['-75-ext-04.txt'].unmapped).toEqual([
      { enOccurrence: 0, enLine: 6, reason: 'no-cn-counterpart-story' },
    ]);
    expect(cnData.stories['-76-ext-02.txt'].unmapped).toEqual([
      { enOccurrence: 0, enLine: 6, reason: 'no-cn-counterpart-story' },
    ]);
  });

  it('maps the EN page merged onto the CN portrait line with the same sprite', () => {
    const story = '-64-3-4.txt';
    const entry = cnData.stories[story];
    expect(entry.unmapped).toEqual([]);
    expect(entry.positions['23']).toEqual([[0, 130]]);
    const result = occurrences(readCn(story));
    result.forEach((occurrence) => {
      if (occurrence.raw.startsWith(':sprites[/0/')) {
        expect(occurrence.raw).toBe(':sprites[/0/]');
      }
    });
    expect(result[23].raw).toBe(':sprites[NPC-HK433/3/position=0:130]');
    expectNoDuplicateTokenOverrides(result);
  });

  it('matches CN sprite variant ids for the same character on aligned lines', () => {
    const story = '-35-1-2end.txt';
    const source = readCn(story);
    const cnOccurrences = occurrences(source);
    expect(cnOccurrences[28].raw).toBe(':sprites[ART556/4/position=0:150]');
    expect(cnData.stories[story].positions['28']).toEqual([[0, 150]]);
    expect(cnOccurrences.filter((occurrence) => (
      occurrence.raw.includes('scale=')
    ))).toEqual([]);
  });

  it('merges identical overrides when EN lines collapse onto one CN line', () => {
    const story = '-40-1-2end.txt';
    const source = readCn(story);
    const entry = cnData.stories[story];
    expect(entry.positions['45']).toEqual([null, [0, 100]]);
    expect(entry.unmapped).toEqual([]);
    const sourceOccurrences = occurrences(source);
    expect(sourceOccurrences[45].raw).toBe(':sprites[R93/2/|P38/2/position=0:100]');
    expectNoDuplicateTokenOverrides(sourceOccurrences);
  });

  it('never enriches placeholder /0/ tokens even when an override targets them', () => {
    const story = '-57-3-2.txt';
    const source = readCn(story);
    expect(cnData.stories[story].scales['34']).toEqual([1.3]);
    expect(cnData.stories[story].positions['34']).toEqual([[0, -180]]);
    const cnOccurrences = occurrences(source);
    expect(cnOccurrences[34].raw).toBe(':sprites[/0/]');
    const sourceLine = source.split('\n')[cnOccurrences[34].line - 1];
    expect(sourceLine).not.toContain('scale=');
    expect(sourceLine).not.toContain('position=');
  });

  it('leaves non-sprite lines and unknown story keys unchanged', () => {
    expect(cnData.stories['not-a-story.txt']).toBeUndefined();
    readCn('-52-e-5.txt').split('\n').forEach((line) => {
      expect(line.replace(/:sprites\[[^\]]*\]/g, '')).not.toMatch(/scale=|position=/);
    });
  });
});
