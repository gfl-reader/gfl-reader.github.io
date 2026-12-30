import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('videos are only skipped through the Skip button', () => {
  it('keeps click, Space, auto and held skim from dismissing a video overlay', () => {
    const videoLayer = read('src/components/viewer/StoryVideoLayer.vue');
    const teller = read('src/components/viewer/StoryTeller.vue');
    expect(videoLayer).toContain('@click="onSkipClick"');
    expect(videoLayer).toContain("finish('skip');");
    const requestNextLine = teller.slice(
      teller.indexOf('function requestNextLine('),
      teller.indexOf('function requestFastAdvance('),
    );
    expect(requestNextLine).not.toContain('closeStoryVideo();');
    expect(read('src/components/simulator/GamepadControls.vue')).toContain('skipButton?.click();');
  });
});
