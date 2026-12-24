import { assert, test } from 'vitest';

import {
  EYE_OPEN_ALPHA_FADE_END,
  EYE_OPEN_ALPHA_FADE_START,
  EYE_OPEN_BACKGROUND_COLOR_CURVES,
  EYE_OPEN_BACKGROUND_POSITION_CURVES,
  EYE_OPEN_BACKGROUND_SCALE_CURVES,
  EYE_OPEN_DURATION_MS,
  EYE_OPEN_DURATION_SECONDS,
  EYE_OPEN_FRAME_HEIGHT,
  EYE_OPEN_FRAME_SEGMENTS,
  EYE_OPEN_FRAME_WIDTH,
  EYE_OPEN_NATIVE_SPEED,
  EYE_OPEN_OVERLAY_ALPHA_CURVE,
  EYE_OPEN_OVERLAY_COLOR,
  EYE_OPEN_OVERLAY_PLACEMENT,
  EYE_OPEN_PPTR_FRAME_NAMES,
  EYE_OPEN_PROLOGUE_TRIGGER,
  EYE_OPEN_RAW_TAG,
  EYE_OPEN_SAMPLE_RATE,
  EYE_OPEN_SPRITES,
  EYE_OPEN_SPRITE_INDEX_CURVE,
  EYE_OPEN_STAGE_HEIGHT,
  EYE_OPEN_STAGE_WIDTH,
  evaluateEyeOpenCurve,
  eyeOpenClipTime,
  eyeOpenDurationMs,
  eyeOpenFrameIndexAt,
  eyeOpenFrameSegmentAt,
  eyeOpenSpriteAt,
  eyeOpenSpriteUrl,
  eyeOpenSpriteUrlAt,
  eyeOpenStateAt,
  sampleEyeOpenAtMs,
} from '../src/story/eyeOpenEffect';
import type { EyeOpenCurve } from '../src/story/eyeOpenEffect';

function assertClose(actual: number, expected: number, epsilon = 1e-9): void {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

const FRAME_SPRITES = [
  'Blink_00001',
  'Blink_00002',
  'Blink_00704',
  'Blink_00012',
  'Blink_00017&18',
  'Blink_00001',
  'Blink_00002',
  'Blink_00704',
  'Blink_00012',
  'Blink_00017&18',
  'Blink_00001',
  'Blink_00002',
  'Blink_00704',
  'Blink_00012',
  'Blink_00017&18',
  'Blink_00012',
  null,
] as const;

const FRAME_STARTS = [
  0,
  0.06666667014360428,
  0.23333333432674408,
  0.4000000059604645,
  0.5666666626930237,
  0.6666666865348816,
  0.699999988079071,
  0.8333333134651184,
  1,
  1.100000023841858,
  1.2000000476837158,
  1.2333333492279053,
  1.3666666746139526,
  1.5,
  1.6333333253860474,
  1.7333333492279053,
  1.9333332777023315,
] as const;

const FRAME_FILES: Record<string, string> = {
  Blink_00001: 'Blink_00001.png',
  Blink_00002: 'Blink_00002.png',
  Blink_00012: 'Blink_00012.png',
  'Blink_00017&18': 'Blink_00017_18.png',
  Blink_00704: 'Blink_00704.png',
};

test('BlackEyes clip data carries the native stage, overlay and frame assets', () => {
  assertClose(EYE_OPEN_DURATION_SECONDS, 2.6666667461395264);
  assertClose(EYE_OPEN_DURATION_MS, 2666.6667461395264);
  assert.equal(EYE_OPEN_SAMPLE_RATE, 30);
  assert.equal(EYE_OPEN_STAGE_WIDTH, 2048);
  assert.equal(EYE_OPEN_STAGE_HEIGHT, 1152);
  assert.equal(EYE_OPEN_RAW_TAG, '<睁眼>');
  assert.deepEqual(EYE_OPEN_PROLOGUE_TRIGGER, {
    storyKey: 'startavg/start0.txt',
    rawLine: 2,
    compiledLine: 20,
    rawTag: '<睁眼>',
    delaySeconds: 0,
  });
  assert.equal(EYE_OPEN_FRAME_WIDTH, 160);
  assert.equal(EYE_OPEN_FRAME_HEIGHT, 90);
  assert.equal(EYE_OPEN_NATIVE_SPEED, 100);
  assert.deepEqual(EYE_OPEN_OVERLAY_COLOR, [1, 1, 1, 1]);
  assert.deepEqual(EYE_OPEN_OVERLAY_PLACEMENT.anchorMin, [0, 0]);
  assert.deepEqual(EYE_OPEN_OVERLAY_PLACEMENT.anchorMax, [1, 1]);
  assert.deepEqual(EYE_OPEN_OVERLAY_PLACEMENT.anchoredPosition, [0, 0]);
  assert.deepEqual(EYE_OPEN_OVERLAY_PLACEMENT.sizeDelta, [0, 0]);
  assert.deepEqual(EYE_OPEN_OVERLAY_PLACEMENT.pivot, [0.5, 0.5]);
  assert.deepEqual(EYE_OPEN_OVERLAY_PLACEMENT.localScale, [1, 1, 1]);
  assert.deepEqual(
    Object.keys(EYE_OPEN_SPRITES).sort(),
    ['Blink_00001', 'Blink_00002', 'Blink_00012', 'Blink_00017&18', 'Blink_00704'],
  );
  Object.entries(FRAME_FILES).forEach(([name, file]) => {
    const sprite = EYE_OPEN_SPRITES[name];
    assert.equal(sprite.name, name);
    assert.equal(sprite.width, 160);
    assert.equal(sprite.height, 90);
    assert.equal(sprite.format, 'RGBA32');
    assert.equal(sprite.file, file);
    assert.equal(sprite.mirroredUrl, `/images/eye-open/${file}`);
    assert.ok(sprite.url.startsWith('data:image/svg+xml,'));
    assert.equal(eyeOpenSpriteUrl(name), sprite.url);
    assert.ok(eyeOpenSpriteUrl(name)!.startsWith('data:image/svg+xml,'));
  });
  assert.equal(eyeOpenSpriteUrl(null), null);
  assert.equal(eyeOpenSpriteUrl('missing'), null);
  assert.equal(
    eyeOpenSpriteUrl('Blink_00017&18'),
    EYE_OPEN_SPRITES['Blink_00017&18'].url,
  );
  assert.ok(eyeOpenSpriteUrl('Blink_00017&18')!.startsWith('data:image/svg+xml,'));
});

test('frame schedule is three five-frame eyelid openings plus settle and null', () => {
  assert.equal(EYE_OPEN_PPTR_FRAME_NAMES.length, 17);
  assert.deepEqual(EYE_OPEN_PPTR_FRAME_NAMES, FRAME_SPRITES);
  assert.equal(EYE_OPEN_FRAME_SEGMENTS.length, 17);
  assert.equal(FRAME_STARTS.length, EYE_OPEN_FRAME_SEGMENTS.length);
  EYE_OPEN_FRAME_SEGMENTS.forEach((segment, index) => {
    assertClose(segment.start, FRAME_STARTS[index], 1e-12);
    assert.equal(segment.frameIndex, index);
    assert.equal(segment.sprite, FRAME_SPRITES[index]);
    assert.equal(eyeOpenSpriteAt(segment.start), FRAME_SPRITES[index], `at ${segment.start}`);
    const expectedEnd = index + 1 < FRAME_STARTS.length
      ? FRAME_STARTS[index + 1]
      : EYE_OPEN_DURATION_SECONDS;
    assertClose(segment.end, expectedEnd, 1e-12);
    if (index > 0) {
      assert.equal(eyeOpenSpriteAt(segment.start - 1e-6), FRAME_SPRITES[index - 1]);
    }
    assert.equal(eyeOpenFrameIndexAt(segment.start), index);
    assert.equal(segment.file, segment.sprite ? FRAME_FILES[segment.sprite] : null);
    assert.equal(segment.url, segment.sprite ? EYE_OPEN_SPRITES[segment.sprite].url : null);
  });
  assert.equal(eyeOpenFrameSegmentAt(-1).frameIndex, 0);
  assert.equal(eyeOpenFrameSegmentAt(-1).sprite, 'Blink_00001');
  assert.equal(eyeOpenFrameSegmentAt(Number.NaN).frameIndex, 0);
  assert.equal(eyeOpenFrameSegmentAt(1.75).frameIndex, 15);
  assert.equal(eyeOpenSpriteAt(1.75), 'Blink_00012');
  assert.equal(eyeOpenSpriteUrlAt(1.75), EYE_OPEN_SPRITES.Blink_00012.url);
  assert.ok(eyeOpenSpriteUrlAt(1.75)!.startsWith('data:image/svg+xml,'));
  assert.equal(eyeOpenSpriteAt(1.7666666507720947), 'Blink_00012');
  assert.equal(eyeOpenFrameSegmentAt(1.9333332777023315).frameIndex, 16);
  assert.equal(eyeOpenSpriteAt(1.9333332777023315), null);
  assert.equal(eyeOpenSpriteAt(2.6), null);
  assert.equal(eyeOpenSpriteUrlAt(2.6), null);
  assert.equal(eyeOpenSpriteAt(EYE_OPEN_DURATION_SECONDS), null);
  assert.equal(eyeOpenSpriteAt(Number.POSITIVE_INFINITY), null);
  assert.equal(eyeOpenClipTime(-5), 0);
  assert.equal(eyeOpenClipTime(Number.NaN), 0);
  assert.equal(eyeOpenClipTime(10), EYE_OPEN_DURATION_SECONDS);
  assert.equal(eyeOpenClipTime(Number.POSITIVE_INFINITY), EYE_OPEN_DURATION_SECONDS);
});

test('streamed polynomial evaluator holds endpoints and applies ((c0*dt+c1)*dt+c2)*dt+c3', () => {
  assert.equal(evaluateEyeOpenCurve([], 1), 0);
  const polynomial: EyeOpenCurve = [
    { time: 0, c: [1, 0, 0, 2] },
    { time: 1, c: [0, 0, 0, 7] },
  ];
  assert.equal(evaluateEyeOpenCurve(polynomial, -1), 2);
  assert.equal(evaluateEyeOpenCurve(polynomial, 0), 2);
  assertClose(evaluateEyeOpenCurve(polynomial, 0.5), 2.125);
  assertClose(evaluateEyeOpenCurve(polynomial, 0.9), 2.729);
  assert.equal(evaluateEyeOpenCurve(polynomial, 1), 7);
  assert.equal(evaluateEyeOpenCurve(polynomial, 2), 7);
  assert.equal(evaluateEyeOpenCurve(polynomial, Number.NaN), 2);
  // Sprite index is a stepped curve; between keys it holds the latest index.
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_SPRITE_INDEX_CURVE, 0), 0);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_SPRITE_INDEX_CURVE, 0.5), 3);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_SPRITE_INDEX_CURVE, 0.7), 6);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_SPRITE_INDEX_CURVE, 1.75), 15);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_SPRITE_INDEX_CURVE, 2), 16);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_SPRITE_INDEX_CURVE, 99), 16);
});

test('eye-open state starts dark, scaled and fully opaque', () => {
  const state = eyeOpenStateAt(0);
  assert.equal(state.clipTime, 0);
  assert.equal(state.active, true);
  assert.equal(state.overlayAlpha, 1);
  assert.equal(state.opacity, 1);
  assert.equal(state.overlayVisible, true);
  assert.equal(state.frameIndex, 0);
  assert.equal(state.sprite, 'Blink_00001');
  assert.equal(state.spriteUrl, EYE_OPEN_SPRITES.Blink_00001.url);
  assert.ok(state.spriteUrl!.startsWith('data:image/svg+xml,'));
  assert.equal(state.backgroundScale[0], 1.8300000429153442);
  assert.equal(state.backgroundScale[1], 1.8300000429153442);
  assert.equal(state.backgroundScale[2], 1.8300000429153442);
  assert.equal(state.backgroundColor[0], 0.3333333432674408);
  assert.equal(state.backgroundColor[1], 0.3333333432674408);
  assert.equal(state.backgroundColor[2], 0.3333333432674408);
  assert.deepEqual(state.backgroundAnchoredPosition, [0, 0]);
  assert.equal(state.done, false);
  assert.equal(eyeOpenStateAt(-10).clipTime, 0);
  assert.equal(eyeOpenStateAt(Number.NaN).overlayVisible, true);
});

test('overlay alpha clamps overshoot to opaque until the final one-frame fade', () => {
  const atOne = eyeOpenStateAt(1);
  assert.equal(atOne.frameIndex, 8);
  assert.equal(atOne.sprite, 'Blink_00012');
  assertClose(atOne.overlayAlpha, 4.661246299743652);
  assert.equal(atOne.opacity, 1);
  assert.equal(atOne.overlayVisible, true);
  assert.equal(atOne.active, true);

  assertClose(EYE_OPEN_ALPHA_FADE_START, 1.7333333492279053);
  assertClose(EYE_OPEN_ALPHA_FADE_END, 1.7666666507720947);
  const beforeFade = eyeOpenStateAt(1.7333333492279053);
  assert.equal(beforeFade.overlayAlpha, 1);
  assert.equal(beforeFade.opacity, 1);
  assert.equal(beforeFade.frameIndex, 15);
  assert.equal(beforeFade.overlayVisible, true);

  const midFade = eyeOpenStateAt(1.75);
  assertClose(midFade.overlayAlpha, 0.5000000230653278);
  assertClose(midFade.opacity, 0.5000000230653278);
  assert.equal(midFade.active, true);
  assert.equal(midFade.overlayVisible, true);
  assert.equal(midFade.sprite, 'Blink_00012');

  const afterFade = eyeOpenStateAt(1.7666666507720947);
  assert.equal(afterFade.overlayAlpha, 0);
  assert.equal(afterFade.opacity, 0);
  assert.equal(afterFade.overlayVisible, false);
  assert.equal(afterFade.active, true);
  assert.equal(afterFade.frameIndex, 15);
  assert.equal(afterFade.sprite, 'Blink_00012');
  assert.equal(afterFade.spriteUrl, EYE_OPEN_SPRITES.Blink_00012.url);
  assert.ok(afterFade.spriteUrl!.startsWith('data:image/svg+xml,'));

  const undershoot = eyeOpenStateAt(1.8);
  assert.ok(undershoot.overlayAlpha < 0);
  assert.equal(undershoot.opacity, 0);
  assert.equal(undershoot.overlayVisible, false);
  assert.equal(undershoot.active, true);

  const nullSprite = eyeOpenStateAt(1.9333332777023315);
  assert.equal(nullSprite.frameIndex, 16);
  assert.equal(nullSprite.sprite, null);
  assert.equal(nullSprite.spriteUrl, null);
  assert.equal(nullSprite.overlayVisible, false);
  assert.equal(nullSprite.overlayAlpha, 0);
  assert.equal(nullSprite.active, true);
});

test('clip end deactivates the overlay and restores the background rest state', () => {
  const end = eyeOpenStateAt(EYE_OPEN_DURATION_SECONDS);
  assert.equal(end.clipTime, EYE_OPEN_DURATION_SECONDS);
  assert.equal(end.done, true);
  assert.equal(end.active, false);
  assert.equal(end.overlayAlpha, 0);
  assert.equal(end.opacity, 0);
  assert.equal(end.overlayVisible, false);
  assert.equal(end.frameIndex, 16);
  assert.equal(end.sprite, null);
  assert.equal(end.spriteUrl, null);
  assert.deepEqual(end.backgroundScale, [1, 1, 1]);
  assert.deepEqual(end.backgroundColor, [1, 1, 1]);
  assert.deepEqual(end.backgroundAnchoredPosition, [0, 0]);
  assert.deepEqual(eyeOpenStateAt(10), end);
  assert.deepEqual(eyeOpenStateAt(Number.POSITIVE_INFINITY), end);
});

test('clip also drives background zoom-out, darkening and jitter', () => {
  const atOne = eyeOpenStateAt(1);
  assertClose(atOne.backgroundScale[0], 1.9713090658187866);
  assertClose(atOne.backgroundScale[1], 1.9713090658187866);
  assertClose(atOne.backgroundScale[2], 1.9271500185132027);
  assertClose(atOne.backgroundColor[0], 0.3189699509345141);
  assertClose(atOne.backgroundColor[1], 0.3189699509345141);
  assertClose(atOne.backgroundColor[2], 0.3189699509345141);
  assertClose(atOne.backgroundAnchoredPosition[0], 2);
  assertClose(atOne.backgroundAnchoredPosition[1], -18);

  const midFade = eyeOpenStateAt(1.75);
  assertClose(midFade.backgroundScale[0], 1.9150062324479222);
  assertClose(midFade.backgroundScale[2], 1.8884418067755178);
  assertClose(midFade.backgroundColor[0], 0.3035325127312614);
  assertClose(midFade.backgroundAnchoredPosition[0], 3.19733368991848);
  assertClose(midFade.backgroundAnchoredPosition[1], -1.5268482874960547);

  const shakeEnd = eyeOpenStateAt(1.7666666507720947);
  assertClose(shakeEnd.backgroundScale[0], 1.9087573788991044);
  assertClose(shakeEnd.backgroundScale[2], 1.8841457187679755);
  assertClose(shakeEnd.backgroundColor[0], 0.3054016759495073);
  assert.deepEqual(shakeEnd.backgroundAnchoredPosition, [0, 0]);

  const refocus = eyeOpenStateAt(2);
  assertClose(refocus.backgroundScale[0], 1.7857250232936748);
  assertClose(refocus.backgroundScale[2], 1.6987436794046622);
  assertClose(refocus.backgroundColor[0], 0.34284410219838013);
  assert.deepEqual(refocus.backgroundAnchoredPosition, [0, 0]);

  const brighten = eyeOpenStateAt(2.5333333015441895);
  assertClose(brighten.backgroundColor[0], 0.6000000238418579);
  assertClose(brighten.backgroundScale[0], 1.1621336211805153);
  assertClose(brighten.backgroundScale[2], 1.0362846977766396);
  assert.equal(brighten.active, true);
  assert.equal(brighten.overlayVisible, false);

  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_OVERLAY_ALPHA_CURVE, 2.6), 0);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_SCALE_CURVES.x, 2.6) > 1, true);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_SCALE_CURVES.z, 2.6) > 1, true);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_COLOR_CURVES.r, 2.6) < 1, true);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_COLOR_CURVES.g, 2.6) < 1, true);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_COLOR_CURVES.b, 2.6) < 1, true);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_POSITION_CURVES.x, 2.6), 0);
  assert.equal(evaluateEyeOpenCurve(EYE_OPEN_BACKGROUND_POSITION_CURVES.y, 2.6), 0);
});

test('wall-clock sampling supports speed scaling and skips for motion preferences', () => {
  assertClose(eyeOpenDurationMs(), 2666.6667461395264);
  assertClose(eyeOpenDurationMs({ animationSpeed: 200 }), 1333.3333730697632);
  assertClose(eyeOpenDurationMs({ animationSpeed: 50 }), 5333.333492279053);
  assert.equal(eyeOpenDurationMs({ enabled: false }), 0);
  assert.equal(eyeOpenDurationMs({ reduceMotion: true }), 0);
  assert.equal(eyeOpenDurationMs({ animationSpeed: 0 }), 0);
  assert.equal(eyeOpenDurationMs({ animationSpeed: -100 }), 0);

  const first = sampleEyeOpenAtMs(0);
  assert.equal(first.progress, 0);
  assert.equal(first.state.clipTime, 0);
  assert.equal(first.state.overlayVisible, true);
  assert.equal(first.done, false);
  assertClose(first.durationMs, 2666.6667461395264);
  assert.equal(sampleEyeOpenAtMs(-50).state.overlayVisible, true);
  assert.equal(sampleEyeOpenAtMs(Number.NaN).progress, 0);

  const half = sampleEyeOpenAtMs(EYE_OPEN_DURATION_MS / 2);
  assertClose(half.progress, 0.5);
  assertClose(half.state.clipTime, EYE_OPEN_DURATION_SECONDS / 2);
  assert.equal(half.state.sprite, 'Blink_00002');
  assert.equal(half.state.overlayVisible, true);
  assert.equal(half.done, false);

  const fastHalf = sampleEyeOpenAtMs(666.6666865348816, { animationSpeed: 200 });
  assertClose(fastHalf.progress, 0.5);
  assertClose(fastHalf.state.clipTime, EYE_OPEN_DURATION_SECONDS / 2);
  assert.equal(fastHalf.done, false);

  const ended = sampleEyeOpenAtMs(EYE_OPEN_DURATION_MS);
  assert.equal(ended.progress, 1);
  assert.equal(ended.done, true);
  assert.equal(ended.state.active, false);
  assert.equal(ended.state.overlayVisible, false);
  assert.equal(ended.state.sprite, null);
  assert.deepEqual(ended.state.backgroundColor, [1, 1, 1]);
  assert.equal(sampleEyeOpenAtMs(EYE_OPEN_DURATION_MS * 2).done, true);

  const skipped = sampleEyeOpenAtMs(0, { reduceMotion: true });
  assert.equal(skipped.durationMs, 0);
  assert.equal(skipped.progress, 1);
  assert.equal(skipped.done, true);
  assert.equal(skipped.elapsedSeconds, EYE_OPEN_DURATION_SECONDS);
  assert.equal(skipped.state.active, false);
  assert.equal(skipped.state.overlayVisible, false);
  assert.deepEqual(skipped.state.backgroundScale, [1, 1, 1]);
});
