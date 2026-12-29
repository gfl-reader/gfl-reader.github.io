/**
 * Recovered AVGInputBoxController runtime visuals (resources.assets MB260288
 * and GameAssembly.dll RVAs 0x1DE... listed in docs/avg-parity.md).
 *
 * The five serialized AVG_2023Slow_Keyboard_* strings are inputSEName,
 * backspaceSEName, enterSEName, correctSEName and errorSEName (sound-event
 * identifiers passed to CommonAudioController.PlayAVGSE), not visual clips.
 */
export type InputBoxRgba = readonly [number, number, number, number];
export type InputBoxResultPhase = 'idle' | 'correct' | 'wrong';
export type InputBoxSoundEvent = 'input' | 'backspace' | 'enter' | 'correct' | 'error';

/** Serialized AVGInputBoxController sound-event names (MB260288). */
export const NATIVE_INPUT_BOX_SOUND_FILES = Object.freeze({
  input: 'AVG_2023Slow_Keyboard_Input',
  backspace: 'AVG_2023Slow_Keyboard_Backspace',
  enter: 'AVG_2023Slow_Keyboard_Enter',
  correct: 'AVG_2023Slow_Keyboard_Correct',
  error: 'AVG_2023Slow_Keyboard_Error',
}) as Readonly<Record<InputBoxSoundEvent, string>>;

export function inputBoxSoundUrl(event: InputBoxSoundEvent): string {
  return `/audio/se/${NATIVE_INPUT_BOX_SOUND_FILES[event]}.m4a`;
}

export const NATIVE_INPUT_BOX_CONTROLLER = Object.freeze({
  /** Serialized Color fields at controller offsets 0x78 / 0x88 / 0x98. */
  originalColor: Object.freeze([1, 1, 1, 1]) as InputBoxRgba,
  trueColor: Object.freeze([0, 1, 0, 1]) as InputBoxRgba,
  falseColor: Object.freeze([1, 0, 0, 1]) as InputBoxRgba,
  /** CheckNowPassword sets the active first dash to Color(0,1,1,1). */
  activeDashColor: Object.freeze([0, 1, 1, 1]) as InputBoxRgba,
  /** delayTime at 0x74: Invoke(P ..., delayTime) after a confirm. */
  delayTimeMs: 1000,
  /** flickerTime at 0xA8: first dash DOFade(0, duration) infinite yoyo. */
  dashFlickerMs: 1000,
  /** numberFlickerTime at 0xD8 is multiplied by constant 0.5f at 0x3D0F1CC. */
  serializedNumberFlickerTime: 0.25,
  numberFlickerHalfCycleMs: 125,
  /** numberFlickerCount at 0xDC; SetLoops(count * 2, LoopType.Yoyo). */
  numberFlickerCount: 3,
  numberFlickerLoops: 6,
});

const DASH_MS = NATIVE_INPUT_BOX_CONTROLLER.dashFlickerMs;
const NUMBER_MS = NATIVE_INPUT_BOX_CONTROLLER.numberFlickerHalfCycleMs;
const NUMBER_TOTAL_MS = NUMBER_MS * NATIVE_INPUT_BOX_CONTROLLER.numberFlickerLoops;
export const NATIVE_INPUT_BOX_NUMBER_FLICKER_TOTAL_MS = NUMBER_TOTAL_MS;

/** DOTween's default Ease.OutQuad, used by DOColor/DOFade without an ease arg. */
export function outQuad(progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  return 1 - (1 - t) * (1 - t);
}

/**
 * One infinite Yoyo DOFade on the first dash. Each 1000 ms loop alternates
 * 1 -> 0 and 0 -> 1 with DOTween's default OutQuad ease; RGB is untouched.
 */
export function sampleInputBoxDashOpacity(elapsedMs: number): number {
  const elapsed = Math.max(0, elapsedMs);
  const loop = Math.floor(elapsed / DASH_MS);
  const p = (elapsed % DASH_MS) / DASH_MS;
  return loop % 2 === 0 ? (1 - p) * (1 - p) : p * p;
}

/**
 * DOColor(startColor, targetColor, numberFlickerTime * 0.5f) with
 * SetLoops(numberFlickerCount * 2, LoopType.Yoyo). Six 125 ms loops alternate
 * start -> target and target -> start, returning to start after 750 ms.
 */
export function sampleInputBoxNumberColor(
  startColor: InputBoxRgba,
  targetColor: InputBoxRgba,
  elapsedMs: number,
): InputBoxRgba {
  if (elapsedMs <= 0 || elapsedMs >= NATIVE_INPUT_BOX_NUMBER_FLICKER_TOTAL_MS) return startColor;
  const loop = Math.floor(elapsedMs / NUMBER_MS);
  const p = (elapsedMs - loop * NUMBER_MS) / NUMBER_MS;
  const eased = outQuad(loop % 2 === 0 ? p : 1 - p);
  return [
    startColor[0] + (targetColor[0] - startColor[0]) * eased,
    startColor[1] + (targetColor[1] - startColor[1]) * eased,
    startColor[2] + (targetColor[2] - startColor[2]) * eased,
    startColor[3] + (targetColor[3] - startColor[3]) * eased,
  ];
}

/** Display-space channel multipliers for an SVG feColorMatrix. */
export function inputBoxTintMatrix(color: InputBoxRgba): string {
  return `${color[0]} 0 0 0 0 0 ${color[1]} 0 0 0 0 0 ${color[2]} 0 0 0 0 0 1 0`;
}
