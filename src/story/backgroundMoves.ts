/**
 * Native AVG background movement (`<bg_move>`), decoded from the installed
 * Steam EN build and mapped onto the mirrored EN scripts.
 *
 * Native evidence (all RVAs in GameAssembly.dll):
 * - `AVGController.DecodeLine` RVA 0x1A3D3C0 finds `<bg_move>` in the content
 *   tag segment (after `||` and before the dialogue `:`) and writes an
 *   AVGEffect of type 41 (`BGMovement`). The narrator/sprite prefix parser
 *   does not recognize `<bg_move>`; the sole raw tag placed before `||`
 *   (-68-a-14 raw L135, mirrored L452) is recorded under `ignored` and is
 *   never returned by the scheduling lookups below.
 * - `AVGBackgroundController.BackgroundMovement` RVA 0x1A31AC0 reads
 *   `duration`, then `pivot_x`, `pivot_y`, `scale` (each `GetFloatParam`
 *   returns 0 when absent/unparseable; the optional `tag` names are presets).
 *   Immediate target pivot = `(pivot_x, pivot_y)` and sizeDelta =
 *   `(scale * 2048, scale * 2048)`.
 * - With `duration <= 0` it writes those values to the background
 *   RectTransform immediately and calls `CheckQueueAndPlayContinue(41)`.
 * - With `duration > 0`, `<BackgroundMovementCoroutine>d__45.MoveNext`
 *   (RVA 0x1A4E190) snapshots the current pivot and sizeDelta, then each frame
 *   writes `Vector2.Lerp(start, target, Clamp01((Time.time - start) / duration))`
 *   for pivot and sizeDelta. The values are native seconds (scaled time).
 *
 * The background RectTransform (`backGroundController`, RT 156119) is a child
 * of the 2048×1152 NewAVG stage, anchored at the stage centre with
 * anchoredPosition (0, 0). Its rest state is pivot (0.5, 0.5) and sizeDelta
 * (2048, 2048). Because the pivot itself moves, the top-left corner is
 * `stageCentre - pivot * sizeDelta`; interpolating corners linearly would be
 * wrong (pivot × size is bilinear in time).
 */
import moveData from '../data/background-moves.json';
import { NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH } from './spriteGeometry';

/** Native constant multiplied by the scripted `scale` for target sizeDelta. */
export const BACKGROUND_MOVE_REFERENCE_SIZE = 2048;
/** Native seconds are scaled time; the reader's animation speed is a percentage. */
export const BACKGROUND_MOVE_NATIVE_SPEED = 100;

export type BackgroundMoveScope = 'content' | 'narrator';

export interface BackgroundMove {
  /** 1-based ordinal of the `<bg_move>` tag within the raw script. */
  occurrence: number;
  /** 1-based physical line in the mirrored `public/stories/<story>.txt`. */
  line: number;
  /** 1-based physical line in the raw avgtxt script. */
  rawLine: number;
  /** Active mirrored background URL when that line is reached. */
  background: string;
  pivotX: number;
  pivotY: number;
  scale: number;
  /** Native seconds; 0 applies the target immediately. */
  duration: number;
  /** Where the raw tag sits: dialogue content or sprite narrator prefix. */
  scope: BackgroundMoveScope;
  /** Exact authored tag, for provenance checks. */
  rawTag: string;
}

interface BackgroundMovesFile {
  schemaVersion: number;
  counts: {
    stories: number;
    occurrences: number;
    appliedOccurrences: number;
    ignoredOccurrences: number;
    rootScripts: number;
    nestedScripts: number;
  };
  stories: Record<string, BackgroundMove[]>;
  ignored: IgnoredBackgroundMove[];
}

const moveFile = moveData as unknown as BackgroundMovesFile;
type BackgroundMoveMap = Readonly<Record<string, readonly BackgroundMove[]>>;

export interface IgnoredBackgroundMove extends BackgroundMove {
  story: string;
  reason: string;
}

/**
 * Native-applied background moves, keyed by story key (no `.txt` suffix).
 * Raw occurrences whose tag sits in a sprite narrator prefix are excluded.
 */
export const BACKGROUND_MOVES: BackgroundMoveMap = moveFile.stories;

export const BACKGROUND_MOVE_STORY_COUNT = moveFile.counts.stories;
/** Raw `<bg_move>` tag count, including the one inert narrator-prefix tag. */
export const BACKGROUND_MOVE_OCCURRENCE_COUNT = moveFile.counts.occurrences;
/** Moves natively scheduled as AVGEffect type 41. */
export const BACKGROUND_MOVE_APPLIED_COUNT = moveFile.counts.appliedOccurrences;
export const BACKGROUND_MOVE_IGNORED_COUNT = moveFile.counts.ignoredOccurrences;
/** Raw occurrences present in scripts but ignored by the native parser. */
export const IGNORED_BACKGROUND_MOVES: readonly IgnoredBackgroundMove[] = moveFile.ignored;

/** RectTransform pivot and square sizeDelta; rest is (0.5, 0.5) and 2048. */
export interface BackgroundRectFrame {
  pivotX: number;
  pivotY: number;
  /** Both sizeDelta.x and sizeDelta.y; always equal for `<bg_move>`. */
  sizeDelta: number;
}

export const NATIVE_BACKGROUND_REST: Readonly<BackgroundRectFrame> = Object.freeze({
  pivotX: 0.5,
  pivotY: 0.5,
  sizeDelta: BACKGROUND_MOVE_REFERENCE_SIZE,
});

export interface BackgroundRectState extends BackgroundRectFrame {
  width: number;
  height: number;
  /** CSS top-left coordinates on the native 2048×1152 stage. */
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Effective square scale, `sizeDelta / 2048`. */
  scale: number;
}

export interface BackgroundMoveSample {
  /** Interpolated background RectTransform state. */
  state: BackgroundRectState;
  /** Clamped normalized progress, 0 at the start state and 1 at the target. */
  progress: number;
  /** Native-time elapsed, clamped to `duration` (0 for immediate moves). */
  elapsedSeconds: number;
  /** True once the target has been reached (always true when immediate). */
  done: boolean;
}

export interface BackgroundMoveMotionOptions {
  /**
   * Whether background movement is enabled. Defaults to true; false is the
   * motion-off path and snaps straight to the target, matching native
   * duration <= 0 behavior. Reduced motion and animationSpeed <= 0 also snap.
   */
  enabled?: boolean;
  /** Disable presentation motion for reduced-motion preferences. */
  reduceMotion?: boolean;
  /** Reader animation speed percentage; 100 is native timing, 200 is 2× faster. */
  animationSpeed?: number;
}

export interface BackgroundMovePlaybackOptions extends BackgroundMoveMotionOptions {
  /** Current controller state before this move; defaults to the native rest. */
  from?: BackgroundRectFrame;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function interpolate(start: number, end: number, progress: number): number {
  return start + (end - start) * progress;
}

/**
 * Build the stage-space rectangle for a pivot and square sizeDelta.
 * The RectTransform anchor/pivot point stays at stage centre (1024, 576);
 * a larger pivotX pushes the rectangle left, and a larger pivotY pushes it
 * down in CSS coordinates (up in Unity coordinates).
 */
export function createBackgroundRectState(frame: BackgroundRectFrame): BackgroundRectState {
  const { pivotX, pivotY, sizeDelta } = frame;
  const width = sizeDelta;
  const height = sizeDelta;
  const left = NATIVE_STAGE_WIDTH / 2 - pivotX * width;
  const top = NATIVE_STAGE_HEIGHT / 2 - pivotY * height;
  return {
    pivotX,
    pivotY,
    sizeDelta,
    width,
    height,
    left,
    top,
    right: left + width,
    bottom: top + height,
    scale: sizeDelta / BACKGROUND_MOVE_REFERENCE_SIZE,
  };
}

/** Final native RectTransform state for a move (duration does not affect it). */
export function backgroundMoveTarget(
  move: Pick<BackgroundMove, 'pivotX' | 'pivotY' | 'scale'>,
): BackgroundRectState {
  return createBackgroundRectState({
    pivotX: move.pivotX,
    pivotY: move.pivotY,
    sizeDelta: move.scale * BACKGROUND_MOVE_REFERENCE_SIZE,
  });
}

/**
 * Pure interpolation at normalized progress 0..1. `duration <= 0` is native
 * immediate application and always returns the target. For animated moves,
 * `from` defaults to the native rest state; pass the current controller state
 * for a move that follows another move or starts mid-flight.
 */
export function interpolateBackgroundMove(
  move: Pick<BackgroundMove, 'pivotX' | 'pivotY' | 'scale' | 'duration'>,
  progress: number,
  from: BackgroundRectFrame = NATIVE_BACKGROUND_REST,
): BackgroundRectState {
  if (!(move.duration > 0)) {
    return backgroundMoveTarget(move);
  }
  const t = clamp01(progress);
  const targetSize = move.scale * BACKGROUND_MOVE_REFERENCE_SIZE;
  return createBackgroundRectState({
    pivotX: interpolate(from.pivotX, move.pivotX, t),
    pivotY: interpolate(from.pivotY, move.pivotY, t),
    sizeDelta: interpolate(from.sizeDelta, targetSize, t),
  });
}

/**
 * Sample at native elapsed seconds (Time.time - startTime). Progress is
 * linear and clamped; after duration the target is held. Immediate
 * (`duration <= 0`) moves report progress 1 and done at any elapsed time.
 */
export function backgroundMoveAtTime(
  move: Pick<BackgroundMove, 'pivotX' | 'pivotY' | 'scale' | 'duration'>,
  elapsedSeconds: number,
  from: BackgroundRectFrame = NATIVE_BACKGROUND_REST,
): BackgroundMoveSample {
  const { duration } = move;
  if (!(duration > 0)) {
    return {
      state: backgroundMoveTarget(move),
      progress: 1,
      elapsedSeconds: 0,
      done: true,
    };
  }
  const elapsed = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  const progress = clamp01(elapsed / duration);
  return {
    state: interpolateBackgroundMove(move, progress, from),
    progress,
    elapsedSeconds: Math.min(elapsed, duration),
    done: elapsed >= duration,
  };
}

/**
 * Wall-clock duration in milliseconds. Omitted options mean enabled at native
 * speed. Reduced motion, `enabled: false`, `animationSpeed <= 0`, and authored
 * immediate moves all return 0 so callers snap to the target.
 */
export function backgroundMoveDurationMs(
  move: Pick<BackgroundMove, 'duration'>,
  options: BackgroundMoveMotionOptions = {},
): number {
  if (options.enabled === false || options.reduceMotion === true) {
    return 0;
  }
  const speed = options.animationSpeed ?? BACKGROUND_MOVE_NATIVE_SPEED;
  if (!(speed > 0) || !(move.duration > 0)) {
    return 0;
  }
  return move.duration * 1000 * (100 / speed);
}

/**
 * Sample a move at wall-clock elapsed milliseconds for a rAF/WAAPI driver.
 * `elapsedMs` is measured from the line becoming active; scaling by
 * animationSpeed shortens/lengthens that wall duration without changing the
 * native-state math. When duration is 0 (immediate, reduced motion, disabled,
 * or zero speed) this returns the target state, progress 1, done true.
 */
export function sampleBackgroundMove(
  move: Pick<BackgroundMove, 'pivotX' | 'pivotY' | 'scale' | 'duration'>,
  elapsedMs: number,
  options: BackgroundMovePlaybackOptions = {},
): BackgroundMoveSample {
  const from = options.from ?? NATIVE_BACKGROUND_REST;
  const wallDurationMs = backgroundMoveDurationMs(move, options);
  if (!(wallDurationMs > 0)) {
    return {
      state: backgroundMoveTarget(move),
      progress: 1,
      elapsedSeconds: 0,
      done: true,
    };
  }
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const progress = clamp01(elapsed / wallDurationMs);
  return {
    state: interpolateBackgroundMove(move, progress, from),
    progress,
    elapsedSeconds: Math.min(move.duration, (elapsed / wallDurationMs) * move.duration),
    done: elapsed >= wallDurationMs,
  };
}

/** Normalize story keys from props/paths to the data file's key format. */
export function normalizeBackgroundStoryKey(storyKey: string): string {
  let key = storyKey.trim().replace(/\\/g, '/');
  key = key.replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  while (key.startsWith('public/stories/') || key.startsWith('stories/')) {
    key = key.slice(key.indexOf('/') + 1);
  }
  if (key.toLowerCase().endsWith('.txt')) {
    key = key.slice(0, -4);
  }
  return key;
}

/** Scripted moves for a story in occurrence order; [] when none are recorded. */
export function getBackgroundMoves(storyKey: string): readonly BackgroundMove[] {
  return BACKGROUND_MOVES[normalizeBackgroundStoryKey(storyKey)] ?? [];
}

/** Moves that fire on a mirrored physical line (normally zero or one). */
export function getBackgroundMovesAtLine(
  storyKey: string,
  line: number,
): readonly BackgroundMove[] {
  return getBackgroundMoves(storyKey).filter((move) => move.line === line);
}

/** One move by 1-based occurrence ordinal within its story. */
export function getBackgroundMove(
  storyKey: string,
  occurrence: number,
): BackgroundMove | undefined {
  return getBackgroundMoves(storyKey).find((move) => move.occurrence === occurrence);
}

/**
 * Re-attach native `<bg_move>` occurrences to mirrored script lines as a
 * reader-only `:bg_move[occurrence]` tag. The source physical line numbers
 * are preserved one-for-one, so the Brocatel compiler carries the tag onto
 * the emitted TextLine without changing story structure.
 */
export function injectBackgroundMoveTags(markdown: string, storyKey: string): string {
  const moves = getBackgroundMoves(storyKey);
  if (moves.length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  moves.forEach((move) => {
    const index = move.line - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const sourceLine = lines[index];
    lines[index] = sourceLine.includes(':bg_move[')
      ? sourceLine
      : `:bg_move[${move.occurrence}] ${sourceLine}`;
  });
  return lines.join('\n');
}
