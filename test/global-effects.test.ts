import fs from 'node:fs';

import { describe, expect, it } from 'vitest';
import {
  GLOBAL_EYE_OPEN_CUES, GLOBAL_SPARK_CUES, injectCgEffectTags,
} from '../src/story/cgEffects';
import { getGlobalAvgCues } from '../src/story/globalAvgMotionCues';

describe('global native Spark cue injection', () => {
  it('covers all mirrored Spark stories except the already-handled prologue pair', () => {
    expect(GLOBAL_SPARK_CUES.counts).toEqual({ stories: 79, starts: 85, stops: 54 });
    expect(GLOBAL_SPARK_CUES.stories['startavg/start0.txt']).toBeUndefined();
    expect(GLOBAL_SPARK_CUES.stories['0-4-1.txt']).toBeUndefined();
    expect(GLOBAL_SPARK_CUES.stories['5-2-1.txt']).toEqual([
      {
        line: 18, kind: 'spark-start', delay: 1.7, rawLine: 3,
      },
    ]);
  });

  it('injects starts and stops on the mapped compiled lines and preserves unsupported typo tokens', () => {
    const markdown = Array.from({ length: 170 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectCgEffectTags(markdown, '-15-4-2end.txt').split('\n');
    expect(injected[5]).toBe(':cg_effect[spark-start,0] line 6');
    expect(injected[165]).toBe(':cg_effect[spark-stop,0;box-gone-last] line 166');
    // A native-ignored typo is not turned into an invented stop.
    expect(GLOBAL_SPARK_CUES.stories['-24-14-2first.txt']).toEqual([
      {
        line: 52, kind: 'spark-start', delay: 0, rawLine: 16,
      },
    ]);
    expect(injected.filter((line) => line.includes('spark-start') || line.includes('spark-stop')))
      .toHaveLength(2);
  });

  it('accepts story keys with or without the mirrored path and txt suffix', () => {
    const markdown = Array.from({ length: 24 }, (_, index) => `line ${index + 1}`).join('\n');
    ['5-2-1', '5-2-1.txt', '/public/stories/5-2-1.txt'].forEach((key) => {
      const injected = injectCgEffectTags(markdown, key).split('\n');
      expect(injected[17]).toBe(':cg_effect[spark-start,1.7] line 18');
    });
  });
});

describe('global native eye-open cue injection', () => {
  it('covers the mapped EN occurrences without duplicating the prologue trigger', () => {
    expect(GLOBAL_EYE_OPEN_CUES.counts).toEqual({
      totalMapped: 206, stories: 187, duplicateLines: 0,
    });
    expect(GLOBAL_EYE_OPEN_CUES.stories['startavg/start0.txt']).toBeUndefined();
    expect(GLOBAL_EYE_OPEN_CUES.stories['0-4-1.txt']).toBeUndefined();
    expect(GLOBAL_EYE_OPEN_CUES.stories['-1-1-1.txt']).toEqual([
      { line: 54, rawLine: 10, occurrence: 1 },
    ]);
  });

  it('covers the 32 previously unaligned EN eye-open occurrences from structure candidates', () => {
    // The old whole-page text equality gate rejected translated/paragraph-split
    // stories. These anchors come from identical block structure (26 high
    // confidence) and reviewed semantic alignment (6 medium); catalog lines
    // are the compiled dialogue <p> line for each raw 睁眼 node.
    const expected: Record<string, { line: number; rawLine: number; occurrence: number }[]> = {
      '-15-4-2end.txt': [{ line: 294, rawLine: 78, occurrence: 1 }],
      '-24-1-2first.txt': [
        { line: 134, rawLine: 35, occurrence: 1 },
        { line: 488, rawLine: 100, occurrence: 2 },
      ],
      '-57-8-5.txt': [
        { line: 346, rawLine: 103, occurrence: 1 },
        { line: 490, rawLine: 145, occurrence: 2 },
      ],
      'memoir/267_1.txt': [
        { line: 180, rawLine: 48, occurrence: 1 },
        { line: 460, rawLine: 139, occurrence: 2 },
      ],
      'va11/va11_8.txt': [{ line: 20, rawLine: 4, occurrence: 1 }],
    };
    Object.entries(expected).forEach(([story, cues]) => {
      expect(GLOBAL_EYE_OPEN_CUES.stories[story], story).toEqual(cues);
    });
    // Every cataloged anchor is a real dialogue <p> line in the mirrored story.
    Object.entries(GLOBAL_EYE_OPEN_CUES.stories).forEach(([story, cues]) => {
      // Concurrent catalog curation may prune unreferenced mirror files; only
      // verify anchors against mirrored files that currently exist.
      if (!fs.existsSync(`public/stories/${story}`)) return;
      cues.forEach((cue) => {
        const lines = fs.readFileSync(`public/stories/${story}`, 'utf8').split('\n');
        expect(lines[cue.line - 1], `${story}:${cue.line}`).toContain('<p>');
      });
    });
    // The recovered nodes now inject an eye-open directive on their mapped line.
    const md = fs.readFileSync('public/stories/-15-4-2end.txt', 'utf8');
    const injected = injectCgEffectTags(md, '-15-4-2end.txt').split('\n');
    expect(injected[293]).toContain('eye-open');
  });

  it('injects eye-open alone or alongside another native cue on a text line', () => {
    const markdown = Array.from({ length: 90 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectCgEffectTags(markdown, '-17-17-2first.txt').split('\n');
    expect(injected[73]).toBe(':cg_effect[eye-open] line 74');
    expect(injected.filter((line) => line.includes('spark-start') || line.includes('eye-open'))
      .map((line) => line.slice(0, 48)))
      .toEqual([':cg_effect[spark-start,0] line 28', ':cg_effect[eye-open] line 74']);
    // Both native effect mechanisms can coexist in the same merged directive.
    const combined = injectCgEffectTags(markdown, 'startavg/start0.txt').split('\n');
    expect(combined[19]).toBe(':cg_effect[spark-start,1.7;eye-open] line 20');
  });
});

describe('8-1-2e recollection native clip cues', () => {
  it('restores its Shake, gated RunFast and recoloured firing sequence', () => {
    const markdown = Array.from({ length: 70 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectCgEffectTags(markdown, '8-1-2e.txt').split('\n');
    expect(injected[21]).toBe(':cg_effect[eye-open] line 22');
    expect(injected[29]).toBe(':cg_effect[se:m4a1_013a;clip:Shake:1] line 30');
    expect(injected[55]).toBe(':cg_effect[clip:RunFast:1] line 56');
    expect(injected[57]).toBe(':cg_effect[clip:BlackMask2:4;clip:Fire:1] line 58');
  });

  it('applies every mapped BlackMask2 fade in the specialized stories', () => {
    // These three stories bypass the generic avg_anim handler and rely on the
    // explicit injector above. Previously 12 BlackMask2 cues in 8-1-2e and the
    // final 0-4-1 cue were mapped but never reached the runtime.
    ([['8-1-2e.txt', 200], ['0-4-1.txt', 130]] as const).forEach(([key, lines]) => {
      const markdown = Array.from({ length: lines }, (_, index) => `line ${index + 1}`).join('\n');
      const injected = injectCgEffectTags(markdown, key).split('\n');
      const fades = getGlobalAvgCues(key).filter((cue) => cue.clip === 'BlackMask2');
      expect(fades.length, key).toBeGreaterThan(0);
      // The prologue alias deliberately keeps its original explicit BlackMask2
      // placement (46/58/78) and only gains the missing raw-21 fade at 102.
      const expected = key === '8-1-2e.txt'
        ? fades.map((cue) => [cue.firstCompiledLine, cue.speed] as const)
        : [[46, 1], [58, 1], [78, 4], [102, 1]] as const;
      expected.forEach(([lineNumber, speed]) => {
        const line = injected[lineNumber - 1];
        const directives = /^:cg_effect\[([^\]]*)\]/.exec(line)?.[1] ?? '';
        const matches = directives.split(';').filter((entry) => (
          entry.startsWith('clip:BlackMask2:')
        ));
        expect(matches, `${key}:${lineNumber}`).toEqual([
          `clip:BlackMask2:${speed}`,
        ]);
      });
    });
  });
});
