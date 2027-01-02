import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';

const data = JSON.parse(fs.readFileSync(new URL('../src/data/box-gone-last-lines.json', import.meta.url), 'utf8')) as {
  stories: Record<string, number[]>;
};

function injected(story: string): string[] {
  return injectCgEffectTags(fs.readFileSync(`public/stories/${story}`, 'utf8'), story).split('\n');
}

describe('box-gone clip batches follow raw-node pages', () => {
  it('marks only the final compiled paragraph of each raw node that carries a box-gone cue', () => {
    expect(data.stories['-16-2-1.txt']).toEqual([20, 62, 72, 78, 88, 96, 192]);
    // 1-1-1 raw8 has one empty '+' page plus two visible pages (c32/c34/c36).
    expect(data.stories['1-1-1.txt']).toEqual([36]);
    const one = injected('1-1-1.txt');
    expect(one[33]).not.toContain('box-gone-last');
    expect(one[35]).toContain('box-gone-last');
    const lines = injected('-16-2-1.txt');
    // Singularity Starting Point raw2 BlackMask1: raw has three '+' pages
    // (c16/c18/c20). Only c20 ends the node, so the fade flushes after page 3.
    expect(lines[15]).not.toContain('box-gone-last');
    expect(lines[17]).not.toContain('box-gone-last');
    expect(lines[19]).toContain('box-gone-last');
    // raw13 carries BlackMask2 lineStart + BlackMask1 box-gone over 3 pages.
    expect(lines[67]).not.toContain('box-gone-last');
    expect(lines[69]).not.toContain('box-gone-last');
    expect(lines[71]).toContain('box-gone-last');
    // raw14's two narration pages: BlackMask1 only after the second page.
    expect(lines[75]).not.toContain('box-gone-last');
    expect(lines[77]).toContain('box-gone-last');
  });

  it('holds pending batches on internal advances and flushes on the marked final paragraph', () => {
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    expect(teller).toContain("} else if (kind === 'box-gone-last') {\n      currentLineEndsBoxGoneNode = true;");
    expect(teller).toContain('let deferredBoxGoneBlank = false;');
    expect(teller).toContain("if (deferredClip && classUpdates.includes('blank') && !classUpdates.includes('!blank')) {");
    expect(teller).toContain('deferredBoxGoneBlank = true;');
    expect(teller).toContain('if (!classes.value.includes(\'blank\')) {\n    classes.value = [...classes.value, \'blank\'];');
    expect(teller).toContain('function flushBoxGoneClipsAtAdvance() {');
    expect(teller).toContain('if (currentLineEndsBoxGoneNode) {\n    flushBoxGoneClips();');
    const advance = teller.slice(teller.indexOf('function requestNextLine'), teller.indexOf('async function getGlobalStory'));
    expect(advance.match(/flushBoxGoneClipsAtAdvance\(\);/g)?.length).toBe(6);
    expect(advance).not.toContain('flushBoxGoneClips();');
    // A batch merely pending across internal pages must still allow a
    // same-speaker keep-open; only the marked final paragraph blocks it.
    expect(advance).toContain('const boxGoneClipsFireThisAdvance = currentLineEndsBoxGoneNode\n    && pendingBoxGoneClips.length > 0;');
    expect(advance).toContain('if (!boxGoneClipsFireThisAdvance && pendingBoxGoneVisuals.length === 0) {');
    // A new raw line's avg_anim boundary flushes any still-pending batch.
    const apply = teller.slice(teller.indexOf('function applyAvgAnimTag'), teller.indexOf('function flushBoxGoneClips'));
    expect(apply).toContain('flushBoxGoneClips();');
  });
});
