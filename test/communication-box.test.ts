import { assert, test } from 'vitest';

import {
  COMM_BOX_FRAME_ART,
  COMM_BOX_MASK_HEIGHT_PADDING,
  COMM_BOX_MASK_OFFSET_X,
  COMM_BOX_MASK_OFFSET_Y,
  COMM_BOX_MASK_WIDTH,
  COMM_BOX_NATIVE_COLLAPSED_HEIGHT,
  COMM_BOX_NATIVE_HEIGHT,
  COMM_BOX_NATIVE_HIDE_HEIGHT,
  COMM_BOX_NATIVE_WIDTH,
  COMM_BOX_PORTRAIT_OFFSET_X,
  COMM_BOX_PORTRAIT_OFFSET_Y,
  COMM_BOX_SETTLED_X,
  COMM_BOX_SLIDE_MS,
  COMM_BOX_SLIDE_UNITS,
  COMM_BOX_SLOT_X,
  COMM_BOX_TILE_ART,
  commBoxAlphaAtStep,
  commBoxFrames,
  commBoxHeightAtStep,
  commBoxHeightSteps,
  commBoxLayout,
  commBoxPortraitRect,
  commBoxSlotForIndex,
  commBoxStateAtTime,
  commFocusSpeakerId,
  isCommDimmedPortrait,
} from '../src/story/communicationBox';

const close = (actual: number, expected: number, tolerance = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

function assertEqualsTuple(actual: number[], expected: number[]) {
  assert.deepEqual(actual, expected);
}

test('native prefab dimensions and slot offsets match the extracted prefab', () => {
  assert.equal(COMM_BOX_NATIVE_WIDTH, 587);
  assert.equal(COMM_BOX_NATIVE_COLLAPSED_HEIGHT, 273);
  assert.equal(COMM_BOX_NATIVE_HEIGHT, 825);
  assert.equal(COMM_BOX_NATIVE_HIDE_HEIGHT, 270);
  assert.deepEqual(COMM_BOX_SLOT_X, { L: -350, M: 0, R: 450 });
  assert.deepEqual(COMM_BOX_SETTLED_X, { L: -429, M: -79, R: 371 });
  assert.equal(COMM_BOX_SLIDE_UNITS, 79);

  // Mask child: stretch anchors, anchoredPosition (19.44, 27.6),
  // sizeDelta (-76.72, -94.7) on the 587-wide root.
  close(COMM_BOX_MASK_WIDTH, 510.28);
  assert.equal(COMM_BOX_MASK_OFFSET_X, 19.44);
  assert.equal(COMM_BOX_MASK_OFFSET_Y, 27.6);
  assert.equal(COMM_BOX_MASK_HEIGHT_PADDING, 94.7);

  // Portrait controller inside 2DMask: mask centre + (0, -320).
  assert.equal(COMM_BOX_PORTRAIT_OFFSET_X, 19.44);
  close(COMM_BOX_PORTRAIT_OFFSET_Y, -292.4);

  // Extracted sprite metadata confirms the 9-slice / tiled layers.
  assert.equal(COMM_BOX_FRAME_ART.sprite, 'LayerBord');
  assert.equal(COMM_BOX_FRAME_ART.imageType, 'Sliced');
  assertEqualsTuple([
    COMM_BOX_FRAME_ART.borderLeft,
    COMM_BOX_FRAME_ART.borderBottom,
    COMM_BOX_FRAME_ART.borderRight,
    COMM_BOX_FRAME_ART.borderTop,
  ], [170, 132, 111, 93]);
  assert.equal(COMM_BOX_TILE_ART.sprite, 'LayerBord_Top');
  assert.equal(COMM_BOX_TILE_ART.imageType, 'Tiled');
  assertEqualsTuple([
    COMM_BOX_TILE_ART.borderLeft,
    COMM_BOX_TILE_ART.borderBottom,
    COMM_BOX_TILE_ART.borderRight,
    COMM_BOX_TILE_ART.borderTop,
  ], [49, 9, 11, 46]);
});

test('slot allocation follows the reader portrait convention', () => {
  assert.equal(commBoxSlotForIndex(0, 1), 'M');
  assert.deepEqual(
    [commBoxSlotForIndex(0, 2), commBoxSlotForIndex(1, 2)],
    ['L', 'R'],
  );
  assert.deepEqual(
    [commBoxSlotForIndex(0, 3), commBoxSlotForIndex(1, 3), commBoxSlotForIndex(2, 3)],
    ['L', 'M', 'R'],
  );
});

test('comm focus dims the live speaker and the framed portrait by who is speaking', () => {
  // Ground Zero -24-1-1 lines 26/28/30: one live stage portrait plus one
  // framed comm portrait; native dims whichever one is not the active speaker.
  const kalina = 'NPC-Kalin/8';
  const m1928 = 'M1928A1/0';
  const comm91 = '9A91/0';
  const remote = new Set([m1928]);
  // Thompson (alias M1928A1) speaks from the comm box: Kalina dims, card bright.
  assert.equal(isCommDimmedPortrait(kalina, m1928, remote), true);
  assert.equal(isCommDimmedPortrait(m1928, m1928, remote), false);
  // Kalina speaks on the live stage: the framed comm portrait dims instead.
  assert.equal(isCommDimmedPortrait(kalina, kalina, remote), false);
  assert.equal(isCommDimmedPortrait(m1928, kalina, remote), true);
  // 9A-91 remote line / Kalina answering with the 9A-91 card still on screen.
  assert.equal(isCommDimmedPortrait(comm91, comm91, new Set([comm91])), false);
  assert.equal(isCommDimmedPortrait(comm91, kalina, new Set([comm91])), true);
  // A generic/unmapped speaker label on a lone remote card keeps that card lit
  // and dims the stage, instead of leaving every stage portrait bright.
  assert.equal(commFocusSpeakerId(undefined, new Set([m1928])), m1928);
  assert.equal(isCommDimmedPortrait(kalina, undefined, new Set([m1928])), true);
  assert.equal(isCommDimmedPortrait(m1928, undefined, new Set([m1928])), false);
  // No comm box, or an unresolved multi-remote cast: no comm focus override.
  assert.equal(commFocusSpeakerId(kalina, new Set()), undefined);
  assert.equal(isCommDimmedPortrait(kalina, undefined, new Set([m1928, comm91])), false);
});

test('show height grows 273 to 825 over four native Update samples', () => {
  const steps = commBoxHeightSteps('show');
  assert.equal(steps.length, 5);
  close(steps[0], 273);
  close(steps[1], 438.6);
  close(steps[2], 604.2);
  close(steps[3], 769.8);
  close(steps[4], 825);
  // Stays clamped after the Loop marks the component finished.
  assert.equal(commBoxHeightAtStep(5, 'show'), 825);
  assert.equal(commBoxAlphaAtStep(0, 'show'), 1);
  assert.equal(commBoxAlphaAtStep(50, 'show'), 1);
});

test('hide collapses 825 to 270 and fades the frame art 0.6, 0.2, 0', () => {
  const steps = commBoxHeightSteps('hide');
  close(steps[0], 825);
  close(steps[1], 658.5);
  close(steps[2], 492);
  close(steps[3], 325.5);
  close(steps[4], 270);
  assert.equal(commBoxHeightAtStep(10, 'hide'), 270);

  close(commBoxAlphaAtStep(0, 'hide'), 0.6);
  close(commBoxAlphaAtStep(1, 'hide'), 0.2);
  close(commBoxAlphaAtStep(2, 'hide'), 0);
  assert.equal(commBoxAlphaAtStep(3, 'hide'), 0);
});

test('card enters from the raw slot at 0 and slides -79 units by 233.333 ms', () => {
  close(COMM_BOX_SLIDE_MS, 233.3333, 1e-3);
  const start = commBoxStateAtTime(0, 'show', 'R');
  assert.equal(start.height, 273);
  assert.equal(start.slideX, 0);
  assert.equal(start.x, 450);

  // One 30 fps step: height moves while slide is only 1/7 of the way.
  const first = commBoxStateAtTime(1000 / 30, 'show', 'M');
  close(first.height, 438.6);
  close(first.slideX, -79 / 7, 1e-4);

  const settled = commBoxStateAtTime(COMM_BOX_SLIDE_MS, 'show', 'R');
  close(settled.height, 825);
  close(settled.slideX, -79, 1e-6);
  close(settled.x, 371, 1e-6);

  const settledMiddle = commBoxStateAtTime(300, 'show', 'M');
  close(settledMiddle.x, -79);
  const settledLeft = commBoxStateAtTime(300, 'show', 'L');
  close(settledLeft.x, -429);
});

test('hide reverses the slide toward the raw slot while collapsing', () => {
  const start = commBoxStateAtTime(0, 'hide', 'R');
  assert.equal(start.height, 825);
  assert.equal(start.x, 371);
  assert.equal(start.alpha, 0.6);

  const end = commBoxStateAtTime(COMM_BOX_SLIDE_MS, 'hide', 'R');
  assert.equal(end.height, 270);
  assert.equal(end.alpha, 0);
  close(end.slideX, 0, 1e-6);
  close(end.x, 450, 1e-6);
});

test('keyframes cover the full slide and end on settled values', () => {
  const show = commBoxFrames('show', 'R');
  assert.equal(show[0].step, 0);
  assert.equal(show[0].x, 450);
  assert.equal(show[0].height, 273);
  assert.equal(show[show.length - 1].step, 7);
  close(show[show.length - 1].x, 371);
  close(show[show.length - 1].height, 825);
  assert.equal(show[show.length - 1].alpha, 1);

  const hide = commBoxFrames('hide', 'M');
  assert.equal(hide[0].alpha, 0.6);
  assert.equal(hide[hide.length - 1].alpha, 0);
  close(hide[hide.length - 1].x, 0);
  assert.equal(hide[hide.length - 1].height, 270);
});

test('640x360 capture: settled R card geometry matches measured native pixels', () => {
  const layout = commBoxLayout({
    containerWidth: 640,
    containerHeight: 360,
    slot: 'R',
  });
  close(layout.unit, 0.3125);
  // Native frame: root centre was measured at x≈436.7px (native offset ≈373,
  // original 9-slice art places the yellow border at x=356..527, y=52..297).
  close(layout.centerX + COMM_BOX_SETTLED_X.R * layout.unit, 435.9375);
  close(layout.left, 344.21875);
  close(layout.top, 51.09375);
  close(layout.width, 183.4375);
  close(layout.height, 257.8125);
  // Predicted yellow LayerBord left edge from the 35.4375-unit slice inset.
  close(layout.left + 35.4375 * layout.unit, 355.29296875, 1e-6);
  assert.ok(Math.abs(layout.left + 35.4375 * layout.unit - 356) <= 1.5);
  assert.ok(Math.abs(layout.top - 52) <= 1.5);

  // Mask child at full height.
  close(layout.maskWidth, 510.28 * 0.3125);
  close(layout.maskHeight, (825 - 94.7) * 0.3125);
  close(layout.maskLeft, 435.9375 + (19.44 - 510.28 / 2) * 0.3125);
  close(layout.maskTop, 180 - (27.6 + (825 - 94.7) / 2) * 0.3125);
  // Portrait centre: mask centre + (0, -320).
  close(layout.portraitCenterX, 435.9375 + 19.44 * 0.3125);
  close(layout.portraitCenterY, 180 + 292.4 * 0.3125);
  // Frame border thicknesses converted to CSS pixels.
  close(layout.frameBorder.left, 170 * 0.3125);
  close(layout.frameBorder.right, 111 * 0.3125);
  close(layout.frameBorder.top, 93 * 0.3125);
  close(layout.frameBorder.bottom, 132 * 0.3125);

  // The yellow left border of the native 640 frame was measured at x=240..241
  // for the middle-slot card (f0930) with root left at 228.9px.
  // The frame-0930 screenshot caught the middle card at slide progress 0
  // (raw slot anchor x=0), so its root left is 320 - 587*0.3125/2.
  const middle = commBoxLayout({
    containerWidth: 640,
    containerHeight: 360,
    slot: 'M',
    x: 0,
  });
  close(middle.left, 320 - (587 * 0.3125) / 2);
  close(middle.left + 35.4375 * 0.3125, 239.75, 0.5);
});

test('1264x711 reference viewport keeps the card on screen and right-anchored', () => {
  const layout = commBoxLayout({
    containerWidth: 1264,
    containerHeight: 711,
    slot: 'R',
  });
  close(layout.unit, 1264 / 2048);
  close(layout.centerX, 632);
  close(layout.centerY, 355.5);
  close(layout.left, 632 + 371 * (1264 / 2048) - (587 * (1264 / 2048)) / 2, 1e-6);
  close(layout.top, 355.5 - (825 * (1264 / 2048)) / 2, 1e-6);
  assert.ok(layout.left > 0);
  assert.ok(layout.left + layout.width < 1264);
  assert.ok(layout.top > 0);
  assert.ok(layout.top + layout.height < 711);
});

test('mask follows height while the portrait stays at fixed size and offset', () => {
  const collapsed = commBoxLayout({
    containerWidth: 1280,
    containerHeight: 720,
    slot: 'M',
    height: 438.6,
    portraitOffset: [12, -30],
  });
  const expanded = commBoxLayout({
    containerWidth: 1280,
    containerHeight: 720,
    slot: 'M',
    height: 825,
    portraitOffset: [12, -30],
  });
  // Root stays centred on the stage Y; height changes symmetrically.
  close(collapsed.top + collapsed.height / 2, 360);
  close(expanded.top + expanded.height / 2, 360);
  // Portrait centre is unchanged by the mask height animation.
  assert.equal(collapsed.portraitCenterX, expanded.portraitCenterX);
  assert.equal(collapsed.portraitCenterY, expanded.portraitCenterY);
  close(
    collapsed.portraitCenterX,
    expanded.centerX
      + COMM_BOX_SETTLED_X.M * expanded.unit
      + (19.44 + 12) * expanded.unit,
  );
  close(
    collapsed.portraitCenterY,
    expanded.centerY - (-292.4 - 30) * expanded.unit,
  );
  // Mask is vertically centred at +27.6 native units above root centre.
  close(
    collapsed.maskTop + collapsed.maskHeight / 2,
    collapsed.centerY - 27.6 * collapsed.unit,
  );
  close(collapsed.maskHeight, (438.6 - 94.7) * collapsed.unit);

  const rect = commBoxPortraitRect(expanded, 400, 500);
  close(rect.left, expanded.portraitCenterX - 200);
  close(rect.top, expanded.portraitCenterY - 250);
  assert.equal(rect.width, 400);
  assert.equal(rect.height, 500);
});
