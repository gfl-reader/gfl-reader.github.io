/**
 * Native DialogueBoxIn (clip 2822) / DialogueBoxDisappear (clip 2821),
 * evaluated from the shipped 30 fps cubic keys.
 *
 * Native sizes are UI units on the 2048×1152 design canvas: the background is
 * 329 tall at rest and 95 tall when collapsed, its centre drops 11 units, and
 * the Word CanvasGroup has its own alpha curve. The measured 1264×711 frame
 * maps the 329-unit box to 187 reference pixels; every exported `down` value
 * uses that same scale, while `scaleY` is the native height ratio so it works
 * at any responsive reader size without assuming the reference viewport.
 */
import { clamp01 } from './storyMath';

export const DIALOG_NATIVE_HEIGHT = 329;
export const DIALOG_COLLAPSED_NATIVE_HEIGHT = 95;
export const DIALOG_NATIVE_COLLAPSE = DIALOG_COLLAPSED_NATIVE_HEIGHT - DIALOG_NATIVE_HEIGHT;
export const DIALOG_NATIVE_CENTER_DROP = 11;
/** Rest height of the dialogue panel at the measured 1264×711 reference. */
export const DIALOG_FULL_HEIGHT = 187;
export const DIALOG_COLLAPSED_HEIGHT = DIALOG_FULL_HEIGHT
  * (DIALOG_COLLAPSED_NATIVE_HEIGHT / DIALOG_NATIVE_HEIGHT);
export const DIALOG_SCALE_RATIO = DIALOG_COLLAPSED_NATIVE_HEIGHT / DIALOG_NATIVE_HEIGHT;
export const DIALOG_TRANSITION_SECONDS = 1 / 3;
/** Reveal curves finish at 0.266667s and hold to the end of the 0.333333s clip. */
export const DIALOG_REVEAL_SECONDS = 4 / 15;
/** Hide holds the box for 5 frames, then collapses over 6 frames. */
export const DIALOG_HIDE_HOLD_SECONDS = 1 / 6;
/** Word alpha starts rising 0.233333s into the reveal. */
export const DIALOG_WORD_IN_START = 7 / 30;
/** Native 30 FPS tables are exactly reproduced by sampling at this multiple. */
export const DIALOG_KEYFRAME_RATE = 120;

export interface DialogFrame {
  /** Clamped time within the 0.333333s native clip. */
  time: number;
  /** DialogueBoxBackground Image.color.a. */
  boxAlpha: number;
  /** Downward displacement of the box centre, in reference pixels (rest 187px). */
  down: number;
  /** Current height divided by the native 329-unit rest height. */
  scaleY: number;
  /** Name + dialogue Word CanvasGroup opacity. */
  wordAlpha: number;
}

function clampTime(time: number): number {
  return Math.min(DIALOG_TRANSITION_SECONDS, Math.max(0, time));
}

/** Reference pixels per native design unit for vertical box displacement. */
const REFERENCE_PER_NATIVE = DIALOG_FULL_HEIGHT / DIALOG_NATIVE_HEIGHT;
const REST_FRAME: DialogFrame = {
  time: 0, boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 1,
};

export function dialogRevealAt(time: number): DialogFrame {
  const displayTime = clampTime(time);
  if (displayTime >= DIALOG_REVEAL_SECONDS) {
    // Final sparse key: alpha 1, anchoredPosition 0, sizeDelta 0, Word alpha 1.
    return {
      time: displayTime, boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 1,
    };
  }
  const t = Math.min(displayTime, DIALOG_REVEAL_SECONDS);
  const boxAlpha = clamp01(3.749999761581421 * t);
  // anchoredPosition.y: -11 + 41.24992752075195·t, converted to downward ref px.
  const nativeY = -DIALOG_NATIVE_CENTER_DROP + 41.24992752075195 * t;
  const down = -nativeY * REFERENCE_PER_NATIVE;
  const heightDelta = DIALOG_NATIVE_COLLAPSE
    + 48.071556091308594 * t
    + 9314.1689453125 * t * t
    - 23264.29296875 * t * t * t;
  const scaleY = (DIALOG_NATIVE_HEIGHT + heightDelta) / DIALOG_NATIVE_HEIGHT;
  let wordAlpha = 0;
  const wordTime = t - DIALOG_WORD_IN_START;
  if (wordTime > 0) {
    wordAlpha = clamp01(
      ((-13499.984375 * wordTime + 899.99933) * wordTime + 14.999994)
      * wordTime,
    );
  }
  return {
    time: displayTime, boxAlpha, down, scaleY, wordAlpha,
  };
}

export function dialogHideAt(time: number): DialogFrame {
  const displayTime = clampTime(time);
  const wordAlpha = clamp01(1 - 6 * Math.min(displayTime, DIALOG_HIDE_HOLD_SECONDS));
  if (displayTime <= DIALOG_HIDE_HOLD_SECONDS) {
    return {
      time: displayTime,
      boxAlpha: REST_FRAME.boxAlpha,
      down: REST_FRAME.down,
      scaleY: REST_FRAME.scaleY,
      wordAlpha: displayTime === DIALOG_HIDE_HOLD_SECONDS ? 0 : wordAlpha,
    };
  }
  if (displayTime >= DIALOG_TRANSITION_SECONDS) {
    // Final sparse key: alpha 0, anchoredPosition -11, sizeDelta -234.
    return {
      time: displayTime,
      boxAlpha: 0,
      down: DIALOG_NATIVE_CENTER_DROP * REFERENCE_PER_NATIVE,
      scaleY: DIALOG_SCALE_RATIO,
      wordAlpha: 0,
    };
  }
  const dt = displayTime - DIALOG_HIDE_HOLD_SECONDS;
  // Image alpha: 1 - 3·dt - 36·dt² + 108·dt³.
  const boxAlpha = clamp01(1 - 3 * dt - 36 * dt * dt + 108 * dt * dt * dt);
  // anchoredPosition.y: -33·dt - 396·dt² + 1188·dt³ (reaches -11 at dt=1/6).
  const nativeY = -33 * dt - 396 * dt * dt + 1188 * dt * dt * dt;
  const down = -nativeY * REFERENCE_PER_NATIVE;
  // sizeDelta.y: 99228.4453125·dt³ - 24904.490234375·dt² - 9.597617149353027·dt.
  const heightDelta = 99228.4453125 * dt * dt * dt
    - 24904.490234375 * dt * dt
    - 9.597617149353027 * dt;
  const scaleY = (DIALOG_NATIVE_HEIGHT + heightDelta) / DIALOG_NATIVE_HEIGHT;
  return {
    time: displayTime, boxAlpha, down, scaleY, wordAlpha,
  };
}

/** 30 FPS samples from t=0 through the 0.333333s clip end, inclusive. */
export function dialogTransitionFrames(direction: 'in' | 'out'): DialogFrame[] {
  const sample = direction === 'in' ? dialogRevealAt : dialogHideAt;
  const frames: DialogFrame[] = [];
  for (let frame = 0; frame <= 10; frame += 1) {
    frames.push(sample(frame / 30));
  }
  return frames;
}

export interface DialogBoxKeyframe extends Keyframe {
  offset: number;
  opacity: number;
  transform: string;
}

export interface DialogWordKeyframe extends Keyframe {
  offset: number;
  opacity: number;
}

export interface DialogAnimationKeyframes {
  durationMs: number;
  box: DialogBoxKeyframe[];
  word: DialogWordKeyframe[];
}

/**
 * Dense keyframes for the Web Animations API. The native curves are sampled
 * at 120 Hz (all native key boundaries .166667/.233333/.266667/.333333 are
 * exact multiples of 1/120), so linear interpolation between WAAPI frames is
 * at most half a 120 Hz step away from the shipped cubic polynomials.
 * `translateY` is a percentage of the element's own rest height, matching
 * the native proportional collapse at any viewport size.
 */
export function dialogAnimationKeyframes(
  direction: 'in' | 'out',
  sampleRate = DIALOG_KEYFRAME_RATE,
): DialogAnimationKeyframes {
  const sample = direction === 'in' ? dialogRevealAt : dialogHideAt;
  const steps = Math.max(1, Math.round(DIALOG_TRANSITION_SECONDS * sampleRate));
  const box: DialogBoxKeyframe[] = [];
  const word: DialogWordKeyframe[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const time = step === 0
      ? 0
      : Math.min(DIALOG_TRANSITION_SECONDS, step / sampleRate);
    const frame = sample(time);
    const offset = step / steps;
    box.push({
      offset,
      opacity: frame.boxAlpha,
      transform: `translateY(${(frame.down / DIALOG_FULL_HEIGHT) * 100}%) scaleY(${frame.scaleY})`,
    });
    word.push({ offset, opacity: frame.wordAlpha });
  }
  return {
    durationMs: DIALOG_TRANSITION_SECONDS * 1000,
    box,
    word,
  };
}

/** Native clip duration scaled by the reader's animation speed percentage. */
export function dialogAnimationDurationMs(animationSpeed: number): number {
  if (!(animationSpeed > 0)) {
    return 0;
  }
  return DIALOG_TRANSITION_SECONDS * 1000 * (100 / animationSpeed);
}

/**
 * Delay until the DialogueBoxIn word alpha reaches 1 (4/15 s into the native
 * 1/3 s clip). Typewriter pop-char starts no earlier than this so fast Text
 * speeds never pre-reveal a prefix of the line while the word is still hidden.
 */
export function dialogWordRevealDelayMs(animationSpeed: number): number {
  return dialogAnimationDurationMs(animationSpeed)
    * (DIALOG_REVEAL_SECONDS / DIALOG_TRANSITION_SECONDS);
}
