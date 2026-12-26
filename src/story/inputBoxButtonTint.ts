/**
 * Native InputBox keypad buttons serialize UnityEngine.UI.Button with
 * Selectable.Transition.ColorTint. Values below are the raw ColorBlock,
 * ColorMultiplier and FadeDuration from resources.assets (all 12 keys share
 * the same payload). ColorTint multiplies only m_TargetGraphic's white Image
 * (inputkey_btn); the separate child digit/icon renderers keep their colors.
 */
export type InputBoxButtonState = 'normal' | 'highlighted' | 'pressed' | 'disabled';
export type InputBoxButtonColor = readonly [number, number, number, number];

export const NATIVE_INPUT_BOX_BUTTON_TINT = Object.freeze({
  transition: 'ColorTint',
  fadeDurationMs: 100,
  colorMultiplier: 1,
  colors: Object.freeze({
    normal: Object.freeze([1, 1, 1, 1]) as InputBoxButtonColor,
    highlighted: Object.freeze([245 / 255, 245 / 255, 245 / 255, 1]) as InputBoxButtonColor,
    pressed: Object.freeze([200 / 255, 200 / 255, 200 / 255, 1]) as InputBoxButtonColor,
    disabled: Object.freeze([200 / 255, 200 / 255, 200 / 255, 128 / 255]) as InputBoxButtonColor,
  }),
});

export interface InputBoxPointerPhase {
  readonly inside: boolean;
  readonly down: boolean;
}

/**
 * Pointer-driven UGUI state. Selectable.InternalEvaluateAndTransitionToSelectionState
 * treats an in-bounds pointer-down as Pressed, otherwise IsHighlighted picks
 * Highlighted while hovered, and Normal when outside or after release.
 * Keyboard/submit selection is handled separately in the native controller.
 */
export function resolveInputBoxButtonTint(
  phase: InputBoxPointerPhase,
  interactable = true,
): InputBoxButtonColor {
  if (!interactable) return NATIVE_INPUT_BOX_BUTTON_TINT.colors.disabled;
  if (!phase.inside) return NATIVE_INPUT_BOX_BUTTON_TINT.colors.normal;
  if (phase.down) return NATIVE_INPUT_BOX_BUTTON_TINT.colors.pressed;
  return NATIVE_INPUT_BOX_BUTTON_TINT.colors.highlighted;
}
