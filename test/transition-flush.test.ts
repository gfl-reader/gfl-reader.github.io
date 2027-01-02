import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';
import { commReplacedPortraitOwners, portraitReplacedCommOwners } from '../src/story/spritePresentation';

const teller = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
const scene = readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
const animatedText = readFileSync(new URL('../src/components/viewer/AnimatedText.vue', import.meta.url), 'utf8');
const globalFx = readFileSync(new URL('../src/components/viewer/GlobalVisualEffectOverlay.vue', import.meta.url), 'utf8');
const spriteImage = readFileSync(new URL('../src/components/media/SpriteImage.vue', import.meta.url), 'utf8');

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

  it('preserves an opaque mask cover and clears opposite layers only for reveals', () => {
    expect(scene).toContain('const preservePointCoverOnBlackMask = channel === \'mask\'');
    expect(scene).toContain('const preservePointCoverOnPoint1 = channel === \'mask\'');
    expect(scene).toContain('fxMaskOpacity.value = request.name === \'BlackMask1\'\n            ? Math.max(fxMaskOpacity.value, sampledAlpha)\n            : sampledAlpha;');
    expect(scene).toContain("if (request.name === 'BlackPoint2') {");
    expect(scene).toContain('fxMaskOpacity.value = 0;\n            fxMaskSettled.value = false;');
    expect(scene).toContain('fxBlackPoint.value = blackPointPanels(-1920);\n            fxBlackPointSettled.value = true;');
    // Skipping RunFast completes its shared black mask cover.
    expect(scene).toContain('const finishesRunFast = cameraFxRunner.active?.name === \'RunFast\'');
    expect(scene).toContain('fxMaskOpacity.value = 1;\n      fxMaskSettled.value = false;');
  });

  it('keeps settled covers in the foreground until the stage commit releases them', () => {
    expect(teller).toContain('const maskCoverBehindContent = ref(true);');
    expect(teller).toContain("if (name === 'BlackMask1' || name === 'BlackPoint1' || name === 'RunFast') {\n    maskCoverBehindContent.value = false;");
    expect(teller).toContain("'mask-cover-behind-content': maskCoverBehindContent }");
    expect(teller).toContain('maskCoverBehindContent.value = true;\n      updateLine(line.text, tags, sourceLine);');
    expect(scene).toContain('.story-background.mask-cover-behind-content .prologue-black-mask.mask-cover-settled,');
    expect(scene).toContain('.story-background.mask-cover-behind-content .prologue-black-point.black-point-settled {');
  });

  it('finishes the outgoing cover gate before reading line-start reveal cues', () => {
    const nextStart = teller.indexOf('async function nextLine(option?: number) {');
    const gateWait = teller.indexOf('if (pendingFxGateMs > 0) {', nextStart);
    const applyTag = teller.indexOf('if (cgEffectTag) {\n      applyCgEffectTag(cgEffectTag);', nextStart);
    expect(gateWait).toBeGreaterThan(nextStart);
    expect(applyTag).toBeGreaterThan(gateWait);
    expect(teller.indexOf('if (applyPendingBoxGoneBlank()) {', nextStart)).toBeLessThan(applyTag);
  });

  it('initializes the first opaque eyelid frame before clearing the old mask', () => {
    expect(scene).toContain('const applySample = (elapsedMs: number) => {');
    expect(scene).toContain('if (applySample(0)) {');
    expect(scene).toContain('.story-background.eye-reveal-pending .sprites {');
    expect(teller).toContain('activeMaskCover !== null\n    || unresolvedEndCover === \'running\'');
  });

  it('keeps chosen-branch stage layers hidden until the chosen line commits', () => {
    expect(teller).toContain('pendingStageCommit.value = true;');
    expect(teller).toContain("'transition-content-pending': fxDisplayGateActive || pendingStageCommit,");
    expect(teller).toContain('pendingStageCommit.value = false;\n      maskCoverBehindContent.value = true;\n      updateLine(line.text, tags, sourceLine);');
  });

  it('carries native cue state through the turn and drops outgoing portraits before the next commit', () => {
    expect(teller).toContain('let transitionCueActive = false;');
    expect(teller).toContain('transitionCueActive = true;');
    expect(teller).toContain('&& !transitionCueActive && !deferredBoxGoneCoverOnLine) {\n        resolveStuckCoverFallback();');
    expect(teller).toContain('nativeMaskCueOnTurn || lineQueuedMaskClip || transitionCueActive\n          || currentLineMaskReveal || deferredBoxGoneCoverOnLine,');
    expect(teller).not.toContain('transitionCueActiveAtTurnStart');
    expect(teller).not.toContain('deferredCoverCueOnTurn');
    expect(teller).not.toContain('shouldSuppressPortraitLeave');
    expect(teller).toContain('deferredBoxGoneCoverOnLine = true;');
    expect(teller).toContain('deferredBoxGoneCoverOnLine = false;');
    const avgAnim = teller.slice(
      teller.indexOf('function applyAvgAnimTag'),
      teller.indexOf('function flushBoxGoneClips'),
    );
    expect(avgAnim).toMatch(/if \(\['RunFast', 'BlackPoint1', 'BlackMask1'\]\.includes\(clip\)\) \{\s+deferredBoxGoneCoverOnLine = true;\s+pendingBoxGoneClips\.push\(\{/);
    const leaveGate = teller.indexOf('if (nativeMaskCueOnTurn || lineQueuedMaskClip || currentLineMaskReveal\n        || currentLineEyeOpen || transitionCueActive) {');
    const update = teller.indexOf('updateLine(line.text, tags, sourceLine);', leaveGate);
    expect(leaveGate).toBeGreaterThan(-1);
    expect(update).toBeGreaterThan(leaveGate);
    expect(teller.indexOf('hasDisplayedDialogue = true;', update)).toBeGreaterThan(update);
    expect(teller).toContain('transitionCueActive = false;\n  deferredBoxGoneCoverOnLine = false;\n  currentLineMaskReveal = false;');
  });

  it('detaches marked suppressed leaving portraits and clears the suppression on that patch', () => {
    expect(scene).toContain('function markSuppressedLeavingPortraits() {');
    expect(scene).toContain('function dropSuppressedLeavingPortraits() {');
    expect(scene).toContain('const selector = `.sprites .sprite.');
    expect(scene).toContain('.sprite-leave-active`;');
    expect(scene).toContain('.sprites .sprite.comm-box.sprite-leave-active.sprite-leave-guarded {');
    expect(scene).toContain('let transitionLeaveGeneration = 0;');
    expect(scene).toContain('nextTick(() => {\n    nextTick(() => {\n      if (generation !== transitionLeaveGeneration) {');
    expect(scene).toContain('dropSuppressedLeavingPortraits();\n      transitionLeaveSuppressed.value = false;');
    expect(scene).not.toContain('transitionLeaveTimer');
  });

  it('keeps only marked transition leave nodes hidden across delayed Vue leave frames', () => {
    expect(scene).toContain('const transitionLeaveFrameGuard = ref(false);');
    expect(scene).toContain("'transition-leave-frame-guard': transitionLeaveFrameGuard,");
    expect(scene).toContain('.sprites .sprite-leave-active.sprite-leave-guarded:not(.comm-box),');
    expect(scene).toContain('markSuppressedLeavingPortraits();');
    expect(scene).toContain('clearSuppressedLeavingMarks();');
    expect(scene).toContain('transitionLeaveRaf = window.requestAnimationFrame(guard);');
  });

  it('drops an ordinary portrait at commit when its own comm box replaces it', () => {
    expect(commReplacedPortraitOwners(['AR15Mod'], ['NPC-AngeStreet:comm', 'AR15Mod:comm']))
      .toEqual(['AR15Mod']);
    expect(commReplacedPortraitOwners(['AR15Mod', 'AN94'], ['AN94', 'AR15Mod:comm']))
      .toEqual(['AR15Mod']);
    expect(commReplacedPortraitOwners(['AR15Mod#0'], ['AR15Mod:comm']))
      .toEqual(['AR15Mod']);
    expect(commReplacedPortraitOwners(['AR15Mod'], ['AN94'])).toEqual([]);
    expect(commReplacedPortraitOwners(['AR15Mod:comm'], ['AR15Mod'])).toEqual([]);
    expect(commReplacedPortraitOwners(['AR15Mod'], ['AR15Mod'])).toEqual([]);
    expect(scene).toContain('function dropLeavingPortraitsReplacedByComm(');
    expect(scene).toContain('commReplacedPortraitOwners(previous ?? [], current),');
    expect(scene).toContain("querySelectorAll('.sprites .sprite-leave-active:not(.comm-box)')");
    expect(scene).toContain("}, { flush: 'post' });");
    expect(scene).toContain(':portrait-key="portraitKeys[i]"');
    expect(spriteImage).toContain('portraitKey?: string,');
    expect(spriteImage).toContain(':data-portrait-key="portraitKey"');
  });

  it('hands a comm→stage same-owner replacement the portrait at rest', () => {
    expect(portraitReplacedCommOwners(['NPC-Scalper:comm'], ['ColtWalker:comm', 'NPC-Scalper']))
      .toEqual(['NPC-Scalper']);
    expect(portraitReplacedCommOwners(['AR15Mod'], ['AR15Mod:comm'])).toEqual([]);
    expect(scene).toContain('const commHandoffOwners = ref<Set<string>>(new Set());');
    expect(scene).toContain('portraitReplacedCommOwners(previous ?? [], current),');
    expect(scene).toContain(':handoff-from-comm="isCommToStageHandoff(i)"');
    expect(scene).toContain(':framed="isSpriteFramed(i)"');
    expect(teller).toContain(':framed-keys="presentedFramedPortraitKeys"');
    expect(spriteImage).toContain('handoffFromComm?: boolean,');
    expect(spriteImage).toContain("'comm-handoff-enter': handoffFromComm,");
    expect(spriteImage).toContain('.sprite.comm-handoff-enter.sprite-enter-from {');
    expect(spriteImage).toContain('.sprite.comm-handoff-enter.sprite-enter-active {\n  transition: none;\n}');
    expect(spriteImage).toContain('if (commArt.value?.skipCommCssMotion?.()) skipped = true;');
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
    expect(teller).toContain('const unresolvedEndCover = scene.value?.unresolvedMaskCounterpart?.();');
    expect(teller).toContain('const preserveEndCover = fxDisplayGateActive.value\n    || activeMaskCover !== null');
    expect(teller).toContain('if (preserveEndCover) {\n    fxDisplayGateActive.value = true;\n    maskCoverBehindContent.value = false;');
    expect(teller).toContain('} else {\n    visualFxCommand.value = null;\n    scene.value?.cancelMaskFx?.();\n    fxDisplayGateActive.value = false;\n    maskCoverBehindContent.value = true;\n  }');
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
