import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  GLOBAL_COMMON_EFFECT_CODE_STATS,
  GLOBAL_COMMON_EFFECT_CODES,
  GLOBAL_COMMON_EFFECT_COUNTS,
  GLOBAL_COMMON_EFFECT_CUES,
  GLOBAL_COMMON_EFFECT_CUES_BY_STORY,
  GLOBAL_COMMON_EFFECT_PV_HANDLED_CODES,
  getCommonEffectCodeStats,
  getCommonEffectCues,
  getCommonEffectCuesAtDialogueLine,
  getCommonEffectCuesAtLine,
  getUnhandledCommonEffectCues,
} from '../src/story/globalCommonEffectCues';
import { getStoryVideoCues } from '../src/story/pvCues';

const storyLines = new Map<string, string[]>();
const linesOf = (story: string) => {
  let lines = storyLines.get(story);
  if (!lines) {
    lines = readFileSync(resolve(process.cwd(), 'public/stories', story), 'utf8').split('\n');
    storyLines.set(story, lines);
  }
  return lines;
};

const summary = (story: string) => getCommonEffectCues(story)
  .map((cue) => [
    cue.rawLine, cue.firstCompiledLine, cue.textLine, cue.code, cue.wait, cue.pvHandled,
  ]);

describe('global raw <common_effect> inventory and mapping', () => {
  it('pins total counts, mapping methods, wait flags and PV ownership', () => {
    expect(GLOBAL_COMMON_EFFECT_COUNTS).toEqual({
      rawOccurrences: 343,
      rawStories: 191,
      distinctCodes: 89,
      mappedOccurrences: 343,
      mappedStories: 191,
      noEnMirrorOccurrences: 0,
      textLineResolved: 343,
      textLineNull: 0,
      waitFlagPresent: 23,
      waitTrue: 22,
      waitFalseExplicit: 1,
      pvHandled: 34,
      nonPvHandled: 309,
      pvHandledRules: 34,
      mappingMethods: {
        'transpiler-block-structure': 297,
        'transpiler-exact': 43,
        'repaired-en-raw-exact': 2,
        'semantic-line-alignment': 1,
      },
    });
    expect(GLOBAL_COMMON_EFFECT_CUES).toHaveLength(343);
    expect(Object.keys(GLOBAL_COMMON_EFFECT_CUES_BY_STORY)).toHaveLength(191);
    expect(GLOBAL_COMMON_EFFECT_CODES).toHaveLength(89);
    expect(Object.keys(GLOBAL_COMMON_EFFECT_CODE_STATS)).toEqual(GLOBAL_COMMON_EFFECT_CODES);
    expect(GLOBAL_COMMON_EFFECT_CUES.filter((cue) => cue.wait)).toHaveLength(22);
    expect(GLOBAL_COMMON_EFFECT_CUES.filter((cue) => cue.pvHandled)).toHaveLength(34);
  });

  it('pins the frequently occurring effect codes and their code statistics', () => {
    expect(getCommonEffectCodeStats('CJ_rain')).toEqual({
      count: 37, stories: 30, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('AVG_chuxian_yan')).toEqual({
      count: 29, stories: 17, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('CJ_WC_piaofu')).toEqual({
      count: 22, stories: 13, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('AVG_xiaxue')).toEqual({
      count: 18, stories: 10, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('AVG_niuqubw')).toEqual({
      count: 13, stories: 6, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('NPC_TV_14')).toEqual({
      count: 9, stories: 8, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('CJ_fire')).toEqual({
      count: 6, stories: 5, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('202410_Nele_2')).toEqual({
      count: 8, stories: 2, waitTrue: 0, pvHandled: 0,
    });
    expect(getCommonEffectCodeStats('NoiseVideo')).toEqual({
      count: 16, stories: 9, waitTrue: 15, pvHandled: 16,
    });
    expect(getCommonEffectCodeStats('missing')).toBeUndefined();
    expect(GLOBAL_COMMON_EFFECT_CODE_STATS).toMatchObject({
      AVG_ink1: { count: 1, pvHandled: 1 },
      AVG_ink2: { count: 2, pvHandled: 2 },
      AVG_ink3: { count: 1, pvHandled: 1 },
      AVG_ink4: { count: 2, pvHandled: 2 },
      AVG_ink6: { count: 1, pvHandled: 1 },
      DoomsdayClock01: { count: 1, waitTrue: 1, pvHandled: 1 },
      DoomsdayClock07: { count: 1, waitTrue: 1, pvHandled: 1 },
      AllSeeingEye01: { count: 1, pvHandled: 1 },
      AllSeeingEye04: { count: 1, pvHandled: 1 },
      NPC_TV_15: { count: 5, pvHandled: 0 },
      RedScreen: { count: 10, pvHandled: 0 },
    });
  });

  it('pins representative non-PV cue mappings and their first/text lines', () => {
    expect(summary('-42-4-2.txt')).toEqual([
      [15, 64, 66, 'CJ_fire', false, false],
      [169, 636, 636, 'CJ_fire', false, false],
    ]);
    expect(summary('-44-b2-3-d.txt')).toEqual([[2, 12, 16, 'CJ_rain', false, false]]);
    expect(summary('-54-b-12.txt')[0]).toEqual([16, 74, 76, 'AVG_chuxian_yan', false, false]);
    expect(summary('-51-1-8.txt')).toEqual([[67, 274, 278, 'CJ_WC_piaofu', false, false]]);
    expect(summary('-58-1-a2.txt')[0]).toEqual([2, 12, 14, 'AVG_xiaxue', false, false]);
    expect(summary('-44-a2-3a.txt')).toEqual([
      [2, 12, 16, 'NPC_TV_15', false, false],
      [28, 88, 90, 'NPC_TV_15', false, false],
    ]);
    expect(summary('memoir/162_1.txt')).toEqual([
      [41, 106, 106, 'AVG_niuqubw', false, false],
      [68, 168, 168, 'AVG_niuqubw', false, false],
      [104, 256, 256, 'AVG_niuqubw', false, false],
      [171, 404, 404, 'AVG_niuqubw', false, false],
    ]);
    expect(getCommonEffectCues('-72-a-24.txt')
      .filter((cue) => cue.rawLine === 202 && cue.code === '202410_Nele_2')
      .map((cue) => [cue.firstCompiledLine, cue.textLine, cue.occurrence]))
      .toEqual([[798, 800, 3]]);
  });

  it('preserves optional wait flags and other payload parameters generically', () => {
    expect(summary('memoir/127_1.txt')).toEqual([[15, 58, 60, 'NoiseVideo', false, true]]);
    expect(getCommonEffectCues('memoir/127_1.txt')[0]).toMatchObject({ waitRaw: '0' });
    expect(summary('-48-1-0.txt')[1]).toEqual([67, 262, 262, 'DoomsdayClock01', true, true]);
    expect(getCommonEffectCues('-48-1-0.txt')[1]).toMatchObject({ waitRaw: '1', occurrence: 2 });
    expect(summary('-58-1-a7.txt')).toEqual([[218, 708, 710, 'NoiseVideo', true, true]]);
    const waitCodes = Object.entries(GLOBAL_COMMON_EFFECT_CODE_STATS)
      .filter(([, stats]) => stats.waitTrue > 0)
      .map(([code]) => code)
      .sort();
    expect(waitCodes).toEqual([
      'DoomsdayClock01', 'DoomsdayClock02', 'DoomsdayClock03', 'DoomsdayClock04',
      'DoomsdayClock05', 'DoomsdayClock06', 'DoomsdayClock07', 'NoiseVideo',
    ]);
    GLOBAL_COMMON_EFFECT_CUES.forEach((cue) => {
      expect(cue.params).toEqual({});
      expect(Number.isInteger(cue.occurrence)).toBe(true);
      expect(cue.occurrence).toBeGreaterThan(0);
      expect(typeof cue.wait).toBe('boolean');
      expect(cue.waitRaw === undefined || ['0', '1'].includes(cue.waitRaw)).toBe(true);
      expect(cue.wait).toBe(cue.waitRaw === '1');
    });
  });

  it('keeps both identical occurrences on the one raw line that carries two tags', () => {
    const cues = GLOBAL_COMMON_EFFECT_CUES
      .filter((cue) => cue.story === '-74-a-12.txt' && cue.rawLine === 22);
    expect(cues.map((cue) => [cue.occurrence, cue.firstCompiledLine, cue.textLine, cue.code]))
      .toEqual([
        [1, 90, 90, '202412_LIVE'],
        [2, 90, 90, '202412_LIVE'],
      ]);
    const byStory = new Map<string, number[]>();
    GLOBAL_COMMON_EFFECT_CUES.forEach((cue) => {
      const list = byStory.get(cue.story) ?? [];
      list.push(cue.occurrence);
      byStory.set(cue.story, list);
    });
    byStory.forEach((occurrences) => {
      expect(occurrences).toEqual(occurrences.map((_, index) => index + 1));
    });
  });

  it('maps every cue to real compiled lines in the actual mirrored EN file', () => {
    GLOBAL_COMMON_EFFECT_CUES.forEach((cue) => {
      const lines = linesOf(cue.story);
      expect(cue.firstCompiledLine).toBeGreaterThanOrEqual(6);
      expect(cue.firstCompiledLine).toBeLessThanOrEqual(lines.length);
      expect(lines[cue.firstCompiledLine - 1].trim()).not.toBe('');
      expect(cue.textLine).not.toBeNull();
      const textLine = cue.textLine as number;
      expect(textLine).toBeGreaterThanOrEqual(cue.firstCompiledLine);
      expect(textLine).toBeLessThanOrEqual(lines.length);
      expect(lines[textLine - 1]).toContain('<p>');
    });
  });

  it('agrees exactly with pvCues for all 34 PV-handled raw occurrences', () => {
    expect(GLOBAL_COMMON_EFFECT_PV_HANDLED_CODES).toEqual([
      'AVG_ink1', 'AVG_ink2', 'AVG_ink3', 'AVG_ink4', 'AVG_ink6',
      'AllSeeingEye01', 'AllSeeingEye02', 'AllSeeingEye03', 'AllSeeingEye04',
      'DoomsdayClock01', 'DoomsdayClock02', 'DoomsdayClock03', 'DoomsdayClock04',
      'DoomsdayClock05', 'DoomsdayClock06', 'DoomsdayClock07', 'NoiseVideo',
    ]);
    let checked = 0;
    GLOBAL_COMMON_EFFECT_CUES.forEach((cue) => {
      const pv = getStoryVideoCues(cue.story)
        .find((video) => video.rawLine === cue.rawLine && video.code === cue.code);
      if (cue.pvHandled) {
        expect(pv).toBeDefined();
        expect(pv?.line).toBe(cue.firstCompiledLine);
        expect(pv?.textLine).toBe(cue.textLine);
        expect(pv?.wait).toBe(cue.wait);
        checked += 1;
      } else {
        expect(pv).toBeUndefined();
      }
    });
    expect(checked).toBe(34);
  });
});

describe('global common-effect typed lookups', () => {
  it('normalizes story keys and filters by first compiled or dialogue line', () => {
    ['-42-4-2.txt', '-42-4-2', '/public/stories/-42-4-2.txt', 'public\\stories\\-42-4-2'].forEach(
      (key) => {
        expect(getCommonEffectCues(key)).toHaveLength(2);
      },
    );
    expect(getCommonEffectCuesAtLine('-42-4-2.txt', 64).map((cue) => cue.code))
      .toEqual(['CJ_fire']);
    expect(getCommonEffectCuesAtLine('-42-4-2.txt', 66)).toEqual([]);
    expect(getCommonEffectCuesAtDialogueLine('-42-4-2.txt', 66).map((cue) => cue.rawLine))
      .toEqual([15]);
    expect(getCommonEffectCuesAtDialogueLine('-42-4-2.txt', 64)).toEqual([]);
    expect(getCommonEffectCuesAtLine('not/a/story.txt', 10)).toEqual([]);
  });

  it('can return only cues not already handled by pvCues', () => {
    expect(getCommonEffectCues('-44-a1-1-1.txt')).toHaveLength(1);
    expect(getUnhandledCommonEffectCues('-44-a1-1-1.txt')).toEqual([]);
    expect(getCommonEffectCues('-58-1-a7.txt')).toHaveLength(1);
    expect(getUnhandledCommonEffectCues('-58-1-a7.txt')).toEqual([]);
    expect(getUnhandledCommonEffectCues('-42-4-2.txt').map((cue) => cue.code))
      .toEqual(['CJ_fire', 'CJ_fire']);
    // Twelve non-PV cues share a story with separately handled PV cues.
    expect(GLOBAL_COMMON_EFFECT_CUES.filter((cue) => !cue.pvHandled
      && getCommonEffectCues(cue.story).some((other) => other.pvHandled))).toHaveLength(12);
  });
});
