import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import {
  inputBoxSoundUrl, inputBoxTintMatrix, NATIVE_INPUT_BOX_CONTROLLER,
  NATIVE_INPUT_BOX_NUMBER_FLICKER_TOTAL_MS, NATIVE_INPUT_BOX_SOUND_FILES,
  outQuad, sampleInputBoxDashOpacity, sampleInputBoxNumberColor,
} from '../src/story/inputBoxController';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('native AVGInputBoxController visual feedback', () => {
  it('matches serialized colors, timing and Yoyo counts', () => {
    expect(NATIVE_INPUT_BOX_CONTROLLER).toEqual({
      originalColor: [1, 1, 1, 1],
      trueColor: [0, 1, 0, 1],
      falseColor: [1, 0, 0, 1],
      activeDashColor: [0, 1, 1, 1],
      delayTimeMs: 1000,
      dashFlickerMs: 1000,
      serializedNumberFlickerTime: 0.25,
      numberFlickerHalfCycleMs: 125,
      numberFlickerCount: 3,
      numberFlickerLoops: 6,
    });
    expect(NATIVE_INPUT_BOX_CONTROLLER.numberFlickerHalfCycleMs)
      .toBe(NATIVE_INPUT_BOX_CONTROLLER.serializedNumberFlickerTime * 0.5 * 1000);
    expect(NATIVE_INPUT_BOX_NUMBER_FLICKER_TOTAL_MS).toBe(750);
  });

  it('samples DOTween default OutQuad and the six-yoyo color flicker exactly', () => {
    expect([outQuad(0), outQuad(0.25), outQuad(0.5), outQuad(0.75), outQuad(1)])
      .toEqual([0, 0.4375, 0.75, 0.9375, 1]);
    const white = NATIVE_INPUT_BOX_CONTROLLER.originalColor;
    const red = NATIVE_INPUT_BOX_CONTROLLER.falseColor;
    const green = NATIVE_INPUT_BOX_CONTROLLER.trueColor;
    const cyan = NATIVE_INPUT_BOX_CONTROLLER.activeDashColor;
    expect(sampleInputBoxNumberColor(white, red, 0)).toEqual(white);
    expect(sampleInputBoxNumberColor(white, red, 62.5)).toEqual([1, 0.25, 0.25, 1]);
    expect(sampleInputBoxNumberColor(white, red, 125)).toEqual(red);
    expect(sampleInputBoxNumberColor(white, red, 187.5)).toEqual([1, 0.25, 0.25, 1]);
    expect(sampleInputBoxNumberColor(white, red, 250)).toEqual(white);
    expect(sampleInputBoxNumberColor(white, red, 375)).toEqual(red);
    expect(sampleInputBoxNumberColor(white, red, 500)).toEqual(white);
    expect(sampleInputBoxNumberColor(white, red, 625)).toEqual(red);
    expect(sampleInputBoxNumberColor(white, red, 750)).toEqual(white);
    expect(sampleInputBoxNumberColor(white, red, 900)).toEqual(white);
    expect(sampleInputBoxNumberColor(white, green, 62.5)).toEqual([0.25, 1, 0.25, 1]);
    expect(sampleInputBoxNumberColor(cyan, red, 62.5)).toEqual([0.75, 0.25, 0.25, 1]);
    expect(sampleInputBoxNumberColor(cyan, green, 62.5)).toEqual([0, 1, 0.25, 1]);
    expect(sampleInputBoxNumberColor(cyan, red, 125)).toEqual(red);
    expect(sampleInputBoxNumberColor(cyan, red, 250)).toEqual(cyan);
  });

  it('blinks only the first dash with a 1 s OutQuad forward/return cycle', () => {
    expect([
      0, 125, 250, 500, 750, 1000, 1125, 1250, 1500, 1750, 2000,
    ].map((ms) => sampleInputBoxDashOpacity(ms))).toEqual([
      1, 0.765625, 0.5625, 0.25, 0.0625, 0, 0.015625, 0.0625, 0.25, 0.5625, 1,
    ]);
    expect(sampleInputBoxDashOpacity(-50)).toBe(1);
  });

  it('multiplies each RGB channel in display space and preserves alpha', () => {
    const matrix = (color: readonly [number, number, number, number]) => inputBoxTintMatrix(color)
      .split(' ').map(Number);
    expect(matrix(NATIVE_INPUT_BOX_CONTROLLER.originalColor)).toEqual([
      1, 0, 0, 0, 0,
      0, 1, 0, 0, 0,
      0, 0, 1, 0, 0,
      0, 0, 0, 1, 0,
    ]);
    expect(matrix(NATIVE_INPUT_BOX_CONTROLLER.trueColor)).toEqual([
      0, 0, 0, 0, 0,
      0, 1, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 1, 0,
    ]);
    expect(matrix([0.75, 0.25, 0.25, 1])).toEqual([
      0.75, 0, 0, 0, 0,
      0, 0.25, 0, 0, 0,
      0, 0, 0.25, 0, 0,
      0, 0, 0, 1, 0,
    ]);
  });

  it('wires the native confirm flicker/lock/delay, dash blink and RGB renderer', () => {
    const box = read('../src/components/viewer/NativeInputBox.vue');
    expect(box).toContain('import {\n  inputBoxTintMatrix, NATIVE_INPUT_BOX_CONTROLLER,');
    expect(box).toContain('resultTimer = setTimeout(finishPendingResult, NATIVE_INPUT_BOX_CONTROLLER.delayTimeMs);');
    expect(box).toContain("if (phase.value !== 'idle') return;");
    expect(box).toContain('// Native confirm has no length guard: incomplete/empty input is an error.');
    expect(box).not.toContain('entered.value.length !== props.cue.password.length');
    expect(box).toContain('// Invoke(nameof(ResetUIPassword), delayTime): hide digits, restore original');
    expect(box).toContain('// CheckNowPassword -> Restart on the first dash\'s infinite fade tween.');
    expect(box).toContain('const leadArmed = ref(false);');
    expect(box).toContain('return entered.value.length > 0 || leadArmed.value');
    expect(box).toContain('leadArmed.value = true;\n  entered.value += value;');
    expect(box).toContain('entered.value = \'\';\n  leadArmed.value = false;\n  blinkStartMs.value = animationNow.value;');
    expect(box).toContain('skipPendingResult();');
    expect(box).toContain('<filter :id="BODY_TINT_FILTER_ID" color-interpolation-filters="sRGB">');
    expect(box).toContain('<feColorMatrix type="matrix" :values="bodyTintMatrix" />');
    expect(box).toContain('filter: url(#native-inputbox-tint-body);');
    expect(box).toContain('filter: url(#native-inputbox-tint-lead);');
    expect(box).toContain('opacity: index === 0 ? String(leadDashOpacity.value) : \'1\',');
  });

  it('plays the serialized AVG_2023Slow_Keyboard sound events and ships all five clips', () => {
    expect(NATIVE_INPUT_BOX_SOUND_FILES).toEqual({
      input: 'AVG_2023Slow_Keyboard_Input',
      backspace: 'AVG_2023Slow_Keyboard_Backspace',
      enter: 'AVG_2023Slow_Keyboard_Enter',
      correct: 'AVG_2023Slow_Keyboard_Correct',
      error: 'AVG_2023Slow_Keyboard_Error',
    });
    Object.entries(NATIVE_INPUT_BOX_SOUND_FILES).forEach(([event, stem]) => {
      expect(inputBoxSoundUrl(event as keyof typeof NATIVE_INPUT_BOX_SOUND_FILES))
        .toBe(`/audio/se/${stem}.m4a`);
      expect(fs.existsSync(resolve(process.cwd(), `public/audio/se/${stem}.m4a`))).toBe(true);
    });
    const box = read('../src/components/viewer/NativeInputBox.vue');
    expect(box).toContain("emit('se', 'input');");
    expect(box).toContain("emit('se', 'backspace');");
    expect(box).toContain("emit('se', 'enter');");
    expect(box).toContain("emit('se', result === 'correct' ? 'correct' : 'error');");
    const teller = read('../src/components/viewer/StoryTeller.vue');
    expect(teller).toContain('function playInputBoxSound(event: InputBoxSoundEvent)');
    expect(teller).toContain('playAudio(inputBoxSoundUrl(event));');
    expect(teller).toContain('@se="playInputBoxSound"');
  });
});
