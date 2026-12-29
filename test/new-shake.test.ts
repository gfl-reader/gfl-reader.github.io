import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CN_NEW_SHAKE_COUNTS,
  CN_NEW_SHAKE_DATA,
  CN_NEW_SHAKE_STORIES,
  NEW_SHAKE_ANOMALIES,
  NEW_SHAKE_CLIP,
  NEW_SHAKE_CLIP_PID,
  NEW_SHAKE_COUNTS,
  NEW_SHAKE_CUES,
  NEW_SHAKE_DURATION_SECONDS,
  NEW_SHAKE_EFFECT_TYPE,
  NEW_SHAKE_IGNORED,
  NEW_SHAKE_TAG_META,
  NEW_SHAKE_TYPE_ID,
  formatNewShakeDirective,
  getCnNewShakeStory,
  getNewShakeCues,
  getNewShakeCuesAtLine,
  injectNewShakeTags,
  injectNewShakeTagsCn,
  parseNewShakeDirective,
} from '../src/story/newShake';

describe('native 震屏3 NewShake inventory and EN mapping', () => {
  it('pins the native tag metadata and raw/mapping counts', () => {
    expect(NEW_SHAKE_EFFECT_TYPE).toBe(36);
    expect(NEW_SHAKE_TYPE_ID).toBe(3);
    expect(NEW_SHAKE_CLIP).toBe('Shake');
    expect(NEW_SHAKE_CLIP_PID).toBe(2829);
    expect(NEW_SHAKE_DURATION_SECONDS).toBe(0.3);
    expect(NEW_SHAKE_TAG_META).toMatchObject({
      name: '<震屏3>',
      avgEffectType: 36,
      avgEffectTypeName: 'NewShake',
      typeId: 3,
      list: 'listEffect3',
      clip: 'Shake',
      clipPid: 2829,
      durationSeconds: 0.3,
      isDelayOrSpeed: true,
      phase: 'afterPicEffects',
    });
    expect(NEW_SHAKE_TAG_META.target).toContain('backGroundController only');
    expect(NEW_SHAKE_COUNTS).toMatchObject({
      rawOpeningOccurrences: 1421,
      effectSegmentOccurrences: 1420,
      inertOutsideEffectSegmentOccurrences: 1,
      nativeAppliedEffects: 1419,
      bareWithoutCloseOccurrences: 1419,
      mappedEffects: 1404,
      mappedStories: 433,
      unmappedEffects: 15,
      rawStories: 441,
      effectStories: 441,
      duplicateSameTagOpeningsOnOneRawLine: [{
        story: '-69-a-20.txt', rawLine: 13, openings: 2, nativeEffects: 1,
      }],
      sameCompiledLineCollisions: [],
    });
    expect(NEW_SHAKE_COUNTS.mappingMethods).toEqual({
      'transpiler-block-structure': 1090,
      'semantic-line-alignment': 26,
      'transpiler-exact': 283,
      'repaired-en-raw-exact': 5,
    });
    expect(NEW_SHAKE_CUES).toHaveLength(1404);
    expect(new Set(NEW_SHAKE_CUES.map((cue) => cue.story))).toHaveLength(433);
    expect(NEW_SHAKE_CUES.every((cue) => (
      cue.clip === 'Shake' && cue.speed === 1 && cue.delay === 0
      && cue.line === cue.firstCompiledLine
    ))).toBe(true);
  });

  it('keeps only the inert prefix occurrence out and reports the 15 no-mirror stories', () => {
    expect(NEW_SHAKE_IGNORED).toEqual([{
      story: 'skin/4303.txt',
      rawLine: 114,
      count: 1,
      reason: 'outside native effect segment (speaker prefix or dialogue content)',
    }]);
    const anomalies = NEW_SHAKE_ANOMALIES as { story: string; rawLine: number; reason: string }[];
    expect(anomalies).toHaveLength(15);
    expect(anomalies.every((entry) => entry.reason === 'no-en-mirror')).toBe(true);
    expect(anomalies.map((entry) => entry.story)).not.toContain('-79-1-1.txt');
    // Duplicate same-tag openings on one raw line are one native effect.
    const duplicate = getNewShakeCues('-69-a-20.txt').filter((cue) => cue.rawLine === 13);
    expect(duplicate).toHaveLength(1);
    expect(getNewShakeCues('no-such-story.txt')).toEqual([]);
  });

  it('injects every mapped EN cue on its real physical compiled line, idempotently', () => {
    const stories = [...new Set(NEW_SHAKE_CUES.map((cue) => cue.story))];
    expect(stories).toHaveLength(433);
    stories.forEach((story) => {
      const original = readFileSync(resolve(process.cwd(), 'public/stories', story), 'utf8');
      const originalLines = original.split('\n');
      const injected = injectNewShakeTags(original, story);
      expect(injected).toBe(injectNewShakeTags(injected, story));
      const lines = injected.split('\n');
      expect(lines).toHaveLength(originalLines.length);
      const expected = new Map<number, number>();
      getNewShakeCues(story).forEach((cue) => {
        expected.set(cue.firstCompiledLine, (expected.get(cue.firstCompiledLine) ?? 0) + 1);
      });
      expected.forEach((count, line) => {
        expect(lines[line - 1].startsWith(':new_shake[')).toBe(true);
        expect(lines[line - 1].split(']')[0]).toBe(`:new_shake[${Array.from({ length: count }, () => 'Shake').join(';')}`);
        expect(lines[line - 1].endsWith(originalLines[line - 1])).toBe(true);
      });
      lines.forEach((line, index) => {
        if (!expected.has(index + 1)) expect(line).toBe(originalLines[index]);
      });
      // The original raw line count/order is preserved.
      expect(lines.map((line) => line.replace(/^:new_shake\[[^\]]*\]\s?/, ''))).toEqual(originalLines);
    });
    const plain = 'hello\nworld';
    expect(injectNewShakeTags(plain, 'no-such-story.txt')).toBe(plain);
    expect(getNewShakeCuesAtLine('-51-4-11.txt', getNewShakeCues('-51-4-11.txt')[0].firstCompiledLine)).toHaveLength(1);
  });
});

describe('CN relocated 震屏3 cues', () => {
  it('pins CN coverage and conservative skips', () => {
    expect(CN_NEW_SHAKE_COUNTS).toMatchObject({
      enCueStories: 433,
      enCueLines: 1404,
      cueOccurrences: 1404,
      cnCueStories: 432,
      cnCueLines: 1401,
      mappedCueLines: 1401,
      mappedOccurrences: 1401,
      unmappedCueLines: 3,
      unmappedOccurrences: 3,
    });
    expect(CN_NEW_SHAKE_COUNTS.unmappedReasons).toEqual({
      'no-cn-counterpart-story': 3,
    });
    expect((CN_NEW_SHAKE_COUNTS.divergentStories as unknown[]).length).toBe(0);
    expect(Object.keys(CN_NEW_SHAKE_STORIES)).toHaveLength(433);
    expect(CN_NEW_SHAKE_DATA.stories['no-such-story.txt']).toBeUndefined();
  });

  it('injects every relocated CN cue on its aligned physical line, idempotently', () => {
    let mappedLines = 0;
    Object.entries(CN_NEW_SHAKE_STORIES).forEach(([story, entry]) => {
      expect(entry.lines).toBeDefined();
      const csPath = resolve(process.cwd(), 'public/stories-cn', story);
      let original: string;
      try {
        original = readFileSync(csPath, 'utf8');
      } catch {
        // A story without CN lines must have no mapped lines.
        expect(Object.keys(entry.lines)).toHaveLength(0);
        return;
      }
      const originalLines = original.split('\n');
      const injected = injectNewShakeTagsCn(original, story);
      expect(injected).toBe(injectNewShakeTagsCn(injected, story));
      const lines = injected.split('\n');
      expect(lines).toHaveLength(originalLines.length);
      Object.entries(entry.lines).forEach(([lineNumber, body]) => {
        mappedLines += 1;
        const index = Number(lineNumber) - 1;
        expect(lines[index].startsWith(`:new_shake[${body}]`)).toBe(true);
        expect(lines[index].endsWith(originalLines[index])).toBe(true);
        expect(parseNewShakeDirective(body).length).toBeGreaterThan(0);
      });
      lines.forEach((line, index) => {
        if (!(index + 1 in entry.lineMap) && !Object.values(entry.lines).includes('')) {
          // Unmapped lines must be untouched by our directive.
          const cnLine = String(index + 1);
          if (!(cnLine in entry.lines)) expect(line).toBe(originalLines[index]);
        }
      });
      expect(getCnNewShakeStory(story)).toBe(entry);
    });
    expect(mappedLines).toBe(1401);
    const plain = 'hello\nworld';
    expect(injectNewShakeTagsCn(plain, 'no-such-story.txt')).toBe(plain);
  });
});

describe('new shake directive and runtime wiring', () => {
  it('formats and parses the reader-only directive conservatively', () => {
    expect(formatNewShakeDirective()).toBe(':new_shake[Shake]');
    expect(parseNewShakeDirective('Shake')).toEqual(['Shake']);
    expect(parseNewShakeDirective('Shake;Shake')).toEqual(['Shake', 'Shake']);
    expect(parseNewShakeDirective('Fire;Shake;RunFast;')).toEqual(['Shake']);
    expect(parseNewShakeDirective('')).toEqual([]);
    expect(parseNewShakeDirective(null)).toEqual([]);
    expect(() => parseNewShakeDirective(':new_shake[Shake]')).not.toThrow();
  });

  it('wires EN/CN injection and reuses the native Shake fx clip path', () => {
    const simulator = readFileSync(resolve(process.cwd(), 'src/components/simulator/StorySimulator.vue'), 'utf8');
    // NewShake loads lazily with the other annotation modules when a story opens.
    const annotate = readFileSync(resolve(process.cwd(), 'src/story/annotateStory.ts'), 'utf8');
    expect(simulator).toContain("import('../../story/annotateStory')");
    expect(annotate).toContain("import('./newShake')");
    expect(annotate).toContain('{ injectNewShakeTags, injectNewShakeTagsCn }');
    expect(annotate).toContain('injectNewShakeTags(injectGlobalAvgEffectTags(cgAnnotated, key), key)');
    expect(annotate).toContain('injectNewShakeTagsCn(scaled, key)');
    const teller = readFileSync(resolve(process.cwd(), 'src/components/viewer/StoryTeller.vue'), 'utf8');
    expect(teller).toContain("import { parseNewShakeDirective } from '../../story/newShake';");
    expect(teller).toContain("queueFxClip('Shake', 1, 0)");
    expect(teller).toContain('(tags as Tags & { new_shake?: string }).new_shake');
    expect(teller).toContain('applyNewShakeTag(newShakeTag)');
    // Existing ordinary 震屏 mapping remains the only owner of raw 震屏.
    const motion = JSON.parse(readFileSync(resolve(process.cwd(), 'src/data/global-avg-motion-cues.json'), 'utf8'));
    expect(motion.cues.filter((cue: { tag: string }) => cue.tag === '震屏').length).toBe(749);
    expect(NEW_SHAKE_CUES.some((cue) => cue.rawTag === '<震屏>')).toBe(false);
  });
});
