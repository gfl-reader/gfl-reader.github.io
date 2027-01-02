import fs from 'node:fs';
import { assert, test } from 'vitest';

import {
  NATIVE_PORTRAIT_FADE_EASE,
  NATIVE_PORTRAIT_MOVE_MS,
  NATIVE_PORTRAIT_SLIDE_UNITS,
  PORTRAIT_FADE_CSS_EASING,
  PORTRAIT_SLIDE_NEGATIVE_CSS,
  PORTRAIT_SLIDE_POSITIVE_CSS,
  nativePortraitFadeEase,
  nativePortraitSlideSign,
  portraitMotionSigns,
  portraitMotionStyle,
} from '../src/story/portraitMotion';

test('native slide sign is -79 for enter-left and exit-right/middle only', () => {
  // sign = -79 when isLeft == show, +79 otherwise.
  assert.equal(NATIVE_PORTRAIT_SLIDE_UNITS, 79);
  assert.equal(NATIVE_PORTRAIT_MOVE_MS, 233.333);
  assert.equal(nativePortraitSlideSign(true, true), -1);
  assert.equal(nativePortraitSlideSign(true, false), 1);
  assert.equal(nativePortraitSlideSign(false, true), 1);
  assert.equal(nativePortraitSlideSign(false, false), -1);
});

test('portrait opacity and slide both use linear interpolation for a gradual spawn', () => {
  // Reader keeps the native 233ms transition interval and presents both
  // channels linearly so the fade does not front-load in the first frames.
  assert.equal(NATIVE_PORTRAIT_FADE_EASE, 0);
  assert.equal(nativePortraitFadeEase(-0.5), 0);
  assert.equal(nativePortraitFadeEase(0), 0);
  assert.equal(nativePortraitFadeEase(0.25), 0.25);
  assert.equal(nativePortraitFadeEase(0.5), 0.5);
  assert.equal(nativePortraitFadeEase(0.75), 0.75);
  assert.equal(nativePortraitFadeEase(1), 1);
  assert.equal(nativePortraitFadeEase(2), 1);
  assert.equal(PORTRAIT_FADE_CSS_EASING, 'linear');
});

test('only slots left of stage centre use left-slot motion; middle uses default', () => {
  const unit = 1280 / 2048;
  const centre = 640;
  const left = portraitMotionSigns(centre - 271 * unit, 1280);
  assert.deepEqual(left, { isLeft: true, enterSign: -1, leaveSign: 1 });
  // Native middle is exactly at stage centre and is not the L slot.
  const middle = portraitMotionSigns(centre, 1280);
  assert.deepEqual(middle, { isLeft: false, enterSign: 1, leaveSign: -1 });
  const right = portraitMotionSigns(centre + 371 * unit, 1280);
  assert.deepEqual(right, { isLeft: false, enterSign: 1, leaveSign: -1 });
  const screenRight = portraitMotionSigns(640, 1280);
  assert.deepEqual(screenRight, { isLeft: false, enterSign: 1, leaveSign: -1 });
});

test('motion CSS variables carry signed logical-viewport slide lengths', () => {
  assert.equal(
    PORTRAIT_SLIDE_POSITIVE_CSS,
    'min(calc(var(--viewport-width, 100vw) * 0.03857421875), calc(var(--viewport-height, 100vh) * 0.06857638888888889))',
  );
  assert.equal(
    PORTRAIT_SLIDE_NEGATIVE_CSS,
    'max(calc(var(--viewport-width, 100vw) * -0.03857421875), calc(var(--viewport-height, 100vh) * -0.06857638888888889))',
  );
  // 79 logical units at the native 2048×1152 stage: 79/2048 width, 79/1152 height.
  assert.equal(Number('0.03857421875'), 79 / 2048);
  assert.ok(Math.abs(Number('0.06857638888888889') - 79 / 1152) < 1e-12);

  const leftStyle = portraitMotionStyle(470.625, 1280);
  assert.deepEqual(leftStyle, {
    '--sprite-enter-x': PORTRAIT_SLIDE_NEGATIVE_CSS,
    '--sprite-leave-x': PORTRAIT_SLIDE_POSITIVE_CSS,
    '--sprite-fade-ease': PORTRAIT_FADE_CSS_EASING,
  });
  const defaultStyle = portraitMotionStyle(640, 1280);
  assert.deepEqual(defaultStyle, {
    '--sprite-enter-x': PORTRAIT_SLIDE_POSITIVE_CSS,
    '--sprite-leave-x': PORTRAIT_SLIDE_NEGATIVE_CSS,
    '--sprite-fade-ease': PORTRAIT_FADE_CSS_EASING,
  });
  assert.deepEqual(portraitMotionStyle(871.875, 1280), defaultStyle);
});

test('SpriteImage applies linear timing to both opacity and slide', () => {
  const source = fs.readFileSync(
    new URL('../src/components/media/SpriteImage.vue', import.meta.url),
    'utf8',
  );
  assert.include(source, '--sprite-fade-ease: linear;');
  assert.include(
    source,
    'opacity var(--reader-portrait-move-duration, 233.333ms)\n      var(--sprite-fade-ease),',
  );
  // Intentional source-text assertion containing a Vue template literal.
  assert.include(
    source,
    // eslint-disable-next-line no-template-curly-in-string
    "'--sprite-center-x': `${center}px`,",
  );
  assert.include(
    source,
    'transform: translateX(calc(var(--sprite-center-x, 0px) - 50%));',
  );
  assert.include(
    source,
    'transform var(--reader-portrait-move-duration, 233.333ms) linear;',
  );
  assert.notInclude(source, 'opacity var(--reader-portrait-move-duration, 233.333ms) linear');
});

test('node-switch reveal holds new sprites in their enter pose until the veil lifts', () => {
  const sprite = fs.readFileSync(
    new URL('../src/components/media/SpriteImage.vue', import.meta.url),
    'utf8',
  );
  const scene = fs.readFileSync(
    new URL('../src/components/viewer/StoryScene.vue', import.meta.url),
    'utf8',
  );
  assert.include(sprite, '.story-background.node-sprites-reveal-pending .sprites .sprite:not(.comm-box) {');
  assert.include(sprite, 'opacity: 0;\n  transform: translateX(calc(var(--sprite-center-x, 0px) - 50% + var(--sprite-enter-x)));');
  assert.include(scene, "'node-sprites-reveal-pending': nodeSpriteRevealPending,");
  assert.include(scene, 'nodeSpriteRevealPending.value = true;');
  assert.include(scene, 'nodeSpriteRevealPending.value = false;');
});

test('comm-frame switches animate and Safari leave cleanup never kills exits', () => {
  const sprite = fs.readFileSync(
    new URL('../src/components/media/SpriteImage.vue', import.meta.url),
    'utf8',
  );
  const scene = fs.readFileSync(
    new URL('../src/components/viewer/StoryScene.vue', import.meta.url),
    'utf8',
  );
  assert.notInclude(sprite, ':has(.comm-box)');
  assert.include(sprite, '.sprite.sprite-enter-from {');
  // eslint-disable-next-line no-template-curly-in-string
  assert.include(scene, '? `${key}:comm` : key');
  assert.include(scene, 'const spriteLeaveCleanupTimers = new Map<Element, ReturnType<typeof setTimeout>>();');
  assert.include(scene, 'const SPRITE_LEAVE_CLEANUP_MS = 300;');
  assert.include(scene, 'if (spriteLeaveCleanupTimers.has(el)) return;');
});

test('advance skip finishes only running CSS transitions and never snaps a new slot move', () => {
  const sprite = fs.readFileSync(
    new URL('../src/components/media/SpriteImage.vue', import.meta.url),
    'utf8',
  );
  assert.include(sprite, 'function finishPortraitCssTransitions(): boolean {');
  assert.include(sprite, 'root.getAnimations().filter((animation) => (');
  assert.include(sprite, "animation.playState === 'running'");
  assert.include(sprite, 'animation.finish();');
  assert.notInclude(sprite, 'sprite-skip-motion');
  assert.notInclude(sprite, 'PORTRAIT_SKIP_WINDOW_MS');
  const skip = sprite.slice(
    sprite.indexOf('function skipPortraitMotion(): boolean {'),
    sprite.indexOf('defineExpose({ skipPortraitMotion });'),
  );
  assert.include(skip, 'if (props.framed) {\n    if (commArt.value?.skipCommCssMotion?.()) skipped = true;\n  } else if (finishPortraitCssTransitions()) {');
  assert.notInclude(skip, 'beginCssSkipMotion');
});

test('branch choice menu hides scene layers behind the options only', () => {
  const scene = fs.readFileSync(
    new URL('../src/components/viewer/StoryScene.vue', import.meta.url),
    'utf8',
  );
  assert.include(scene, "'options-open': options.length > 0 && !history,");
  assert.include(scene, '.story-background.options-open .sprites,');
  assert.include(scene, '.story-background.options-open .story > :not(.options) {');
  assert.include(scene, 'visibility: hidden !important;\n  opacity: 0 !important;');
});
