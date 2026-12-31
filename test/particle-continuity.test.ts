import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { storyHasActiveSparkStart } from '../src/story/cgEffects';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

describe('particle continuity across transitions', () => {
  it('keeps an already-running Spark / pan / common effect alive on repeated cues', () => {
    const teller = read('src/components/viewer/StoryTeller.vue');
    expect(teller).toContain('if (!cgSpark.value) cgSparkKey.value += 1;');
    expect(teller).toContain('if (!cgPan.value) cgPanKey.value += 1;');
    expect(teller).toContain('} else if (!commonFxCodes.value.includes(code)) {');
    expect(teller).toContain('Native InvokeSpark returns without instantiating when goParticleSpark');
    expect(teller).toContain('if (carriedSpark && (storyHasActiveSparkStart(storyKey.value) || oldEdSongId.value !== null)) {');
    const layer = read('src/components/viewer/CgEffectsLayer.vue');
    expect(layer).toMatch(/\[\s+sparkVisible,\s+activeSpeed,/);
    expect(layer).not.toContain('() => props.sparkDelay,');
  });

  it('detects incoming story files that continue an active Spark emitter', () => {
    expect(storyHasActiveSparkStart('-48-5-8.txt')).toBe(true);
    expect(storyHasActiveSparkStart('public/stories/-48-5-8.txt')).toBe(true);
    expect(storyHasActiveSparkStart('-54-a-12.txt')).toBe(true);
    expect(storyHasActiveSparkStart('-24-1-1.txt')).toBe(false);
    expect(storyHasActiveSparkStart('nonexistent.txt')).toBe(false);
  });
});
