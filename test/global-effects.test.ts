import { describe, expect, it } from 'vitest';
import {
  GLOBAL_EYE_OPEN_CUES, GLOBAL_SPARK_CUES, injectCgEffectTags,
} from '../src/story/cgEffects';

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
    expect(injected[165]).toBe(':cg_effect[spark-stop,0] line 166');
    // A native-ignored typo is not turned into an invented stop.
    expect(GLOBAL_SPARK_CUES.stories['-24-14-2first.txt']).toEqual([
      {
        line: 52, kind: 'spark-start', delay: 0, rawLine: 16,
      },
    ]);
    expect(injected.filter((line) => line.includes(':cg_effect'))).toHaveLength(2);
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
      totalMapped: 174, stories: 160, duplicateLines: 0,
    });
    expect(GLOBAL_EYE_OPEN_CUES.stories['startavg/start0.txt']).toBeUndefined();
    expect(GLOBAL_EYE_OPEN_CUES.stories['0-4-1.txt']).toBeUndefined();
    expect(GLOBAL_EYE_OPEN_CUES.stories['-1-1-1.txt']).toEqual([
      { line: 54, rawLine: 10, occurrence: 1 },
    ]);
  });

  it('injects eye-open alone or alongside another native cue on a text line', () => {
    const markdown = Array.from({ length: 90 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectCgEffectTags(markdown, '-17-17-2first.txt').split('\n');
    expect(injected[73]).toBe(':cg_effect[eye-open] line 74');
    expect(injected.filter((line) => line.includes(':cg_effect')).map((line) => line.slice(0, 48)))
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
    expect(injected[29]).toBe(':cg_effect[clip:Shake:1] line 30');
    expect(injected[55]).toBe(':cg_effect[clip:RunFast:1] line 56');
    expect(injected[57]).toBe(':cg_effect[clip:BlackMask2:4;clip:Fire:1] line 58');
  });
});
