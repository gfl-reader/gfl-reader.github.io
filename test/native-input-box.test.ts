import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getNativeInputBoxCue, NATIVE_INPUT_BOX_CUES, NATIVE_INPUT_BOX_KEYS } from '../src/story/nativeInputBox';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
const groups = (values: readonly string[]): string[][] => [0, 3, 6, 9].map(
  (start) => values.slice(start, start + 3),
);
const pngSize = (name: string) => {
  const b = fs.readFileSync(`public/cg-fx/inputbox/${name}.png`);
  expect(b.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('native InputBox password prompt', () => {
  it('maps both reachable Slow Shock prompts to their raw and compiled lines', () => {
    const mapped = NATIVE_INPUT_BOX_CUES.map(
      (c) => [c.story, c.rawLine, c.compiledLine, c.password],
    );
    expect(mapped).toEqual([
      ['-58-s1-2.txt', 16, 86, '0000'],
      ['-58-2-r4.txt', 33, 124, '9367'],
    ]);
    expect(NATIVE_INPUT_BOX_CUES[0].errors).toEqual([
      '密码错误，请重新输入', '密码错误，请重新输入', '密码错误，请重新输入',
    ]);
    expect(NATIVE_INPUT_BOX_CUES[1].errors).toEqual(['密码错误', '密码错误', '密码错误']);
    expect(NATIVE_INPUT_BOX_CUES[0].hint).toContain('0000');
    expect(NATIVE_INPUT_BOX_CUES[0].hint).toContain('Judge');
    expect(NATIVE_INPUT_BOX_CUES[1].hint).toContain('9367');
    expect(NATIVE_INPUT_BOX_CUES[1].hint).toContain('paper bag');
    expect(groups(NATIVE_INPUT_BOX_KEYS)).toEqual([['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['del', '0', 'confirm']]);
  });

  it('activates only on the matching story line text', () => {
    expect(getNativeInputBoxCue('public/stories/-58-s1-2.txt', '<p>Please enter the code.</p>')?.password).toBe('0000');
    expect(getNativeInputBoxCue('-58-s1-2.txt', '`branch == 0 or branch == 1` :classes[blank] :sprites[/0/] :remote[] :narrator[] :color[#fff] <p>Please enter the code.</p>')?.password).toBe('0000');
    expect(getNativeInputBoxCue('public\\stories\\-58-2-r4.txt', '<p><span>Yes, I did know her.</span> Gray...</p>')?.password).toBe('9367');
    expect(getNativeInputBoxCue('-58-s1-2', '<p>Some other line.</p>')).toBeNull();
    expect(getNativeInputBoxCue('-58-1-a1.txt', '<p>Please enter the code.</p>')).toBeNull();
  });

  it('ships the native extracted artwork with original sprite dimensions', () => {
    expect(pngSize('inputkey_bg')).toEqual([880, 933]);
    expect(pngSize('inputkey_btn')).toEqual([121, 127]);
    expect(pngSize('inputkey_del')).toEqual([55, 34]);
    expect(pngSize('inputkey_conf')).toEqual([54, 37]);
    expect(pngSize('dash')).toEqual([79, 38]);
    expect(pngSize('inputkey_0')).toEqual([79, 98]);
    expect(pngSize('inputkey_1')).toEqual([57, 98]);
    ['2', '3', '4', '5', '6', '7', '8', '9'].forEach((digit) => {
      expect(pngSize(`inputkey_${digit}`)).toEqual([79, 98]);
    });
  });

  it('uses the exact native Novecentowide-Medium font for keypad digits', () => {
    const font = fs.readFileSync('public/fonts/native/Novecentowide-Medium.otf');
    expect(font.subarray(0, 4).toString('latin1')).toBe('OTTO');
    expect(font.length).toBe(45684);
    expect(font.toString('latin1')).toContain('Novecento wide');
    const box = read('../src/components/viewer/NativeInputBox.vue');
    expect(box).toContain("font-family: 'GFNovecentowideMedium';");
    expect(box).toContain("url('/fonts/native/Novecentowide-Medium.otf') format('opentype');");
    expect(box).toContain("font-family: 'GFNovecentowideMedium', 'Bahnschrift', 'Arial Narrow', sans-serif;");
    expect(box).not.toContain("font-family: 'Bahnschrift', 'Arial Narrow', sans-serif;");
  });

  it('implements keypad entry, deletion, submission, errors and advancing on success', () => {
    const box = read('../src/components/viewer/NativeInputBox.vue');
    const teller = read('../src/components/viewer/StoryTeller.vue');
    expect(box).toContain('if (entered.value.length >= props.cue.password.length) return;');
    expect(box).toContain('if (entered.value === props.cue.password) {');
    expect(box).toContain("emit('solved');");
    expect(box).toContain('attempts.value += 1;');
    expect(box).toContain("const hint = computed(() => (attempts.value >= 3 ? props.cue.hint : ''));");
    expect(box).toContain('<div v-if="hint" class="native-inputbox__hint" role="status">{{ hint }}</div>');
    expect(box).toContain('errorMessage.value = props.cue.errors[Math.min(attempts.value - 1, props.cue.errors.length - 1)] ?? \'\';');
    expect(box).toContain('entered.value = entered.value.slice(0, -1);');
    expect(box).toContain("window.addEventListener('keydown', onKeydown, true)");
    expect(box).toContain('@click.stop @mousedown.stop @pointerdown.stop');
    expect(box).toContain('const centerX = 185 + index * 110;');
    expect(box).toContain('left: `calc(var(--ib-u) * ');
    expect(box).toContain('23 + col * 119})`');
    expect(box).toContain('18 + row * 119})`');
    expect(box).toContain('--ib-u: min(');
    expect(box).toContain('calc(var(--viewport-width, 100vw) * 0.00048828125)');
    expect(box).toContain('calc(var(--viewport-height, 100vh) * 0.00086805556)');
    expect(teller).toContain("import { getNativeInputBoxCue, type NativeInputBoxCue } from '../../story/nativeInputBox';");
    expect(teller).toContain('nativeInputBox.value = getNativeInputBoxCue(loadedStoryKey.value, line.text);');
    expect(teller).toContain('if (nativeInputBox.value) {\n    cancelAuto();\n    return;\n  }');
    expect(teller).toContain('function solveNativeInputBox() {\n  nativeInputBox.value = null;');
    expect(teller).toContain('requestNextLine();\n}');
    expect(teller).toContain('<NativeInputBox v-if="nativeInputBox" :cue="nativeInputBox"');
    expect(teller).toContain('hasDisplayedDialogue = false;\n  nativeInputBox.value = null;');
  });
});
