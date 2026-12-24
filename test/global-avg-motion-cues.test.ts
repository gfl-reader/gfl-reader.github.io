import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  GLOBAL_AVG_CUES_BY_STORY,
  GLOBAL_AVG_IGNORED,
  GLOBAL_AVG_MASK_COUNTS,
  GLOBAL_AVG_MASK_CUES,
  GLOBAL_AVG_MOTION_COUNTS,
  GLOBAL_AVG_MOTION_CUES,
  GLOBAL_AVG_TAG_META,
  getGlobalAvgCues,
  getGlobalAvgCuesAtLine,
  injectGlobalAvgEffectTags,
} from '../src/story/globalAvgMotionCues';

const storyLines = new Map<string, string[]>();
const linesOf = (story: string) => {
  let lines = storyLines.get(story);
  if (!lines) {
    lines = readFileSync(resolve(process.cwd(), 'public/stories', story), 'utf8').split('\n');
    storyLines.set(story, lines);
  }
  return lines;
};

const motionRows = (tag: string) => GLOBAL_AVG_MOTION_CUES
  .filter((cue) => cue.tag === tag)
  .map((cue) => [cue.story, cue.rawLine, cue.firstCompiledLine]);

describe('global native AVG animator cue inventory', () => {
  it('pins raw occurrence counts and mapped coverage for rare clips', () => {
    expect(GLOBAL_AVG_MOTION_COUNTS.rawOccurrences).toEqual({
      震屏: 769, 快跑: 12, 开火: 5, 拉伸: 4,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.rawStories).toEqual({
      震屏: 409, 快跑: 11, 开火: 3, 拉伸: 4,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.inertNarratorPrefixOccurrences).toEqual({
      震屏: 4, 快跑: 0, 开火: 0, 拉伸: 0,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.nativeAppliedOccurrences).toEqual({
      震屏: 765, 快跑: 12, 开火: 5, 拉伸: 4,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.mappedCues).toEqual({
      震屏: 749, 快跑: 12, 开火: 5, 拉伸: 4,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.mappedStories).toEqual({
      震屏: 398, 快跑: 11, 开火: 3, 拉伸: 4,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.noEnMirrorOccurrences).toEqual({
      震屏: 16, 快跑: 0, 开火: 0, 拉伸: 0,
    });
    expect(GLOBAL_AVG_MOTION_COUNTS.totalMappedCues).toBe(770);
    expect(GLOBAL_AVG_MOTION_COUNTS.totalMappedStories).toBe(404);
    expect(GLOBAL_AVG_MOTION_COUNTS.mappingMethods).toEqual({
      'transpiler-block-structure': 745,
      'repaired-en-raw-exact': 14,
      'transpiler-exact': 4,
      'semantic-line-alignment': 7,
    });
    expect(GLOBAL_AVG_MOTION_CUES).toHaveLength(770);
    expect(GLOBAL_AVG_IGNORED.filter((item) => item.tag === '震屏')).toHaveLength(4);
  });

  it('maps every native tag to its exact Animator clip, phase and duration', () => {
    expect(GLOBAL_AVG_TAG_META.震屏).toMatchObject({
      clip: 'Shake',
      clipPid: 2829,
      avgEffectType: 15,
      phase: 'lineStart',
      list: 2,
      durationSeconds: 0.3,
      isDelayOrSpeed: true,
    });
    expect(GLOBAL_AVG_TAG_META.快跑).toMatchObject({
      clip: 'RunFast',
      clipPid: 2834,
      avgEffectType: 7,
      phase: 'dialogueBoxDisappear',
      list: 1,
      durationSeconds: 1.033333,
      isDelayOrSpeed: true,
    });
    expect(GLOBAL_AVG_TAG_META.开火).toMatchObject({
      clip: 'Fire',
      clipPid: 2826,
      avgEffectType: 10,
      phase: 'lineStart',
      list: 2,
      durationSeconds: 0.2,
      isDelayOrSpeed: true,
    });
    expect(GLOBAL_AVG_TAG_META.拉伸).toMatchObject({
      clip: 'BlackScale',
      clipPid: 2820,
      avgEffectType: 22,
      phase: 'lineStart',
      list: 2,
      durationSeconds: 2.166667,
      isDelayOrSpeed: false,
    });
    expect(GLOBAL_AVG_TAG_META.黑屏1).toMatchObject({
      clip: 'BlackMask1', phase: 'dialogueBoxDisappear', list: 1, isDelayOrSpeed: true,
    });
    expect(GLOBAL_AVG_TAG_META.黑屏2).toMatchObject({
      clip: 'BlackMask2', phase: 'lineStart', list: 2, isDelayOrSpeed: false,
    });
    expect(GLOBAL_AVG_TAG_META.黑点1).toMatchObject({
      clip: 'BlackPoint1', phase: 'dialogueBoxDisappear', list: 1, isDelayOrSpeed: true,
    });
    expect(GLOBAL_AVG_TAG_META.黑点2).toMatchObject({
      clip: 'BlackPoint2', phase: 'lineStart', list: 2, isDelayOrSpeed: false,
    });
  });

  it('pins all 快跑, 开火 and 拉伸 mappings', () => {
    expect(motionRows('快跑')).toEqual([
      ['-36-5-1.txt', 77, 302],
      ['-43-4-1.txt', 67, 302],
      ['-8-2-2end.txt', 13, 66],
      ['0-4-1.txt', 11, 68],
      ['8-1-2e.txt', 10, 54],
      ['memoir/1_2.txt', 22, 68],
      ['memoir/29_2.txt', 6, 28],
      ['skin/1507.txt', 62, 196],
      ['skin/3.txt', 32, 132],
      ['skin/4507.txt', 78, 258],
      ['skin/4507.txt', 161, 498],
      ['startavg/start0.txt', 11, 68],
    ]);
    expect(motionRows('开火')).toEqual([
      ['0-4-1.txt', 12, 72],
      ['0-4-1.txt', 13, 82],
      ['8-1-2e.txt', 11, 58],
      ['startavg/start0.txt', 12, 72],
      ['startavg/start0.txt', 13, 82],
    ]);
    expect(motionRows('拉伸')).toEqual([
      ['-32-4-2first.txt', 43, 198],
      ['0-4-1.txt', 5, 32],
      ['memoir/95_3.txt', 49, 226],
      ['startavg/start0.txt', 5, 32],
    ]);
    GLOBAL_AVG_MOTION_CUES.forEach((cue) => {
      expect(cue.speed).toBe(1);
      expect(cue.occurrence).toBe(1);
      if (cue.tag !== '震屏') {
        expect(cue.delay).toBe(0);
      }
    });
  });

  it('decodes the two numeric 震屏 delays and keeps all other shakes immediate', () => {
    const shakes = GLOBAL_AVG_MOTION_CUES.filter((cue) => cue.tag === '震屏');
    expect(shakes).toHaveLength(749);
    expect(shakes.filter((cue) => cue.delay !== 0).map((cue) => ({
      story: cue.story,
      rawLine: cue.rawLine,
      firstCompiledLine: cue.firstCompiledLine,
      clip: cue.clip,
      speed: cue.speed,
      delay: cue.delay,
    }))).toEqual([
      {
        story: 'memoir/81_4.txt',
        rawLine: 20,
        firstCompiledLine: 80,
        clip: 'Shake',
        speed: 1,
        delay: 2,
      },
      {
        story: 'memoir/91_1.txt',
        rawLine: 45,
        firstCompiledLine: 160,
        clip: 'Shake',
        speed: 1,
        delay: 0.8,
      },
    ]);
    expect(shakes.filter((cue) => cue.delay === 0)).toHaveLength(747);
    expect(shakes.every((cue) => cue.clip === 'Shake' && cue.speed === 1)).toBe(true);
  });

  it('maps every rare cue to a real nonblank physical line in the mirrored EN file', () => {
    GLOBAL_AVG_MOTION_CUES.forEach((cue) => {
      const lines = linesOf(cue.story);
      expect(cue.firstCompiledLine).toBeGreaterThanOrEqual(6);
      expect(cue.firstCompiledLine).toBeLessThanOrEqual(lines.length);
      expect(lines[cue.firstCompiledLine - 1].trim()).not.toBe('');
    });
  });
});

describe('global native mask cue inventory', () => {
  it('pins raw counts, inert prefixes, dedupe and mapped coverage', () => {
    expect(GLOBAL_AVG_MASK_COUNTS.rawOccurrences).toEqual({
      黑屏1: 10387, 黑屏2: 7688, 黑点1: 2983, 黑点2: 2478,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.rawStories).toEqual({
      黑屏1: 2984, 黑屏2: 2024, 黑点1: 1247, 黑点2: 1035,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.inertNarratorPrefixOccurrences).toEqual({
      黑屏1: 5, 黑屏2: 0, 黑点1: 0, 黑点2: 0,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.nativeAppliedOccurrences).toEqual({
      黑屏1: 10382, 黑屏2: 7688, 黑点1: 2983, 黑点2: 2478,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.mappedNativeEffects).toEqual({
      黑屏1: 10218, 黑屏2: 7563, 黑点1: 2950, 黑点2: 2453,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.mappedStories).toEqual({
      黑屏1: 2947, 黑屏2: 1988, 黑点1: 1232, 黑点2: 1022,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.noEnMirrorOccurrences).toEqual({
      黑屏1: 143, 黑屏2: 107, 黑点1: 33, 黑点2: 24,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.duplicateSameTagOpeningsOnOneRawLine).toEqual({
      黑屏1: 21, 黑屏2: 18, 黑点1: 0, 黑点2: 1,
    });
    expect(GLOBAL_AVG_MASK_COUNTS.totalMappedEffects).toBe(23184);
    expect(GLOBAL_AVG_MASK_COUNTS.totalMappedStories).toBe(2992);
    expect(GLOBAL_AVG_MASK_CUES).toHaveLength(23184);
    expect(Object.keys(GLOBAL_AVG_CUES_BY_STORY).length).toBeGreaterThan(2992);
  });

  it('decodes numeric and comma mask parameters natively', () => {
    // 黑屏1 numeric is delay (isDelayOrSpeed=true); 黑屏2 numeric is speed.
    expect(getGlobalAvgCuesAtLine('-14-2-1.txt', 102)).toEqual([
      expect.objectContaining({
        rawLine: 35,
        tag: '黑屏1',
        clip: 'BlackMask1',
        speed: 1,
        delay: 4,
        phase: 'dialogueBoxDisappear',
      }),
    ]);
    expect(getGlobalAvgCuesAtLine('-14-2-1.txt', 106)).toEqual([
      expect.objectContaining({
        rawLine: 36,
        tag: '黑屏2',
        clip: 'BlackMask2',
        speed: 8,
        delay: 0,
        phase: 'lineStart',
      }),
    ]);
    // Comma form is always delay,speed for both families.
    expect(getGlobalAvgCuesAtLine('-24-1-1.txt', 6)).toEqual([
      expect.objectContaining({
        rawLine: 1, tag: '黑屏1', clip: 'BlackMask1', speed: 10, delay: 0,
      }),
    ]);
    // 黑点1 numeric is delay; 黑点2 numeric is speed.
    expect(getGlobalAvgCuesAtLine('-19-2-2first.txt', 568)).toEqual([
      expect.objectContaining({
        rawLine: 119,
        tag: '黑点1',
        clip: 'BlackPoint1',
        speed: 1,
        delay: 4,
        phase: 'dialogueBoxDisappear',
      }),
    ]);
    expect(getGlobalAvgCuesAtLine('-19-2-2first.txt', 572)).toEqual([
      expect.objectContaining({
        rawLine: 120,
        tag: '黑点2',
        clip: 'BlackPoint2',
        speed: 4,
        delay: 0,
        phase: 'lineStart',
      }),
    ]);
  });

  it('emits one native effect for duplicate same-tag openings on one raw line', () => {
    const cues = getGlobalAvgCuesAtLine('-16-2-1.txt', 80);
    expect(cues.map((cue) => [cue.rawLine, cue.tag, cue.clip, cue.speed, cue.delay])).toEqual([
      [13, '黑屏2', 'BlackMask2', 0.5, 0],
      [13, '黑屏1', 'BlackMask1', 1, 0],
    ]);
    // Malformed `<黑屏1>0.5<黑屏1>` has no closing tag: native treats it as bare.
    expect(getGlobalAvgCuesAtLine('-24-1-2first.txt', 424)).toEqual([
      expect.objectContaining({
        rawLine: 88, tag: '黑屏1', clip: 'BlackMask1', speed: 1, delay: 0,
      }),
    ]);
  });

  it('maps every expanded mask cue to a real nonblank mirrored physical line', () => {
    GLOBAL_AVG_MASK_CUES.forEach((cue) => {
      const lines = linesOf(cue.story);
      expect(cue.firstCompiledLine).toBeGreaterThanOrEqual(6);
      expect(cue.firstCompiledLine).toBeLessThanOrEqual(lines.length);
      expect(lines[cue.firstCompiledLine - 1].trim()).not.toBe('');
    });
  });
});

describe('global AVG cue lookup and reader injection format', () => {
  it('returns prologue cues in native DecodeLine order with phase metadata', () => {
    const cues = getGlobalAvgCues('startavg/start0.txt');
    expect(cues).toHaveLength(15);
    expect(cues.filter((cue) => cue.firstCompiledLine === 42).map((cue) => [
      cue.tag, cue.clip, cue.speed, cue.delay, cue.phase,
    ])).toEqual([
      ['黑屏2', 'BlackMask2', 1, 0, 'lineStart'],
      ['黑屏1', 'BlackMask1', 1, 0, 'dialogueBoxDisappear'],
    ]);
    expect(cues.filter((cue) => cue.firstCompiledLine === 72).map((cue) => [
      cue.tag, cue.clip, cue.speed, cue.delay, cue.phase,
    ])).toEqual([
      ['黑屏2', 'BlackMask2', 4, 0, 'lineStart'],
      ['开火', 'Fire', 1, 0, 'lineStart'],
    ]);
    expect(cues.filter((cue) => cue.firstCompiledLine === 82).map((cue) => [
      cue.tag, cue.clip, cue.speed, cue.delay, cue.phase,
    ])).toEqual([
      ['黑点1', 'BlackPoint1', 1, 0, 'dialogueBoxDisappear'],
      ['开火', 'Fire', 1, 0, 'lineStart'],
    ]);
    expect(cues.filter((cue) => cue.firstCompiledLine === 68).map((cue) => [
      cue.tag, cue.clip, cue.phase,
    ])).toEqual([['快跑', 'RunFast', 'dialogueBoxDisappear']]);
  });

  it('injects :avg_anim[Clip,speed,delay;...] on mapped physical lines only', () => {
    const markdown = Array.from({ length: 120 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectGlobalAvgEffectTags(markdown, 'startavg/start0.txt').split('\n');
    expect(injected[5]).toBe(':avg_anim[BlackMask1,1,0] line 6');
    expect(injected[25]).toBe(':avg_anim[Shake,1,0;BlackMask1,1,0] line 26');
    expect(injected[31]).toBe(':avg_anim[BlackScale,1,0] line 32');
    expect(injected[37]).toBe(':avg_anim[Shake,1,0;BlackMask1,1,0] line 38');
    expect(injected[41]).toBe(':avg_anim[BlackMask2,1,0;BlackMask1,1,0] line 42');
    expect(injected[53]).toBe(':avg_anim[BlackMask2,1,0] line 54');
    expect(injected[67]).toBe(':avg_anim[RunFast,1,0] line 68');
    expect(injected[71]).toBe(':avg_anim[BlackMask2,4,0;Fire,1,0] line 72');
    expect(injected[81]).toBe(':avg_anim[BlackPoint1,1,0;Fire,1,0] line 82');
    expect(injected[85]).toBe(':avg_anim[BlackPoint2,1,0] line 86');
    expect(injected.filter((line) => line.includes(':avg_anim['))).toHaveLength(10);
    expect(injected[65]).toBe('line 66');
    expect(injected[19]).toBe('line 20');
    ['startavg/start0', '/public/stories/startavg/start0.txt', 'startavg\\start0.txt'].forEach((key) => {
      expect(injectGlobalAvgEffectTags(markdown, key).split('\n')[71])
        .toBe(':avg_anim[BlackMask2,4,0;Fire,1,0] line 72');
    });
    expect(injectGlobalAvgEffectTags(markdown, 'no-such-story.txt')).toBe(markdown);
  });

  it('formats numeric mask parameters in the injected directive', () => {
    const markdown = Array.from({ length: 130 }, (_, index) => `line ${index + 1}`).join('\n');
    const injected = injectGlobalAvgEffectTags(markdown, '-14-2-1.txt').split('\n');
    expect(injected[101]).toBe(':avg_anim[BlackMask1,1,4] line 102');
    expect(injected[105]).toBe(':avg_anim[BlackMask2,8,0] line 106');
    const first = injectGlobalAvgEffectTags(markdown, '-24-1-1.txt').split('\n');
    expect(first[5]).toBe(':avg_anim[BlackMask1,10,0] line 6');
  });
});
