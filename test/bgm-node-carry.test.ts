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
    expect(teller).toContain('updateLine(line.text, tags);\n      hasDisplayedDialogue = true;');
    expect(teller).toContain('visualFxCommand.value = null;\n  scene.value?.cancelMaskFx?.();\n  stopPendingCarriedBgm();');
  });
});
