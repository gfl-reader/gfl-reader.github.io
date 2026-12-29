/* eslint-disable no-bitwise */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CN_CONTROLLER_SHAKE_COUNTS,
  CN_CONTROLLER_SHAKE_STORIES,
  CONTROLLER_SHAKE_ANOMALIES,
  CONTROLLER_SHAKE_COUNTS,
  CONTROLLER_SHAKE_CUES,
  CONTROLLER_SHAKE_EFFECT_TYPE,
  CONTROLLER_SHAKE_IGNORED,
  CONTROLLER_SHAKE_TAG_META,
  ControllerShakeSampler,
  controllerShakeCssTransform,
  controllerShakeMotionScale,
  controllerShakeStageUnit,
  controllerShakeTiming,
  encodeControllerShakeParams,
  formatControllerShakeDirective,
  getCnControllerShakeStory,
  getControllerShakeCues,
  getControllerShakeCuesAtLine,
  injectControllerShakeTags,
  injectControllerShakeTagsCn,
  parseControllerShakeDirective,
} from '../src/story/controllerShake';

function seededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('controller shake native inventory and EN mapping', () => {
  it('pins raw occurrence counts, parameter coverage and mapping methods', () => {
    expect(CONTROLLER_SHAKE_EFFECT_TYPE).toBe(40);
    expect(CONTROLLER_SHAKE_TAG_META).toMatchObject({
      name: '<controll_shake>',
      avgEffectType: 40,
      avgEffectTypeName: 'ControlledShake',
      defaultTypeId: 2,
      phase: 'lineStart',
      params: ['duration', 'delay', 'range'],
      vibrato: 10,
      randomnessDegrees: 90,
      snapping: false,
      setUpdateUnscaled: true,
      strength: 'Vector3(range, range, 0)',
    });
    expect(CONTROLLER_SHAKE_COUNTS).toMatchObject({
      rawOpenings: 718,
      validOccurrences: 716,
      invalidMissingCloseOccurrences: 2,
      inertOutsideEffectSegmentOccurrences: 0,
      rawStories: 254,
      validStories: 254,
      mappedOccurrences: 716,
      mappedStories: 254,
      unmappedOccurrences: 0,
      forms: { percent: 716 },
      typeIds: { 2: 715, 3: 1 },
      missingOrUnparseableDelay: 4,
      missingOrUnparseableDuration: 0,
      missingOrUnparseableRange: 0,
      unknownParamOccurrences: 4,
      duplicateParamOccurrences: 0,
      sameCompiledLineCollisions: [],
    });
    expect(CONTROLLER_SHAKE_COUNTS.mappingMethods).toEqual({
      'transpiler-block-structure': 598,
      'semantic-line-alignment': 11,
      'repaired-en-raw-exact': 3,
      'transpiler-exact': 104,
    });
    expect(CONTROLLER_SHAKE_COUNTS.durations).toMatchObject({
      '1.0': 242,
      '3.0': 157,
      '4.0': 103,
      '2.0': 101,
      '5.0': 70,
      '8.0': 1,
      '500000.0': 1,
    });
    expect(CONTROLLER_SHAKE_COUNTS.delays).toEqual({ '0.0': 167, 0.1: 548, 0.5: 1 });
    expect(CONTROLLER_SHAKE_COUNTS.ranges).toMatchObject({
      '0.0': 1,
      '1.0': 15,
      '2.0': 40,
      '3.0': 119,
      '5.0': 103,
      '8.0': 313,
      '10.0': 22,
      '20.0': 1,
    });
    expect(CONTROLLER_SHAKE_CUES).toHaveLength(716);
  });

  it('records malformed closers, unknown params and the single type_id=3 override', () => {
    expect(CONTROLLER_SHAKE_IGNORED).toEqual([
      expect.objectContaining({ story: '-49-5-1.txt', rawLine: 287, count: 1 }),
      expect.objectContaining({ story: '-49-5-1.txt', rawLine: 299, count: 1 }),
    ]);
    const anomalies = JSON.stringify(CONTROLLER_SHAKE_ANOMALIES);
    expect(anomalies).not.toContain('-79-1-1.txt');
    expect(anomalies).toContain('delType100Mod(3)');
    const first = getControllerShakeCuesAtLine('-49-0-0.txt', 78)[0];
    expect(first).toMatchObject({
      rawLine: 21,
      firstCompiledLine: 78,
      typeId: 2,
      duration: 4,
      delay: 0.1,
      range: 5,
      mappingMethod: 'transpiler-block-structure',
    });
    // The native dictionary keeps only exact keys: the typo'd delay key is
    // ignored, so delay=0 while duration/range/type_id still apply.
    expect(getControllerShakeCuesAtLine('memoir/228_3.txt', 0)).toEqual([]);
    const typo = getControllerShakeCues('memoir/228_3.txt').find((cue) => cue.rawLine === 32);
    expect(typo).toMatchObject({
      rawLine: 32, typeId: 2, duration: 1, delay: 0, range: 8,
    });
    const type3 = CONTROLLER_SHAKE_CUES.find((cue) => cue.typeId === 3);
    expect(type3).toMatchObject({
      story: '-70-a-6.txt',
      rawLine: 33,
      typeId: 3,
      duration: 2,
      delay: 0.1,
      range: 5,
    });
    expect(getControllerShakeCues('-49-5-1.txt').some((cue) => cue.rawLine === 287)).toBe(false);
    expect(getControllerShakeCues('-49-5-1.txt').some((cue) => cue.rawLine === 299)).toBe(false);
    expect(getControllerShakeCues('no-such-story.txt')).toEqual([]);
  });

  it('injects every mapped EN cue on its real compiled physical line, idempotently', () => {
    const stories = [...new Set(CONTROLLER_SHAKE_CUES.map((cue) => cue.story))];
    expect(stories).toHaveLength(254);
    stories.forEach((story) => {
      const original = readFileSync(resolve(process.cwd(), 'public/stories', story), 'utf8');
      const originalLines = original.split('\n');
      const injected = injectControllerShakeTags(original, story);
      expect(injectControllerShakeTags(injected, story)).toBe(injected);
      expect(injected.split('\n')).toHaveLength(originalLines.length);
      const injectedLines = injected.split('\n');
      const cues = getControllerShakeCues(story);
      const cueLines = new Set(cues.map((cue) => cue.firstCompiledLine));
      cues.forEach((cue) => {
        const index = cue.firstCompiledLine - 1;
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(originalLines.length);
        const match = /^:ctrl_shake\[([^\]]*)\] /.exec(injectedLines[index]);
        expect(match).not.toBeNull();
        const parsed = parseControllerShakeDirective(match?.[1]);
        expect(parsed).toContainEqual({
          typeId: cue.typeId, duration: cue.duration, delay: cue.delay, range: cue.range,
        });
        expect(injectedLines[index]).toContain(originalLines[index]);
      });
      originalLines.forEach((line, index) => {
        if (!cueLines.has(index + 1)) expect(injectedLines[index]).toBe(line);
      });
    });
    const plain = 'no directives here\n';
    expect(injectControllerShakeTags(plain, 'no-such-story.txt')).toBe(plain);
    expect(injectControllerShakeTags(plain, '-1-1-1.txt')).toBe(plain);
  });
});

describe('controller shake directive, CN relocation and timing', () => {
  it('round-trips directive parameters and ignores malformed entries', () => {
    const params = {
      typeId: 2, duration: 4, delay: 0.1, range: 5,
    };
    expect(formatControllerShakeDirective(params)).toBe(':ctrl_shake[2,4,0.1,5]');
    expect(encodeControllerShakeParams(params)).toBe('2,4,0.1,5');
    expect(parseControllerShakeDirective('2,4,0.1,5;3,2,0,8')).toEqual([
      params,
      expect.objectContaining({
        typeId: 3, duration: 2, delay: 0, range: 8,
      }),
    ]);
    expect(parseControllerShakeDirective('bad;1,2,3;NaN,1,1,1;0,1,0,2')).toEqual([
      {
        typeId: 2, duration: 1, delay: 0, range: 2,
      },
    ]);
    expect(parseControllerShakeDirective(undefined)).toEqual([]);
  });

  it('pins CN relocated coverage and injects only onto CN target lines', () => {
    expect(CN_CONTROLLER_SHAKE_COUNTS).toMatchObject({
      enCueStories: 254,
      enCueLines: 716,
      cueOccurrences: 716,
      cnCueStories: 253,
      cnCueLines: 715,
      mappedCueLines: 715,
      mappedOccurrences: 715,
      unmappedCueLines: 1,
      unmappedOccurrences: 1,
      unmappedReasons: { 'no-cn-counterpart-story': 1 },
    });
    const stories = Object.entries(CN_CONTROLLER_SHAKE_STORIES);
    expect(stories).toHaveLength(254);
    stories.forEach(([story, entry]) => {
      const cnLines = Object.keys(entry.lines);
      if (cnLines.length === 0) {
        expect(entry.unmapped.length).toBeGreaterThan(0);
        return;
      }
      const original = readFileSync(resolve(process.cwd(), 'public/stories-cn', story), 'utf8');
      const originalLines = original.split('\n');
      const injected = injectControllerShakeTagsCn(original, story);
      expect(injectControllerShakeTagsCn(injected, story)).toBe(injected);
      expect(injected.split('\n')).toHaveLength(originalLines.length);
      const injectedLines = injected.split('\n');
      cnLines.forEach((lineNumber) => {
        const index = Number(lineNumber) - 1;
        const match = /^:ctrl_shake\[([^\]]*)\] /.exec(injectedLines[index]);
        expect(match).not.toBeNull();
        expect(match?.[1]).toBe(entry.lines[lineNumber]);
        expect(parseControllerShakeDirective(match?.[1]).length).toBeGreaterThan(0);
        expect(injectedLines[index].slice(match?.[0].length)).toBe(originalLines[index]);
      });
      originalLines.forEach((line, index) => {
        if (!entry.lines[String(index + 1)]) expect(injectedLines[index]).toBe(line);
      });
    });
    const sample = stories.find(([, entry]) => Object.keys(entry.lines).length > 0);
    expect(sample).toBeDefined();
    if (sample) {
      const [story, entry] = sample;
      const cn = readFileSync(resolve(process.cwd(), 'public/stories-cn', story), 'utf8').split('\n');
      const lineNumber = Number(Object.keys(entry.lines)[0]);
      cn[lineNumber - 1] = `:cg_delay[0.5] ${cn[lineNumber - 1]}`;
      const injected = injectControllerShakeTagsCn(cn.join('\n'), story);
      expect(injected.split('\n')[lineNumber - 1])
        .toBe(`:ctrl_shake[${entry.lines[String(lineNumber)]}] :cg_delay[0.5] ${cn[lineNumber - 1].slice(':cg_delay[0.5] '.length)}`);
    }
    expect(getCnControllerShakeStory('no-such-story')).toBeUndefined();
  });

  it('models the native double delay and reader speed/reduced-motion scaling', () => {
    expect(controllerShakeMotionScale()).toBe(1);
    expect(controllerShakeMotionScale({ animationSpeed: 200 })).toBe(0.5);
    expect(controllerShakeMotionScale({ animationSpeed: 50 })).toBe(2);
    expect(controllerShakeMotionScale({ reduceMotion: true })).toBe(0);
    expect(controllerShakeMotionScale({ animationSpeed: 0 })).toBe(0);
    expect(controllerShakeMotionScale({ enabled: false })).toBe(0);
    expect(controllerShakeTiming({ duration: 4, delay: 0.1 })).toEqual({
      invocationDelayMs: 100,
      setDelayMs: 100,
      animationMs: 4000,
      motionStartMs: 200,
      totalMs: 4200,
    });
    expect(controllerShakeTiming({ duration: 4, delay: 0.1 }, { animationSpeed: 200 })).toEqual({
      invocationDelayMs: 50,
      setDelayMs: 50,
      animationMs: 2000,
      motionStartMs: 100,
      totalMs: 2100,
    });
    expect(controllerShakeTiming({ duration: 4, delay: 0.1 }, { reduceMotion: true })).toBeNull();
    expect(controllerShakeTiming({ duration: 4, delay: 0.1 }, { animationSpeed: 0 })).toBeNull();
    expect(controllerShakeTiming({ duration: 0, delay: 0 })).toBeNull();
    expect(controllerShakeTiming({ duration: 1, delay: 0 }, { animationSpeed: 50 })?.animationMs)
      .toBe(2000);
  });
});

describe('controller shake DOTween sample parity', () => {
  it('pins seeded DOShakePosition samples, final fade to rest and continuity', () => {
    const sampler = new ControllerShakeSampler({ duration: 1, range: 8 }, seededRng(12345));
    expect(sampler.vibratoCount).toBe(10);
    expect(sampler.active).toBe(true);
    const at0 = sampler.sampleAt(0);
    expect(at0).toEqual({ x: 0, y: 0, done: false });
    const pinned: [number, number, number][] = [
      [0.0001, -0.004590412439485425, 0.04376281149086959],
      [0.02, -0.758579640631754, 7.203847575863068],
      [0.05, 0.4960936074005762, -5.2211018950050585],
      [0.1, -0.580568629296552, 4.114113514711869],
      [0.18, 3.623048016830019, -0.36278417835475896],
      [0.3, 0.148468771864108, 2.592707498320398],
      [0.5, 0.2662101848671738, 0.8606527750529978],
      [0.7, -0.8585417757881768, 0.054173479404176515],
      [0.9, 0.7178654764877637, 0.08372810154509094],
      [0.9999, 0.0007178654764881109, 0.00008372810154513854],
    ];
    pinned.forEach(([t, x, y]) => {
      const sample = sampler.sampleAt(t);
      expect(sample.done).toBe(false);
      expect(sample.x).toBeCloseTo(x, 12);
      expect(sample.y).toBeCloseTo(y, 12);
    });
    expect(sampler.sampleAt(1)).toEqual({ x: 0, y: 0, done: true });
    expect(sampler.sampleAt(2)).toEqual({ x: 0, y: 0, done: true });
  });

  it('uses N=max(2,trunc(vibrato*duration)), range bounds and lazy huge-duration generation', () => {
    expect(new ControllerShakeSampler({ duration: 4, range: 5 }).vibratoCount).toBe(40);
    expect(new ControllerShakeSampler({ duration: 0.1, range: 5 }).vibratoCount).toBe(2);
    expect(new ControllerShakeSampler({ duration: 0.01, range: 5 }).vibratoCount).toBe(2);
    expect(new ControllerShakeSampler({ duration: 0, range: 5 }).active).toBe(false);
    expect(new ControllerShakeSampler({ duration: 1, range: 0 }).active).toBe(false);
    expect(new ControllerShakeSampler({ duration: 1, range: -2 }).active).toBe(false);
    expect(new ControllerShakeSampler({ duration: 0, range: 5 }).sampleAt(0.1))
      .toEqual({ x: 0, y: 0, done: true });
    const sampler = new ControllerShakeSampler({ duration: 4, range: 5 }, seededRng(7));
    let peak = 0;
    for (let i = 0; i < 200; i += 1) {
      const sample = sampler.sampleAt((i / 200) * 4);
      expect(Number.isFinite(sample.x)).toBe(true);
      expect(Number.isFinite(sample.y)).toBe(true);
      expect(Math.abs(sample.x)).toBeLessThanOrEqual(5 + 1e-9);
      expect(Math.abs(sample.y)).toBeLessThanOrEqual(5 + 1e-9);
      peak = Math.max(peak, Math.abs(sample.x), Math.abs(sample.y));
    }
    expect(peak).toBeGreaterThan(1);
    const long = new ControllerShakeSampler({ duration: 500000, range: 2 }, seededRng(1));
    expect(long.vibratoCount).toBe(5_000_000);
    const firstSecond = long.sampleAt(1);
    expect(Number.isFinite(firstSecond.x)).toBe(true);
    expect(Number.isFinite(firstSecond.y)).toBe(true);
    expect(firstSecond.done).toBe(false);
    const internal = long as unknown as { offsets: unknown[] };
    expect(internal.offsets.length).toBeLessThan(100000);
    expect(long.sampleAt(500000)).toEqual({ x: 0, y: 0, done: true });
  });

  it('maps logical stage offsets to CSS pixels on the 2048x1152 stage', () => {
    expect(controllerShakeStageUnit(2048, 1152)).toBe(1);
    expect(controllerShakeStageUnit(1024, 576)).toBe(0.5);
    expect(controllerShakeStageUnit(1400, 900)).toBeCloseTo(1400 / 2048, 12);
    expect(controllerShakeCssTransform({ x: 10, y: 5 }, 2048, 1152)).toBe('translate(10.0000px, -5.0000px)');
    expect(controllerShakeCssTransform({ x: 10, y: -5 }, 1024, 576)).toBe('translate(5.0000px, 2.5000px)');
    expect(controllerShakeCssTransform({ x: 0, y: 0 }, 2048, 1152)).toBe('');
  });
});

describe('controller shake runtime wiring', () => {
  const teller = readFileSync(resolve(process.cwd(), 'src/components/viewer/StoryTeller.vue'), 'utf8');
  const scene = readFileSync(resolve(process.cwd(), 'src/components/viewer/StoryScene.vue'), 'utf8');
  const simulator = readFileSync(resolve(process.cwd(), 'src/components/simulator/StorySimulator.vue'), 'utf8');

  it('injects EN and relocated CN directives before compileMarkdown', () => {
    const annotate = readFileSync(resolve(process.cwd(), 'src/story/annotateStory.ts'), 'utf8');
    expect(simulator).toContain("import('../../story/annotateStory')");
    expect(annotate).toContain('injectControllerShakeTags(injectCgDelayTags(annotated, key), key)');
    expect(annotate).toContain('injectControllerShakeTagsCn(injectCnEffectTags(annotated, key), key)');
    expect(annotate).toContain('injectStoryCreditsTags(cgDelayAnnotated, key, language)');
  });

  it('starts from StoryTeller line tags and cleans on advance/reset', () => {
    expect(teller).toContain('parseControllerShakeDirective');
    expect(teller).toContain('tags as Tags & { ctrl_shake?: string }).ctrl_shake');
    expect(teller).toContain(':controller-shake="controllerShakeCommand"');
    expect(teller).toContain('controllerShakeCommand.value = null;');
    expect(teller).toContain('scene.value?.cancelControllerShake?.();');
  });

  it('animates only the background controller layer and cancels timers/rAF on skip/reset/unmount', () => {
    expect(scene).toContain('new ControllerShakeSampler(cue)');
    expect(scene).toContain('backgroundControllerLayerStyle');
    expect(scene).toContain('controllerShakeCssTransform(controllerShakeOffset.value');
    expect(scene).toContain('requestAnimationFrame(step)');
    expect(scene).toContain('cancelAnimationFrame(controllerShakeRaf)');
    expect(scene).toContain('clearTimeout(timer)');
    expect(scene).toContain('cancelControllerShake,');
    expect(scene).toContain('cancelControllerShake();\n  clearNodeRevealTimer();');
    expect(scene).toContain('reduceMotion: props.reduceMotion === true');
    expect(scene).toContain('const camera = cameraControl.value;');
    expect(scene).toContain('enabled: camera ? camera.enabled : undefined,');
    expect(scene).toContain('animationSpeed: NATIVE_ANIMATION_SPEED,');
  });
});
