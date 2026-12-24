import { assert, test } from 'vitest';

import {
  BACKGROUND_MOVES,
  BACKGROUND_MOVE_APPLIED_COUNT,
  BACKGROUND_MOVE_IGNORED_COUNT,
  BACKGROUND_MOVE_OCCURRENCE_COUNT,
  BACKGROUND_MOVE_REFERENCE_SIZE,
  BACKGROUND_MOVE_STORY_COUNT,
  IGNORED_BACKGROUND_MOVES,
  NATIVE_BACKGROUND_REST,
  backgroundMoveAtTime,
  backgroundMoveDurationMs,
  backgroundMoveTarget,
  createBackgroundRectState,
  getBackgroundMove,
  getBackgroundMoves,
  getBackgroundMovesAtLine,
  interpolateBackgroundMove,
  normalizeBackgroundStoryKey,
  sampleBackgroundMove,
} from '../src/story/backgroundMoves';
import type { BackgroundMove } from '../src/story/backgroundMoves';

function assertClose(actual: number, expected: number, epsilon = 1e-9): void {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

const SAMPLE_MOVE = {
  pivotX: 0.66,
  pivotY: 0.43,
  scale: 1.5,
  duration: 0.5,
} as const;

test('background move data covers all extracted raw tags and mirror lines', () => {
  assert.equal(BACKGROUND_MOVE_OCCURRENCE_COUNT, 117);
  assert.equal(BACKGROUND_MOVE_APPLIED_COUNT, 116);
  assert.equal(BACKGROUND_MOVE_IGNORED_COUNT, 1);
  assert.equal(BACKGROUND_MOVE_STORY_COUNT, 35);
  const entries = Object.entries(BACKGROUND_MOVES);
  assert.equal(entries.length, 35);

  const backgrounds = new Set<string>();
  let immediate = 0;
  let animated = 0;
  let rootOccurrences = 0;
  let nestedOccurrences = 0;
  entries.forEach(([story, moves]) => {
    assert.ok(moves.length > 0, story);
    if (story.includes('/')) {
      nestedOccurrences += moves.length;
    } else {
      rootOccurrences += moves.length;
    }
    let previousLine = 0;
    let previousRawLine = 0;
    let previousOccurrence = 0;
    moves.forEach((move) => {
      assert.ok(move.occurrence > previousOccurrence, `${story} occurrence order`);
      previousOccurrence = move.occurrence;
      assert.ok(move.line > previousLine, `${story} mirrored line order`);
      assert.ok(move.rawLine > previousRawLine, `${story} raw line order`);
      previousLine = move.line;
      previousRawLine = move.rawLine;
      assert.ok(move.pivotX >= 0 && move.pivotX <= 1, `${story} pivotX`);
      assert.ok(move.pivotY >= 0 && move.pivotY <= 1, `${story} pivotY`);
      assert.ok(move.scale > 0, `${story} scale`);
      assert.ok(move.duration >= 0, `${story} duration`);
      assert.match(move.background, /^\/images\/background\/.+\.png$/);
      assert.equal(move.scope, 'content');
      assert.equal(
        move.rawTag,
        `<bg_move>%%pivot_x=${move.pivotX}%%pivot_y=${move.pivotY}`
          + `%%scale=${move.scale}%%duration=${move.duration}%%</bg_move>`,
        `${story} raw tag`,
      );
      backgrounds.add(move.background);
      if (move.duration > 0) {
        animated += 1;
      } else {
        immediate += 1;
      }
    });
  });
  assert.equal(immediate, 64);
  assert.equal(animated, 52);
  assert.equal(rootOccurrences, 104);
  assert.equal(nestedOccurrences, 12);
  assert.equal(backgrounds.size, 44);
  assert.equal(immediate + animated, 116);

  // The 117th raw tag sits in a sprite narrator prefix. It is retained as
  // provenance but excluded from native-applied lookup data.
  assert.equal(IGNORED_BACKGROUND_MOVES.length, 1);
  const inert = IGNORED_BACKGROUND_MOVES[0];
  assert.equal(inert.story, '-68-a-14');
  assert.equal(inert.occurrence, 4);
  assert.equal(inert.rawLine, 135);
  assert.equal(inert.line, 452);
  assert.equal(inert.scope, 'narrator');
  assert.equal(inert.background, '/images/background/202404_summergarden.png');
  assert.equal(inert.pivotX, 0.5);
  assert.equal(inert.pivotY, 0.5);
  assert.equal(inert.scale, 1.6);
  assert.equal(inert.duration, 0);
  assert.match(inert.reason, /narrator-prefix/);
});

test('recorded moves retain exact raw params, mirrored lines, and active background', () => {
  const first = getBackgroundMoves('-54-a-9');
  assert.equal(first.length, 1);
  const move = first[0] as BackgroundMove;
  assert.deepEqual(
    {
      occurrence: move.occurrence,
      line: move.line,
      rawLine: move.rawLine,
      background: move.background,
      pivotX: move.pivotX,
      pivotY: move.pivotY,
      scale: move.scale,
      duration: move.duration,
      scope: move.scope,
    },
    {
      occurrence: 1,
      line: 272,
      rawLine: 68,
      background: '/images/background/2022summer_target_b.png',
      pivotX: 0.5,
      pivotY: 0.5,
      scale: 1.2,
      duration: 2,
      scope: 'content',
    },
  );

  const saros = getBackgroundMoves('-72-a-22');
  assert.deepEqual(
    saros.map((entry) => [
      entry.occurrence, entry.line, entry.rawLine, entry.pivotX, entry.pivotY,
      entry.scale, entry.duration,
    ]),
    [
      [1, 16, 2, 0.5, 0.5, 2, 0],
      [2, 70, 20, 0.45, 0.5, 2, 0.5],
      [3, 74, 21, 0.55, 0.5, 2, 0.7],
      [4, 76, 22, 0.5, 0.5, 2, 1.2],
      [5, 86, 25, 0.5, 0.5, 1, 0],
      [6, 298, 91, 0.35, 0.4, 1.7, 0],
      [7, 304, 92, 0.6, 0.4, 1.7, 1],
      [8, 306, 93, 0.5, 0.5, 1, 1],
    ],
  );
  assert.equal(saros[1].background, '/images/background/2022saros_workshop.png');
  assert.equal(saros[6].background, '/images/background/202410_scar-h.png');
  assert.equal(saros[7].background, '/images/background/202410_scar-h.png');

  // One authored tag sits inside the sprite narrator prefix on the Erma/16
  // token at L452. Native DecodeLine only scans the content segment after
  // `||`, and the narrator parser ignores it, so no background move is
  // scheduled there. The same story has real content moves at L458 and L468.
  assert.equal(getBackgroundMove('-68-a-14', 4), undefined);
  assert.equal(getBackgroundMovesAtLine('-68-a-14', 452).length, 0);
  assert.deepEqual(
    getBackgroundMoves('-68-a-14').map((entry) => [
      entry.occurrence, entry.line, entry.rawLine, entry.scale, entry.duration,
    ]),
    [
      [1, 228, 73, 2.4, 0],
      [2, 232, 74, 2.4, 3],
      [3, 238, 76, 1.2, 0],
      [5, 458, 138, 1.6, 0],
      [6, 468, 140, 1.2, 0],
    ],
  );
  const zoomIn = getBackgroundMovesAtLine('-68-a-14', 458)[0];
  assert.equal(zoomIn.background, '/images/background/202404_summergarden.png');
  assert.equal(getBackgroundMove('-68-a-14', 99), undefined);

  // Installed raw data predates the newer prologue; the data file never
  // invents a prologue move for storycg5 or any other story.
  assert.deepEqual(getBackgroundMoves('startavg/start0.txt'), []);
});

test('lookup normalizes story keys and returns moves by line or occurrence', () => {
  assert.equal(normalizeBackgroundStoryKey('memoir/127_1.txt'), 'memoir/127_1');
  assert.equal(normalizeBackgroundStoryKey('/memoir\\127_1.txt'), 'memoir/127_1');
  assert.equal(normalizeBackgroundStoryKey('public/stories/-72-a-22.txt'), '-72-a-22');
  assert.equal(getBackgroundMoves('memoir/127_1').length, 5);
  assert.equal(getBackgroundMoves('memoir/127_1.txt').length, 5);
  assert.equal(getBackgroundMoves('does/not/exist').length, 0);
  assert.equal(getBackgroundMovesAtLine('-72-a-22', 74)[0]?.occurrence, 3);
  assert.equal(getBackgroundMovesAtLine('-72-a-22', 75).length, 0);
  assert.equal(getBackgroundMove('-72-a-22', 7)?.line, 304);
});

test('native rest rect is a centred 2048 square covering the logical stage', () => {
  assert.equal(BACKGROUND_MOVE_REFERENCE_SIZE, 2048);
  const rest = createBackgroundRectState(NATIVE_BACKGROUND_REST);
  assert.deepEqual(rest, {
    pivotX: 0.5,
    pivotY: 0.5,
    sizeDelta: 2048,
    width: 2048,
    height: 2048,
    left: 0,
    top: -448,
    right: 2048,
    bottom: 1600,
    scale: 1,
  });
});

test('target rect uses scale*2048 square sizeDelta and the authored pivot', () => {
  const target = backgroundMoveTarget(SAMPLE_MOVE);
  assert.equal(target.pivotX, 0.66);
  assert.equal(target.pivotY, 0.43);
  assert.equal(target.sizeDelta, 3072);
  assert.equal(target.width, 3072);
  assert.equal(target.height, 3072);
  assertClose(target.left, -1003.52);
  assertClose(target.top, -744.96);
  assertClose(target.right, 2068.48);
  assertClose(target.bottom, 2327.04);
  assertClose(target.scale, 1.5);
});

test('pivot invites opposite-image movement: larger pivotX pans left, larger pivotY pans down', () => {
  const base = createBackgroundRectState({ pivotX: 0.5, pivotY: 0.5, sizeDelta: 2048 });
  const rightPivot = createBackgroundRectState({ pivotX: 0.6, pivotY: 0.5, sizeDelta: 2048 });
  const lowerPivot = createBackgroundRectState({ pivotX: 0.5, pivotY: 0.4, sizeDelta: 2048 });
  assert.ok(rightPivot.left < base.left);
  assert.ok(rightPivot.right < base.right);
  // Unity y is up, so a larger pivotY moves the CSS top downward (larger y).
  assert.ok(lowerPivot.top > base.top);
  assert.ok(lowerPivot.bottom > base.bottom);
});

test('pivot and sizeDelta interpolate linearly together; rect corners are derived, not lerped', () => {
  const start = NATIVE_BACKGROUND_REST;
  const atStart = interpolateBackgroundMove(SAMPLE_MOVE, 0, start);
  assert.deepEqual(atStart, createBackgroundRectState(start));

  const target = backgroundMoveTarget(SAMPLE_MOVE);
  assert.deepEqual(interpolateBackgroundMove(SAMPLE_MOVE, 1, start), target);

  const half = interpolateBackgroundMove(SAMPLE_MOVE, 0.5, start);
  assertClose(half.pivotX, 0.58);
  assertClose(half.pivotY, 0.465);
  assertClose(half.sizeDelta, 2560);
  assertClose(half.left, -460.8);
  assertClose(half.top, -614.4);
  assertClose(half.right, 2099.2);
  assertClose(half.bottom, 1945.6);
  assertClose(half.scale, 1.25);
  // The corners are not simple averages of the endpoint corners.
  assert.notEqual(half.left, (atStart.left + target.left) / 2);
  assert.notEqual(half.top, (atStart.top + target.top) / 2);

  assert.equal(interpolateBackgroundMove(SAMPLE_MOVE, -2, start).left, atStart.left);
  assert.equal(interpolateBackgroundMove(SAMPLE_MOVE, 3, start).left, target.left);
});

test('normalized interpolation supports chaining from the previous controller state', () => {
  const zoomed = backgroundMoveTarget({ pivotX: 0.5, pivotY: 0.5, scale: 2 });
  const pan = {
    pivotX: 0.45, pivotY: 0.5, scale: 2, duration: 0.5,
  };
  assert.deepEqual(interpolateBackgroundMove(pan, 0, zoomed), zoomed);
  const mid = interpolateBackgroundMove(pan, 0.5, zoomed);
  assertClose(mid.pivotX, 0.475);
  assertClose(mid.pivotY, 0.5);
  assertClose(mid.sizeDelta, 4096);
  assertClose(mid.sizeDelta, zoomed.sizeDelta);
  assertClose(mid.left, 1024 - 0.475 * 4096);
  assertClose(mid.top, 576 - 0.5 * 4096);
  const target = interpolateBackgroundMove(pan, 1, zoomed);
  assert.deepEqual(target, backgroundMoveTarget(pan));
});

test('duration <= 0 applies target immediately at every normalized progress', () => {
  const immediate = {
    pivotX: 0.66,
    pivotY: 0.43,
    scale: 1.5,
    duration: 0,
  };
  const target = backgroundMoveTarget(immediate);
  assert.deepEqual(interpolateBackgroundMove(immediate, 0, NATIVE_BACKGROUND_REST), target);
  assert.deepEqual(interpolateBackgroundMove(immediate, 0.5, NATIVE_BACKGROUND_REST), target);
  assert.deepEqual(interpolateBackgroundMove(immediate, 1, NATIVE_BACKGROUND_REST), target);
  const sample = backgroundMoveAtTime(immediate, 0, NATIVE_BACKGROUND_REST);
  assert.deepEqual(sample, {
    state: target,
    progress: 1,
    elapsedSeconds: 0,
    done: true,
  });
  assert.equal(backgroundMoveDurationMs(immediate), 0);
});

test('native-time sampling is linear and clamps at the target', () => {
  const atZero = backgroundMoveAtTime(SAMPLE_MOVE, 0, NATIVE_BACKGROUND_REST);
  assert.equal(atZero.progress, 0);
  assert.equal(atZero.done, false);
  assert.deepEqual(atZero.state, createBackgroundRectState(NATIVE_BACKGROUND_REST));

  const mid = backgroundMoveAtTime(SAMPLE_MOVE, 0.25, NATIVE_BACKGROUND_REST);
  assert.equal(mid.progress, 0.5);
  assert.equal(mid.elapsedSeconds, 0.25);
  assert.equal(mid.done, false);
  assertClose(mid.state.pivotX, 0.58);
  assertClose(mid.state.sizeDelta, 2560);

  const done = backgroundMoveAtTime(SAMPLE_MOVE, 0.5, NATIVE_BACKGROUND_REST);
  assert.equal(done.progress, 1);
  assert.equal(done.elapsedSeconds, 0.5);
  assert.equal(done.done, true);
  assert.deepEqual(done.state, backgroundMoveTarget(SAMPLE_MOVE));

  const held = backgroundMoveAtTime(SAMPLE_MOVE, 12, NATIVE_BACKGROUND_REST);
  assert.equal(held.progress, 1);
  assert.equal(held.elapsedSeconds, 0.5);
  assert.equal(held.done, true);
  assert.deepEqual(held.state, backgroundMoveTarget(SAMPLE_MOVE));
});

test('wall duration respects enabled, reduced motion, and animation speed', () => {
  const move = { duration: 2 };
  assert.equal(backgroundMoveDurationMs(move), 2000);
  assert.equal(backgroundMoveDurationMs(move, {}), 2000);
  assert.equal(backgroundMoveDurationMs(move, { animationSpeed: 100 }), 2000);
  assert.equal(backgroundMoveDurationMs(move, { animationSpeed: 200 }), 1000);
  assert.equal(backgroundMoveDurationMs(move, { animationSpeed: 50 }), 4000);
  assert.equal(backgroundMoveDurationMs(move, { animationSpeed: 0 }), 0);
  assert.equal(backgroundMoveDurationMs(move, { animationSpeed: -10 }), 0);
  assert.equal(backgroundMoveDurationMs(move, { reduceMotion: true }), 0);
  assert.equal(backgroundMoveDurationMs(move, { enabled: false }), 0);
  assert.equal(backgroundMoveDurationMs(move, { reduceMotion: true, animationSpeed: 200 }), 0);
  assert.equal(backgroundMoveDurationMs({ duration: 0 }, { animationSpeed: 200 }), 0);
});

test('wall-clock sampling scales timing and snaps to target when motion is off', () => {
  const move = {
    pivotX: 0.45, pivotY: 0.5, scale: 2, duration: 0.5,
  };
  const target = backgroundMoveTarget(move);
  const half = sampleBackgroundMove(move, 250);
  assert.equal(half.progress, 0.5);
  assert.equal(half.elapsedSeconds, 0.25);
  assert.equal(half.done, false);
  assertClose(half.state.pivotX, 0.475);
  assertClose(half.state.sizeDelta, 3072);

  const fastHalf = sampleBackgroundMove(move, 125, { animationSpeed: 200 });
  assert.equal(fastHalf.progress, 0.5);
  assert.equal(fastHalf.done, false);
  assert.deepEqual(fastHalf.state, half.state);
  const fastDone = sampleBackgroundMove(move, 250, { animationSpeed: 200 });
  assert.equal(fastDone.done, true);
  assert.equal(fastDone.progress, 1);
  assert.deepEqual(fastDone.state, target);

  // Reduced motion, disabled, zero speed, or native immediate move: start
  // already holds the authored target rather than the rest state.
  const snapOptions = [
    { reduceMotion: true },
    { enabled: false },
    { animationSpeed: 0 },
    { reduceMotion: true, animationSpeed: 200 },
  ];
  snapOptions.forEach((options) => {
    const snapped = sampleBackgroundMove(move, 0, options);
    assert.equal(snapped.progress, 1);
    assert.equal(snapped.done, true);
    assert.equal(snapped.elapsedSeconds, 0);
    assert.deepEqual(snapped.state, target);
  });
  const immediate = sampleBackgroundMove({ ...move, duration: 0 }, 0);
  assert.equal(immediate.progress, 1);
  assert.equal(immediate.done, true);
  assert.deepEqual(immediate.state, target);
});

test('default rest state is not mutated by helper calls', () => {
  const before = { ...NATIVE_BACKGROUND_REST };
  interpolateBackgroundMove(SAMPLE_MOVE, 0.5);
  sampleBackgroundMove(SAMPLE_MOVE, 250);
  backgroundMoveAtTime(SAMPLE_MOVE, 1);
  assert.deepEqual(NATIVE_BACKGROUND_REST, before);
});
