import { readFileSync } from 'node:fs';
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';

import {
  ADVANCE_HOLD_INITIAL_DELAY_MS,
  ADVANCE_HOLD_INTERVAL_MS,
  AdvanceHoldLoop,
  isAdvanceHoldKeyDown,
  isAdvanceKey,
  isStoryAdvanceContext,
} from '../src/story/advanceHold';
import { GamepadInput, type GamepadSnapshot } from '../src/story/gamepad';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const teller = read('../src/components/viewer/StoryTeller.vue');
const scene = read('../src/components/viewer/StoryScene.vue');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const gamepadControls = read('../src/components/simulator/GamepadControls.vue');
const spriteImage = read('../src/components/media/SpriteImage.vue');
const commBox = read('../src/components/media/CommBoxArt.vue');
const globalFx = read('../src/components/viewer/GlobalVisualEffectOverlay.vue');
const dirty = read('../src/components/viewer/CgEffectsLayer.vue');

function padWith(pressedButtons: number[]): GamepadSnapshot {
  const buttons = Array.from({ length: 16 }, (_, index) => ({
    pressed: pressedButtons.includes(index),
    value: pressedButtons.includes(index) ? 1 : 0,
  }));
  return {
    id: 'standard-pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    buttons,
    axes: [0, 0],
  };
}

describe('advance hold key eligibility', () => {
  it('accepts only fresh, unmodified Space/Enter keydowns', () => {
    expect(isAdvanceHoldKeyDown({ key: ' ', code: 'Space' })).toBe(true);
    expect(isAdvanceHoldKeyDown({ key: 'Enter', code: 'Enter' })).toBe(true);
    expect(isAdvanceHoldKeyDown({ key: 'Spacebar', code: 'Space' })).toBe(true);
    expect(isAdvanceHoldKeyDown({ key: ' ', repeat: true })).toBe(false);
    expect(isAdvanceHoldKeyDown({ key: ' ', shiftKey: true })).toBe(false);
    expect(isAdvanceHoldKeyDown({ key: ' ', altKey: true })).toBe(false);
    expect(isAdvanceHoldKeyDown({ key: ' ', ctrlKey: true })).toBe(false);
    expect(isAdvanceHoldKeyDown({ key: ' ', metaKey: true })).toBe(false);
    expect(isAdvanceHoldKeyDown({ key: 'a', code: 'KeyA' })).toBe(false);
    expect(isAdvanceHoldKeyDown({ key: 'Escape' })).toBe(false);
  });

  it('recognises Space/Enter keyup even if a modifier changed while held', () => {
    expect(isAdvanceKey({ key: ' ' })).toBe(true);
    expect(isAdvanceKey({ key: 'Enter' })).toBe(true);
    expect(isAdvanceKey({ key: 'Enter', shiftKey: true })).toBe(true);
    expect(isAdvanceKey({ code: 'Space' })).toBe(true);
    expect(isAdvanceKey({ key: ' ', code: 'Space' })).toBe(true);
    expect(isAdvanceKey({ key: 'a', code: 'KeyA' })).toBe(false);
  });

  it('only treats story-body key events as reading context', () => {
    expect(isStoryAdvanceContext('BODY', 'BODY')).toBe(true);
    expect(isStoryAdvanceContext('DIV', 'BODY')).toBe(true);
    expect(isStoryAdvanceContext('BODY', 'BUTTON')).toBe(false);
    expect(isStoryAdvanceContext('INPUT', 'INPUT')).toBe(false);
    expect(isStoryAdvanceContext('TEXTAREA', 'BODY')).toBe(false);
    expect(isStoryAdvanceContext('SELECT', 'BODY')).toBe(false);
    expect(isStoryAdvanceContext('DIV', 'BODY', true)).toBe(false);
  });
});

describe('AdvanceHoldLoop cadence and lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits for the initial delay, repeats around 100ms, and stops on a false tick', () => {
    expect(ADVANCE_HOLD_INTERVAL_MS).toBeGreaterThanOrEqual(60);
    expect(ADVANCE_HOLD_INTERVAL_MS).toBeLessThanOrEqual(80);
    expect(ADVANCE_HOLD_INITIAL_DELAY_MS).toBeGreaterThan(500);
    let ticks = 0;
    const loop = new AdvanceHoldLoop({
      onTick: () => {
        ticks += 1;
        return ticks < 4;
      },
    });
    expect(loop.start('keyboard')).toBe(true);
    expect(loop.active).toBe(true);
    expect(loop.heldBy).toBe('keyboard');
    expect(loop.start('gamepad')).toBe(false);
    vi.advanceTimersByTime(ADVANCE_HOLD_INITIAL_DELAY_MS - 1);
    expect(ticks).toBe(0);
    vi.advanceTimersByTime(1);
    expect(ticks).toBe(1);
    vi.advanceTimersByTime(ADVANCE_HOLD_INTERVAL_MS);
    expect(ticks).toBe(2);
    vi.advanceTimersByTime(ADVANCE_HOLD_INTERVAL_MS * 2);
    expect(ticks).toBe(4);
    expect(loop.active).toBe(false);
    expect(loop.heldBy).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(ticks).toBe(4);
  });

  it('releases by source, ignores other sources, and stops immediately on blur/unmount', () => {
    const ticks: number[] = [];
    const loop = new AdvanceHoldLoop({
      initialDelayMs: 100,
      intervalMs: 50,
      onTick: () => { ticks.push(Date.now()); },
    });
    loop.start('keyboard');
    vi.advanceTimersByTime(100);
    expect(ticks).toHaveLength(1);
    // A gamepad release must not stop a keyboard hold.
    expect(loop.release('gamepad')).toBe(false);
    expect(loop.active).toBe(true);
    vi.advanceTimersByTime(50);
    expect(ticks).toHaveLength(2);
    expect(loop.release('keyboard')).toBe(true);
    expect(loop.active).toBe(false);
    vi.advanceTimersByTime(500);
    expect(ticks).toHaveLength(2);
    // Restart, then force-stop (window blur / visibility hidden / unmount).
    expect(loop.start('gamepad')).toBe(true);
    vi.advanceTimersByTime(100);
    expect(ticks).toHaveLength(3);
    loop.stop();
    expect(loop.active).toBe(false);
    vi.advanceTimersByTime(500);
    expect(ticks).toHaveLength(3);
    // stop/release when idle are harmless.
    expect(loop.release('keyboard')).toBe(false);
    loop.stop();
  });

  it('keeps repeating while the tick returns void/true', () => {
    let ticks = 0;
    const loop = new AdvanceHoldLoop({
      initialDelayMs: 10,
      intervalMs: 10,
      onTick: () => { ticks += 1; },
    });
    loop.start('phone');
    vi.advanceTimersByTime(75);
    expect(ticks).toBeGreaterThanOrEqual(3);
    expect(loop.active).toBe(true);
    loop.release('phone');
  });

  it('notifies onStop once for tick-false, release and force-stop', () => {
    let stops = 0;
    let ticks = 0;
    const loop = new AdvanceHoldLoop({
      initialDelayMs: 10,
      intervalMs: 10,
      onTick: () => {
        ticks += 1;
        return ticks < 2;
      },
      onStop: () => { stops += 1; },
    });
    loop.start('keyboard');
    vi.advanceTimersByTime(30);
    expect(ticks).toBe(2);
    expect(stops).toBe(1);
    loop.start('keyboard');
    loop.release('keyboard');
    expect(stops).toBe(2);
    loop.start('gamepad');
    loop.stop();
    loop.stop();
    expect(stops).toBe(3);
    vi.advanceTimersByTime(1000);
    expect(stops).toBe(3);
  });

  it('rapidly advances held Space at a controlled cadence without animation waits', () => {
    const advances: number[] = [];
    const loop = new AdvanceHoldLoop({
      onTick: () => { advances.push(Date.now()); },
    });
    const start = Date.now();
    loop.start('keyboard');
    vi.advanceTimersByTime(ADVANCE_HOLD_INITIAL_DELAY_MS + ADVANCE_HOLD_INTERVAL_MS * 4);
    expect(advances).toHaveLength(5);
    const gaps = advances.slice(1).map((time, index) => time - advances[index]!);
    gaps.forEach((gap) => {
      expect(gap).toBeGreaterThanOrEqual(60);
      expect(gap).toBeLessThanOrEqual(80);
    });
    expect(advances[0]! - start).toBe(ADVANCE_HOLD_INITIAL_DELAY_MS);
    loop.release('keyboard');
  });
});

describe('gamepad A held state', () => {
  it('reports held sources without turning advance into an engine repeat', () => {
    const engine = new GamepadInput();
    const held = padWith([0]);
    expect(engine.update([held], 0)).toEqual(['advance']);
    expect(engine.isActionHeld('advance')).toBe(true);
    expect(engine.update([held], 10_000)).toEqual([]);
    expect(engine.isActionHeld('advance')).toBe(true);
    expect(engine.update([padWith([])], 10_016)).toEqual([]);
    expect(engine.isActionHeld('advance')).toBe(false);
  });
});

describe('hold-to-advance reader wiring', () => {
  it('StoryTeller installs keydown/keyup/blur/visibility listeners and releases on unmount', () => {
    expect(teller).toContain('const advanceHold = new AdvanceHoldLoop({\n  onTick: advanceHoldTick,\n  onStop: endSkimReading,\n});');
    expect(teller).toContain('if (props.inactive || !isAdvanceKey(event) || !storyAdvanceKeyContext(event)) {');
    expect(teller).toContain('if (!isAdvanceHoldKeyDown(event)) {');
    expect(teller).toContain('if (event.repeat === true) {');
    expect(teller).toContain('advanceHold.start(\'keyboard\')');
    expect(teller).toContain('advanceHold.release(\'keyboard\')');
    expect(teller).toContain('advanceHold.release(\'gamepad\')');
    expect(teller).toContain('document.addEventListener(\'keydown\', handleAdvanceKeyDown);');
    expect(teller).toContain('document.addEventListener(\'keyup\', handleAdvanceKeyUp);');
    expect(teller).toContain('window.addEventListener(\'blur\', handleWindowBlur);');
    expect(teller).toContain('function handleWindowBlur() {\n  releaseAdvanceHold();');
    expect(teller).toContain('releaseAdvanceHold();\n    flushOnExit();');
    expect(teller).toContain('document.addEventListener(ADVANCE_HOLD_START_EVENT, handleGamepadAdvanceHoldStart);');
    expect(teller).toContain('document.addEventListener(ADVANCE_HOLD_END_EVENT, handleGamepadAdvanceHoldEnd);');
    expect(teller).toContain('document.removeEventListener(\'keydown\', handleAdvanceKeyDown);');
    expect(teller).toContain('document.removeEventListener(\'keyup\', handleAdvanceKeyUp);');
    expect(teller).toContain('window.removeEventListener(\'blur\', handleWindowBlur);');
    expect(teller).toContain('onUnmounted(() => {\n  disposed = true;\n  releaseAdvanceHold();');
    expect(teller).toContain('function releaseAdvanceHold() {\n  advanceHold.stop();\n}');
  });

  it('drives physical keys from keydown, skips motion only on advance, and keeps modal/lock guards', () => {
    expect(teller).toContain('event.preventDefault();\n  if (settings.holdToSkim) {');
    expect(teller).toContain('scene.value?.advanceFromKey?.();');
    expect(teller).toContain('function advanceHoldTick(): boolean {');
    expect(teller).toContain('if (showingHistory.value || showResumePrompt.value) {\n    return false;\n  }');
    expect(teller).toContain('if (videoRuntime.credits) {');
    expect(teller).toContain(
      'if (videoRuntime.credits) {\n'
      + '    // Scrolling credits advance automatically at the end; skip input must not\n'
      + '    // dismiss them or repeat into the dialogue hidden underneath.\n'
      + '    return false;\n  }',
    );
    expect(teller).toContain(
      '// Skimming must not dismiss or skip a movie; stop the hold so it cannot\n'
      + '    // keep repeating into dialogue hidden underneath either.\n    return false;',
    );
    expect(teller).toContain('return scene.value?.advanceFast?.() ?? true;');
    const requestSource = teller.slice(
      teller.indexOf('function requestNextLine'),
      teller.indexOf('async function getGlobalStory'),
    );
    expect(requestSource).toContain('if (showingHistory.value) {');
    expect(requestSource).toContain('if (navigationPending.value || preloading.value || props.loading\n    || nodeTransitionActive.value) {');
    expect(requestSource).toContain('if (videoRuntime.credits) {');
    expect(requestSource).toContain(
      'if (activeVideo.value || activeEndingMarker.value || activeSlowShock.value\n'
      + '    || activeNativeOldEd.value || videoRuntime.active !== null || videoRuntime.waiting) {',
    );
    expect(requestSource).not.toContain('closeStoryVideo();');
    expect(requestSource).toContain('scene.value?.skipPresentationAnimation();');
    expect(teller).toContain('function requestFastAdvance() {');
    const fastSource = teller.slice(
      teller.indexOf('function requestFastAdvance()'),
      teller.indexOf('async function getGlobalStory'),
    );
    expect(fastSource).toContain('flushBoxGoneClipsAtAdvance();');
    expect(fastSource).toContain('scene.value?.flushMaskFx?.(fxClips.value);');
    expect(fastSource).toContain('pendingFxGateMs = 0;');
    expect(fastSource).not.toContain('skipPresentationAnimation');
    expect(fastSource).not.toContain('skipVisualEffect');
    expect(fastSource).toContain('advanceAfterDialogHide();');
    // Physical keypress is ignored because it is handled on keydown; synthetic
    // gamepad keypress still advances through the shared path.
    expect(scene).toContain('function handleKeyPress(event: KeyboardEvent) {');
    expect(scene).toContain('if (event.isTrusted) {\n    return;\n  }');
    expect(scene).toContain('advanceFromKey();');
    expect(scene).toContain('function advanceFromKey(): boolean {');
    expect(scene).toContain('function advanceFast(): boolean {');
    expect(scene).toContain('document.addEventListener(\'keypress\', handleKeyPress);');
    expect(scene).toContain('function next() {');
  });

  it('GamepadControls shares the loop for a held A in normal reading, and releases it', () => {
    expect(gamepadControls).toContain("from '../../story/advanceHold';");
    expect(gamepadControls).toContain('ADVANCE_HOLD_END_EVENT, ADVANCE_HOLD_START_EVENT,');
    expect(gamepadControls).toContain('engine.isActionHeld(\'advance\')');
    expect(gamepadControls).toContain('function armGamepadAdvanceHold() {');
    expect(gamepadControls).toContain('function stopGamepadAdvanceHold() {');
    expect(gamepadControls).toContain('document.dispatchEvent(new Event(ADVANCE_HOLD_START_EVENT));');
    expect(gamepadControls).toContain('document.dispatchEvent(new Event(ADVANCE_HOLD_END_EVENT));');
    expect(gamepadControls).toContain('armGamepadAdvanceHold();\n    dispatchSpace();');
    expect(gamepadControls).toContain('if (shouldPoll()) {\n      syncGamepadAdvanceHold(engine.isActionHeld(\'advance\'));\n    }');
    expect(gamepadControls).toContain('function handleVisibilityChange() {\n  if (document.visibilityState === \'hidden\') {\n    stopGamepadAdvanceHold();');
    expect(gamepadControls).toContain('function handleWindowBlur() {\n  stopGamepadAdvanceHold();');
    expect(gamepadControls).toContain('onUnmounted(() => {\n  disposed = true;\n  stopGamepadAdvanceHold();');
    expect(gamepadControls).toContain('function dispatchSpace() {');
  });

  it('advance skips every feasible in-flight motion path from the scene and teller', () => {
    expect(teller).toMatch(/scene\.value\?\.skipPresentationAnimation\(\);\s+visualFxOverlay\.value\?\.skipVisualEffect\?\.\(\);\s+\/\/ Advance also finishes an in-flight bg_move/);
    expect(teller).toContain('finishBackgroundMove();');
    expect(scene).toContain('if (skipPortraitMotions()) {\n    skipped = true;\n  }');
    // The CG 6s pan is deliberately NOT in the advance-skip paths.
    expect(scene).not.toContain('skipPan');
    expect(scene).not.toContain('cgDirtyRef');
    expect(teller).not.toContain('skipPan');
    expect(scene).toContain('defineExpose({');
    expect(scene).toContain(':ref="(el) => registerSpriteMotionView(portraitKeys[i], el)"');
  });

  it('keeps animations enabled while holding; each tick skips only the active motion and advances', () => {
    const tickSource = teller.slice(
      teller.indexOf('function advanceHoldTick'),
      teller.indexOf('const advanceHold = new AdvanceHoldLoop'),
    );
    expect(tickSource).not.toContain('holdSkimming');
    expect(tickSource).not.toContain('beginHoldSkim');
    expect(tickSource).not.toContain('setHoldSkimming');
    expect(tickSource).toContain('return scene.value?.advanceFast?.() ?? true;');
    expect(teller).not.toContain('holdSkimming');
    expect(teller).not.toContain('beginHoldSkim');
    expect(teller).not.toContain('endHoldSkim');
    expect(scene).not.toContain('holdSkimming');
    expect(scene).not.toContain('setHoldSkimming');
    expect(scene).not.toContain('is-skimming');
    expect(scene).not.toContain('skim-motion');
    expect(scene).toContain(':enabled="typewriterEnabled"');
    expect(scene).toContain(':instant="skimReading"');
    expect(scene).toContain('return textboxEnabled.value && !props.history && !skimReading.value;');
    expect(scene).toContain(':scratch="!!cgScratch"');
    expect(scene).toContain(':spark="!!cgSpark"');
    expect(scene).toContain('function advanceFast(): boolean {');
    expect(scene).toContain('animatedText.value?.skip();\n  if (skipDialogTransition()) {');
    expect(teller).toContain('scene.value?.setSkimReading?.(true);');
    expect(teller).toContain('function endSkimReading() {\n  scene.value?.setSkimReading?.(false);\n}');
    expect(scene).toContain('function setSkimReading(active: boolean): void {');
    expect(scene).toContain("'skim-reading': skimReading");
    expect(scene).toContain('.story-background.skim-reading .dialog {');
    expect(scene).toContain('return textboxEnabled.value && !props.history && !skimReading.value;');
    expect(scene).toContain('if (skimReading.value) {\n    // Fast-reading keeps the dialogue box open');
    expect(spriteImage).not.toContain('skimMotion');
    expect(commBox).not.toContain('skimMotion');
    expect(globalFx).not.toContain('skimMotion');
    expect(teller).not.toContain(':skim-motion');
    expect(teller).toContain(":ambient-effects=\"resolvedEffects['ambient-particles'].enabled\"");
  });

  it('requires holding longer than 0.5s and lets the setting disable the mechanic', () => {
    expect(ADVANCE_HOLD_INITIAL_DELAY_MS).toBeGreaterThan(500);
    expect(teller).toContain('if (settings.holdToSkim) {\n    if (advanceHold.start(\'keyboard\')) {\n      scene.value?.advanceFromKey?.();\n    }\n  } else {\n    scene.value?.advanceFromKey?.();\n  }');
    expect(teller).toContain('function handleGamepadAdvanceHoldStart() {\n  if (settings.holdToSkim) {\n    advanceHold.start(\'gamepad\');\n  }\n}');
    expect(teller).toContain('watch(() => settings.holdToSkim, (enabled) => {\n  if (!enabled) {\n    releaseAdvanceHold();\n  }\n});');
    expect(simulator).toContain('v-model="settings.holdToSkim"');
    expect(simulator).toContain('<span>Hold Space/Enter to skim</span>');
    expect(simulator).toContain('Object.assign(settings, normalizeSettings(undefined));');
  });

  it('does not disable animations on node swaps and has no special node-swap pause', () => {
    const updateSource = teller.slice(
      teller.indexOf('async function updateStory'),
      teller.indexOf('updateStory(props.chunk);'),
    );
    expect(updateSource).toContain('  nextLine();\n');
    expect(updateSource).not.toContain('advanceHold.pause');
    expect(updateSource).not.toContain('holdSkimming');
    expect(teller).not.toContain('ADVANCE_HOLD_TXT_PAUSE_MS');
    const holdModule = read('../src/story/advanceHold.ts');
    expect(holdModule).not.toContain('ADVANCE_HOLD_TXT_PAUSE_MS');
    expect(holdModule).not.toContain('pause(durationMs: number)');
    expect(holdModule).not.toContain('onStop: endHoldSkim');
  });

  it('held fast-read never skips/fast-forwards the CG 6s pan', () => {
    expect(scene).toContain(':pan="!!cgPan"');
    expect(scene).not.toContain('holdSkimming');
    const skipSource = scene.slice(
      scene.indexOf('function skipPresentationAnimation()'),
      scene.indexOf('function stopActivePrologueMotion()'),
    );
    expect(skipSource).not.toMatch(/skipPan|panActive|panFrameRequest|panImage|applyPanTransform/);
    const holdTickSource = teller.slice(
      teller.indexOf('function advanceHoldTick'),
      teller.indexOf('const advanceHold = new AdvanceHoldLoop'),
    );
    expect(holdTickSource).not.toMatch(/skipPan|panActive|panFrameRequest|panStartTime/);
    expect(dirty).not.toContain('skipPan');
    expect(dirty).toContain('const elapsed = ((now - panStartTime) / 1000) * activeSpeed.value;');
    expect(dirty).toContain('panFrameRequest = window.requestAnimationFrame(animatePan);');
  });
});
