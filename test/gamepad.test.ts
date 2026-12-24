import { describe, expect, it } from 'vitest';

import {
  GAMEPAD_ACTIONS,
  GAMEPAD_BUTTON_ACTIONS,
  GAMEPAD_DEFAULTS,
  GamepadInput,
  chooseDirectionalCandidate,
  createGamepadInput,
  findStandardGamepad,
  findUsableGamepad,
  readStickDirection,
  usesCompatibilityLayout,
  type GamepadAction,
  type GamepadButtonSnapshot,
  type GamepadSnapshot,
  type NavigationRect,
} from '../src/story/gamepad';

function analogButtons(down: Record<number, boolean> = {}, length = 17) {
  return Array.from({ length }, (_, index): GamepadButtonSnapshot => ({
    pressed: down[index] === true,
    value: down[index] === true ? 1 : 0,
  }));
}

function makePad(
  down: Record<number, boolean> = {},
  options: Partial<GamepadSnapshot> = {},
): GamepadSnapshot {
  return {
    id: 'Xbox Series X Controller (test)',
    index: 0,
    connected: true,
    mapping: 'standard',
    buttons: analogButtons(down),
    axes: [0, 0],
    ...options,
  };
}

function padWithAxes(x: number, y: number, down: Record<number, boolean> = {}) {
  return makePad(down, { axes: [x, y] });
}

function press(index: number) {
  return { [index]: true };
}

describe('gamepad discovery and mapping fallback', () => {
  it('requires a connected pad with buttons and ignores XR/absent entries', () => {
    const standard = makePad();
    expect(findStandardGamepad(undefined)).toBeNull();
    expect(findStandardGamepad(null)).toBeNull();
    expect(findStandardGamepad([])).toBeNull();
    expect(findStandardGamepad([null, undefined])).toBeNull();
    expect(findStandardGamepad([makePad({}, { mapping: 'xr-standard' })])).toBeNull();
    expect(findStandardGamepad([makePad({}, { connected: false })])).toBeNull();
    expect(findStandardGamepad([makePad({}, { buttons: null })])).toBeNull();
    expect(findStandardGamepad([null, makePad({}, { mapping: 'non-standard' }), standard]))
      .toBe(standard);
  });

  it('accepts empty and non-standard mappings as a compatibility fallback', () => {
    const empty = makePad(press(0), { mapping: '' });
    const nonStandard = makePad(press(2), { mapping: 'non-standard', id: 'Generic USB pad' });
    expect(findUsableGamepad([empty])).toBe(empty);
    expect(findUsableGamepad([nonStandard])).toBe(nonStandard);
    expect(usesCompatibilityLayout(empty)).toBe(true);
    expect(usesCompatibilityLayout(nonStandard)).toBe(true);
    expect(usesCompatibilityLayout(makePad())).toBe(false);
    const standard = makePad({}, { id: 'Xbox', index: 1 });
    expect(findUsableGamepad([nonStandard, standard])).toBe(standard);
  });

  it('maps face buttons on generic pads that have fewer than 16 buttons', () => {
    const generic = makePad(press(3), { mapping: '', buttons: analogButtons({ 3: true }, 6) });
    const engine = createGamepadInput();
    expect(engine.update([generic], 0)).toEqual(['auto']);
    expect(engine.update([makePad({}, { mapping: '', buttons: analogButtons({}, 3) })], 16)).toEqual([]);
  });

  it('reads secondary axis pairs on compatibility pads as directions', () => {
    const engine = new GamepadInput({ deadzone: 0.5, releaseDeadzone: 0.25 });
    const hat = makePad({}, { mapping: '', axes: [0, 0, 0, 0, 0, -1] });
    expect(engine.update([hat], 0)).toEqual(['up']);
    expect(engine.update([hat], 399)).toEqual([]);
    expect(engine.update([hat], 400)).toEqual(['up']);
    // Standard-mapped pads ignore axes beyond the left stick.
    const standard = new GamepadInput({ deadzone: 0.5, releaseDeadzone: 0.25 });
    expect(standard.update([makePad({}, { axes: [0, 0, 0, -1] })], 0)).toEqual([]);
  });

  it('ignores XR and disconnected pads even when pressed', () => {
    const engine = createGamepadInput();
    const xr = makePad(press(0), { mapping: 'xr-standard' });
    const disconnected = makePad(press(0), { connected: false });
    expect(engine.update([xr, disconnected], 0)).toEqual([]);
    expect(engine.update([xr, disconnected], 1000)).toEqual([]);
  });

  it('returns nothing when no pad is connected', () => {
    const engine = createGamepadInput();
    expect(engine.update([], 0)).toEqual([]);
    expect(engine.update([null, null], 16)).toEqual([]);
    expect(engine.update(null, 32)).toEqual([]);
    expect(engine.update(undefined, 48)).toEqual([]);
  });
});

describe('button action mapping', () => {
  const expected: [number, GamepadAction][] = [
    [0, 'advance'],
    [1, 'back'],
    [2, 'log'],
    [3, 'auto'],
    [8, 'timeline'],
    [9, 'menu'],
    [12, 'up'],
    [13, 'down'],
    [14, 'left'],
    [15, 'right'],
  ];

  it.each(expected)('maps button %i to %s', (index, action) => {
    const engine = createGamepadInput();
    expect(engine.update([makePad(press(index))], 0)).toEqual([action]);
  });

  it('leaves unmapped shoulders, triggers, stick clicks and Home inert', () => {
    const engine = createGamepadInput();
    const ignored = [4, 5, 6, 7, 10, 11, 16, 17];
    const pad = makePad(Object.fromEntries(ignored.map((index) => [index, true])));
    expect(engine.update([pad], 0)).toEqual([]);
    expect(engine.update([pad], 1000)).toEqual([]);
    expect(engine.update([pad], 5000)).toEqual([]);
    expect(Object.keys(GAMEPAD_BUTTON_ACTIONS).map(Number).sort((a, b) => a - b))
      .toEqual([0, 1, 2, 3, 8, 9, 12, 13, 14, 15]);
  });

  it('maps analog button values at the threshold and ignores sub-threshold values', () => {
    const buttons: GamepadButtonSnapshot[] = [...analogButtons()];
    const half = makePad({}, { buttons });
    buttons[0] = { pressed: false, value: 0.49 };
    const engine = createGamepadInput();
    expect(engine.update([half], 0)).toEqual([]);
    buttons[0] = { pressed: false, value: 0.5 };
    expect(engine.update([half], 16)).toEqual(['advance']);
    buttons[0] = { pressed: true, value: 0 };
    engine.reset();
    expect(engine.update([half], 32)).toEqual(['advance']);
  });

  it('emits simultaneous fresh actions once in canonical order', () => {
    const engine = createGamepadInput();
    const pad = makePad({
      15: true, 13: true, 0: true, 2: true, 3: true, 8: true, 9: true, 1: true,
    });
    expect(engine.update([pad], 0)).toEqual([
      'down', 'right', 'log', 'auto', 'timeline', 'menu', 'back', 'advance',
    ]);
    expect(engine.update([pad], 5000)).toEqual(['down', 'right']);
    expect(GAMEPAD_ACTIONS).toEqual([
      'up', 'down', 'left', 'right', 'log', 'auto', 'timeline', 'menu', 'back', 'advance',
    ]);
  });
});

describe('edge triggering and repeat', () => {
  it('fires advance once for a held A button and only again after release', () => {
    const engine = createGamepadInput();
    const held = makePad(press(0));
    expect(engine.update([held], 0)).toEqual(['advance']);
    for (let t = 16; t <= 10000; t += 16) {
      expect(engine.update([held], t)).toEqual([]);
    }
    expect(engine.update([makePad()], 10016)).toEqual([]);
    expect(engine.update([held], 10032)).toEqual(['advance']);
  });

  it.each([
    [1, 'back'], [2, 'log'], [3, 'auto'], [8, 'timeline'], [9, 'menu'],
  ] as [number, GamepadAction][])('does not repeat held button %i (%s)', (index, action) => {
    const engine = createGamepadInput();
    const held = makePad(press(index));
    expect(engine.update([held], 0)).toEqual([action]);
    expect(engine.update([held], GAMEPAD_DEFAULTS.repeatDelayMs + 1)).toEqual([]);
    expect(engine.update([held], 10000)).toEqual([]);
  });

  it('repeats a held D-pad direction after the delay, then at the interval', () => {
    const engine = new GamepadInput({
      repeatDelayMs: 400, repeatIntervalMs: 130,
    });
    const held = makePad(press(13));
    expect(engine.update([held], 0)).toEqual(['down']);
    expect(engine.update([held], 399)).toEqual([]);
    expect(engine.update([held], 400)).toEqual(['down']);
    expect(engine.update([held], 529)).toEqual([]);
    expect(engine.update([held], 530)).toEqual(['down']);
    expect(engine.update([held], 660)).toEqual(['down']);
    // A late poll produces one repeat, never a burst that catches up.
    expect(engine.update([held], 5000)).toEqual(['down']);
    expect(engine.update([held], 5001)).toEqual([]);
    expect(engine.update([held], 5130)).toEqual(['down']);
    // Release resets the repeat schedule.
    expect(engine.update([makePad()], 5140)).toEqual([]);
    expect(engine.update([held], 5141)).toEqual(['down']);
    expect(engine.update([held], 5241)).toEqual([]);
    expect(engine.update([held], 5541)).toEqual(['down']);
  });

  it('uses repeat overrides and rejects invalid timing values', () => {
    const fast = new GamepadInput({ repeatDelayMs: 100, repeatIntervalMs: 50 });
    const held = makePad(press(12));
    expect(fast.update([held], 0)).toEqual(['up']);
    expect(fast.update([held], 100)).toEqual(['up']);
    expect(fast.update([held], 150)).toEqual(['up']);
    const invalid = new GamepadInput({
      repeatDelayMs: Number.NaN, repeatIntervalMs: Number.POSITIVE_INFINITY,
    });
    expect(invalid.update([held], 0)).toEqual(['up']);
    expect(invalid.update([held], GAMEPAD_DEFAULTS.repeatDelayMs - 1)).toEqual([]);
    expect(invalid.update([held], GAMEPAD_DEFAULTS.repeatDelayMs)).toEqual(['up']);
  });
});

describe('left stick deadzone and hysteresis', () => {
  it('engages only past the deadzone and releases below the hysteresis threshold', () => {
    const engine = new GamepadInput({
      deadzone: 0.55, releaseDeadzone: 0.3, repeatDelayMs: 1000, repeatIntervalMs: 1000,
    });
    expect(engine.update([padWithAxes(0.4, 0)], 0)).toEqual([]);
    expect(engine.update([padWithAxes(-0.54, 0)], 16)).toEqual([]);
    expect(engine.update([padWithAxes(0.55, 0)], 32)).toEqual(['right']);
    // Still the same held direction inside the hysteresis band: no new edge.
    expect(engine.update([padWithAxes(0.4, 0)], 48)).toEqual([]);
    // Below the release threshold the direction is released.
    expect(engine.update([padWithAxes(0.2, 0)], 64)).toEqual([]);
    // 0.4 is outside the deadzone but below engage, so it must not fire again.
    expect(engine.update([padWithAxes(0.4, 0)], 80)).toEqual([]);
    expect(engine.update([padWithAxes(0.6, 0)], 96)).toEqual(['right']);
  });

  it('repeats a held stick direction like the D-pad and stops when centred', () => {
    const engine = new GamepadInput({ deadzone: 0.5, releaseDeadzone: 0.25 });
    const held = padWithAxes(0, -0.9);
    expect(engine.update([held], 0)).toEqual(['up']);
    expect(engine.update([held], 399)).toEqual([]);
    expect(engine.update([held], 400)).toEqual(['up']);
    expect(engine.update([padWithAxes(0, -0.2)], 530)).toEqual([]);
    expect(engine.update([padWithAxes(0, -0.9)], 600)).toEqual(['up']);
  });

  it('picks the dominant axis for diagonals and handles all four directions', () => {
    const axesFor = (action: GamepadAction, x: number, y: number) => {
      const engine = createGamepadInput();
      expect(engine.update([padWithAxes(x, y)], 0)).toEqual([action]);
    };
    axesFor('right', 0.7, 0.7);
    axesFor('left', -0.8, 0.4);
    axesFor('down', 0.4, 0.8);
    axesFor('up', -0.2, -0.9);
    axesFor('up', 0, -0.56);
  });

  it('switches directly between stick directions without releasing to centre', () => {
    const engine = new GamepadInput({ repeatDelayMs: 1000, repeatIntervalMs: 1000 });
    expect(engine.update([padWithAxes(0.9, 0)], 0)).toEqual(['right']);
    expect(engine.update([padWithAxes(0, 0.9)], 16)).toEqual(['down']);
    expect(engine.update([padWithAxes(-0.9, 0)], 32)).toEqual(['left']);
    expect(engine.update([padWithAxes(0, -0.9)], 48)).toEqual(['up']);
  });

  it('rejects non-finite, missing and short axis data without firing', () => {
    const engine = createGamepadInput();
    expect(engine.update([padWithAxes(Number.NaN, 0)], 0)).toEqual([]);
    expect(engine.update([padWithAxes(Number.POSITIVE_INFINITY, 0)], 16)).toEqual([]);
    expect(engine.update([makePad({}, { axes: null })], 32)).toEqual([]);
    expect(engine.update([makePad({}, { axes: [1] })], 48)).toEqual([]);
    expect(readStickDirection([0, 0], null)).toBeNull();
    expect(readStickDirection(null, null)).toBeNull();
    expect(readStickDirection([Number.NaN, Number.NEGATIVE_INFINITY], null)).toBeNull();
    // A previous direction never survives malformed axes.
    expect(readStickDirection([Number.NaN, 0], 'right')).toBeNull();
  });

  it('uses the default deadzone of 0.55 and release of 0.3', () => {
    expect(GAMEPAD_DEFAULTS.deadzone).toBe(0.55);
    expect(GAMEPAD_DEFAULTS.releaseDeadzone).toBe(0.3);
    expect(readStickDirection([0.54, 0], null)).toBeNull();
    expect(readStickDirection([0.56, 0], null)).toBe('right');
    expect(readStickDirection([-0.31, 0], 'left')).toBe('left');
    expect(readStickDirection([-0.29, 0], 'left')).toBeNull();
  });

  it('aggregates D-pad and stick presses into one action without double edges', () => {
    const engine = new GamepadInput({ repeatDelayMs: 1000, repeatIntervalMs: 1000 });
    expect(engine.update([makePad(press(15))], 0)).toEqual(['right']);
    expect(engine.update([padWithAxes(1, 0, press(15))], 16)).toEqual([]);
    expect(engine.update([padWithAxes(1, 0)], 32)).toEqual([]);
    expect(engine.update([padWithAxes(1, 0)], 1032)).toEqual(['right']);
    expect(engine.update([makePad()], 1048)).toEqual([]);
    expect(engine.update([padWithAxes(1, 0)], 1064)).toEqual(['right']);
  });
});

describe('suspension, disconnect and reconnect safety', () => {
  it('does not treat a button held across suspend as a new press', () => {
    const engine = createGamepadInput();
    const held = makePad(press(0));
    expect(engine.update([held], 0)).toEqual(['advance']);
    engine.suspend();
    expect(engine.update([held], 16)).toEqual([]);
    expect(engine.update([held], 1000)).toEqual([]);
    expect(engine.update([makePad()], 1016)).toEqual([]);
    expect(engine.update([held], 1032)).toEqual(['advance']);
  });

  it('inactive updates behave like suspend for held directions and repeats', () => {
    const engine = new GamepadInput({ repeatDelayMs: 100, repeatIntervalMs: 50 });
    const held = makePad(press(13));
    expect(engine.update([held], 0)).toEqual(['down']);
    expect(engine.update([held], 100, false)).toEqual([]);
    expect(engine.update([held], 116)).toEqual([]);
    expect(engine.update([held], 500)).toEqual([]);
    expect(engine.update([makePad()], 516)).toEqual([]);
    expect(engine.update([held], 532)).toEqual(['down']);
    expect(engine.update([held], 632)).toEqual(['down']);
  });

  it('does not repeat or re-fire after a disconnect while the button stays held', () => {
    const engine = new GamepadInput({ repeatDelayMs: 100, repeatIntervalMs: 50 });
    const held = makePad(press(13));
    expect(engine.update([held], 0)).toEqual(['down']);
    expect(engine.update([null], 100)).toEqual([]);
    expect(engine.update([null], 500)).toEqual([]);
    expect(engine.update([held], 532)).toEqual([]);
    expect(engine.update([held], 1032)).toEqual([]);
    expect(engine.update([makePad()], 1048)).toEqual([]);
    expect(engine.update([held], 1064)).toEqual(['down']);
    expect(engine.update([held], 1164)).toEqual(['down']);
  });

  it('releases latches only after observing the physical button up', () => {
    const engine = createGamepadInput();
    const held = makePad(press(8));
    expect(engine.update([held], 0)).toEqual(['timeline']);
    engine.suspend();
    // Reconnect with a different id: no latch for this key, fresh press fires.
    const other = makePad(press(8), { id: 'New pad' });
    expect(engine.update([other], 16)).toEqual(['timeline']);
    engine.suspend();
    // The original pad returns still holding Select: suppressed until released.
    expect(engine.update([held], 32)).toEqual([]);
    expect(engine.update([makePad()], 48)).toEqual([]);
    expect(engine.update([held], 64)).toEqual(['timeline']);
  });

  it('reset forgets every press and latch', () => {
    const engine = createGamepadInput();
    const held = makePad(press(0));
    expect(engine.update([held], 0)).toEqual(['advance']);
    engine.reset();
    expect(engine.update([held], 16)).toEqual(['advance']);
    engine.reset();
    expect(engine.update([], 32)).toEqual([]);
    expect(engine.update([makePad()], 48)).toEqual([]);
    expect(engine.update([held], 64)).toEqual(['advance']);
  });

  it('stays quiet with no pad between active sessions', () => {
    const engine = createGamepadInput();
    const held = makePad(press(0));
    expect(engine.update([], 0)).toEqual([]);
    expect(engine.update([held], 16)).toEqual(['advance']);
    expect(engine.update([], 32)).toEqual([]);
    expect(engine.update([], 48)).toEqual([]);
    expect(engine.update([held], 64)).toEqual([]);
    expect(engine.update([makePad()], 80)).toEqual([]);
    expect(engine.update([held], 96)).toEqual(['advance']);
  });
});

const rect = (left: number, top: number, width: number, height: number): NavigationRect => ({
  left, top, right: left + width, bottom: top + height,
});

describe('spatial focus navigation', () => {
  const grid = [
    { value: 'a', rect: rect(0, 0, 100, 50) },
    { value: 'b', rect: rect(120, 0, 100, 50) },
    { value: 'c', rect: rect(240, 0, 100, 50) },
    { value: 'd', rect: rect(0, 70, 100, 50) },
    { value: 'e', rect: rect(120, 70, 100, 50) },
    { value: 'f', rect: rect(240, 70, 100, 50) },
  ];

  it('moves to the nearest target in each direction', () => {
    expect(chooseDirectionalCandidate(grid[1].rect, grid, 'left')).toBe('a');
    expect(chooseDirectionalCandidate(grid[1].rect, grid, 'right')).toBe('c');
    expect(chooseDirectionalCandidate(grid[1].rect, grid, 'down')).toBe('e');
    expect(chooseDirectionalCandidate(grid[4].rect, grid, 'up')).toBe('b');
  });

  it('stays put at an edge with no candidate in that direction', () => {
    expect(chooseDirectionalCandidate(grid[0].rect, grid, 'left')).toBeUndefined();
    expect(chooseDirectionalCandidate(grid[0].rect, grid, 'up')).toBeUndefined();
    expect(chooseDirectionalCandidate(grid[5].rect, grid, 'right')).toBeUndefined();
    expect(chooseDirectionalCandidate(grid[5].rect, grid, 'down')).toBeUndefined();
  });

  it('prefers aligned targets over diagonal ones', () => {
    const current = rect(0, 0, 100, 50);
    const candidates = [
      { value: 'diagonal', rect: rect(130, 100, 100, 50) },
      { value: 'aligned', rect: rect(140, 0, 100, 50) },
    ];
    expect(chooseDirectionalCandidate(current, candidates, 'right')).toBe('aligned');
    const vertical = [
      { value: 'side', rect: rect(300, 40, 100, 50) },
      { value: 'below', rect: rect(0, 80, 100, 50) },
    ];
    expect(chooseDirectionalCandidate(current, vertical, 'down')).toBe('below');
  });

  it('ignores candidates contained inside the current rectangle', () => {
    const card = rect(0, 0, 300, 120);
    const candidates = [
      { value: 'offline', rect: rect(20, 100, 20, 20) },
      { value: 'mark', rect: rect(60, 100, 20, 20) },
      { value: 'next-card', rect: rect(0, 140, 300, 120) },
    ];
    expect(chooseDirectionalCandidate(card, candidates, 'down')).toBe('next-card');
    expect(chooseDirectionalCandidate(card, candidates, 'right')).toBeUndefined();
  });

  it('keeps DOM order for ties and returns undefined for an empty list', () => {
    const current = rect(0, 0, 100, 50);
    const tied = [
      { value: 'first', rect: rect(120, 30, 100, 50) },
      { value: 'second', rect: rect(120, 30, 100, 50) },
    ];
    expect(chooseDirectionalCandidate(current, tied, 'right')).toBe('first');
    expect(chooseDirectionalCandidate(current, [], 'right')).toBeUndefined();
    // The candidate list may include the current element; it is not a move.
    expect(chooseDirectionalCandidate(current, [{ value: 'self', rect: current }], 'right'))
      .toBeUndefined();
  });
});
