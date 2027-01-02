import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const teller = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
const scene = readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
const animatedText = readFileSync(new URL('../src/components/viewer/AnimatedText.vue', import.meta.url), 'utf8');
const globalFx = readFileSync(new URL('../src/components/viewer/GlobalVisualEffectOverlay.vue', import.meta.url), 'utf8');

describe('transition flush invariants', () => {
  it('landing a skipped transition gate finishes active mask clips before releasing', () => {
    expect(teller).toContain('if (fxGateResolve && scene.value?.hasActiveMaskFx?.()) {');
    expect(teller).toContain('scene.value.flushMaskFx?.(fxClips.value);');
    const gateFlush = teller.indexOf('if (fxGateResolve && scene.value?.hasActiveMaskFx?.())');
    const release = teller.indexOf('if (fxGateResolve) {\n    clearFxGate();\n    return;');
    expect(gateFlush).toBeGreaterThan(-1);
    expect(release).toBeGreaterThan(gateFlush);
    expect(scene).toContain('function hasActiveMaskFx(): boolean {');
    expect(scene).toContain('hasActiveMaskFx,');
    // A RunFast camera clip still owns the shared mask alpha; flushing an
    // older mask log entry must not overwrite its live cover.
    expect(scene).toContain('if (cameraRunFast && !hadActiveMask) {');
  });

  it('switching mask clip families drops the stale opposite overlay after the first sample', () => {
    expect(scene).toContain('fxBlackPoint.value = frame.blackPointX === null');
    expect(scene).toContain('fxMaskOpacity.value = 0;\n          fxMaskSettled.value = false;');
    expect(scene).toContain('fxMaskOpacity.value = Math.min(1, Math.max(0, frame.blackMaskAlpha));\n          fxBlackPoint.value = null;\n          fxBlackPointSettled.value = false;');
    // Skipping RunFast completes its shared black mask cover.
    expect(scene).toContain('const finishesRunFast = cameraFxRunner.active?.name === \'RunFast\'');
    expect(scene).toContain('fxMaskOpacity.value = 1;\n      fxMaskSettled.value = false;');
  });

  it('carries native cue state through the turn and drops outgoing portraits before the next commit', () => {
    expect(teller).toContain('let transitionCueActive = false;');
    expect(teller).toContain('transitionCueActive = true;');
    expect(teller).toContain('&& !transitionCueActive) {\n        resolveStuckCoverFallback();');
    expect(teller).toContain('nativeMaskCueOnTurn || lineQueuedMaskClip || transitionCueActive\n          || currentLineMaskReveal,');
    const leaveGate = teller.indexOf('if (nativeMaskCueOnTurn || lineQueuedMaskClip || currentLineMaskReveal\n        || currentLineEyeOpen || transitionCueActive) {');
    const update = teller.indexOf('updateLine(line.text, tags);\n      hasDisplayedDialogue = true;\n      transitionCueActive = false;');
    expect(leaveGate).toBeGreaterThan(-1);
    expect(update).toBeGreaterThan(leaveGate);
    expect(teller).toContain('transitionCueActive = false;\n  currentLineMaskReveal = false;');
  });

  it('detaches suppressed leaving portraits so rapid taps cannot resurrect them', () => {
    expect(scene).toContain('function dropSuppressedLeavingPortraits() {');
    expect(scene).toContain("querySelectorAll('.sprites .sprite-leave-active')");
    expect(scene).toContain('.story-background.transition-leave-suppressed .sprites .sprite.comm-box.sprite-leave-active,');
    expect(scene).toContain('nextTick(dropSuppressedLeavingPortraits);');
    expect(scene).toContain('dropSuppressedLeavingPortraits();\n    transitionLeaveSuppressed.value = false;');
  });

  it('defers the blank/stage clear until the box-gone cover has fully covered the screen', () => {
    expect(teller).toContain('let pendingBoxGoneBlankFlush = false;');
    expect(teller).toContain('pendingBoxGoneBlankFlush = true;');
    expect(teller).toContain('function applyPendingBoxGoneBlank(): boolean {');
    expect(teller).toContain(' * Apply the deferred blank frame only after the box-gone cover has fully');
    expect(teller).toContain('scene.value.flushMaskFx?.(fxClips.value);');
    expect(teller).toContain('function waitTransitionPaintFrames(count = 3): Promise<void> {');
    expect(teller).toContain('if (pendingFxGateMs <= 0 && applyPendingBoxGoneBlank()) {');
    expect(teller).toContain('if (applyPendingBoxGoneBlank()) {\n      const blankGeneration = loadGeneration;\n      // eslint-disable-next-line no-await-in-loop\n      await waitTransitionPaintFrames();');
    expect(teller).toContain('applyPendingBoxGoneBlank();\n  if (fxGateResolve) {');
    expect(teller).toContain('// Release a box-gone blankout hold when the incoming line is ready.');
    const defer = teller.indexOf('pendingBoxGoneBlankFlush = true;');
    const helper = teller.indexOf('function applyPendingBoxGoneBlank(): boolean {');
    const release = teller.indexOf('// Release a box-gone blankout hold when the incoming line is ready.');
    expect(helper).toBeGreaterThan(-1);
    expect(release).toBeGreaterThan(helper);
    expect(defer).toBeGreaterThan(-1);
  });

  it('advancing over a still-revealing textbox collapses it without painting the rest pose', () => {
    expect(scene).toContain('let interruptRevealForAdvance = false;');
    expect(scene).toContain('if (interruptRevealForAdvance) {\n    // The incoming DialogueBoxIn was cancelled by this advance');
    expect(scene).toContain('collapseDialogImmediately();\n    onDone();\n    return true;');
    expect(scene).toContain('interruptRevealForAdvance = true;');
    expect(scene).toContain('queueMicrotask(() => { interruptRevealForAdvance = false; });');
    expect(scene).toContain('interruptRevealForAdvance = false;\n  dialogWordVisible.value = false;\n  dialogPreReveal.value = true;');
  });

  it('a skipped white-in lands on the settled opaque white cover', () => {
    expect(globalFx).toContain('function skipVisualEffect(): boolean {');
    expect(globalFx).toContain("if (command.kind === 'white-in') {");
    expect(globalFx).toContain('opacity.value = 1;\n    visible.value = true;\n    settled.value = true;');
  });

  it('starts the first typewriter glyph in the same commit as the new line text', () => {
    expect(animatedText).toContain('popChar(expectedGeneration, i + 1, 0);');
    expect(animatedText).toContain('popChar(myGeneration, 0, 0);');
    expect(animatedText).toContain('popChar(generation, 0, 0);');
    expect(animatedText).not.toContain('nextTick(() => requestAnimationFrame(() => popChar');
  });

  it('node swaps hide the old dialog and wait for the opaque veil frame', () => {
    expect(teller).toContain('scene.value?.prepareDialogForVideo?.();\n  // Hide the previous story\'s end/resume overlays immediately;');
    expect(teller).toContain('window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));');
    // Skim keeps the open box only outside transition gates / node swaps.
    expect(scene).toContain('.story-background.skim-reading.transition-content-pending .dialog,');
    expect(scene).toContain('.story-background.skim-reading.dialog-awaiting-reveal .dialog,');
  });

  it('node swaps start the cross-node fade while the outgoing closing animations play', () => {
    expect(teller).toContain('async function playNodeClosingAnimations() {');
    expect(teller).toContain('const closing = nodeTransitionActive.value\n      ? Promise.resolve()\n      : playNodeClosingAnimations();');
    const closingStart = teller.indexOf('const closing = nodeTransitionActive.value');
    const veilCall = teller.indexOf('await coverNodeTransition(generation);');
    const closingFinish = teller.indexOf('await closing;');
    expect(closingStart).toBeGreaterThan(-1);
    expect(veilCall).toBeGreaterThan(closingStart);
    expect(closingFinish).toBeGreaterThan(veilCall);
    // Portraits and comm cards leave via TransitionGroup while the veil fades,
    // waiting only for the enabled native fade/hide durations.
    expect(teller).toContain('spriteCloseMs = Math.max(spriteCloseMs, NATIVE_PORTRAIT_MOVE_MS);');
    expect(teller).toContain('spriteCloseMs = Math.max(spriteCloseMs, COMM_BOX_SLIDE_MS);');
    expect(teller).toContain('clearPortraitDelayTimers();\n    heldPortraitKeys.value = [];\n    presentedSprites.value = [];');
    // Leaving nodes keep their closing transitions while the node veil is active.
    expect(scene).toContain('.story-background.is-node-switching .sprites .sprite:not(.sprite-leave-active),');
    // The scene collapses a still-open box (or fades centered narration) and
    // skips a box that is already pre-reveal/held at its collapsed pose.
    expect(scene).toContain('function playNodeClosing(onDone: () => void): boolean {');
    expect(scene).toContain('if (props.history || props.hideText || props.hideDialogue\n    || dialogPreReveal.value || heldDialogAnimations.length > 0) {\n    return false;\n  }');
    expect(scene).toContain('if (props.narratorMode) {\n    return playNarratorExit(onDone);\n  }\n  return playDialogHide(onDone);');
    expect(scene).toContain('suppressTransitionPortraitLeave,\n  playNodeClosing,\n});');
  });

  it('keeps a scripted box-gone end cover held instead of flashing the old scene', () => {
    expect(teller).toContain('const preserveEndCover = fxDisplayGateActive.value;');
    expect(teller).toContain('if (!preserveEndCover) {\n    visualFxCommand.value = null;\n    scene.value?.cancelMaskFx?.();\n    fxDisplayGateActive.value = false;\n  }');
  });

  it('a press on a blank held reveal shows the whole line instead of advancing', () => {
    const nextStart = scene.indexOf('function next() {');
    const nextEnd = scene.indexOf('\n}', nextStart);
    const nextSource = scene.slice(nextStart, nextEnd);
    expect(nextSource).toContain("const revealWasRunning = runningDialog?.direction === 'in';");
    expect(nextSource.indexOf('skipDialogTransition()'))
      .toBeLessThan(nextSource.indexOf('animatedText.value?.skip()'));
    expect(nextSource).toContain('if (revealWasRunning) {\n    return;\n  }');
    expect(nextSource.lastIndexOf("emit('click');"))
      .toBeGreaterThan(nextSource.indexOf('if (revealWasRunning) {'));
  });
});
