import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { samplePrologueClip } from '../src/story/prologueMotion';

const scene = readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
const teller = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');

function coverage(x: number): number {
  // Same panel geometry as blackPointPanels(): offsets 821/3546 with widths
  // 845*4 and 540*4 native units, opaque across their full displayed width.
  const intervals = [
    [x + 821 - 3380 / 2, x + 821 + 3380 / 2],
    [x + 3546 - 2160 / 2, x + 3546 + 2160 / 2],
  ].sort((a, b) => a[0] - b[0]);
  const merged: number[][] = [];
  intervals.forEach((interval) => {
    const last = merged[merged.length - 1];
    if (last && interval[0] <= last[1]) {
      last[1] = Math.max(last[1], interval[1]);
    } else {
      merged.push([...interval]);
    }
  });
  const visible = merged.reduce((sum, [start, end]) => (
    sum + Math.max(0, Math.min(1024, end) - Math.max(-1024, start))
  ), 0);
  return visible / 2048;
}

describe('BlackPoint cover/reveal continuity', () => {
  it('hands off from BlackPoint1 final cover to BlackPoint2 initial cover with no gap', () => {
    const coverEnd = samplePrologueClip('BlackPoint1', 1000, 1, 100);
    const revealStart = samplePrologueClip('BlackPoint2', 0, 1, 100);
    expect(coverEnd.blackPointX).not.toBeNull();
    expect(revealStart.blackPointX).not.toBeNull();
    expect(coverEnd.blackPointX).toBeCloseTo(-1920, 0);
    expect(revealStart.blackPointX).toBeCloseTo(-1920, 0);
    expect(coverage(coverEnd.blackPointX as number)).toBe(1);
    expect(coverage(revealStart.blackPointX as number)).toBe(1);
  });

  it('does not reset the previous painted clip frame before the incoming clip samples', () => {
    const startNext = scene.slice(
      scene.indexOf('function startNextFxClip('),
      scene.indexOf('let lastPlayedFxRevision = 0;'),
    );
    // Only the motion-disabled branch may clear its own channel; normal clips
    // hold the prior final frame until their first rAF sample overwrites it.
    expect(startNext).toMatch(
      /if \(!control\.enabled\) \{\s+runner\.active = null;\s+resetChannelVisuals\(channel\);\s+startNextFxClip\(channel\);\s+return;\s+\}/,
    );
    expect(startNext).not.toMatch(
      /const request = runner\.queue\.shift\(\);[\s\S]{0,120}resetChannelVisuals\(/,
    );
    // The fresh-clips branch replaces only the matching channel without
    // clearing its previous frame; the empty branch (reset/unmount) clears all.
    expect(scene).toMatch(
      /if \(maskClips\.length > 0\) \{\s+clearFxRunner\(maskFxRunner\);\s+maskFxRunner\.active = null;\s+maskFxRunner\.queue = maskClips;\s+startNextFxClip\('mask'\);/,
    );
    expect(scene).toMatch(
      /if \(!clips\?\.length\) \{[\s\S]*?resetFxVisuals\(\);/,
    );
  });

  it('hides outgoing portraits and textbox while a line-start native reveal gate is pending', () => {
    expect(teller).toContain('const fxDisplayGateActive = ref(false);');
    expect(teller).toContain("'transition-content-pending': fxDisplayGateActive");
    const gate = teller.slice(
      teller.indexOf('if (pendingFxDisplayGateMs > 0) {'),
      teller.indexOf('if (postVideoRevealDeadline > 0) {'),
    );
    expect(gate).toContain('fxDisplayGateActive.value = true;');
    expect(gate).toContain('await waitFxGate(gateMs);');
    expect(gate.indexOf('nextCompiledFadeSuppression(')).toBeLessThan(
      gate.indexOf('fxDisplayGateActive.value = true;'),
    );
    expect(scene).toContain('.story-background.transition-content-pending .sprites,');
    expect(scene).toContain('.story-background.transition-content-pending .dialog {');
    // CSS fade suppression must not hide ordinary leave nodes during a later
    // mid-dialogue portrait change; only the dedicated transition class does.
    expect(scene).not.toContain(
      '.story-background.native-mask-transition .sprites .sprite-leave-active',
    );
  });

  it('drops outgoing portraits instead of fading them in after the reveal gate', () => {
    const gate = teller.slice(
      teller.indexOf('if (pendingFxDisplayGateMs > 0) {'),
      teller.indexOf('if (postVideoRevealDeadline > 0) {'),
    );
    expect(gate).toContain('fxDisplayGateActive.value = true;');
    expect(gate).not.toContain('fxDisplayGateActive.value = false;');
    expect(teller).toContain('if (fxDisplayGateActive.value) {\n        // Release a box-gone blankout hold when the incoming line is ready.\n        scene.value?.suppressTransitionPortraitLeave?.();\n        fxDisplayGateActive.value = false;');
    expect(scene).toContain('const transitionLeaveSuppressed = ref(false);');
    expect(scene).toContain('function suppressTransitionPortraitLeave() {');
    expect(scene).toContain('suppressTransitionPortraitLeave,');
    expect(scene).toContain("'transition-leave-suppressed': transitionLeaveSuppressed,");
    expect(scene).toContain(
      '.sprites .sprite-leave-active.sprite-leave-guarded:not(.comm-box) {',
    );
  });
});
