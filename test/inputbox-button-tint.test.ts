import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  NATIVE_INPUT_BOX_BUTTON_TINT, resolveInputBoxButtonTint,
} from '../src/story/inputBoxButtonTint';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('native InputBox UGUI Button ColorTint', () => {
  it('matches the raw Selectable ColorBlock, multiplier and fade duration', () => {
    const { colors, ...settings } = NATIVE_INPUT_BOX_BUTTON_TINT;
    expect(settings).toEqual({ transition: 'ColorTint', fadeDurationMs: 100, colorMultiplier: 1 });
    expect(colors.normal).toEqual([1, 1, 1, 1]);
    // Raw resources.assets floats: 0.96078432, 0.78431374, 0.5019608.
    colors.highlighted.slice(0, 3).forEach((channel) => expect(channel).toBeCloseTo(0.96078432, 7));
    colors.pressed.slice(0, 3).forEach((channel) => expect(channel).toBeCloseTo(0.78431374, 7));
    colors.disabled.slice(0, 3).forEach((channel) => expect(channel).toBeCloseTo(0.78431374, 7));
    expect(colors.disabled[3]).toBeCloseTo(0.5019608, 7);
    expect(colors.highlighted[3]).toBe(1);
    expect(colors.pressed[3]).toBe(1);
  });

  it('resolves hover, press, release and cancel like Selectable pointer state', () => {
    expect(resolveInputBoxButtonTint({ inside: false, down: false }, false))
      .toBe(NATIVE_INPUT_BOX_BUTTON_TINT.colors.disabled);
    expect(resolveInputBoxButtonTint({ inside: false, down: false }))
      .toBe(NATIVE_INPUT_BOX_BUTTON_TINT.colors.normal);
    expect(resolveInputBoxButtonTint({ inside: true, down: false }))
      .toBe(NATIVE_INPUT_BOX_BUTTON_TINT.colors.highlighted);
    expect(resolveInputBoxButtonTint({ inside: true, down: true }))
      .toBe(NATIVE_INPUT_BOX_BUTTON_TINT.colors.pressed);
    // Releasing/leaving restores the normal tint; a held pointer outside does not stay pressed.
    expect(resolveInputBoxButtonTint({ inside: true, down: false }))
      .toBe(NATIVE_INPUT_BOX_BUTTON_TINT.colors.highlighted);
    expect(resolveInputBoxButtonTint({ inside: false, down: true }))
      .toBe(NATIVE_INPUT_BOX_BUTTON_TINT.colors.normal);
  });

  it('tints only the native key background over 100 ms and removes the brightness boost', () => {
    const box = read('../src/components/viewer/NativeInputBox.vue');
    expect(box).not.toContain('brightness(1.35)');
    expect(box).not.toContain('.native-inputbox__key:active');
    expect(box).toContain('filter: `brightness(');
    expect(box).toContain('color[0]})`,');
    expect(box).toContain('opacity: String(color[3]),');
    expect(box).toContain("? '0ms' : `");
    expect(box).toContain('NATIVE_INPUT_BOX_BUTTON_TINT.fadeDurationMs}ms`,');
    expect(box).toContain('transition-property: filter, opacity;');
    expect(box).toContain('transition-timing-function: linear;');
    expect(box).toContain('<img class="native-inputbox__key-bg" :src="art(\'inputkey_btn\')"\n            :style="keyBackgroundStyle(label)" alt="" draggable="false" />');
    expect(box).not.toContain('native-inputbox__key-content');
    expect(box).toContain('@pointerenter="onKeyPointerEnter(label)" @pointerleave="onKeyPointerLeave(label)"');
    expect(box).toContain('@pointerdown="onKeyPointerDown(label, $event)"');
    expect(box).toContain('if (!event.isPrimary || event.button !== 0) return;');
    expect(box).toContain("window.addEventListener('pointerup', releasePointerButtons, true);");
    expect(box).toContain("window.addEventListener('pointercancel', cancelPointerTracking, true);");
    expect(box).toContain("window.addEventListener('blur', cancelPointerTracking);");
    const teller = read('../src/components/viewer/StoryTeller.vue');
    expect(teller).toContain(':reduce-motion="settings.reduceMotion"');
    expect(teller).toContain('@solved="solveNativeInputBox"');
    expect(teller).toContain('@se="playInputBoxSound"');
  });
});
