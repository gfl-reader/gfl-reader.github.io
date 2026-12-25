/**
 * Hold-to-advance input helper for the reader.
 *
 * A physical key press still fires the normal single Space/Enter advance. While
 * the key stays held, this loop repeats at a controlled cadence so slow
 * transitions can be skipped and dialogue can be stepped without relying on
 * the operating system's irregular key-repeat rate.
 *
 * Pure DOM-free state machine: callers inject the timer functions (or rely on
 * the global timer functions) and forward their own tick callback. Returning
 * false from `onTick` stops the loop (used for modal log/credits/video).
 */

/** Hold longer than half a second before fast-reading begins. */
export const ADVANCE_HOLD_INITIAL_DELAY_MS = 550;
/** Repeat interval between hold-to-advance ticks (one turn per tick). */
export const ADVANCE_HOLD_INTERVAL_MS = 70;

/** DOM events GamepadControls uses to share this loop for a held A button. */
export const ADVANCE_HOLD_START_EVENT = 'reader-advance-hold-start';
export const ADVANCE_HOLD_END_EVENT = 'reader-advance-hold-end';

export interface AdvanceKeyLike {
  key?: string;
  code?: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
}

/** True for Space/Enter keys regardless of modifiers (keyup release path). */
export function isAdvanceKey(event: AdvanceKeyLike): boolean {
  return event.key === ' ' || event.key === 'Enter'
    || event.code === 'Space' || event.code === 'NumpadEnter';
}

/**
 * True for a fresh, unmodified Space/Enter keydown. OS auto-repeat keydowns
 * (`repeat === true`) are not a new edge: the hold loop owns the cadence.
 */
export function isAdvanceHoldKeyDown(event: AdvanceKeyLike): boolean {
  return isAdvanceKey(event)
    && event.repeat !== true
    && !event.altKey
    && !event.ctrlKey
    && !event.metaKey
    && !event.shiftKey;
}

/**
 * The advance keys only belong to the story when the document body owns focus
 * and the event did not originate inside an editor/form control. This keeps
 * Space/Enter working in the menu drawer, inputs and overlays.
 */
export function isStoryAdvanceContext(
  targetTag: string | undefined | null,
  activeTag: string | undefined | null,
  targetEditable = false,
): boolean {
  const target = (targetTag ?? '').toUpperCase();
  const active = (activeTag ?? '').toUpperCase();
  const editableTarget = targetEditable
    || target === 'INPUT' || target === 'TEXTAREA' || target === 'SELECT';
  return !editableTarget && active === 'BODY';
}

export interface AdvanceHoldLoopOptions {
  /** Called for every repeat tick; return false to stop the loop. */
  onTick: () => boolean | void;
  /** Called once whenever the hold ends (release, stop or modal stop tick). */
  onStop?: () => void;
  initialDelayMs?: number;
  intervalMs?: number;
  setTimeout?: (callback: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}

export class AdvanceHoldLoop {
  private timer: unknown;

  private running = false;

  private source: string | null = null;

  private readonly onTick: () => boolean | void;

  private readonly onStop: (() => void) | undefined;

  private readonly initialDelayMs: number;

  private readonly intervalMs: number;

  private readonly scheduleTimer: (callback: () => void, ms: number) => unknown;

  private readonly cancelTimer: (handle: unknown) => void;

  constructor(options: AdvanceHoldLoopOptions) {
    this.onTick = options.onTick;
    this.onStop = options.onStop;
    this.initialDelayMs = Math.max(0, options.initialDelayMs ?? ADVANCE_HOLD_INITIAL_DELAY_MS);
    this.intervalMs = Math.max(0, options.intervalMs ?? ADVANCE_HOLD_INTERVAL_MS);
    this.scheduleTimer = options.setTimeout
      ?? ((callback, ms) => setTimeout(callback, ms));
    this.cancelTimer = options.clearTimeout
      ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    this.timer = undefined;
  }

  get active(): boolean {
    return this.running;
  }

  /** Active input source ('keyboard', 'gamepad'), if any. */
  get heldBy(): string | null {
    return this.source;
  }

  /** Start holding from `source`; returns false when a hold is already running. */
  start(source: string): boolean {
    if (this.running) {
      return false;
    }
    this.running = true;
    this.source = source;
    this.schedule(this.initialDelayMs);
    return true;
  }

  /**
   * Release `source` (or any source when omitted). A release from a different
   * source never stops the active hold.
   */
  release(source?: string): boolean {
    if (!this.running) {
      return false;
    }
    if (source !== undefined && this.source !== null && source !== this.source) {
      return false;
    }
    this.stop();
    return true;
  }

  /** Force release regardless of the active source. */
  stop(): void {
    if (!this.running && this.timer === undefined) {
      return;
    }
    if (this.timer !== undefined) {
      this.cancelTimer(this.timer);
      this.timer = undefined;
    }
    const wasRunning = this.running;
    this.running = false;
    this.source = null;
    if (wasRunning) {
      this.onStop?.();
    }
  }

  private schedule(delay: number): void {
    this.timer = this.scheduleTimer(() => {
      this.timer = undefined;
      if (!this.running) {
        return;
      }
      const keepGoing = this.onTick();
      if (keepGoing === false || !this.running) {
        const wasRunning = this.running;
        this.running = false;
        this.source = null;
        if (wasRunning) {
          this.onStop?.();
        }
        return;
      }
      this.schedule(this.intervalMs);
    }, delay);
  }
}
