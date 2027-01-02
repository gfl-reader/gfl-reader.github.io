import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('post-PV textbox reveal delay', () => {
  const url = new URL('../src/components/viewer/StoryTeller.vue', import.meta.url);
  const teller = fs.readFileSync(url, 'utf8');

  it('holds the next textbox about one second after an inline movie', () => {
    expect(teller).toContain('postVideoRevealDeadline = performance.now() + 1000;');
    expect(teller).toContain(
      'if (!waitedCredits && !waitedSlowShock && !waitedOldEd\n        && resolvedEffects.value.textbox.enabled) {',
    );
    const gate = teller.indexOf('await waitFxGate(remainingMs);');
    const reveal = teller.indexOf('updateLine(line.text, tags, sourceLine);');
    expect(gate).toBeGreaterThan(-1);
    expect(reveal).toBeGreaterThan(gate);
  });

  it('is skipped when textbox motion is disabled and reset with the scene', () => {
    expect(teller).toContain('if (remainingMs > 0) {\n          const gateGeneration = loadGeneration;');
    const reset = teller.slice(
      teller.indexOf('function resetCgEffects() {'),
      teller.indexOf('function applyControllerShakeTag', teller.indexOf('function resetCgEffects() {')),
    );
    expect(reset).toContain('hasDisplayedDialogue = false;');
    expect(reset).toContain('postVideoRevealDeadline = 0;');
    // Advance/held skip clear the shared waitFxGate promise immediately.
    expect(teller).toContain('if (fxGateResolve) {\n    clearFxGate();\n    return;\n  }');
  });

  it('holds non-blocking inline movies and reveals the next line after the beat', () => {
    expect(teller).toContain('if (videoRuntime.blocksNextLine || videoRuntime.active !== null) {');
    expect(teller).toContain('const waitedSlowShock = videoRuntime.slowShock !== null;');
    // The Slow Shock film ends its node: no extra beat before the next node.
    expect(teller).toContain(
      'if (!waitedCredits && !waitedSlowShock && !waitedOldEd\n        && resolvedEffects.value.textbox.enabled) {',
    );
  });

  it('collapses the textbox through a movie and plays its appearance animation after', () => {
    const scene = fs.readFileSync(
      new URL('../src/components/viewer/StoryScene.vue', import.meta.url),
      'utf8',
    );
    const block = teller.slice(
      teller.indexOf('if (videoRuntime.blocksNextLine || videoRuntime.active !== null) {'),
      teller.indexOf('const videoGeneration = loadGeneration;', teller.indexOf('if (videoRuntime.blocksNextLine')),
    );
    expect(block).toContain('scene.value?.prepareDialogForVideo?.();');
    expect(block.indexOf('prepareDialogForVideo'))
      .toBeLessThan(teller.indexOf('await waitForVideo();', teller.indexOf('if (videoRuntime.blocksNextLine')));
    expect(scene).toContain('function prepareDialogForVideo() {');
    const prepare = scene.slice(
      scene.indexOf('function prepareDialogForVideo() {'),
      scene.indexOf('function dialogMotionEnabled()'),
    );
    expect(prepare).toContain('clearHeldDialogAnimations();');
    expect(prepare).toContain('nodeRevealPending.value = false;');
    expect(prepare).toContain('eyeRevealPending.value = false;');
    expect(prepare).toContain('suppressNextDialogReveal = false;');
    expect(prepare).toContain('dialogPreReveal.value = true;');
    expect(scene).toContain(
      'prepareDialogForVideo,\n  prepareCutinReveal,\n  cancelCutinReveal,\n  revealAfterCutin,\n  keepDialogOpenForNextLine,',
    );
    // Boss cut-ins hold the curtain, prepare the reaction line hidden, and
    // reveal portraits/textbox like a fresh node instead of the 1s blank gate.
    expect(teller).toContain('playBossCutinSequence([cutin], { holdCurtain: true })');
    expect(teller).toContain('scene.value?.revealAfterCutin?.();');
    expect(scene).toContain('function prepareCutinReveal() {');
    expect(scene).toContain('function revealAfterCutin() {');
  });

  it('fades the video overlay out before returning to the story', () => {
    const layer = fs.readFileSync(
      new URL('../src/components/viewer/StoryVideoLayer.vue', import.meta.url),
      'utf8',
    );
    expect(layer).toContain('<transition name="pv-overlay">');
    expect(layer).toContain('.pv-overlay-leave-active {\n  transition: opacity 280ms ease;');
    expect(layer).toContain('.pv-overlay-leave-to {\n  opacity: 0;\n}');
    expect(layer).toContain(
      '.story-background.motion-disabled .pv-overlay-leave-active {\n  transition: none;\n}',
    );
  });
});
