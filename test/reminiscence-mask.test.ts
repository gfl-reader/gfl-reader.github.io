import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

import {
  isReminiscenceActive,
  PORTRAIT_FOCUS_TWEEN,
  REVERT_MASK,
  REMINISCENCE_DIALOG_COLOR,
  REMINISCENCE_FILTER_IDS,
  REMINISCENCE_MASK,
  REMINISCENCE_MATRICES,
  REMINISCENCE_MATERIAL,
  REMINISCENCE_PORTRAIT_COLORS,
  reminiscenceTintMatrix,
} from '../src/story/reminiscenceMask';

const sceneSource = readFileSync(
  new URL('../src/components/viewer/StoryScene.vue', import.meta.url),
  'utf8',
);
const storyLines = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').split(/\r?\n/);

test('raw reminiscence tags map to the recovered native effect types', () => {
  assert.equal(REMINISCENCE_MASK.nativeType, 34);
  assert.equal(REMINISCENCE_MASK.nativeName, 'ReminiscenceMask');
  assert.equal(REMINISCENCE_MASK.rawTag, '<回忆>');
  assert.equal(REVERT_MASK.nativeType, 35);
  assert.equal(REVERT_MASK.nativeName, 'RevertMask');
  assert.equal(REVERT_MASK.rawTag, '<关闭蒙版>');
  // The animator Play("RevertMask") has no shipped state/clip in this build.
  assert.equal(REVERT_MASK.animatorStateShipped, false);
});

test('native dialogue-box RGB and alpha targets are preserved', () => {
  assert.deepEqual(REMINISCENCE_DIALOG_COLOR.bytes, [234, 107, 5, 0]);
  assert.equal(REMINISCENCE_DIALOG_COLOR.hex, '#EA6B05');
  assert.deepEqual(REMINISCENCE_DIALOG_COLOR.revertBytes, [255, 255, 255, 0]);
});

test('portrait focus palette changes only while isRemin is active', () => {
  assert.deepEqual(REMINISCENCE_PORTRAIT_COLORS.focused.bytes, [197, 161, 122, 255]);
  assert.equal(REMINISCENCE_PORTRAIT_COLORS.focused.hex, '#C5A17A');
  assert.deepEqual(REMINISCENCE_PORTRAIT_COLORS.unfocused.bytes, [255, 229, 201, 255]);
  assert.equal(REMINISCENCE_PORTRAIT_COLORS.unfocused.hex, '#FFE5C9');
  assert.equal(REMINISCENCE_PORTRAIT_COLORS.neutralFocused.hex, '#666666');
  assert.equal(PORTRAIT_FOCUS_TWEEN.durationMs, 266.6667);
  assert.equal(PORTRAIT_FOCUS_TWEEN.focusDelayMs, 233.3333);
  assert.equal(PORTRAIT_FOCUS_TWEEN.ease, 'linear');
});

test('recovered material and shader provenance stays explicit', () => {
  assert.equal(REMINISCENCE_MATERIAL.materialPathId, 16);
  assert.equal(REMINISCENCE_MATERIAL.name, 'AVGMask');
  assert.equal(REMINISCENCE_MATERIAL.shaderPathId, 2652);
  assert.equal(REMINISCENCE_MATERIAL.shaderName, 'UI/AVGMask');
  assert.equal(REMINISCENCE_MATERIAL.color.a, 1);
  assert.match(REMINISCENCE_MATERIAL.pixelShaderSample, /lerp\(1, vertexColor\.rgb, _Color\.a\)/);
});

test('compiled classes toggle reminiscence on and off', () => {
  assert.equal(isReminiscenceActive(['fade-in', 'memories']), true);
  assert.equal(isReminiscenceActive(['fade-in', '!memories', '!blank']), false);
  assert.equal(isReminiscenceActive(['memories', '!memories']), false);
  assert.equal(isReminiscenceActive(['fade-in']), false);
});

test('both language mirrors carry the memories class at the recovered lines', () => {
  const cases: { path: string; active: number[]; inactive: number[] }[] = [
    { path: '../public/stories/-24-13-1.txt', active: [86, 88, 294, 296], inactive: [224, 226, 360, 362] },
    { path: '../public/stories-cn/-24-13-1.txt', active: [86, 88, 294, 296], inactive: [224, 226, 362, 364] },
  ];
  cases.forEach(({ path, active, inactive }) => {
    const lines = storyLines(path);
    active.forEach((line) => {
      assert.match(lines[line - 1], /:classes\[[^\]]*\bmemories\b/, `${path}:${line}`);
    });
    inactive.forEach((line) => {
      assert.match(lines[line - 1], /:classes\[[^\]]*!memories\b/, `${path}:${line}`);
    });
  });
});

test('filter matrices are exact diagonal RGB multipliers in sRGB', () => {
  assert.equal(
    reminiscenceTintMatrix([197, 161, 122, 255]),
    '0.772549 0 0 0 0 0 0.631373 0 0 0 0 0 0.478431 0 0 0 0 0 1 0',
  );
  assert.equal(
    reminiscenceTintMatrix([255, 229, 201, 255]),
    '1 0 0 0 0 0 0.898039 0 0 0 0 0 0.788235 0 0 0 0 0 1 0',
  );
  assert.match(REMINISCENCE_MATRICES.dialog, /^0\.917647 0 0 0 0 0 0\.419608 0 0 0 0 0 0\.019608 0 0 0 0 0 1 0$/);
  assert.equal(reminiscenceTintMatrix([255, 255, 255, 255]), '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0');
});

test('StoryScene wires the recovered filters to the active memories state', () => {
  assert.match(sceneSource, /'reminiscence-active': reminiscenceActive/);
  assert.match(sceneSource, /const reminiscenceActive = computed\(\(\) => isReminiscenceActive\(props\.classes\)\)/);
  assert.ok(sceneSource.includes(':id="REMINISCENCE_FILTER_IDS.focused"'));
  assert.ok(sceneSource.includes(':id="REMINISCENCE_FILTER_IDS.unfocused"'));
  assert.ok(sceneSource.includes(':id="REMINISCENCE_FILTER_IDS.dialog"'));
  Object.values(REMINISCENCE_FILTER_IDS).forEach((id) => {
    assert.ok(sceneSource.includes(`url(#${id})`), `CSS must reference #${id}`);
  });
  assert.ok(sceneSource.includes('color-interpolation-filters="sRGB"'));
  assert.match(sceneSource, /\.reminiscence-active \.dialog-bg\s*\{\s*filter: url\(#remin-dialog-tint\);/);
  // Reader-visible mapping: idle portraits get the darker focused palette
  // and the active speaker gets the lighter unfocused palette (swapped from
  // the earlier assumption after live report).
  assert.match(
    sceneSource,
    /\.reminiscence-active \.sprite:not\(\.speaker-dimmed\):not\(\.stealth\) \.sprite-frame img\s*\{\s*filter: url\(#portrait-glow-cleanup\) url\(#remin-portrait-unfocused-tint\);/,
  );
  assert.match(
    sceneSource,
    /\.reminiscence-active \.sprite:not\(\.stealth\) \.sprite-frame img\s*\{\s*filter: url\(#portrait-glow-cleanup\) url\(#remin-portrait-focused-tint\);/,
  );
  // Background also receives the warm AVGMask flashback multiply.
  assert.match(
    sceneSource,
    /\.reminiscence-active \.background-image > img \{\s*filter: url\(#remin-background-tint\);/,
  );
  assert.ok(sceneSource.includes(':id="REMINISCENCE_FILTER_IDS.background"'));
  assert.match(REMINISCENCE_MATRICES.background, /^0\.860294 0 0 0 0 0 0\.569138 0 0 0 0 0 0\.41117 0 0 0 0 0 1 0$/);
});
