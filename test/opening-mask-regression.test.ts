import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const markers = JSON.parse(fs.readFileSync(new URL('../src/data/box-gone-last-lines.json', import.meta.url), 'utf8')) as {
  stories: Record<string, number[]>;
};

describe('opening staging-only BlackMask1 must not leave an opaque mask', () => {
  it('tracks first displayed dialogue and drops pre-dialogue box-gone clips', () => {
    // Departure Time I raw1 is empty text with <黑屏1>0,10 (speed10, c6/c10);
    // Chaos' Abyss III raw1 has the same opening. Neither raw2 immediately
    // supplies a reveal when the first narration is already displayed.
    expect(markers.stories['-41-1-1first.txt']).toEqual([10, 20]);
    expect(markers.stories['-44-b4-4-2.txt']).toEqual([10, 302, 364, 370]);
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    expect(teller).toContain('let hasDisplayedDialogue = false;');
    expect(teller).toContain('if (!hasDisplayedDialogue) {\n        pendingBoxGoneClips = [];\n        pendingBoxGoneVisuals = [];\n        deferredBoxGoneBlank = false;\n      }\n      flushBoxGoneClips();');
    expect(teller).toMatch(/updateLine\(line\.text, tags, sourceLine\);[\s\S]{0,200}?hasDisplayedDialogue = true;/);
    // Reset for every story load.
    expect(teller).toMatch(/pendingBoxGoneClips = \[\];\s+pendingBoxGoneVisuals = \[\];\s+pendingBoxGoneBlankFlush = false;\s+pendingBoxGoneVisualGateDeadline = 0;\s+currentLineEndsBoxGoneNode = false;\s+deferredBoxGoneBlank = false;\s+hasDisplayedDialogue = false;/);
  });
});
