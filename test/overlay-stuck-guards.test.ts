import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { getGlobalAvgCues } from '../src/story/globalAvgMotionCues';
import { getGlobalVisualEffectCues } from '../src/story/globalVisualEffects';

const teller = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
const scene = readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
const globalFx = readFileSync(new URL('../src/components/viewer/GlobalVisualEffectOverlay.vue', import.meta.url), 'utf8');

describe('full-stage overlay stuck guards', () => {
  it('clears stale black/white masks on background, eye-open and story-end reveals', () => {
    expect(teller).toContain('function clearActiveMaskOverlay() {');
    expect(teller).toContain('if (backgroundChanged && !currentLineMaskReveal) {');
    expect(teller).toContain('if (currentLineEyeOpen && !currentLineMaskReveal) {');
    expect(teller).toContain('const unresolvedEndCover = scene.value?.unresolvedMaskCounterpart?.();');
    expect(teller).toContain('const preserveEndCover = fxDisplayGateActive.value\n    || activeMaskCover !== null');
    expect(teller).toContain('if (preserveEndCover) {\n    fxDisplayGateActive.value = true;\n    maskCoverBehindContent.value = false;');
    // Line-start reveals (BlackMask2/BlackPoint2/white-out) suppress the clear.
    expect(teller).toContain("if (clip === 'BlackMask2' || clip === 'BlackPoint2') {");
    expect(teller).toContain('pendingBoxGoneVisualGateDeadline = 0;');
  });

  it('resolves a completed BlackPoint cover only while it still exists', () => {
    expect(scene).toContain('function unresolvedMaskCounterpart():');
    expect(scene).toContain("'BlackPoint2' | 'BlackMask2' | 'running' | null");
    expect(scene).toContain('unresolvedMaskCounterpart,');
    expect(scene).toContain("return pointReveal ? 'running' : 'BlackPoint2';");
    // BlackPoint2 ends fully offscreen; never leave stale panels reported as a
    // cover on every later dialogue line.
    expect(scene).toContain("if (request.name === 'BlackPoint2') {");
    expect(scene).toContain('fxBlackPoint.value = null;');
    expect(scene).toContain("if (request.name === 'BlackPoint1') {");
    expect(scene).toContain('fxBlackPointSettled.value = true;');
    expect(scene).toContain("'black-point-settled': fxBlackPointSettled");
    expect(scene).toContain('.prologue-black-point.black-point-settled');
    // BlackMask/RunFast settled black covers keep scripted [blank] dialogue readable.
    expect(scene).toContain("if (request.name === 'BlackMask1') {");
    expect(scene).toContain('fxMaskSettled.value = true;');
    expect(scene).toContain('.prologue-black-mask.mask-cover-settled');
    expect(scene).toContain("'mask-cover-settled': fxMaskSettled");
    // WhiteMask1 settled cover is lowered behind the UI too.
    expect(globalFx).toContain("if (command.kind === 'white-in' && opacity.value > 0) {");
    expect(globalFx).toContain('settled.value = true;');
    expect(globalFx).toContain(':class="{ settled }"');
    expect(globalFx).toContain('.global-visual-fx.settled');
  });

  it('does not run the missing-reveal fallback when a scripted counterpart is ahead', () => {
    expect(teller).toContain('let lineQueuedMaskClip = false;');
    expect(teller).toContain("let queuedMaskReveal: 'BlackPoint2' | 'BlackMask2' | null = null;");
    expect(teller).toContain('function hasScriptedRevealAhead(counterpart:');
    expect(teller).toContain('if (queuedMaskReveal === maskAction) {');
    expect(teller).toContain('if (hasScriptedRevealAhead(maskAction)) {');
    expect(teller).toContain('function resolveStuckCoverFallback() {');
    expect(teller).toContain('scene.value?.unresolvedMaskCounterpart?.()');
    expect(teller).toContain('queueFxClip(maskAction, 1, 0);');
    // The fallback clears with the same transition type that entered.
    expect(teller).toContain("let activeMaskCover: 'BlackPoint1' | 'BlackMask1' | null = null;");
    expect(teller).toContain("activeMaskCover === 'BlackPoint1'");
    expect(teller).toContain("coverCounterpart = 'BlackPoint2';");
    expect(teller).toContain("coverCounterpart = 'BlackMask2';");
    expect(scene).toContain('function flushMaskFx(clips = props.fxClips): void {');
    expect(scene).toContain('flushMaskFx,');
    expect(teller).toContain("kind: 'white-out',");
    expect(teller).toContain("if (hasScriptedRevealAhead('white-out')) {");
    // Scripted [blank] classes are left exactly as authored; no blanket lift.
    expect(teller).not.toContain('blankSuppressedByFallback');
    expect(teller).not.toContain('liftBlankForFallback');
    // Native counterpart on the same raw node can live on a later compiled line.
    expect(teller).toContain("avgAnim.split(';').some((entry) => entry.split(',')[0] === counterpart)");
    expect(teller).toMatch(/entry\.startsWith\(`clip:\$\{counterpart\}`\)/);
  });

  it('skips the missing-reveal pair when the stage background is empty', () => {
    expect(teller).toContain('function hasEmptyBackground(): boolean {');
    expect(teller).toContain("return classes.value.includes('blank') || !isUsableAssetPath(background.value);");
    const fallbackStart = teller.indexOf('function resolveStuckCoverFallback() {');
    const fallbackEnd = teller.indexOf('/** Native AVGBackgroundController.ControlledShake');
    const fallback = teller.slice(fallbackStart, fallbackEnd);
    expect(fallback).toContain('if (hasEmptyBackground()) {');
    expect(fallback).toContain('clearActiveMaskOverlay();');
    // The empty-background guard runs before queueing the counterpart reveal.
    expect(fallback.indexOf('hasEmptyBackground()')).toBeLessThan(
      fallback.indexOf('queueFxClip(maskAction, 1, 0);'),
    );
  });

  it('anchors the chapter-1 BlackPoint1/BlackPoint2 dotted transition pair', () => {
    const cues = getGlobalAvgCues('1-1-1.txt');
    expect(cues.find((cue) => cue.clip === 'BlackPoint1')?.firstCompiledLine).toBe(32);
    expect(cues.find((cue) => cue.clip === 'BlackPoint2')?.firstCompiledLine).toBe(38);
    const story = readFileSync(new URL('../public/stories/1-1-1.txt', import.meta.url), 'utf8').split('\n');
    // Between the pair the script keeps blank-hiding the background while the
    // dialogue and portraits remain the settled state of those turns.
    expect(story[33]).toContain(':classes[blank]');
    expect(story[35]).toContain(':classes[blank]');
    expect(story[39]).toContain(':classes[fade-in !blank]');
  });

  it('clears the node-swap veil when a load fails or returns an empty chunk', () => {
    expect(teller).toContain("if (disposed || s.trim() === '') {\n    clearNodeTransitionTimer();\n    nodeTransitionActive.value = false;");
    const reloadStart = teller.indexOf('await story.reload(s);');
    expect(reloadStart).toBeGreaterThan(-1);
    expect(teller.slice(reloadStart, reloadStart + 360)).toContain(
      'clearNodeTransitionTimer();\n      nodeTransitionActive.value = false;',
    );
  });

  it('keeps FX cues playing while skimming instead of suppressing them', () => {
    expect(scene).toContain('function skipPresentationAnimation() {');
    expect(scene).not.toContain('Held skim suppresses transitions entirely');
    expect(scene).not.toContain(
      'lastPlayedFxRevision = fresh[fresh.length - 1].revision;\n  if (skimReading.value) {',
    );
    const fast = teller.slice(
      teller.indexOf('function requestFastAdvance()'),
      teller.indexOf('async function getGlobalStory'),
    );
    expect(fast).toContain('flushBoxGoneClipsAtAdvance();');
    expect(fast).toContain('pendingFxGateMs = 0;\n  pendingBoxGoneVisualGateDeadline = 0;');
    expect(fast).not.toContain('skipPresentationAnimation');
    expect(fast).not.toContain('skipVisualEffect');
    expect(fast).toContain('advanceAfterDialogHide();');
    expect(fast).toContain('if (nativeShootPanel.value || nativeInputBox.value) {');
  });

  it('anchors duplicate-text visual cues inside their own raw node', () => {
    const cue = (story: string, rawLine: number, kind: string) => (
      getGlobalVisualEffectCues(story)
        .find((entry) => entry.rawLine === rawLine && entry.kind === kind)
    );
    expect(cue('-32-2-2first.txt', 21, 'white-in')?.compiledLine).toBe(80);
    expect(cue('-32-2-2first.txt', 22, 'white-out')?.compiledLine).toBe(82);
    expect(cue('-48-1-3.txt', 42, 'white-in')?.compiledLine).toBe(146);
    expect(cue('-48-1-3.txt', 43, 'white-out')?.compiledLine).toBe(150);
    expect(cue('-64-9-2.txt', 243, 'white-out')?.compiledLine).toBe(872);
    expect(cue('-33-27-1first.txt', 38, 'white-out')?.compiledLine).toBe(130);
    expect(cue('-33-1-1first.txt', 7, 'white-in')?.compiledLine).toBe(30);
  });
});
