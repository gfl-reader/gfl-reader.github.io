/**
 * Pure Web Gamepad API input engine.
 *
 * Only standard-mapping controllers are read. The engine turns physical
 * buttons and the left stick into semantic reader actions with edge triggers,
 * a deadzone + release hysteresis for the stick, and repeat for directions
 * only. It has no DOM or navigator dependency, so it can be driven by the
 * requestAnimationFrame loop in GamepadControls.vue and by deterministic
 * tests.
 */

export type GamepadAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'log'
  | 'auto'
  | 'timeline'
  | 'menu'
  | 'back'
  | 'advance';

export type GamepadDirection = 'up' | 'down' | 'left' | 'right';

export interface GamepadButtonSnapshot {
  pressed?: boolean;
  value?: number;
}

export interface GamepadSnapshot {
  id?: string;
  index?: number;
  connected?: boolean;
  mapping?: string;
  buttons?: ArrayLike<GamepadButtonSnapshot | null | undefined> | null;
  axes?: ArrayLike<number> | null;
}

/**
 * Standard-mapping assignments (Xbox names; PlayStation equivalents in
 * parentheses). Unlisted buttons, triggers and sticks are intentionally inert:
 * shoulders/triggers must never skip chapters or change history position.
 */
type ButtonActionMap = Readonly<Partial<Record<number, GamepadAction>>>;
export const GAMEPAD_BUTTON_ACTIONS: ButtonActionMap = Object.freeze({
  0: 'advance', // A / Cross
  1: 'back', // B / Circle
  2: 'log', // X / Square
  3: 'auto', // Y / Triangle
  8: 'timeline', // Back / Select / Share / View
  9: 'menu', // Start / Menu / Options
  12: 'up', // D-pad up
  13: 'down', // D-pad down
  14: 'left', // D-pad left
  15: 'right', // D-pad right
});

/** Processing order when several fresh actions arrive in the same frame. */
export const GAMEPAD_ACTIONS: readonly GamepadAction[] = Object.freeze([
  'up', 'down', 'left', 'right', 'log', 'auto', 'timeline', 'menu', 'back', 'advance',
]);

export const GAMEPAD_DEFAULTS = Object.freeze({
  /** Left-stick magnitude needed to engage a direction. */
  deadzone: 0.55,
  /** An engaged direction persists until its axis falls below this value. */
  releaseDeadzone: 0.3,
  /** Delay before a held direction starts repeating. */
  repeatDelayMs: 400,
  /** Interval between repeated direction actions while held. */
  repeatIntervalMs: 130,
  /** Pressed/value threshold for digital buttons. */
  buttonThreshold: 0.5,
});

export interface GamepadEngineOptions {
  deadzone?: number;
  releaseDeadzone?: number;
  repeatDelayMs?: number;
  repeatIntervalMs?: number;
}

type RawSource = string;

const BUTTON_VALUE_THRESHOLD = GAMEPAD_DEFAULTS.buttonThreshold;
const ACTION_ORDER = GAMEPAD_ACTIONS;
const DIRECTIONAL = new Set<GamepadAction>(['up', 'down', 'left', 'right']);

/** Ordered bindings actually read from each pad, for deterministic polling. */
const BUTTON_BINDINGS = Object.entries(GAMEPAD_BUTTON_ACTIONS)
  .map(([key, action]) => ({
    index: Number(key),
    action: action as GamepadAction,
    source: `button:${key}` as RawSource,
  }))
  .sort((a, b) => a.index - b.index);

const ACTION_SOURCES: Record<GamepadAction, RawSource[]> = {
  up: ['button:12', 'stick:up'],
  down: ['button:13', 'stick:down'],
  left: ['button:14', 'stick:left'],
  right: ['button:15', 'stick:right'],
  log: ['button:2'],
  auto: ['button:3'],
  timeline: ['button:8'],
  menu: ['button:9'],
  back: ['button:1'],
  advance: ['button:0'],
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function padKey(pad: GamepadSnapshot): string {
  return `${pad.index ?? 0}:${pad.id ?? ''}`;
}

function buttonDown(button: GamepadButtonSnapshot | null | undefined): boolean {
  if (!button) {
    return false;
  }
  if (button.pressed === true) {
    return true;
  }
  return typeof button.value === 'number'
    && Number.isFinite(button.value)
    && button.value >= BUTTON_VALUE_THRESHOLD;
}

/**
 * A pad is usable when it is connected and reports buttons. Pads that
 * advertise the W3C "standard" mapping are always preferred; generic pads
 * whose browser mapping is "" or "non-standard" still use the same layout as
 * a compatibility fallback (face buttons + left stick + optional D-pad).
 */
export function hasUsableGamepadLayout(pad: GamepadSnapshot | null | undefined): boolean {
  if (!pad || pad.connected === false || !pad.buttons) {
    return false;
  }
  if (pad.mapping === 'xr-standard') {
    return false;
  }
  return pad.mapping === 'standard' || pad.buttons.length >= 4;
}

/** True when a pad is being read through the compatibility layout fallback. */
export function usesCompatibilityLayout(pad: GamepadSnapshot | null | undefined): boolean {
  return !!pad && pad.mapping !== 'standard';
}

/**
 * Returns the best connected pad: the first standard-mapping pad, otherwise
 * the first generic pad with a usable button layout. Holes, disconnected and
 * stale entries are skipped. Chrome/Edge only expose a pad after the first
 * button press, so an empty result is normal until the player interacts.
 */
export function findUsableGamepad(
  pads: ArrayLike<GamepadSnapshot | null | undefined> | null | undefined,
): GamepadSnapshot | null {
  let fallback: GamepadSnapshot | null = null;
  if (!pads) {
    return null;
  }
  for (let i = 0; i < pads.length; i += 1) {
    const pad = pads[i];
    if (hasUsableGamepadLayout(pad) && pad?.mapping === 'standard') {
      return pad;
    }
    if (fallback === null && hasUsableGamepadLayout(pad)) {
      fallback = pad ?? null;
    }
  }
  return fallback;
}

/** Backwards-compatible alias; now includes the generic compatibility layout. */
export function findStandardGamepad(
  pads: ArrayLike<GamepadSnapshot | null | undefined> | null | undefined,
): GamepadSnapshot | null {
  return findUsableGamepad(pads);
}

/**
 * Left stick direction with radial deadzone and release hysteresis.
 * The dominant axis wins so a diagonal push produces one deterministic
 * direction instead of two simultaneous focus moves.
 */
export function readStickDirection(
  axes: ArrayLike<number> | null | undefined,
  previous: GamepadDirection | null,
  deadzone: number = GAMEPAD_DEFAULTS.deadzone,
  releaseDeadzone: number = GAMEPAD_DEFAULTS.releaseDeadzone,
): GamepadDirection | null {
  if (!axes || axes.length < 2) {
    return null;
  }
  const x = finiteOr(axes[0], 0);
  const y = finiteOr(axes[1], 0);
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  if (Math.max(absX, absY) < Math.min(deadzone, releaseDeadzone)) {
    return null;
  }
  const horizontal = absX >= absY;
  const magnitude = horizontal ? absX : absY;
  let candidate: GamepadDirection;
  if (horizontal) {
    candidate = x >= 0 ? 'right' : 'left';
  } else {
    candidate = y >= 0 ? 'down' : 'up';
  }
  if (previous !== null) {
    const sameAxis = horizontal === (previous === 'left' || previous === 'right');
    if (sameAxis && candidate === previous && magnitude >= releaseDeadzone) {
      return previous;
    }
  }
  return magnitude >= deadzone ? candidate : null;
}

/**
 * Picks the nearest sensible focus target in a direction from rectangle
 * centers. Candidates contained inside the current rectangle are ignored so
 * decorative/overlapping controls never steal focus. Ties keep DOM order.
 */
export interface NavigationRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface NavigationCandidate<T> {
  value: T;
  rect: NavigationRect;
}

export function chooseDirectionalCandidate<T>(
  current: NavigationRect,
  candidates: readonly NavigationCandidate<T>[],
  direction: GamepadDirection,
): T | undefined {
  const currentX = (current.left + current.right) / 2;
  const currentY = (current.top + current.bottom) / 2;
  const horizontal = direction === 'left' || direction === 'right';
  let best: T | undefined;
  let bestScore = Number.POSITIVE_INFINITY;
  candidates.forEach(({ value, rect }) => {
    const inside = rect.left >= current.left - 1 && rect.right <= current.right + 1
      && rect.top >= current.top - 1 && rect.bottom <= current.bottom + 1;
    if (inside) {
      return;
    }
    const centerX = (rect.left + rect.right) / 2;
    const centerY = (rect.top + rect.bottom) / 2;
    const dx = centerX - currentX;
    const dy = centerY - currentY;
    let primary: number;
    if (direction === 'right') primary = dx;
    else if (direction === 'left') primary = -dx;
    else if (direction === 'down') primary = dy;
    else primary = -dy;
    if (!(primary > 2)) {
      return;
    }
    const cross = horizontal ? Math.abs(dy) : Math.abs(dx);
    const overlap = horizontal
      ? Math.min(rect.bottom, current.bottom) - Math.max(rect.top, current.top)
      : Math.min(rect.right, current.right) - Math.max(rect.left, current.left);
    const score = primary + cross * (overlap > 0 ? 0.5 : 2);
    if (score < bestScore) {
      bestScore = score;
      best = value;
    }
  });
  return best;
}

interface ActionState {
  /** Timestamp of the next repeat for this held direction. */
  nextRepeatAt: number;
}

export class GamepadInput {
  private readonly deadzone: number;

  private readonly releaseDeadzone: number;

  private readonly repeatDelayMs: number;

  private readonly repeatIntervalMs: number;

  private states = new Map<GamepadAction, ActionState>();

  private activePadKey: string | null = null;

  private rawHeld = new Set<RawSource>();

  private stickDirections: Array<GamepadDirection | null> = [];

  /**
   * Sources that were still held when polling paused or a pad went away.
   * They stay suppressed until a release is observed, so resuming, refocusing
   * or reconnecting can never re-fire (or repeat) a button the player never
   * pressed again.
   */
  private latched = new Map<string, Set<RawSource>>();

  constructor(options: GamepadEngineOptions = {}) {
    const deadzone = clamp(
      finiteOr(options.deadzone, GAMEPAD_DEFAULTS.deadzone),
      0.05,
      1,
    );
    this.deadzone = deadzone;
    this.releaseDeadzone = clamp(
      finiteOr(options.releaseDeadzone, Math.min(GAMEPAD_DEFAULTS.releaseDeadzone, deadzone)),
      0,
      deadzone,
    );
    this.repeatDelayMs = Math.max(
      0,
      finiteOr(options.repeatDelayMs, GAMEPAD_DEFAULTS.repeatDelayMs),
    );
    this.repeatIntervalMs = Math.max(
      0,
      finiteOr(options.repeatIntervalMs, GAMEPAD_DEFAULTS.repeatIntervalMs),
    );
  }

  private latchActivePad() {
    if (this.activePadKey !== null && this.rawHeld.size > 0) {
      let held = this.latched.get(this.activePadKey);
      if (!held) {
        held = new Set<RawSource>();
        this.latched.set(this.activePadKey, held);
      }
      this.rawHeld.forEach((source) => held?.add(source));
    }
    this.rawHeld = new Set<RawSource>();
    this.states.clear();
    this.stickDirections = [];
  }

  /**
   * Pauses input while keeping the currently held controls latched. Call when
   * the document becomes hidden/blurred or the setting is disabled. The next
   * active update observes releases and only then accepts fresh presses.
   */
  suspend() {
    this.latchActivePad();
    this.activePadKey = null;
  }

  /** Drops every remembered press, repeat and latch (unmount/test reset). */
  reset() {
    this.latchActivePad();
    this.activePadKey = null;
    this.latched.clear();
  }

  /** True while one of the action's physical sources is held (not latched). */
  isActionHeld(action: GamepadAction): boolean {
    return ACTION_SOURCES[action].some((source) => this.rawHeld.has(source));
  }

  /**
   * Advances the engine by one poll. `now` must be monotonic milliseconds
   * (performance.now()). `active=false` behaves like suspend(). Returns the
   * semantic actions triggered during this poll, at most one per action.
   */
  update(
    pads: ArrayLike<GamepadSnapshot | null | undefined> | null | undefined,
    now: number,
    active = true,
  ): GamepadAction[] {
    const actions: GamepadAction[] = [];
    if (!active) {
      this.suspend();
      return actions;
    }
    const time = finiteOr(now, 0);
    const pad = findUsableGamepad(pads);
    if (!pad) {
      this.latchActivePad();
      this.activePadKey = null;
      return actions;
    }
    const key = padKey(pad);
    if (this.activePadKey !== null && this.activePadKey !== key) {
      this.latchActivePad();
    }
    this.activePadKey = key;

    const physical = new Set<RawSource>();
    BUTTON_BINDINGS.forEach(({ index, source }) => {
      if (buttonDown(pad.buttons?.[index])) {
        physical.add(source);
      }
    });
    // Standard pads contribute their left stick. Generic pads in the
    // compatibility layout may report a hat/D-pad or secondary stick on later
    // axis pairs, so read up to four pairs there; all feed the same actions.
    const { axes } = pad;
    const pairCount = axes && axes.length >= 2 ? Math.floor(axes.length / 2) : 0;
    const usablePairs = usesCompatibilityLayout(pad)
      ? Math.min(pairCount, 4) : Math.min(pairCount, 1);
    for (let pair = 0; pair < usablePairs; pair += 1) {
      const pairAxes = [axes?.[pair * 2] ?? 0, axes?.[pair * 2 + 1] ?? 0];
      const direction = readStickDirection(
        pairAxes,
        this.stickDirections[pair] ?? null,
        this.deadzone,
        this.releaseDeadzone,
      );
      this.stickDirections[pair] = direction;
      if (direction !== null) {
        physical.add(`stick:${direction}`);
      }
    }
    if (this.stickDirections.length > usablePairs) {
      this.stickDirections.length = usablePairs;
    }

    const latched = this.latched.get(key);
    if (latched) {
      [...latched].forEach((source) => {
        if (!physical.has(source)) {
          latched.delete(source);
        }
      });
      if (latched.size === 0) {
        this.latched.delete(key);
      }
    }
    const held = new Set<RawSource>();
    physical.forEach((source) => {
      if (!latched?.has(source)) {
        held.add(source);
      }
    });
    this.rawHeld = held;

    ACTION_ORDER.forEach((action) => {
      const down = ACTION_SOURCES[action].some((source) => held.has(source));
      const state = this.states.get(action);
      if (!down) {
        this.states.delete(action);
        return;
      }
      if (!state) {
        actions.push(action);
        this.states.set(action, { nextRepeatAt: time + this.repeatDelayMs });
        return;
      }
      if (DIRECTIONAL.has(action) && time >= state.nextRepeatAt) {
        actions.push(action);
        state.nextRepeatAt = time + this.repeatIntervalMs;
      }
    });
    return actions;
  }
}

/** Creates an engine with optional deterministic timing/deadzone overrides. */
export function createGamepadInput(options?: GamepadEngineOptions): GamepadInput {
  return new GamepadInput(options);
}
