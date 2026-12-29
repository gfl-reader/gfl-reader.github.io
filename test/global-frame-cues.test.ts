import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getGlobalFrameEvents, injectCgEffectTags } from '../src/story/cgEffects';

const frameData = JSON.parse(readFileSync(new URL('../src/data/global-frame-cues.json', import.meta.url), 'utf8')) as {
  counts: {
    stories: number; rawTags: number; events: number; starts: number; stops: number;
    noMirrorTags: number;
  };
  excludedNoMirror: Record<string, number>;
  stories: Record<string, [number, number][]>;
};
const storiesDir = new URL('../public/stories/', import.meta.url);

describe('global <边框>2 CGframe coverage', () => {
  it('maps every mirrored raw frame tag to compiled on/off transitions', () => {
    expect(frameData.counts).toEqual({
      // Chaos' Abyss III's frame cues moved with its epilogue to the separate
      // -44-b4-4-2-postcredits.txt script.
      stories: 116, rawTags: 2965, events: 372, starts: 192, stops: 180, noMirrorTags: 7,
    });
    expect(frameData.excludedNoMirror).toEqual({ '-24-4-2first.txt': 2, '-6-1-1.txt': 5 });
    expect(Object.keys(frameData.stories)).toHaveLength(116);
  });

  it('injects the prologue frames and global frame events into Seven-Step Puzzle opening', () => {
    const source = readFileSync(new URL('-1-1-1.txt', storiesDir), 'utf8');
    const lines = injectCgEffectTags(source, '-1-1-1.txt').split('\n');
    // Raw lines 1-5 carry <边框>2</边框>; line 1 maps to the cg.5-6 background
    // staging line 6, and the first untagged raw line clears it on background
    // black staging line 26. Both happen before the first dialogue line.
    expect(lines[5]).toContain(':cg_effect[frame-start]');
    expect(lines[25]).toContain(':cg_effect[frame-stop]');
    expect(lines[9]).not.toContain('frame-start');
    expect(getGlobalFrameEvents('-1-1-1.txt')).toEqual([[6, 1], [26, 0]]);
    expect(getGlobalFrameEvents('public/stories/-1-1-1.txt')).toEqual([[6, 1], [26, 0]]);
    expect(getGlobalFrameEvents('-1-1-1')).toEqual([[6, 1], [26, 0]]);
  });

  it('injects every tracked transition onto its compiled line', () => {
    let checked = 0;
    Object.entries(frameData.stories).forEach(([story, events]) => {
      const path = new URL(story, storiesDir);
      expect(existsSync(path)).toBe(true);
      const compiled = readFileSync(path, 'utf8').split('\n');
      // Prologue aliases keep their explicitly authored prologue cues.
      const runtimeLines = ['startavg/start0.txt', '0-4-1.txt'].includes(story)
        ? compiled : injectCgEffectTags(compiled.join('\n'), story).split('\n');
      let state = 0;
      events.forEach(([line, on]) => {
        expect(Number.isInteger(line)).toBe(true);
        expect(line).toBeGreaterThanOrEqual(1);
        expect(line).toBeLessThanOrEqual(compiled.length);
        expect(on === 0 || on === 1).toBe(true);
        expect(on).not.toBe(state);
        state = on;
        const directive = on === 1 ? 'frame-start' : 'frame-stop';
        if (['startavg/start0.txt', '0-4-1.txt'].includes(story)) {
          const expectedLine = on === 1 ? 42 : 54;
          expect(line).toBe(expectedLine);
          expect(compiled[line - 1]).toBeDefined();
        } else {
          expect(runtimeLines[line - 1]).toContain(directive);
        }
        checked += 1;
      });
    });
    expect(checked).toBe(372);
  });

  it('ships the extracted native black-alpha CGframe texture unchanged', () => {
    const path = new URL('../public/cg-fx/CGframe.png', import.meta.url);
    expect(existsSync(path)).toBe(true);
    const bytes = readFileSync(path);
    expect(bytes.length).toBe(38601);
    expect(createHash('sha256').update(bytes).digest('hex'))
      .toBe('438c66668ce12f464a3a6d0c4d450d9df60e0e5fe42755858a447a7a95acef2e');
    const dirtyPath = new URL('../src/components/viewer/CgEffectsLayer.vue', import.meta.url);
    const dirtyEffect = readFileSync(dirtyPath, 'utf8');
    expect(dirtyEffect).toContain("getCachedImage('./cg-fx/CGframe.png')");
    // Spark loads its own extracted texture directly; the matte and scratch
    // plates must come from the node image cache.
    expect(dirtyEffect.slice(
      dirtyEffect.indexOf('// Native root Canvas60 sibling2 CGframe matte'),
    )).not.toContain('new Image(');
  });
});
