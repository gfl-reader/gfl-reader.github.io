import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8');
}

describe('native shared mask state and night material', () => {
  it('treats BlackMask and WhiteMask as one Animator Image state', () => {
    // Both native clip families bind transform path 577979696 (CRC32
    // "BlackMask") on m_Color; WhiteMask writes RGB white and alpha, while a
    // later black/runfast state resets the image before animating alpha.
    const scene = read('src/components/viewer/StoryScene.vue');
    const teller = read('src/components/viewer/StoryTeller.vue');
    expect(scene).toContain('function cancelMaskFx(): void {');
    expect(scene).toContain('cancelMaskFx,');
    expect(teller).toContain('scene.value?.cancelMaskFx?.();');
    expect(teller).toContain("if (['BlackMask1', 'BlackMask2', 'RunFast'].includes(name)) {");
    expect(teller).toContain('visualFxCommand.value = null;');
    // A white mask command must cancel/hold no black mask underneath it.
    const whiteBranch = teller.slice(
      teller.indexOf("} else if (kind.startsWith('visual:')) {"),
      teller.indexOf("} else if (kind.startsWith('video:')) {"),
    );
    expect(whiteBranch).toContain('scene.value?.cancelMaskFx?.();');
    const flush = teller.slice(
      teller.indexOf('function flushBoxGoneClips()'),
      teller.indexOf('function flushBoxGoneClipsAtAdvance()'),
    );
    expect(flush).toContain('scene.value?.cancelMaskFx?.();');
  });

  it('applies a luminance-preserving AVGNight background tint', () => {
    const scene = read('src/components/viewer/StoryScene.vue');
    expect(scene).toContain('background-color: #58a0ff;');
    expect(scene).toContain('isolation: isolate;');
    expect(scene).toContain('mix-blend-mode: multiply;');
    expect(scene).not.toContain('mix-blend-mode: color;');
    expect(scene).not.toContain('mix-blend-mode: luminosity;');
    expect(scene).not.toContain('#00f8');
    expect(scene).toContain('Native AVGNight material (PID 17) multiplies the background by its');
    expect(scene).toContain('_Color = (0.345098, 0.627451, 1.0) = #58a0ff');
  });

  it('plays the two timed M4 cut-in SE cues instead of m_19summer_song', () => {
    const teller = read('src/components/viewer/StoryTeller.vue');
    expect(teller).not.toContain('m_19summer_song');
    expect(teller).toContain('getStageCutinSoundEvents(postStoryVideo.video).forEach((event) => {');
    // Intentional source-text assertion containing a native template literal.
    // eslint-disable-next-line no-template-curly-in-string
    expect(teller).toContain("playAudio(`/audio/se/${event.asset}`, { bus: 'video' })");
    expect(teller).toContain('event.atMs');
    expect(teller).toContain('fadeOutCurrentAudio(CUTIN_AUDIO_FADE_MS);\n      const request = videoRuntime.startFromDirective(');
    const cues = JSON.parse(read('src/data/pv-cues.json')) as {
      stories: Record<string, Array<{ code: string; afterStory?: boolean }>>;
      videos: Record<string, { stageTrigger?: { bgmOrder?: string; soundOrder?: string } }>;
    };
    expect(cues.stories['-33-42-1first.txt']?.find((cue) => cue.code === 'M4OGAScutin')?.afterStory)
      .toBe(true);
    expect(cues.videos.M4OGAScutin?.stageTrigger?.soundOrder).toBe('cutin_m4shot_19summer');
    expect(cues.videos.M4OGAScutin?.stageTrigger?.bgmOrder).toBe('m_19summer_song');
    expect(existsSync(resolve(process.cwd(), 'public/audio/se/cutin_m4shot_19summer_ui.m4a'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'public/audio/se/cutin_m4shot_19summer_shot.m4a'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'public/audio/se/cutin_m4shot_19summer.m4a'))).toBe(false);
  });
});
