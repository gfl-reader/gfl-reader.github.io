import { assert, test } from 'vitest';

import {
  NATIVE_PORTRAIT_MOVE_MS,
  NATIVE_PORTRAIT_SLIDE_UNITS,
  PORTRAIT_SLIDE_NEGATIVE_CSS,
  PORTRAIT_SLIDE_POSITIVE_CSS,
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

test('motion CSS variables carry signed viewport-relative slide lengths', () => {
  assert.equal(PORTRAIT_SLIDE_POSITIVE_CSS, 'min(3.857421875vw, 6.857638888888889vh)');
  assert.equal(PORTRAIT_SLIDE_NEGATIVE_CSS, 'max(-3.857421875vw, -6.857638888888889vh)');
  // 79 logical units at the native 2048×1152 stage: 79/2048*100vw and 79/1152*100vh.
  const positiveVw = Number.parseFloat(PORTRAIT_SLIDE_POSITIVE_CSS.slice(4));
  assert.ok(Math.abs(positiveVw - (79 / 2048) * 100) < 1e-12);
  const negativeVh = Number.parseFloat(PORTRAIT_SLIDE_NEGATIVE_CSS.split(',')[1]);
  assert.ok(Math.abs(negativeVh - -(79 / 1152) * 100) < 1e-12);

  const leftStyle = portraitMotionStyle(470.625, 1280);
  assert.deepEqual(leftStyle, {
    '--sprite-enter-x': PORTRAIT_SLIDE_NEGATIVE_CSS,
    '--sprite-leave-x': PORTRAIT_SLIDE_POSITIVE_CSS,
  });
  const defaultStyle = portraitMotionStyle(640, 1280);
  assert.deepEqual(defaultStyle, {
    '--sprite-enter-x': PORTRAIT_SLIDE_POSITIVE_CSS,
    '--sprite-leave-x': PORTRAIT_SLIDE_NEGATIVE_CSS,
  });
  assert.deepEqual(portraitMotionStyle(871.875, 1280), defaultStyle);
});
