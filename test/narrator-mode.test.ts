import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags, NATIVE_NARRATOR_CUES } from '../src/story/cgEffects';

function injected(story: string): string[] {
  return injectCgEffectTags(
    fs.readFileSync(`public/stories/${story}`, 'utf8'), story,
  ).split('\n');
}

describe('native <narrator> textboxless centered mode', () => {
  it('maps raw narrator tags to compiled narration lines', () => {
    expect(NATIVE_NARRATOR_CUES.counts).toEqual({
      stories: 245, rawTagLines: 566, compiledLines: 968,
    });
    expect(NATIVE_NARRATOR_CUES.stories['-70-s-4.txt']).toEqual([
      18, 20, 22, 24, 26, 28, 30, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56,
    ]);
    expect(NATIVE_NARRATOR_CUES.stories['-56-1-a.txt']).toEqual([16, 18, 20, 22, 26, 28, 30]);
    // Quantum Fluctuation post-credits live in the split mirror file.
    expect(NATIVE_NARRATOR_CUES.stories['-77-a-46-postcredits.txt']).toEqual([54]);
    expect(injected('-77-a-46-postcredits.txt')[53]).toContain('narrator-mode');
  });

  it('injects narrator-mode only onto the tagged compiled lines', () => {
    const lines = injected('-70-s-4.txt');
    NATIVE_NARRATOR_CUES.stories['-70-s-4.txt'].forEach((line) => {
      expect(lines[line - 1], `-70-s-4.txt:${line}`).toContain('narrator-mode');
      expect(lines[line - 1]).toContain(':narrator[]');
    });
    // A background line on the same raw node is not a narration paragraph.
    expect(lines[11]).not.toContain('narrator-mode');
    // Ordinary unboxed-looking narrator[] lines without raw <narrator> stay boxed.
    const ordinary = injected('-24-1-1.txt');
    expect(NATIVE_NARRATOR_CUES.stories['-24-1-1.txt']).toBeUndefined();
    expect(ordinary.some((line) => line.includes('narrator-mode'))).toBe(false);
  });

  it('routes narrator mode to centered, chrome-free dialogue rendering', () => {
    const teller = fs.readFileSync(
      new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8',
    );
    const scene = fs.readFileSync(
      new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8',
    );
    expect(teller).toContain("} else if (kind === 'narrator-mode') {");
    expect(teller).toContain('currentLineNarratorMode = true;');
    expect(teller).toContain('narratorMode.value = currentLineNarratorMode;');
    expect(teller).toContain(':narrator-mode="narratorMode"');
    expect(scene).toContain('narratorMode?: boolean,');
    expect(scene).toContain("'narrator-mode': narratorMode");
    expect(scene).toContain('.dialog.narrator-mode .dialog-bg,');
    expect(scene).toContain('calc(120 * var(--dialog-vmin))');
    expect(scene).toContain('text-align: left;');
  });
});
