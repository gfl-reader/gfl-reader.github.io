import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  AVG_FLASH_FRAME_RATE,
  GLOBAL_VISUAL_EFFECT_COUNTS,
  GLOBAL_VISUAL_EFFECT_CUES,
  WHITE_MASK_CLIPS,
  countGlobalVisualEffectCues,
  evaluateWhiteMaskAlpha,
  flashBackgroundSwapSchedule,
  flashPortraitSwapSchedule,
  getGlobalVisualEffectCues,
  getGlobalVisualEffectCuesAtLine,
  injectGlobalVisualEffectTags,
  parseVisualDirective,
  sampleVisualOpacity,
  visualCommandFinished,
  visualCommandEffectId,
  visualCommandWallMs,
  visualDirectiveForCue,
  type VisualCue,
  type VisualEffectCommand,
} from '../src/story/globalVisualEffects';

function command(kind: VisualEffectCommand['kind'], overrides: Partial<VisualEffectCommand> = {}): VisualEffectCommand {
  return {
    seq: 1,
    kind,
    delaySeconds: 0,
    speed: 1,
    durationSeconds: 1,
    delayFrames: 0,
    durationFrames: 0,
    rateFrames: 0,
    cycles: 1,
    ...overrides,
  };
}

describe('global visual effect cue dataset', () => {
  it('accounts for every raw white/flash tag occurrence', () => {
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.rawOccurrences).toEqual({
      白屏1: 325, 白屏2: 443, 白屏3: 0, 白屏4: 0, 闪屏: 144, 白屏闪光: 4,
    });
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.mappedCuesByTag).toEqual({
      白屏1: 320, 白屏2: 438, 闪屏: 130, 白屏闪光: 4,
    });
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.totalMappedCues).toBe(
      GLOBAL_VISUAL_EFFECT_CUES.length,
    );
    expect(GLOBAL_VISUAL_EFFECT_CUES).toHaveLength(892);
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.deduplicatedSameLineOccurrences).toBe(4);
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.mappedStories).toBe(318);
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.ignoredUnmapped).toBe(20);
    expect(GLOBAL_VISUAL_EFFECT_COUNTS.tagsWithNoRawOccurrence).toEqual(['白屏3', '白屏4']);
    expect(countGlobalVisualEffectCues()).toEqual({
      'white-in': 320, 'white-out': 438, flicker: 130, 'white-pulse': 4,
    });
  });

  it('includes the 15 recovered white-out and flicker cues at structure-verified lines', () => {
    expect(getGlobalVisualEffectCues('-62-2.txt').filter((cue) => cue.rawLine === 48))
      .toMatchObject([{ compiledLine: 188, kind: 'white-out', durationSeconds: 1 }]);
    expect(getGlobalVisualEffectCues('-72-a-20.txt').filter((cue) => cue.rawLine === 200))
      .toMatchObject([{ compiledLine: 660, kind: 'white-out', durationSeconds: 1 }]);
    expect(getGlobalVisualEffectCues('memoir/267_1.txt').filter((cue) => cue.rawLine === 117))
      .toMatchObject([{ compiledLine: 378, kind: 'white-out' }]);
    expect(getGlobalVisualEffectCues('memoir/6_1.txt')
      .filter((cue) => cue.kind === 'white-out' && [51, 66, 88].includes(cue.rawLine))
      .map((cue) => [cue.rawLine, cue.compiledLine]))
      .toEqual([[51, 198], [66, 248], [88, 316]]);
    expect(getGlobalVisualEffectCues('skin/2804.txt').filter((cue) => cue.rawLine === 72))
      .toMatchObject([{ compiledLine: 308, kind: 'flicker', durationFrames: 11 }]);
    expect(getGlobalVisualEffectCues('skin/2806.txt').filter((cue) => cue.kind === 'flicker')
      .map((cue) => [cue.rawLine, cue.compiledLine, cue.durationFrames]))
      .toEqual([[19, 66, 5], [46, 134, 5], [63, 182, 5], [79, 230, 5]]);
    expect(getGlobalVisualEffectCues('-79-1-1.txt').filter((cue) => cue.rawLine === 20))
      .toMatchObject([{ compiledLine: 100, kind: 'white-out', tag: '白屏2' }]);
    // The recovered cue is actually injected as a white-out directive.
    const md = fs.readFileSync('public/stories/-62-2.txt', 'utf8');
    expect(injectGlobalVisualEffectTags(md, '-62-2.txt').split('\n')[187]).toContain('visual:white-out');
  });

  it('anchors every recovered visual cue to its own raw node instead of another node line', () => {
    // 39 dialogue-bearing cues were previously mapped to another raw node's
    // compiled line (structure audit). Pin the largest clusters and samples.
    expect(getGlobalVisualEffectCues('skin/2408.txt')
      .filter((cue) => cue.kind === 'flicker' && [56, 62, 67, 71, 73, 78, 81, 87].includes(cue.rawLine))
      .map((cue) => [cue.rawLine, cue.compiledLine]))
      .toEqual([
        [56, 170], [62, 186], [67, 204], [71, 214],
        [73, 222], [78, 232], [81, 238], [87, 250],
      ]);
    expect(getGlobalVisualEffectCues('-70-a-16.txt').filter((cue) => cue.rawLine === 132))
      .toMatchObject([{ kind: 'white-out', compiledLine: 500 }]);
    expect(getGlobalVisualEffectCues('-32-4-2first.txt').filter((cue) => cue.rawLine === 37))
      .toMatchObject([{ kind: 'white-out', compiledLine: 168 }]);
    expect(getGlobalVisualEffectCues('-24-13-2first.txt').filter((cue) => cue.rawLine === 6))
      .toMatchObject([{ kind: 'flicker', compiledLine: 22 }]);
    expect(getGlobalVisualEffectCues('va11/va11_8.txt').filter((cue) => cue.kind === 'white-out')
      .sort((a, b) => a.rawLine - b.rawLine).map((cue) => [cue.rawLine, cue.compiledLine]))
      .toEqual([[101, 296], [163, 466]]);
  });

  it('has unique ids, valid compiled lines, and preserves helpful parameters', () => {
    const ids = new Set<string>();
    GLOBAL_VISUAL_EFFECT_CUES.forEach((cue) => {
      expect(cue.compiledLine).not.toBeNull();
      expect(cue.compiledLine as number).toBeGreaterThan(0);
      ids.add(`${cue.story}:${cue.rawLine}:${cue.kind}`);
    });
    expect(ids.size).toBe(892);
    const ticks = GLOBAL_VISUAL_EFFECT_CUES.find(
      (cue) => cue.story === '-24-1-2first.txt' && cue.rawLine === 9,
    );
    expect(ticks).toMatchObject({
      compiledLine: 36,
      kind: 'white-in',
      tag: '白屏1',
      form: 'params',
      delaySeconds: 0,
      speed: 4,
      durationSeconds: 0.25,
      clip: 'WhiteMask1',
    });
    const fadeOut = GLOBAL_VISUAL_EFFECT_CUES.find(
      (cue) => cue.story === '-24-1-2first.txt' && cue.rawLine === 10,
    );
    expect(fadeOut).toMatchObject({
      compiledLine: 38,
      kind: 'white-out',
      speed: 3,
      delaySeconds: 0,
      durationSeconds: 1 / 3,
      clip: 'WhiteMask2',
    });
    expect(getGlobalVisualEffectCues('-24-13-1').map((cue) => [cue.rawLine, cue.compiledLine, cue.kind]))
      .toEqual([
        [2, 28, 'white-in'], [3, 34, 'white-out'], [74, 372, 'white-in'],
        [75, 378, 'white-out'], [76, 386, 'flicker'],
      ]);
    expect(getGlobalVisualEffectCuesAtLine('-24-13-1.txt', 34)).toMatchObject([
      { rawLine: 3, kind: 'white-out' },
    ]);
    expect(getGlobalVisualEffectCues('no-such-story')).toEqual([]);
  });

  it('keeps the optional alternate visuals for flicker events', () => {
    const flickers = GLOBAL_VISUAL_EFFECT_CUES.filter((cue) => cue.kind === 'flicker');
    expect(flickers).toHaveLength(130);
    const alternate = flickers.filter((cue) => cue.hasAlternateVisuals);
    expect(alternate.length).toBeGreaterThan(0);
    alternate.forEach((cue) => {
      const cgCount = cue.cgFrames?.length ?? 0;
      const picCount = cue.picGroups?.length ?? 0;
      expect(cue.cycles).toBe(Math.max(cgCount, picCount, 1));
      expect(cue.totalFrames).toBe((cue.delayFrames ?? 0)
        + (cue.cycles ?? 1) * ((cue.durationFrames ?? 0) + (cue.rateFrames ?? 0)));
    });
    const pure = flickers.filter((cue) => !cue.hasAlternateVisuals);
    expect(pure.length).toBeGreaterThan(alternate.length);
    pure.forEach((cue) => {
      expect(cue.cycles).toBe(1);
      expect(cue.totalFrames).toBe((cue.delayFrames ?? 0)
        + (cue.durationFrames ?? 0) + (cue.rateFrames ?? 0));
    });
    const pulses = GLOBAL_VISUAL_EFFECT_CUES.filter((cue) => cue.kind === 'white-pulse');
    expect(pulses).toHaveLength(4);
    pulses.forEach((cue) => {
      expect(cue).toMatchObject({ tag: '白屏闪光', nativeSupported: false, heuristic: true });
    });
  });
});

describe('native WhiteMask clip curves', () => {
  it('records the AVGEffectController clips and linear fade in/out', () => {
    expect(WHITE_MASK_CLIPS['白屏1']).toMatchObject({
      clip: 'WhiteMask1', clipPid: 2830, clipSeconds: 1, effectTypeId: 32,
    });
    expect(WHITE_MASK_CLIPS['白屏2']).toMatchObject({
      clip: 'WhiteMask2', clipPid: 2831, clipSeconds: 1, effectTypeId: 33,
    });
    expect(WHITE_MASK_CLIPS['白屏3']).toMatchObject({ clipPid: 2832, effectTypeId: 47, clipSeconds: 2 });
    expect(WHITE_MASK_CLIPS['白屏4']).toMatchObject({ clipPid: 2833, effectTypeId: 48 });
    expect([0, 0.25, 0.5, 0.75, 1].map((t) => evaluateWhiteMaskAlpha('白屏1', t)))
      .toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect([0, 0.25, 0.5, 0.75, 1].map((t) => evaluateWhiteMaskAlpha('白屏2', t)))
      .toEqual([1, 0.75, 0.5, 0.25, 0]);
    expect(evaluateWhiteMaskAlpha('白屏1', -5)).toBe(0);
    expect(evaluateWhiteMaskAlpha('白屏1', 5)).toBe(1);
    expect(evaluateWhiteMaskAlpha('白屏2', 5)).toBe(0);
  });

  it('evaluates the WhiteMask3/4 cubic keys and clamps alpha', () => {
    expect(evaluateWhiteMaskAlpha('白屏3', 0)).toBeCloseTo(0.6, 6);
    expect(evaluateWhiteMaskAlpha('白屏3', 0.25)).toBeCloseTo(0.553125, 6);
    expect(evaluateWhiteMaskAlpha('白屏3', 0.5)).toBeCloseTo(0.5, 6);
    expect(evaluateWhiteMaskAlpha('白屏3', 1)).toBeCloseTo(0.35, 6);
    expect(evaluateWhiteMaskAlpha('白屏3', 1.5)).toBeCloseTo(0.2, 6);
    expect(evaluateWhiteMaskAlpha('白屏3', 2)).toBeCloseTo(0, 6);
    expect(evaluateWhiteMaskAlpha('白屏4', 0)).toBe(0);
    // Cubic ease from key 0 to key 0.5: 0.4*dt + ... at dt=0.25 = 0.1875.
    expect(evaluateWhiteMaskAlpha('白屏4', 0.25)).toBeCloseTo(0.1875, 6);
    expect(evaluateWhiteMaskAlpha('白屏4', 0.5)).toBeCloseTo(0.4, 6);
    expect(evaluateWhiteMaskAlpha('白屏4', 1)).toBeCloseTo(1, 4);
    expect(evaluateWhiteMaskAlpha('白屏4', 1.0333333015441895)).toBeCloseTo(0, 5);
    for (let t = 0; t <= 2.2; t += 0.013) {
      const alpha = evaluateWhiteMaskAlpha('白屏3', t);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThanOrEqual(1);
    }
  });
});

describe('visual command sampling and playback policy', () => {
  it('samples white fade-in/out at native and authored speed', () => {
    expect(sampleVisualOpacity(command('white-in'), 0)).toBe(0);
    expect(sampleVisualOpacity(command('white-in'), 0.5)).toBeCloseTo(0.5, 8);
    expect(sampleVisualOpacity(command('white-in'), 1)).toBe(1);
    expect(sampleVisualOpacity(command('white-in'), 99)).toBe(1);
    expect(sampleVisualOpacity(command('white-in', { speed: 4 }), 0.125)).toBeCloseTo(0.5, 8);
    expect(sampleVisualOpacity(command('white-in', { speed: 4 }), 0.25)).toBe(1);
    expect(sampleVisualOpacity(command('white-in', { speed: 4 }), 0.26)).toBe(1);
    expect(sampleVisualOpacity(command('white-out'), 0)).toBe(1);
    expect(sampleVisualOpacity(command('white-out'), 0.25)).toBeCloseTo(0.75, 8);
    expect(sampleVisualOpacity(command('white-out'), 1)).toBe(0);
    expect(sampleVisualOpacity(command('white-out'), 99)).toBe(0);
    expect(sampleVisualOpacity(command('white-out', { speed: 3 }), 0.1)).toBeCloseTo(0.7, 8);
    expect(sampleVisualOpacity(command('white-in', { delaySeconds: 0.2 }), 0.1)).toBe(0);
    expect(sampleVisualOpacity(command('white-in', { delaySeconds: 0.2 }), 0.7)).toBeCloseTo(0.5, 8);
    expect(sampleVisualOpacity(command('white-out', { delaySeconds: 0.2 }), 0.1)).toBe(1);
  });

  it('flashes opaque white for duration frames then transparent for rate frames', () => {
    const pulse = command('flicker', { durationFrames: 5, rateFrames: 0, cycles: 1 });
    expect(AVG_FLASH_FRAME_RATE).toBe(30);
    expect(sampleVisualOpacity(pulse, 0)).toBe(1);
    expect(sampleVisualOpacity(pulse, 4 / 30)).toBe(1);
    expect(sampleVisualOpacity(pulse, 5 / 30)).toBe(0);
    expect(sampleVisualOpacity(pulse, 1)).toBe(0);
    const strobe = command('flicker', {
      delayFrames: 1, durationFrames: 5, rateFrames: 10, cycles: 2,
    });
    expect(sampleVisualOpacity(strobe, 0)).toBe(0);
    expect(sampleVisualOpacity(strobe, 1 / 30)).toBe(1);
    expect(sampleVisualOpacity(strobe, 5 / 30)).toBe(1);
    expect(sampleVisualOpacity(strobe, 6 / 30)).toBe(0);
    expect(sampleVisualOpacity(strobe, 14 / 30)).toBe(0);
    expect(sampleVisualOpacity(strobe, 15 / 30)).toBe(0);
    expect(sampleVisualOpacity(strobe, 16 / 30)).toBe(1);
    expect(sampleVisualOpacity(strobe, 20 / 30)).toBe(1);
    expect(sampleVisualOpacity(strobe, 21 / 30)).toBe(0);
    expect(sampleVisualOpacity(strobe, 30 / 30)).toBe(0);
    expect(sampleVisualOpacity(strobe, 31 / 30)).toBe(0);
    const heuristic = command('white-pulse', { durationFrames: 5, cycles: 1 });
    expect(sampleVisualOpacity(heuristic, 0)).toBe(1);
    expect(sampleVisualOpacity(heuristic, 4 / 30)).toBe(1);
    expect(sampleVisualOpacity(heuristic, 5 / 30)).toBe(0);
  });

  it('reports completion and respects reduceMotion / animationSpeed / ambientEffects', () => {
    expect(visualCommandFinished(command('white-in'), 0.5)).toBe(false);
    expect(visualCommandFinished(command('white-in'), 1)).toBe(true);
    expect(visualCommandFinished(command('white-out', { speed: 4 }), 0.24)).toBe(false);
    expect(visualCommandFinished(command('white-out', { speed: 4 }), 0.25)).toBe(true);
    const strobe = command('flicker', { durationFrames: 5, rateFrames: 10, cycles: 2 });
    expect(visualCommandFinished(strobe, 0.99)).toBe(false);
    expect(visualCommandFinished(strobe, 1)).toBe(true);
    expect(visualCommandWallMs(command('white-in'))).toBe(1000);
    expect(visualCommandWallMs(command('white-in', { delaySeconds: 0.2 }))).toBeCloseTo(1200, 8);
    expect(visualCommandWallMs(command('white-out', { speed: 4 }))).toBe(250);
    expect(visualCommandWallMs(strobe)).toBeCloseTo(1000, 8);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: 200 })).toBe(500);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: 50 })).toBe(2000);
    expect(visualCommandWallMs(command('white-in'), { reduceMotion: true })).toBe(0);
    expect(visualCommandWallMs(strobe, { reduceMotion: true })).toBe(0);
    expect(visualCommandWallMs(strobe, { ambientEffects: false })).toBe(0);
    expect(visualCommandWallMs(command('white-pulse'), { ambientEffects: false })).toBe(0);
    expect(visualCommandWallMs(command('white-in'), { ambientEffects: false })).toBe(1000);
    // Per-effect controls: disabled skips, non-positive speed is truly off
    // (never clamped to a 1% crawl), and video-like zero is never finite.
    expect(visualCommandWallMs(command('white-in'), { enabled: false })).toBe(0);
    expect(visualCommandWallMs(strobe, { enabled: false })).toBe(0);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: 0 })).toBe(0);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: -25 })).toBe(0);
    expect(visualCommandWallMs(strobe, { animationSpeed: 0 })).toBe(0);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: Number.NaN })).toBe(0);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: 25 })).toBe(4000);
    expect(visualCommandWallMs(command('white-in'), { animationSpeed: 300 })).toBeCloseTo(1000 / 3, 8);
  });

  it('assigns white masks to masks and flicker/pulse flashes to ambient particles', () => {
    expect(visualCommandEffectId('white-in')).toBe('masks');
    expect(visualCommandEffectId('white-out')).toBe('masks');
    expect(visualCommandEffectId('white-pulse-3')).toBe('masks');
    expect(visualCommandEffectId('white-pulse-4')).toBe('masks');
    expect(visualCommandEffectId('flicker')).toBe('ambient-particles');
    expect(visualCommandEffectId('white-pulse')).toBe('ambient-particles');
  });
});

describe('reader directives and global injection', () => {
  it('round-trips every tracked cue through the compact directive parser', () => {
    GLOBAL_VISUAL_EFFECT_CUES.forEach((cue: VisualCue) => {
      const directive = visualDirectiveForCue(cue);
      expect(directive.startsWith('visual:')).toBe(true);
      const parsed = parseVisualDirective(directive, 7);
      expect(parsed).not.toBeNull();
      expect(parsed?.seq).toBe(7);
      expect(parsed?.kind).toBe(cue.kind);
    });
    expect(parseVisualDirective('clip:Shake:1')).toBeNull();
    expect(parseVisualDirective('visual:unknown:1')).toBeNull();
    expect(parseVisualDirective('visual:white-in:0:4:0.25')).toMatchObject({
      kind: 'white-in', delaySeconds: 0, speed: 4, durationSeconds: 0.25,
    });
    expect(parseVisualDirective('visual:flicker:1:5:10:2')).toMatchObject({
      kind: 'flicker', delayFrames: 1, durationFrames: 5, rateFrames: 10, cycles: 2,
    });
    expect(parseVisualDirective('visual:flicker:1:5:10:2:cg=55,98')).toMatchObject({
      kind: 'flicker', cgFrames: [55, 98],
    });
    const alternate = getGlobalVisualEffectCues('-25-10-1.txt')
      .find((cue) => cue.rawLine === 6);
    const alternateDirective = alternate && visualDirectiveForCue(alternate);
    expect(alternateDirective).toBe(
      'visual:flicker:0:5:10:6:cg=55,55,98,98,99,99'
      + ':pic=UMP45(0)&UMP9(0)|G11(0)|Cx4Storm(0)&Mk12(0)|MP40(0)&A91(0)|9A91(0)&AK74U(0)|Python(0)',
    );
    expect(parseVisualDirective(alternateDirective!, 1)?.picGroups).toEqual([
      ['UMP45(0)', 'UMP9(0)'], ['G11(0)'], ['Cx4Storm(0)', 'Mk12(0)'],
      ['MP40(0)', 'A91(0)'], ['9A91(0)', 'AK74U(0)'], ['Python(0)'],
    ]);
    expect(flashPortraitSwapSchedule(parseVisualDirective(alternateDirective!, 1)!)
      .map((swap) => swap.frame)).toEqual([5, 20, 35, 50, 65, 80]);
    const emptyPic = parseVisualDirective('visual:flicker:1:1:10:2:pic=', 1)!;
    expect(emptyPic.picGroups).toEqual([[]]);
    expect(flashPortraitSwapSchedule(emptyPic).map((swap) => swap.frame)).toEqual([2]);
    const scheduled = flashBackgroundSwapSchedule(
      parseVisualDirective('visual:flicker:30:10:20:3:cg=195,206,201', 1)!,
    );
    expect(scheduled.map((swap) => swap.frame)).toEqual([60, 90, 120]);
    expect(scheduled.map((swap) => swap.path)).toEqual([
      '/images/background/2019summer_1.png',
      '/images/background/2019summer_11.png',
      '/images/background/2019summer_6.png',
    ]);
    const overlay = fs.readFileSync('src/components/viewer/GlobalVisualEffectOverlay.vue', 'utf8');
    expect(overlay).toContain("emit('background-swap', schedule[emittedSwaps].path)");
    expect(overlay).toContain('emitFlashBackgroundSwaps(command, elapsed);');
    expect(overlay).toContain('emitFlashPortraitSwaps(command, elapsed);');
    expect(overlay).toContain("emit('portrait-swap', schedule[emittedPortraitSwaps].tokens)");
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    expect(teller).toContain('@background-swap="onFlashBackgroundSwap"');
    expect(teller).toContain('@portrait-swap="onFlashPortraitSwap"');
  });

  it('merges visual directives into existing cg_effect prefixes idempotently', () => {
    const markdown = Array.from({ length: 40 }, (_, index) => `line ${index + 1}`).join('\n');
    const first = injectGlobalVisualEffectTags(markdown, '-24-1-2first.txt');
    const lines = first.split('\n');
    expect(lines[35]).toBe(':cg_effect[visual:white-in:0:4:0.25] line 36');
    expect(lines[37]).toBe(':cg_effect[visual:white-out:0:3:0.3333333333333333] line 38');
    expect(lines[0]).toBe('line 1');
    expect(injectGlobalVisualEffectTags(first, '-24-1-2first.txt')).toBe(first);
    const withExisting = markdown.replace('line 36', ':cg_effect[clip:Shake:1;se:foo] line 36');
    expect(injectGlobalVisualEffectTags(withExisting, '-24-1-2first.txt').split('\n')[35])
      .toBe(':cg_effect[clip:Shake:1;se:foo;visual:white-in:0:4:0.25] line 36');
    expect(injectGlobalVisualEffectTags(markdown, 'no-such-story')).toBe(markdown);
  });

  it('injects a real flicker story at the aligned compiled lines', () => {
    const markdown = Array.from({ length: 400 }, (_, index) => `line ${index + 1}`).join('\n');
    const lines = injectGlobalVisualEffectTags(markdown, '-24-13-1.txt').split('\n');
    expect(lines[27]).toBe(':cg_effect[visual:white-in:0:1:1] line 28');
    expect(lines[33]).toBe(':cg_effect[visual:white-out:0:1:1] line 34');
    expect(lines[371]).toBe(':cg_effect[visual:white-in:0:1:1] line 372');
    expect(lines[377]).toBe(':cg_effect[visual:white-out:0:1:1] line 378');
    expect(lines[385]).toBe(':cg_effect[visual:flicker:0:5:0:1] line 386');
    expect(injectGlobalVisualEffectTags(markdown, '-24-13-1.txt').split('\n').filter((line) => line.includes('visual:')).length).toBeGreaterThanOrEqual(5);
  });
});
