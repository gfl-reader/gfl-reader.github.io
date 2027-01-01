import fs from 'node:fs';

import {
  describe, expect, it, vi,
} from 'vitest';

import { FocusAudioPause } from '../src/story/audio';

interface FakeMedia {
  isConnected: boolean;
  paused: boolean;
  ended: boolean;
  pause: () => void;
  play: () => Promise<void>;
}

function makeMedia(overrides: Partial<FakeMedia> = {}): FakeMedia & HTMLAudioElement {
  const media: FakeMedia = {
    // Detached `new Audio()` elements are the normal case in this reader.
    isConnected: false,
    paused: false,
    ended: false,
    pause: vi.fn<[], void>(function pause(this: FakeMedia) { this.paused = true; }),
    play: vi.fn<[], Promise<void>>(function play(this: FakeMedia) {
      this.paused = false;
      return Promise.resolve();
    }),
    ...overrides,
  };
  return media as unknown as FakeMedia & HTMLAudioElement;
}

describe('FocusAudioPause', () => {
  it('pauses detached playing media on focus loss and resumes only those it paused', () => {
    const enabled = true;
    const controller = new FocusAudioPause(() => enabled);
    const bgm = makeMedia();
    const sfx = makeMedia();
    const alreadyPaused = makeMedia({ paused: true });
    const ended = makeMedia({ ended: true, paused: true });

    controller.pause([bgm, sfx, alreadyPaused, ended]);
    expect(bgm.pause).toHaveBeenCalledTimes(1);
    expect(sfx.pause).toHaveBeenCalledTimes(1);
    expect(alreadyPaused.pause).not.toHaveBeenCalled();
    expect(ended.pause).not.toHaveBeenCalled();
    expect(bgm.paused).toBe(true);
    expect(sfx.paused).toBe(true);

    // A second focus-loss event (blur + visibilitychange/pagehide) keeps the
    // union and picks up audio started in between.
    const startedWhileHidden = makeMedia();
    controller.pause([bgm, startedWhileHidden]);
    expect(startedWhileHidden.pause).toHaveBeenCalledTimes(1);

    // Resuming clears the list; a later focus loss does not replay old media.
    controller.resume();
    expect(bgm.play).toHaveBeenCalledTimes(1);
    expect(sfx.play).toHaveBeenCalledTimes(1);
    expect(startedWhileHidden.play).toHaveBeenCalledTimes(1);
    expect(alreadyPaused.play).not.toHaveBeenCalled();

    controller.pause([bgm]);
    expect(bgm.pause).toHaveBeenCalledTimes(2);
    controller.resume();
    expect(bgm.play).toHaveBeenCalledTimes(2);
    expect(sfx.play).toHaveBeenCalledTimes(1);
  });

  it('respects the setting and force-resumes when the option is turned off', () => {
    let enabled = false;
    const controller = new FocusAudioPause(() => enabled);
    const bgm = makeMedia();

    controller.pause([bgm]);
    expect(bgm.paused).toBe(false);
    controller.resume();
    expect(bgm.play).not.toHaveBeenCalled();

    enabled = true;
    controller.pause([bgm]);
    expect(bgm.paused).toBe(true);
    enabled = false;
    controller.resume(true);
    expect(bgm.play).toHaveBeenCalledTimes(1);
  });
});

describe('StoryTeller focus-audio wiring', () => {
  const teller = fs.readFileSync(
    new URL('../src/components/viewer/StoryTeller.vue', import.meta.url),
    'utf8',
  );

  it('collects all reader-owned audio without an isConnected gate', () => {
    expect(teller).toContain('function activeReaderMedia(): HTMLAudioElement[] {');
    expect(teller).toContain('if (pendingCarriedBgm) found.add(pendingCarriedBgm.element);');
    expect(teller).toContain('activeAudioFades.forEach((fade) => found.add(fade.audio));');
    expect(teller).not.toContain('element.isConnected');
    expect(teller).not.toContain('media.isConnected');
    expect(teller).toContain('focusAudioPause.pause(activeReaderMedia());');
    expect(teller).toContain('focusAudioPause.resume(force);');
  });

  it('pauses on pagehide/blur/hidden and resumes on focus/pageshow', () => {
    expect(teller).toContain("window.addEventListener('pagehide', handlePageHide);");
    expect(teller).toContain("window.addEventListener('pageshow', handlePageShow);");
    expect(teller).toContain("window.addEventListener('blur', handleWindowBlur);");
    expect(teller).toContain("window.addEventListener('focus', handleWindowFocus);");
    expect(teller).toContain("document.addEventListener('visibilitychange', handleVisibilityChange);");
    expect(teller).toContain("document.addEventListener('webkitvisibilitychange', handleVisibilityChange);");
    expect(teller).toContain("window.addEventListener('freeze', handlePageHide);");
  });

  it('does not mute credits/credits2 music on focus loss, including an early-started song', () => {
    expect(teller).toContain('const isCreditsMusicPlaying = computed(() => {');
    expect(teller).toContain('function pauseAudioForFocusLoss() {');
    expect(teller).toContain('if (isCreditsMusicPlaying.value) {');
    expect(teller).toContain('focusAudioPause.pause(activeReaderMedia());');
  });
});
