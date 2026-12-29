/**
 * Native `<回忆>` / `<关闭蒙版>` presentation constants.
 *
 * Recovered from the installed Steam EN build (GameAssembly.dll + the
 * IL2CPP v24 dump):
 * - `<回忆>` is AVGEffectType.ReminiscenceMask (34); `<关闭蒙版>` is
 *   AVGEffectType.RevertMask (35). Both are typeId 2 background effects and
 *   reach AVGBackgroundController.InvokeEffect (RVA 0x1A33F40).
 * - Type 34 branch at 0x181A34332 assigns the dialogue-box Image.color to
 *   Color32(234, 107, 5, 0), assigns Material pid 16 `AVGMask` to
 *   imageBackground.material, sets AVGController.isRemin (+0x159) to true and
 *   immediately continues the effect queue. Type 35 branch at 0x181A343F4
 *   plays the animator state "RevertMask" (absent from the shipped
 *   AVGEffectController pid 3094, so it is a no-op), resets the dialogue-box
 *   color to white with alpha 0, clears imageBackground.material, sets
 *   isRemin false and destroys the common effect object.
 * - Both mask branches are instantaneous (no DOTween/coroutine). The only
 *   related tween is AVGPicController.FocusOrDefocus: focus=true fades to
 *   #C5A17A after a 0.233333 s delay over 0.266667 s linear when isRemin is
 *   true; focus=false fades to #FFE5C9 immediately over 0.266667 s linear.
 *   Outside reminiscence the same endpoints are #666666 / #FFFFFF.
 * - Material pid 16 uses Shader pid 2652 `UI/AVGMask`. Its DXBC pixel shader
 *   computes `tex * lerp(1, vertexColor.rgb, _Color.a) * vertexColor.a`.
 *   The reader applies the recovered warm `_Color.rgb`
 *   (0.860294, 0.569138, 0.411170) as the background flashback multiply; the
 *   dialogue box, portraits and background therefore share the warm mask.
 */

export const REMINISCENCE_MASK = {
  nativeType: 34,
  nativeName: 'ReminiscenceMask',
  rawTag: '<回忆>',
  typeId: 2,
} as const;

export const REVERT_MASK = {
  nativeType: 35,
  nativeName: 'RevertMask',
  rawTag: '<关闭蒙版>',
  typeId: 2,
  animatorState: 'RevertMask',
  animatorStateShipped: false,
} as const;

/** Dialogue-box Image.color targets as RGBA bytes (alpha is 0 in both states). */
export const REMINISCENCE_DIALOG_COLOR = {
  bytes: [234, 107, 5, 0] as const,
  hex: '#EA6B05',
  css: 'rgb(234 107 5 / 0)',
  revertBytes: [255, 255, 255, 0] as const,
  revertHex: '#FFFFFF',
} as const;

/** Native AVGPicController.FocusOrDefocus Image.color multiply targets. */
export const REMINISCENCE_PORTRAIT_COLORS = {
  focused: { bytes: [197, 161, 122, 255] as const, hex: '#C5A17A' },
  unfocused: { bytes: [255, 229, 201, 255] as const, hex: '#FFE5C9' },
  neutralFocused: { bytes: [102, 102, 102, 255] as const, hex: '#666666' },
  neutralUnfocused: { bytes: [255, 255, 255, 255] as const, hex: '#FFFFFF' },
} as const;

/** DOTween TweenColor on the portrait Image: linear 0.266667 s. */
export const PORTRAIT_FOCUS_TWEEN = {
  durationMs: 266.6667,
  focusDelayMs: 233.3333,
  ease: 'linear',
} as const;

/** Material / shader assets recovered from resources.assets. */
export const REMINISCENCE_MATERIAL = {
  name: 'AVGMask',
  materialPathId: 16,
  shaderPathId: 2652,
  shaderName: 'UI/AVGMask',
  color: {
    r: 0.8602941036224365,
    g: 0.5691377520561218,
    b: 0.41116994619369507,
    a: 1,
  },
  shaderBlend: {
    srcBlend: 'SrcAlpha',
    destBlend: 'OneMinusSrcAlpha',
  },
  pixelShaderSample:
    'tex * lerp(1, vertexColor.rgb, _Color.a) * vertexColor.a',
} as const;

/** Whether the compiled `:classes[...]` set puts the stage in reminiscence. */
export function isReminiscenceActive(classes: readonly string[]): boolean {
  return classes.includes('memories') && !classes.includes('!memories');
}

function tintMatrix(r: number, g: number, b: number): string {
  const format = (value: number) => {
    const rounded = Number(value.toFixed(6));
    return rounded === 0 ? '0' : String(rounded);
  };
  return [
    format(r), '0', '0', '0', '0',
    '0', format(g), '0', '0', '0',
    '0', '0', format(b), '0', '0',
    '0', '0', '0', '1', '0',
  ].join(' ');
}

/** Normalized RGB bytes -> SVG feColorMatrix diagonal multiply values. */
export function reminiscenceTintMatrix(
  bytes: readonly [number, number, number, number],
): string {
  return tintMatrix(bytes[0] / 255, bytes[1] / 255, bytes[2] / 255);
}

export const REMINISCENCE_FILTER_IDS = {
  focused: 'remin-portrait-focused-tint',
  unfocused: 'remin-portrait-unfocused-tint',
  dialog: 'remin-dialog-tint',
  background: 'remin-background-tint',
} as const;

export const REMINISCENCE_MATRICES = {
  focused: reminiscenceTintMatrix(REMINISCENCE_PORTRAIT_COLORS.focused.bytes),
  unfocused: reminiscenceTintMatrix(REMINISCENCE_PORTRAIT_COLORS.unfocused.bytes),
  dialog: reminiscenceTintMatrix(REMINISCENCE_DIALOG_COLOR.bytes),
  // Native AVGMask material _Color.rgb (0.860294, 0.569138, 0.411170):
  // warm orange flashback multiply for the background layer.
  background: tintMatrix(
    REMINISCENCE_MATERIAL.color.r,
    REMINISCENCE_MATERIAL.color.g,
    REMINISCENCE_MATERIAL.color.b,
  ),
} as const;
