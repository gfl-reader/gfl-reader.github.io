import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'vitest';

import {
  NATIVE_PORTRAIT_SHAKE_DURATION_MS,
  NATIVE_PORTRAIT_SHAKE_FPS,
  NATIVE_PORTRAIT_SHAKE_FRAMES,
  NATIVE_PORTRAIT_SHAKE_UNITS,
  PORTRAIT_SHAKE_SEGMENTS,
  parsePortraitShake,
  portraitEffectMotionScale,
  portraitShakeDelayMarker,
  portraitShakeOffsetUnits,
  portraitShakeTiming,
  samplePortraitShake,
  type PortraitEffectMotionOptions,
  type PortraitShakeEffect,
  type PortraitShakeTiming,
} from '../src/story/portraitEffects';
import { parsePortraitGradient } from '../src/story/portraitGradient';
import {
  applyPortraitShakeDelays,
  applyPortraitShakeDelaysCn,
  applySpriteScaleOverrides,
  applySpriteScaleOverridesCn,
  parseSpriteEffects,
} from '../src/story/spriteTransforms';

interface ShakeCue {
  line: number;
  rawLine?: number;
  delays: number[];
}
interface ShakeData {
  counts: {
    rawPrefixOpeningTags: number;
    rawPositiveOpeningTags: number;
    rawBareOrZeroOpeningTags: number;
    rawInvalidOpeningTags: number;
    rawPositiveStories: number;
    compiledTokens: number;
    compiledLines: number;
    compiledFiles: number;
    compiledCharacterIds: number;
    delayedTokens: number;
    immediateTokens: number;
    delayedLines: number;
    delayedStories: number;
  };
  mappingNotes: Record<string, string>;
  issues: string[];
  stories: Record<string, ShakeCue[]>;
}

interface CnShakeCue extends ShakeCue {
  source: 'en-aligned' | 'divergent-same-line-exact-portrait';
  enLine: number;
  mergedEnLines?: number[];
}
interface CnShakeData {
  counts: {
    enCueOccurrences: number;
    enCueDelayedTokens: number;
    compiledTokens: number;
    compiledLines: number;
    compiledStories: number;
    compiledCharacterIds: number;
    mappedStories: number;
    mappedLines: number;
    mappedTokens: number;
    immediateTokens: number;
    mappedAligned: number;
    divergentSameLineFallback: number;
    mergedDuplicateCues: number;
    unmappedCues: number;
  };
  unmappedByReason: Record<string, number>;
  unmapped: { story: string; enLine: number; reason: string; cnLine?: number; score?: number }[];
  stories: Record<string, CnShakeCue[]>;
}

const ROOT = process.cwd();
const STORIES = path.join(ROOT, 'public/stories');
const CN_STORIES = path.join(ROOT, 'public/stories-cn');
const data = JSON.parse(
  readFileSync(path.join(ROOT, 'src/data/portrait-shake-delays.json'), 'utf8'),
) as ShakeData;
const cnData = JSON.parse(
  readFileSync(path.join(ROOT, 'src/data/cn-portrait-shake-delays.json'), 'utf8'),
) as CnShakeData;
const SPRITE_COMPONENT_PATH = path.join(ROOT, 'src/components/media/SpriteImage.vue');
const SPRITE_COMPONENT = readFileSync(SPRITE_COMPONENT_PATH, 'utf8');

function walkStories(dir: string, base = dir, out: string[] = []): string[] {
  readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkStories(full, base, out);
    } else if (entry.name.endsWith('.txt')) {
      out.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  });
  return out;
}

function readStory(story: string): string {
  return readFileSync(path.join(STORIES, story), 'utf8').replace(/\r\n/g, '\n');
}

function readCnStory(story: string): string {
  return readFileSync(path.join(CN_STORIES, story), 'utf8').replace(/\r\n/g, '\n');
}

function spriteTokensInLine(line: string): string[] {
  const match = /:sprites\[([^\]]*)\]/.exec(line);
  return match ? match[1].split('|') : [];
}

function shakeTokensInLine(line: string): string[] {
  return spriteTokensInLine(line).filter((token) => {
    const parts = token.split('/');
    if (parts.length < 3) return false;
    return parts[2].split(',').some((effect) => effect.split('=')[0] === 'shake');
  });
}

function effectNames(token: string): string[] {
  const parts = token.split('/');
  return parts.length >= 3 ? parts.slice(2).join('/').split(',').filter(Boolean) : [];
}

const closeTo = (actual: number, expected: number, epsilon = 1e-9) => {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} != ${expected}`);
};

function parseShake(effects: string[]): PortraitShakeEffect {
  const effect = parsePortraitShake(effects);
  if (!effect) throw new Error(`expected native shake for ${effects.join(',')}`);
  return effect;
}

function requireTiming(
  effect: PortraitShakeEffect,
  options: PortraitEffectMotionOptions = {},
): PortraitShakeTiming {
  const timing = portraitShakeTiming(effect, options);
  if (!timing) throw new Error('expected portrait shake timing');
  return timing;
}

describe('native AVGPicController PicShake judder', () => {
  test('native timeline is 8 frames at 30 fps with +11 / -8 / +7 amplitude', () => {
    assert.equal(NATIVE_PORTRAIT_SHAKE_FPS, 30);
    assert.equal(NATIVE_PORTRAIT_SHAKE_FRAMES, 8);
    closeTo(NATIVE_PORTRAIT_SHAKE_DURATION_MS, 800 / 3);
    assert.deepEqual({ ...NATIVE_PORTRAIT_SHAKE_UNITS }, { right: 11, left: -8, rebound: 7 });
    assert.deepEqual(
      PORTRAIT_SHAKE_SEGMENTS.map((segment) => [
        segment.startFrame, segment.endFrame, segment.fromUnits, segment.toUnits,
      ]),
      [
        [0, 2, 0, 11],
        [2, 4, 11, 0],
        [4, 5, 0, -8],
        [5, 6, -8, 0],
        [6, 7, 0, 7],
        [7, 8, 7, 0],
      ],
    );
  });

  test('each TweenPicShake is OutQuad and returns to the rest position at frame 8', () => {
    const frameMs = 1000 / 30;
    assert.equal(portraitShakeOffsetUnits(-10), 0);
    assert.equal(portraitShakeOffsetUnits(0), 0);
    assert.equal(portraitShakeOffsetUnits(Number.NaN), 0);
    // Segment 1: base -> +11 over 2 frames; at half time OutQuad is 75%.
    closeTo(portraitShakeOffsetUnits(frameMs), 11 * 0.75);
    closeTo(portraitShakeOffsetUnits(2 * frameMs), 11);
    // Segment 2: +11 -> 0 over 2 frames.
    closeTo(portraitShakeOffsetUnits(3 * frameMs), 11 * 0.25);
    closeTo(portraitShakeOffsetUnits(4 * frameMs), 0);
    // Segment 3/4: 0 -> -8 over 1 frame, then back.
    closeTo(portraitShakeOffsetUnits(4.5 * frameMs), -8 * 0.75);
    closeTo(portraitShakeOffsetUnits(5 * frameMs), -8);
    closeTo(portraitShakeOffsetUnits(5.5 * frameMs), -2);
    closeTo(portraitShakeOffsetUnits(6 * frameMs), 0);
    // Segment 5/6: 0 -> +7 over 1 frame, then back.
    closeTo(portraitShakeOffsetUnits(6.5 * frameMs), 7 * 0.75);
    closeTo(portraitShakeOffsetUnits(7 * frameMs), 7);
    closeTo(portraitShakeOffsetUnits(7.5 * frameMs), 7 * 0.25);
    assert.equal(portraitShakeOffsetUnits(8 * frameMs), 0);
    assert.equal(portraitShakeOffsetUnits(NATIVE_PORTRAIT_SHAKE_DURATION_MS + 1), 0);
  });

  test('parses a bare shake and the recovered shake-delay marker', () => {
    assert.deepEqual(parsePortraitShake(['shake']), {
      delaySeconds: 0,
      nativeDelayMs: 0,
      nativeDurationMs: NATIVE_PORTRAIT_SHAKE_DURATION_MS,
      amplitudes: [11, -8, 7],
    });
    const delayed = parseShake(['position', 'shake', 'shake-delay-0.1', 'scale']);
    assert.equal(delayed.delaySeconds, 0.1);
    assert.equal(delayed.nativeDelayMs, 100);
    assert.equal(delayed.nativeDurationMs, NATIVE_PORTRAIT_SHAKE_DURATION_MS);
    assert.equal(parsePortraitShake(['shake', 'shake-delay-1.5'])?.delaySeconds, 1.5);
    // A stale/unpaired marker cannot turn a missing or plain shake into a delayed one.
    assert.equal(parsePortraitShake(['shake-delay-0.5']), null);
    assert.equal(parsePortraitShake(['shake-delay-0.5', 'shake'])?.delaySeconds, 0);
    assert.equal(parsePortraitShake(['shake', 'scale', 'shake-delay-0.5'])?.delaySeconds, 0);
    assert.equal(parsePortraitShake(['shake', 'shake-delay-0'])?.delaySeconds, 0);
    assert.equal(parsePortraitShake(['shake', 'shake-delay-abc'])?.delaySeconds, 0);
    assert.equal(parsePortraitShake(undefined), null);
  });

  test('tokens without native PicShake evidence stay inert', () => {
    [
      ['grey'], ['delay'], ['bgm'], ['bin'], ['se1'], ['size'], ['眨眼'],
      ['黑屏1'], ['震屏'], ['震屏3'], ['立绘振动'], ['同时置亮'], ['同时点亮'],
      ['同时置暗'], ['stealth'], ['speaker'], ['position'], ['scale'],
      ['shake-delay-0.1'],
    ].forEach((inert) => {
      assert.equal(parsePortraitShake(inert), null, inert.join(','));
    });
    assert.deepEqual(parseSpriteEffects('grey'), { names: ['grey'] });
    assert.deepEqual(parseSpriteEffects('delay'), { names: ['delay'] });
    assert.deepEqual(parseSpriteEffects('size=50,size'), { names: ['size', 'size'] });
    assert.deepEqual(parseSpriteEffects('shake=0'), { names: ['shake'] });
    assert.deepEqual(parseSpriteEffects('shake=abc'), { names: ['shake'] });
    assert.deepEqual(parseSpriteEffects('shake'), { names: ['shake'] });
    assert.deepEqual(parseSpriteEffects('shake=0.1'), {
      names: ['shake', 'shake-delay-0.1'],
    });
    assert.deepEqual(
      parseSpriteEffects('position=0:250,shake=0.1,gradientshow=2.5,scale=0.9'),
      {
        names: ['position', 'shake', 'shake-delay-0.1', 'gradientshow', 'gradient-duration-2.5', 'scale'],
        scale: 0.9,
        position: [0, 250],
      },
    );
  });

  test('gradient and shake effects coexist on the same portrait', () => {
    const parsed = parseSpriteEffects('position=0:250,shake=0.1,gradientshow=2.5');
    assert.equal(parsePortraitShake(parsed.names)?.delaySeconds, 0.1);
    assert.deepEqual(parsePortraitGradient(parsed.names), {
      kind: 'show', durationSeconds: 2.5, nativeDurationMs: 2500,
    });
    // The reader keeps the native precedence: gradient branch wins, shake is not run.
    assert.ok(SPRITE_COMPONENT.includes('if (!effect || gradientEffect.value) {'));
  });

  test('wall-clock timing respects animationSpeed and portrait motion settings', () => {
    const delayed = parseShake(['shake', 'shake-delay-0.1']);
    const bare = parseShake(['shake']);
    assert.equal(portraitEffectMotionScale({}), 1);
    assert.equal(portraitEffectMotionScale({ animationSpeed: 200 }), 0.5);
    assert.equal(portraitEffectMotionScale({ animationSpeed: 50 }), 2);
    assert.equal(portraitEffectMotionScale({ reduceMotion: true }), 0);
    assert.equal(portraitEffectMotionScale({ animatePortraits: false }), 0);
    assert.equal(portraitEffectMotionScale({ animationSpeed: 0 }), 0);
    assert.equal(portraitEffectMotionScale({ animationSpeed: Number.NaN }), 0);

    assert.deepEqual(portraitShakeTiming(bare), {
      delayMs: 0,
      animationMs: NATIVE_PORTRAIT_SHAKE_DURATION_MS,
      totalMs: NATIVE_PORTRAIT_SHAKE_DURATION_MS,
    });
    const normal = requireTiming(delayed);
    closeTo(normal.delayMs, 100);
    closeTo(normal.animationMs, 800 / 3);
    closeTo(normal.totalMs, 100 + 800 / 3);
    const fast = requireTiming(delayed, { animationSpeed: 200 });
    closeTo(fast.delayMs, 50);
    closeTo(fast.animationMs, 400 / 3);
    closeTo(fast.totalMs, 50 + 400 / 3);
    const slow = requireTiming(delayed, { animationSpeed: 50 });
    closeTo(slow.delayMs, 200);
    closeTo(slow.animationMs, 1600 / 3);
    assert.equal(portraitShakeTiming(delayed, { animatePortraits: false }), null);
    assert.equal(portraitShakeTiming(delayed, { reduceMotion: true }), null);
    assert.equal(portraitShakeTiming(delayed, { animationSpeed: 0 }), null);

    // No offset before the optional native delay, then the native frame curve.
    assert.equal(samplePortraitShake(normal, -10), 0);
    assert.equal(samplePortraitShake(normal, 0), 0);
    assert.equal(samplePortraitShake(normal, 50), 0);
    assert.equal(samplePortraitShake(normal, 100), 0);
    closeTo(samplePortraitShake(normal, 100 + 1000 / 30), 11 * 0.75);
    closeTo(samplePortraitShake(normal, 100 + (2 * 1000) / 30), 11);
    closeTo(samplePortraitShake(normal, 100 + (4.5 * 1000) / 30), -6);
    assert.equal(samplePortraitShake(normal, 100 + 800 / 3), 0);
    assert.equal(samplePortraitShake(normal, 9999), 0);
    // 200% speed halves both the delay and every frame interval in wall time.
    assert.equal(samplePortraitShake(fast, 50), 0);
    closeTo(samplePortraitShake(fast, 50 + 1000 / 60), 11 * 0.75);
    closeTo(samplePortraitShake(fast, 50 + (2 * 1000) / 60), 11);
    closeTo(samplePortraitShake(fast, 50 + (4.5 * 1000) / 60), -6);
    assert.equal(samplePortraitShake(fast, 50 + 400 / 3), 0);
    // Disabled motion never leaves the rest position.
    assert.equal(samplePortraitShake(null, 33), 0);
    assert.equal(samplePortraitShake({ delayMs: 0, animationMs: 0, totalMs: 0 }, 33), 0);
  });
});

describe('recovered Shake delays in the compiled EN corpus', () => {
  test('cue table matches the mirrored corpus and native tag inventory', () => {
    assert.deepEqual(data.issues, []);
    assert.equal(data.counts.rawPrefixOpeningTags, 1379);
    assert.equal(data.counts.rawPositiveOpeningTags, 521);
    assert.equal(data.counts.rawBareOrZeroOpeningTags, 859);
    assert.equal(data.counts.rawInvalidOpeningTags, 1);
    assert.equal(data.counts.rawPositiveStories, 226);
    assert.equal(data.counts.compiledTokens, 1800);
    assert.equal(data.counts.compiledLines, 1796);
    assert.equal(data.counts.compiledFiles, 638);
    assert.equal(data.counts.compiledCharacterIds, 328);
    assert.equal(data.counts.delayedTokens, 634);
    assert.equal(data.counts.immediateTokens, 1166);
    assert.equal(data.counts.delayedLines, 634);
    assert.equal(data.counts.delayedStories, 227);
    assert.equal(
      data.counts.delayedTokens + data.counts.immediateTokens,
      data.counts.compiledTokens,
    );

    let tokens = 0;
    let lines = 0;
    let files = 0;
    const ids = new Set<string>();
    walkStories(STORIES).forEach((story) => {
      let fileTokens = 0;
      readStory(story).split('\n').forEach((line) => {
        const found = shakeTokensInLine(line);
        if (found.length) {
          lines += 1;
          fileTokens += found.length;
          found.forEach((token) => ids.add(token.split('/')[0]));
        }
      });
      tokens += fileTokens;
      if (fileTokens) files += 1;
    });
    assert.equal(tokens, data.counts.compiledTokens);
    assert.equal(lines, data.counts.compiledLines);
    assert.equal(files, data.counts.compiledFiles);
    assert.equal(ids.size, data.counts.compiledCharacterIds);
    assert.equal(Object.keys(data.stories).length, data.counts.delayedStories);
    const delayedCues = Object.values(data.stories).flat();
    assert.equal(delayedCues.length, data.counts.delayedLines);
    assert.equal(
      delayedCues.reduce((sum, cue) => sum + cue.delays.filter((delay) => delay > 0).length, 0),
      data.counts.delayedTokens,
    );
    // Every delay-bearing raw line has a valid mapped physical line and value.
    delayedCues.forEach((cue) => {
      assert.ok(cue.line >= 1);
      assert.ok(cue.rawLine !== undefined && cue.rawLine >= 1);
      assert.equal(cue.delays.length, 1);
      assert.ok(cue.delays[0] > 0);
    });
    assert.deepEqual(Object.keys(data.mappingNotes).sort(), ['-52-e-3.txt', '-62-1.txt', '-62-3.txt']);
  });

  test('source enrichment injects every recovered delay exactly once and idempotently', () => {
    let injected = 0;
    let untouchedBareTokens = 0;
    Object.entries(data.stories).forEach(([story, cues]) => {
      const source = readStory(story);
      const once = applySpriteScaleOverrides(source, story);
      const twice = applySpriteScaleOverrides(once, story);
      assert.equal(twice, once, `${story} idempotent`);
      const sourceLines = source.split('\n');
      const lines = once.split('\n');
      assert.equal(lines.length, sourceLines.length, `${story} line count`);
      lines.forEach((line, index) => {
        const before = shakeTokensInLine(sourceLines[index]);
        const after = shakeTokensInLine(lines[index]);
        assert.equal(after.length, before.length, `${story}:${index + 1} token count`);
        const cue = cues.find((item) => item.line === index + 1);
        after.forEach((token, tokenIndex) => {
          const { names } = parseSpriteEffects(effectNames(token).join(','));
          assert.ok(names.some((name) => name.split('=')[0] === 'shake'));
          const markers = names.filter((name) => name.startsWith('shake-delay-'));
          const expected = cue ? cue.delays[tokenIndex] : 0;
          if (expected > 0) {
            assert.deepEqual(markers, [portraitShakeDelayMarker(expected)], `${story}:${index + 1}`);
            assert.equal(parsePortraitShake(names)?.delaySeconds, expected);
            injected += 1;
          } else {
            assert.deepEqual(markers, [], `${story}:${index + 1} bare shake`);
            assert.equal(parsePortraitShake(names)?.delaySeconds, 0);
            untouchedBareTokens += 1;
          }
        });
      });
    });
    assert.equal(injected, data.counts.delayedTokens);
    // The 226 delayed stories also contain ten immediate/bare shake tokens.
    assert.equal(untouchedBareTokens, 10);
  });

  test('raw delays attach to the right physical compiled lines', () => {
    // Raw -40-1-2end.txt:4 <Shake>0.1</Shake> on MDR; compiled physical line 24.
    const delayed = applySpriteScaleOverrides(readStory('-40-1-2end.txt'), '-40-1-2end.txt')
      .split('\n')[23];
    assert.ok(delayed.includes('MDR/0/shake=0.1,position'));
    assert.ok(parseSpriteEffects('shake=0.1,position').names.includes('shake-delay-0.1'));

    // Raw -36-2-10.txt:16 <Shake>1</Shake> on Executioner; compiled physical line 66.
    const oneSecond = applySpriteScaleOverrides(readStory('-36-2-10.txt'), '-36-2-10.txt')
      .split('\n')[65];
    assert.ok(oneSecond.includes('BOSS-2/0/shake=1'));
    assert.equal(parsePortraitShake(parseSpriteEffects('shake=1').names)?.delaySeconds, 1);

    // Bare <Shake> (M4 SOPMOD II, raw -24-13-1.txt:2): compiled line 28 stays immediate.
    const bare = applySpriteScaleOverrides(readStory('-24-13-1.txt'), '-24-13-1.txt')
      .split('\n')[27];
    assert.ok(bare.includes('SOPIIDamage/2/shake'));
    assert.ok(!bare.includes('shake='));
    assert.equal(parsePortraitShake(parseSpriteEffects('shake').names)?.delaySeconds, 0);

    // Mirrored translation differs from the generated literal text; the cue
    // still lands on the ordered shake-bearing lines (raw -62-1.txt:33,43,63,84).
    const translated = readStory('-62-1.txt');
    const mismatched = applySpriteScaleOverrides(translated, '-62-1.txt').split('\n');
    [150, 152, 194, 196, 254, 316].forEach((line) => {
      assert.ok(mismatched[line - 1].includes('shake=0.1'), `-62-1.txt:${line}`);
    });
    // Unrelated effects/stories are untouched by the shake injector.
    assert.equal(
      applyPortraitShakeDelays(':sprites[CBJMS/4/眨眼] <p>...</p>', 'skin/3503.txt'),
      ':sprites[CBJMS/4/眨眼] <p>...</p>',
    );
  });

  test('SpriteImage wires the native shake with settings and per-line restart', () => {
    const component = SPRITE_COMPONENT;
    assert.ok(component.includes('parsePortraitShake, portraitShakeTiming, samplePortraitShake'));
    assert.ok(component.includes('const shakeEffect = computed'));
    assert.ok(component.includes('if (!effect || gradientEffect.value) {'));
    assert.ok(component.includes('resolveAnimationControls(settings).effects.portraits'));
    assert.ok(component.includes('animatePortraits: control.enabled,'));
    assert.ok(component.includes('reduceMotion: settings.reduceMotion'));
    assert.ok(component.includes('animationSpeed: control.enabled ? NATIVE_ANIMATION_SPEED : 0,'));
    assert.ok(component.includes('props.sprite, shakeSignature.value'));
    assert.ok(component.includes('cancelShakeAnimation();'));
    assert.ok(component.includes('frame.style.transform = `translateX('));
    assert.ok(component.includes('data-portrait-shake-delay'));
    assert.ok(!/\.sprite[^{]*\.shake\b/.test(component), 'no CSS noise shake for .shake');
  });
});

describe('relocated portrait shake delays in the compiled CN corpus', () => {
  test('CN cue table matches CN runtime tokens and records conservative skips', () => {
    assert.deepEqual(cnData.unmappedByReason, { 'divergent-cn-counterpart': 2 });
    assert.deepEqual(cnData.unmapped, [
      { story: '-52-5-1.txt', enLine: 38, reason: 'divergent-cn-counterpart' },
      { story: '-52-5-1.txt', enLine: 250, reason: 'divergent-cn-counterpart' },
    ]);
    assert.deepEqual(cnData.counts, {
      enCueOccurrences: 634,
      enCueDelayedTokens: 634,
      compiledTokens: 1818,
      compiledLines: 1814,
      compiledStories: 642,
      compiledCharacterIds: 330,
      mappedStories: 226,
      mappedLines: 632,
      mappedTokens: 632,
      immediateTokens: 1186,
      mappedAligned: 632,
      divergentSameLineFallback: 0,
      mergedDuplicateCues: 0,
      unmappedCues: 2,
    });
    assert.equal(
      cnData.counts.mappedTokens + cnData.counts.immediateTokens,
      cnData.counts.compiledTokens,
    );
    assert.equal(cnData.counts.enCueOccurrences, data.counts.delayedTokens);
    assert.equal(
      cnData.counts.mappedTokens + cnData.counts.unmappedCues,
      data.counts.delayedTokens,
    );
    assert.equal(Object.prototype.hasOwnProperty.call(cnData.stories, '-52-5-1.txt'), false);

    let tokens = 0;
    let lines = 0;
    let files = 0;
    const ids = new Set<string>();
    walkStories(CN_STORIES).forEach((story) => {
      let fileTokens = 0;
      readCnStory(story).split('\n').forEach((line) => {
        const found = shakeTokensInLine(line);
        if (found.length) {
          lines += 1;
          fileTokens += found.length;
          found.forEach((token) => ids.add(token.split('/')[0]));
        }
      });
      tokens += fileTokens;
      if (fileTokens) files += 1;
    });
    assert.equal(tokens, cnData.counts.compiledTokens);
    assert.equal(lines, cnData.counts.compiledLines);
    assert.equal(files, cnData.counts.compiledStories);
    assert.equal(ids.size, cnData.counts.compiledCharacterIds);
    assert.equal(Object.keys(cnData.stories).length, cnData.counts.mappedStories);
    assert.equal(cnData.counts.mappedStories, data.counts.delayedStories - 1);

    let cues = 0;
    let positive = 0;
    let drifted = 0;
    Object.entries(cnData.stories).forEach(([story, list]) => {
      const storyLines = readCnStory(story).split('\n');
      list.forEach((cue) => {
        cues += 1;
        assert.equal(cue.source, 'en-aligned');
        assert.ok(cue.enLine >= 1);
        assert.equal(cue.mergedEnLines, undefined);
        assert.equal(cue.delays.length, 1);
        assert.ok(cue.delays[0] > 0);
        positive += cue.delays.filter((delay) => delay > 0).length;
        if (cue.enLine !== cue.line) drifted += 1;
        const found = shakeTokensInLine(storyLines[cue.line - 1]);
        assert.equal(found.length, 1, `${story}:${cue.line} CN shake token count`);
        assert.equal(effectNames(found[0]).some((name) => name.includes('=')), false);
      });
    });
    assert.equal(cues, cnData.counts.mappedLines);
    assert.equal(positive, cnData.counts.mappedTokens);
    assert.equal(drifted, 104);
  });

  test('CN enrichment relocates every mapped delay exactly once and is idempotent', () => {
    let injected = 0;
    let untouchedBareTokens = 0;
    Object.entries(cnData.stories).forEach(([story, cues]) => {
      const source = readCnStory(story);
      const once = applySpriteScaleOverridesCn(source, story);
      const twice = applySpriteScaleOverridesCn(once, story);
      assert.equal(twice, once, `${story} CN idempotent`);
      const sourceLines = source.split('\n');
      const lines = once.split('\n');
      assert.equal(lines.length, sourceLines.length, `${story} CN line count`);
      lines.forEach((line, index) => {
        const before = shakeTokensInLine(sourceLines[index]);
        const after = shakeTokensInLine(line);
        assert.equal(after.length, before.length, `${story}:${index + 1} CN token count`);
        const cue = cues.find((item) => item.line === index + 1);
        after.forEach((token, tokenIndex) => {
          const { names } = parseSpriteEffects(effectNames(token).join(','));
          assert.ok(names.some((name) => name.split('=')[0] === 'shake'));
          const markers = names.filter((name) => name.startsWith('shake-delay-'));
          const expected = cue ? cue.delays[tokenIndex] : 0;
          if (expected > 0) {
            assert.deepEqual(markers, [portraitShakeDelayMarker(expected)], `${story}:${index + 1}`);
            assert.equal(parsePortraitShake(names)?.delaySeconds, expected);
            injected += 1;
          } else {
            assert.deepEqual(markers, [], `${story}:${index + 1} CN immediate shake`);
            assert.equal(parsePortraitShake(names)?.delaySeconds, 0);
            untouchedBareTokens += 1;
          }
        });
      });
    });
    assert.equal(injected, cnData.counts.mappedTokens);
    assert.ok(untouchedBareTokens > 0);
  });

  test('CN delays follow drifted physical lines and skip divergent stories', () => {
    // EN -40-1-2end.txt cue line130 moved to CN physical line128 (R93/2).
    const shifted = applySpriteScaleOverridesCn(readCnStory('-40-1-2end.txt'), '-40-1-2end.txt')
      .split('\n');
    assert.ok(shifted[127].includes('R93/2/shake=0.1'));
    assert.ok(!shifted[129].includes('shake='));
    assert.equal(parseSpriteEffects('shake=0.1').names.includes('shake-delay-0.1'), true);

    // Mirrored translation differs from generated literals; CN cues are at
    // 148/150/192/194/252/314 (EN 150/152/194/196/254/316).
    const translated = applySpriteScaleOverridesCn(readCnStory('-62-1.txt'), '-62-1.txt')
      .split('\n');
    [148, 150, 192, 194, 252, 314].forEach((line) => {
      assert.ok(translated[line - 1].includes('shake=0.1'), `-62-1.txt CN:${line}`);
    });
    [149, 151, 193, 195, 253, 315].forEach((line) => {
      assert.ok(!translated[line - 1].includes('shake='), `-62-1.txt CN filler:${line}`);
    });

    // CN drift in both directions: EN32->CN32 stays, EN112->CN114, EN114->CN116.
    const bidirectional = applySpriteScaleOverridesCn(readCnStory('-40-2-2end.txt'), '-40-2-2end.txt')
      .split('\n');
    assert.ok(bidirectional[31].includes('shake=0.1'));
    assert.ok(bidirectional[113].includes('P38/2/shake=0.1,position'));
    assert.ok(bidirectional[115].includes('R93/2/shake=0.1'));
    // One-second native delay relocates too.
    const oneSecond = applySpriteScaleOverridesCn(readCnStory('-36-2-10.txt'), '-36-2-10.txt')
      .split('\n')[65];
    assert.ok(oneSecond.includes('BOSS-2/0/shake=1'));

    // -52-5-1.txt is divergent: its EN cue lines 38/250 have no matching CN
    // shake token, so no CN shake delay is invented; the story's other
    // immediate shake tokens stay plain.
    const skipped = applySpriteScaleOverridesCn(readCnStory('-52-5-1.txt'), '-52-5-1.txt');
    assert.equal(skipped.includes('shake='), false);
    assert.ok(skipped.split('\n')[41].includes('UKM2000/2/shake'));
    assert.ok(skipped.split('\n')[263].includes('UKM2000/2/shake'));
    assert.equal(
      applyPortraitShakeDelaysCn(':sprites[CBJMS/4/眨眼] <p>...</p>', 'skin/3503.txt'),
      ':sprites[CBJMS/4/眨眼] <p>...</p>',
    );
    assert.equal(
      applyPortraitShakeDelaysCn(':sprites[PDW/0/shake] <p>x</p>', 'not-a-story.txt'),
      ':sprites[PDW/0/shake] <p>x</p>',
    );
  });
});
