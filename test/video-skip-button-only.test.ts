import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('videos are only skipped through the Skip button', () => {
  const videoLayer = fs.readFileSync(
    new URL('../src/components/viewer/StoryVideoLayer.vue', import.meta.url),
    'utf8',
  );
  const teller = fs.readFileSync(
    new URL('../src/components/viewer/StoryTeller.vue', import.meta.url),
    'utf8',
  );
  const gamepad = fs.readFileSync(
    new URL('../src/components/simulator/GamepadControls.vue', import.meta.url),
    'utf8',
  );
  const scene = fs.readFileSync(
    new URL('../src/components/viewer/StoryScene.vue', import.meta.url),
    'utf8',
  );
  const eventMediaView = fs.readFileSync(
    new URL('../src/components/viewer/EventMediaView.vue', import.meta.url),
    'utf8',
  );

  it('clicking a movie, ending film or ED marker no longer closes the overlay', () => {
    const onOverlayClick = videoLayer.slice(
      videoLayer.indexOf('function onOverlayClick'),
      videoLayer.indexOf('function onSkipClick'),
    );
    expect(onOverlayClick).not.toContain("finish('dismissed')");
    expect(onOverlayClick).not.toContain("finish('skip')");
    expect(onOverlayClick).not.toContain('endingMarker');
    expect(onOverlayClick).not.toContain('slowShock');
    expect(onOverlayClick).not.toContain('native.value');
    expect(onOverlayClick).toContain('credits.value && props.runtime.creditsAtEnd');
    expect(videoLayer).toContain('@click="onSkipClick"');
    const skipClick = videoLayer.slice(
      videoLayer.indexOf('function onSkipClick'),
      videoLayer.indexOf('function listenToPlayer'),
    );
    expect(skipClick).toContain("finish('skip');");
    expect(videoLayer).not.toContain('Click or press Skip to continue');
  });

  it('Space, click, auto advance, held skim and fast advance leave videos alone', () => {
    const requestNextLine = teller.slice(
      teller.indexOf('function requestNextLine'),
      teller.indexOf('function requestFastAdvance'),
    );
    expect(requestNextLine).not.toContain('closeStoryVideo();');
    expect(requestNextLine).toContain(
      '// Movies, ending films and ending markers can only be skipped with the\n'
      + '    // Skip button; click/Space/auto must not dismiss the overlay.\n    return;',
    );
    const requestFastAdvance = teller.slice(
      teller.indexOf('function requestFastAdvance'),
      teller.indexOf('async function getGlobalStory'),
    );
    expect(requestFastAdvance).not.toContain('closeStoryVideo();');
    expect(requestFastAdvance).toContain(
      '// Only the Skip button may close a movie; fast advance must leave it up.\n    return;',
    );
    const advanceHoldTick = teller.slice(
      teller.indexOf('function advanceHoldTick'),
      teller.indexOf('const advanceHold = new AdvanceHoldLoop'),
    );
    const videoGuardStart = advanceHoldTick.indexOf('// Skimming must not dismiss');
    expect(videoGuardStart).toBeGreaterThan(-1);
    const videoGuard = advanceHoldTick.slice(videoGuardStart, videoGuardStart + 400);
    expect(videoGuard).toContain('return false;');
    expect(videoGuard).not.toContain('advanceFromKey');
    expect(videoGuard).not.toContain('advanceFast');
    // The slow-shock film is covered by the same guard as native movies.
    expect(requestNextLine).toContain('activeSlowShock.value');
    expect(advanceHoldTick).toContain('activeSlowShock.value');
  });

  it('gamepad B uses the Skip button instead of clicking the video stage', () => {
    expect(gamepad).not.toContain('videoOverlay.click();');
    expect(gamepad).toContain("visibleIn<HTMLButtonElement>(background, 'button.video-skip')");
    expect(gamepad).toContain('skipButton?.click();');
  });

  it('lets Space/Enter activate a focused Skip button as the button itself', () => {
    expect(scene).toContain("if (active?.matches('.timeline-widget button.video-skip')) {");
    expect(scene).toContain('// Space/Enter on the focused Skip button activate that button normally.');
  });

  it('ships the Skip button styling with the shared layer used by menu PV/ED routes', () => {
    expect(videoLayer).toContain('.timeline-widget.video-skip-mode {\n  z-index: 21;\n  opacity: 0.18;');
    expect(videoLayer).toContain('.timeline-widget.video-skip-mode:hover,\n.timeline-widget.video-skip-mode:focus-within {\n  opacity: 1;\n}');
    expect(videoLayer).toContain('.video-volume-widget {\n  --volume-chamfer: 7px;\n  --volume-border: #c0c4c2;\n  --volume-fill: rgba(30, 33, 35, 0.24);\n  position: absolute;\n  top: calc(18px + var(--stage-safe-top, 0px));\n  left: calc(18px + var(--stage-safe-left, 0px));\n  z-index: 21;\n  isolation: isolate;\n  opacity: 0.18;');
    expect(videoLayer).toContain('.timeline-toggle.video-skip {');
    expect(eventMediaView).toContain('<story-video-layer :runtime="mediaRuntime"');
    // Hiding the reader UI must not hide the blocking video/credits Skip control.
    expect(scene).toContain('.story-background.ui-hidden .timeline-widget:not(.video-skip-mode),');
  });
});
