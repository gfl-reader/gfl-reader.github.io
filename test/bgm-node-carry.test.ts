import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const teller = readFileSync(
  new URL('../src/components/viewer/StoryTeller.vue', import.meta.url),
  'utf8',
);

describe('same soundtrack across consecutive story nodes', () => {
  it('carries the playing BGM into the next node and only keeps it for the same cue', () => {
    const reset = teller.slice(
      teller.indexOf('function resetScene('),
      teller.indexOf('function advanceHoldTick('),
    );
    expect(reset).toContain('preservePlayingBgm');
    expect(reset).toContain('pendingCarriedBgm = {');
    expect(reset).toContain('key: canonicalAudioUrl(lastBGM),');
    expect(teller).toContain('resetScene(preserveOldEdSong, switchingNode || props.continuousBgm);');

    const update = teller.slice(
      teller.indexOf('function stopPendingCarriedBgm('),
      teller.indexOf('function playAudio('),
    );
    expect(update).toContain('canonicalAudioUrl(audio) === carried.key');
    expect(update).toContain('if (resumeCarriedBgm(usableAudio)) {');
    expect(update).toContain('return Promise.resolve(true);');
    expect(teller).toContain('(backgroundMusic === null || pendingCarriedBgm !== null)');
  });

  it('drops the carried BGM when the next node starts with dialogue or a choice', () => {
    expect(teller).toContain('stopPendingCarriedBgm();\n      options.value = line.select;');
    expect(teller).toMatch(/stopPendingCarriedBgm\(\);\s+if \(fxDisplayGateActive\.value\) \{[\s\S]*?\}\s+if \(nativeMaskCueOnTurn \|\| lineQueuedMaskClip \|\| currentLineMaskReveal/);
    expect(teller).toContain('updateLine(line.text, tags, sourceLine);\n      // eslint-disable-next-line @typescript-eslint/no-use-before-define\n      captureDebugLineState(sourceLine);\n      hasDisplayedDialogue = true;');
    expect(teller).toMatch(/const preserveEndCover = fxDisplayGateActive\.value\s+\|\| activeMaskCover !== null[\s\S]*?nodeBgmFadeIn = false;\n {2}stopPendingCarriedBgm\(\);/);
  });

  it('crossfades node BGM across a node transition', () => {
    expect(teller).toContain('const NODE_BGM_FADE_OUT_MS = 400;');
    expect(teller).toContain('const NODE_BGM_FADE_IN_MS = 500;');
    expect(teller).toContain('function startNodeBgmFadeOut() {');
    expect(teller).toContain('fadeAudioOut(audio, NODE_BGM_FADE_OUT_MS, bus);');
    expect(teller).toContain('fadeAudioIn(target, NODE_BGM_FADE_IN_MS, audioBus, 0);');
    expect(teller).toContain('nodeBgmFadeIn = switchingNode && !preserveOldEdSong;');
    expect(teller).toContain('if (!activeAudioFades.has(carried.element)) {');
    expect(teller).toContain('if (nodeFade || nodeBgmFadeIn) {');
    const fadeOutCall = teller.indexOf('startNodeBgmFadeOut();');
    const coverCall = teller.indexOf('await coverNodeTransition(generation);');
    expect(fadeOutCall).toBeGreaterThan(-1);
    expect(coverCall).toBeGreaterThan(fadeOutCall);
  });
});
