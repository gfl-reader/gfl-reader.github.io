import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { isContinuumTurbulenceStory } from '../src/story/globalAvgMotionCues';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const storyLine = (story: string, line: number) => (
  read(`public/stories/${story}`).split('\n')[line - 1]
);
const avgAnim = (line: string) => /:avg_anim\[([^\]]*)\]/.exec(line)?.[1] ?? '';
const hasBlackCue = (line: string) => /BlackMask|BlackPoint/.test(avgAnim(line));

describe('textbox and reading-order polish', () => {
  it('fades the side width-extension pill together with the dialogue frame', () => {
    const scene = read('src/components/viewer/StoryScene.vue');
    expect(scene).toContain('ref="resizeHandleSide"');
    const collapse = scene.slice(
      scene.indexOf('function dialogCollapseAnimations('),
      scene.indexOf('function playDialogReveal('),
    );
    expect(collapse).toContain('keyframes.box.map(({ offset, opacity }) => ({');
    expect(collapse).toContain('resizeHandleSide.value.animate(boxOpacity, {');
    expect(collapse).toContain('resizeHandleSide.value.animate(boxOpacity, {');
  });

  it('shrinks long dialogue text to fit the current box without changing settings or box height', () => {
    const scene = read('src/components/viewer/StoryScene.vue');
    const fit = scene.slice(
      scene.indexOf('function applyTextFit()'),
      scene.indexOf('function scheduleTextFit()'),
    );
    expect(scene).toContain('const MIN_TEXT_FIT = 0.1;');
    expect(scene).toContain('const ABSOLUTE_MIN_TEXT_FIT = 0.05;');
    expect(fit).toContain('textOverflows(measure)');
    expect(fit).toContain("dialog.style.setProperty('--dialog-text-fit', String(fit));");
    expect(fit).toContain('if (resizing.value || boxResizing)');
    expect(scene).toContain('class="text text-measure"');
    expect(scene).toContain('v-html="textHtml"');
    expect(scene).toContain('* var(--dialog-text-fit, 1)');
    expect(scene).toContain('textFitObserver.observe(textBox.value)');
    // Measurement twin matches .text's exact content box; normal reading never scrolls.
    const measure = scene.slice(
      scene.indexOf('.dialog .text-measure {'),
      scene.indexOf('.dialog .text.is-typing {'),
    );
    expect(measure).toContain('margin: 0;');
    const text = scene.slice(
      scene.indexOf('.dialog .text {'),
      scene.indexOf('.dialog .text::-webkit-scrollbar {'),
    );
    expect(text).toContain('overflow: hidden;');
    expect(text).not.toContain('overflow-y: auto;');
    expect(scene).not.toContain("root.style.setProperty('--reader-text-fit'");
  });

  it('keeps Continuum Turbulence choice prompts steady without a pre-choice blackout', () => {
    expect(isContinuumTurbulenceStory('-24-2-1.txt')).toBe(true);
    expect(isContinuumTurbulenceStory('-26-9-1.txt')).toBe(true);
    expect(isContinuumTurbulenceStory('-11-1-4-point9245.txt')).toBe(false);

    // Native BlackMask/BlackPoint cues on the yellow pre-choice briefing lines
    // are baked out of the mirrored :avg_anim[...] directives.
    ([
      ['-24-2-1.txt', 96],
      ['-24-12-1.txt', 94],
      ['-24-6-1.txt', 80],
    ] as const).forEach(([story, line]) => {
      const prompt = storyLine(story, line);
      expect(prompt).toContain('#fff775');
      expect(hasBlackCue(prompt)).toBe(false);
    });
    // -26-2-1.txt line 124 is the final 416 line before choices (no yellow text).
    const lastTurn = storyLine('-26-2-1.txt', 124);
    expect(lastTurn).not.toContain('#fff775');
    expect(hasBlackCue(lastTurn)).toBe(false);

    // Non-prompt CT lines keep their native baked BlackMask/BlackPoint cues.
    expect(avgAnim(storyLine('-24-2-1.txt', 20))).toContain('BlackMask1');
    expect(avgAnim(storyLine('-24-2-1.txt', 86))).toContain('BlackPoint1');
    expect(avgAnim(storyLine('-24-2-1.txt', 90))).toContain('BlackPoint2');
    expect(avgAnim(storyLine('-24-12-1.txt', 34))).toContain('BlackMask1');
    expect(avgAnim(storyLine('-24-12-1.txt', 86))).toContain('BlackPoint1');
    expect(avgAnim(storyLine('-24-6-1.txt', 76))).toContain('BlackMask1');
    expect(avgAnim(storyLine('-26-2-1.txt', 36))).toContain('BlackMask1');

    const teller = read('src/components/viewer/StoryTeller.vue');
    expect(teller).not.toContain('stripChoicePromptBlackMasks(');
  });

  it('hides the pre-choice dialogue immediately on option selection', () => {
    const teller = read('src/components/viewer/StoryTeller.vue');
    const scene = read('src/components/viewer/StoryScene.vue');
    const choose = teller.slice(
      teller.indexOf('function chooseDisplayedOption(option: number) {'),
      teller.indexOf('function applySnapshot(snapshot: StorySnapshot) {'),
    );
    expect(choose).toContain("emit('option-selected', {");
    expect(choose).toContain('text: stripHtml(chosen.option?.text ?? \'\'),');
    expect(choose.indexOf("emit('option-selected', {"))
      .toBeLessThan(choose.indexOf('options.value = [];'));
    expect(choose).toContain('requestNextLine(option);');
    const request = teller.slice(
      teller.indexOf('function requestNextLine('),
      teller.indexOf('function requestFastAdvance()'),
    );
    const choice = request.slice(
      request.indexOf('if (option !== undefined) {'),
      request.indexOf('if (fxGateResolve) {'),
    );
    expect(choice).toContain('scene.value?.collapseDialogImmediately?.();');
    expect(request).toContain(
      'if (ended.value || !dialogMotionEnabled() || option !== undefined) {\n'
      + '    flushBoxGoneClipsAtAdvance();\n'
      + '    advanceAfterDialogHide(option);',
    );
    expect(scene).toContain('function collapseDialogImmediately() {');
    expect(scene).toContain('dialogPreReveal.value = true;');
    expect(scene).toContain('collapseDialogImmediately,');
  });

  it('spaces out the main story / minor events tab row labels', () => {
    const home = read('src/components/simulator/ReadingOrderView.vue');
    expect(home).toContain('letter-spacing:.14em;');
    const tab = home.slice(home.indexOf('.tab {'), home.indexOf('.tab:after'));
    expect(tab).toContain('letter-spacing:.14em;');
    expect(tab).not.toContain('letter-spacing:.06em;');
  });
});
