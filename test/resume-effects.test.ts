import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('resume restores active presentation and audio state', () => {
  it('saves and reapplies active effects, background pose, UI state and SFX', () => {
    const teller = read('../src/components/viewer/StoryTeller.vue');
    const make = teller.slice(
      teller.indexOf('function makeSnapshot()'),
      teller.indexOf('function waitForVideo()'),
    );
    const apply = teller.slice(
      teller.indexOf('function applySnapshot('),
      teller.indexOf('function startOver()'),
    );
    expect(make).toContain('Array.from(playingEffects.entries())');
    expect(make).toContain('cgSpark: cgSpark.value');
    expect(make).toContain('backgroundRect: { ...backgroundRect.value }');
    expect(apply).toContain('narratorMode.value = snapshot.narratorMode');
    expect(apply).toContain('stopEffectAudio();');
    expect(read('../src/story/progress.ts')).toContain('effects?: SavedAudioEffect[];');
  });
});
