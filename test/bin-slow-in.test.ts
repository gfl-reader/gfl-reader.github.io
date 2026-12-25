import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BIN_SLOW_IN_DURATION_MS, BIN_SLOW_IN_NATIVE, binSlowInEase, binSlowInOpacityAt,
} from '../src/story/binSlowIn';
import { injectCgEffectTags } from '../src/story/cgEffects';

const data = JSON.parse(
  fs.readFileSync(new URL('../src/data/native-bg-slow-in-cues.json', import.meta.url), 'utf8'),
) as {
  counts: { stories: number; occurrences: number };
  cues: {
    story: string; rawLine: number; line: number; bin: number; background: string;
  }[];
};

const STORY = '-20-3-2end.txt';
const injected = injectCgEffectTags(
  fs.readFileSync(new URL(`../public/stories/${STORY}`, import.meta.url), 'utf8'),
  STORY,
).split('\n');

describe('native BIN_SlowIn background fade', () => {
  it('decodes the BackGroundTemp TweenFade parameters', () => {
    expect(BIN_SLOW_IN_NATIVE).toMatchObject({
      from: 0,
      to: 1,
      useFrom: true,
      toOriginal: true,
      originalAlpha: 1,
      durationMs: 1500,
      delayMs: 0,
      ease: 0,
      loop: 0,
      loopType: 0,
      playWhenStart: false,
      hideAlphaWhenAwake: false,
      switchMode: true,
    });
    expect(BIN_SLOW_IN_DURATION_MS).toBe(1500);
  });

  it('samples the native DOTween default OutQuad curve exactly', () => {
    // Ease.Unset falls through the ease switch to u*(2-u).
    expect(binSlowInEase(-100)).toBe(0);
    expect(binSlowInEase(0)).toBe(0);
    expect(binSlowInEase(250)).toBeCloseTo(11 / 36, 12);
    expect(binSlowInEase(500)).toBeCloseTo(5 / 9, 12);
    expect(binSlowInEase(750)).toBeCloseTo(0.75, 12);
    expect(binSlowInEase(1000)).toBeCloseTo(8 / 9, 12);
    expect(binSlowInEase(1250)).toBeCloseTo(35 / 36, 12);
    expect(binSlowInEase(1500)).toBe(1);
    expect(binSlowInEase(2000)).toBe(1);
    // CanvasGroup alpha 0 -> OriginalAlpha 1; no discontinuity at 1.5 s handoff.
    expect(binSlowInOpacityAt(-50)).toBe(0);
    expect(binSlowInOpacityAt(0)).toBe(0);
    expect(binSlowInOpacityAt(750)).toBeCloseTo(0.75, 12);
    expect(binSlowInOpacityAt(1000)).toBeCloseTo(8 / 9, 12);
    expect(binSlowInOpacityAt(1500)).toBe(1);
    expect(binSlowInOpacityAt(1600)).toBe(1);
  });

  it('maps every raw <BIN_SlowIn> to its compiled background line', () => {
    expect(data.counts).toEqual({ stories: 1, occurrences: 7 });
    expect(data.cues.map((cue) => cue.rawLine)).toEqual([86, 87, 88, 89, 90, 91, 94]);
    expect(data.cues.map((cue) => cue.line)).toEqual([408, 414, 418, 424, 428, 434, 460]);
    expect(data.cues.map((cue) => cue.bin)).toEqual([34, 98, 55, 84, 99, 86, 142]);
    data.cues.forEach((cue) => {
      expect(cue.story).toBe(STORY);
      const compiled = injected[cue.line - 1];
      expect(compiled).toContain('bin-slow-in');
      expect(compiled).toContain(`:background[] :classes[!night] ${cue.background}`);
    });
    expect(injected.filter((line) => line.includes('bin-slow-in'))).toHaveLength(7);
    // Frame matte starts on the same first SlowIn background line.
    expect(injected[407]).toContain('frame-start');
    expect(injected[441]).toContain('frame-stop');
  });

  it('wires wall-clock fade, controls and advance/hold skip paths', () => {
    const tellerUrl = new URL('../src/components/viewer/StoryTeller.vue', import.meta.url);
    const sceneUrl = new URL('../src/components/viewer/StoryScene.vue', import.meta.url);
    const teller = fs.readFileSync(tellerUrl, 'utf8');
    const scene = fs.readFileSync(sceneUrl, 'utf8');
    expect(teller).toContain("} else if (kind === 'bin-slow-in') {");
    expect(teller).toContain('startBackgroundSlowIn(nextBackground, display);');
    expect(teller).toContain('const camera = resolvedEffects.value[\'camera-shake\'];');
    expect(teller).toContain('if (!camera.enabled || settings.reduceMotion) {');
    expect(teller).toContain('binSlowInOpacityAt(elapsed, active.durationMs)');
    expect(teller).toContain('requestAnimationFrame(step)');
    // Advance and held-skim skip complete the native handoff immediately.
    const requestNext = teller.slice(teller.indexOf('function requestNextLine'));
    const requestFast = teller.slice(teller.indexOf('function requestFastAdvance'));
    expect(requestNext.slice(0, requestNext.indexOf('function requestFastAdvance')))
      .toContain('finishBackgroundSlowIn();');
    expect(requestFast.slice(0, requestFast.indexOf('async function getGlobalStory')))
      .toContain('finishBackgroundSlowIn();');
    // Disabling camera/background motion or the master switch finishes in flight.
    const reduceWatcher = teller.slice(
      teller.indexOf('watch(() => settings.reduceMotion'),
      teller.indexOf('watch(', teller.indexOf('watch(() => settings.reduceMotion') + 10),
    );
    expect(reduceWatcher).toContain('finishBackgroundSlowIn();');
    const cameraWatcher = teller.slice(
      teller.indexOf('() => resolvedEffects.value[\'camera-shake\'].enabled'),
      teller.indexOf('() => resolvedEffects.value.masks.enabled'),
    );
    expect(cameraWatcher).toContain('finishBackgroundMove();\n      finishBackgroundSlowIn();');
    expect(teller).toContain(':background-slow-in="backgroundSlowInOverlay"');
    // StoryScene draws the incoming BIN clone above the unchanged base image.
    expect(scene).toContain('backgroundSlowIn?: BackgroundSlowInOverlay | null,');
    expect(scene).toContain('backgroundSlowInImageStyle');
    expect(scene).toContain('v-if="backgroundSlowIn" class="background-slow-in"');
    expect(scene).toContain('opacity: String(backgroundSlowIn.opacity)');
  });
});
