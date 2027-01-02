import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { CN_EFFECT_DATA } from '../src/story/cnEffectInjection';
import {
  GLOBAL_VISUAL_EFFECT_CUES, injectGlobalVisualEffectTags, parseVisualDirective,
  visualCommandWallMs, visualDirectiveForCue, visualEffectPhase,
} from '../src/story/globalVisualEffects';

const teller = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');

describe('white mask native phase', () => {
  it('files WhiteMask1 (白屏1/white-in) at dialogue-box disappear and the rest at line start', () => {
    // DecodeLine writes 白屏1 with typeId=1 (listEffect1, dispatched from
    // AnimatorEventDialogueBoxDisappear); 白屏2/3/4 and the flash cues are
    // typeId=2 (listEffect2, invoked from PlayOneLine when the line starts).
    expect(visualEffectPhase('white-in')).toBe('dialogueBoxDisappear');
    expect(visualEffectPhase('white-out')).toBe('lineStart');
    expect(visualEffectPhase('white-pulse-3')).toBe('lineStart');
    expect(visualEffectPhase('white-pulse-4')).toBe('lineStart');
    expect(visualEffectPhase('flicker')).toBe('lineStart');
    expect(visualEffectPhase('white-pulse')).toBe('lineStart');
  });

  it('maps the Quiet Presence stumble line to white-in and the following line to white-out', () => {
    const markdown = Array.from({ length: 400 }, (_, index) => `line ${index + 1}`).join('\n');
    const lines = injectGlobalVisualEffectTags(markdown, '-33-1-1first.txt').split('\n');
    // "M4 stumbles forward..." (raw line 30) owns 白屏1. The fade-in must play
    // when that line's box collapses, never while it is displayed.
    expect(lines[29]).toBe(':cg_effect[visual:white-in:0:1:1] line 30');
    // "Ugh..." (raw line 34) owns 白屏2 and starts it at line start.
    expect(lines[33]).toBe(':cg_effect[visual:white-out:0:1:1] line 34');
  });

  it('gates the next node for the native white-in wall duration', () => {
    const command = parseVisualDirective('visual:white-in:0:1:1', 1)!;
    expect(visualCommandWallMs(command, { animationSpeed: 100 })).toBe(1000);
    expect(visualCommandWallMs(command, { animationSpeed: 200 })).toBe(500);
  });

  it('routes every mapped white-in cue in the corpus to box-gone, not just Quiet Presence', () => {
    let whiteIns = 0;
    GLOBAL_VISUAL_EFFECT_CUES.forEach((cue) => {
      const command = parseVisualDirective(visualDirectiveForCue(cue), 1);
      expect(command).not.toBeNull();
      const expected = cue.kind === 'white-in' ? 'dialogueBoxDisappear' : 'lineStart';
      expect(visualEffectPhase(command!.kind)).toBe(expected);
      if (cue.kind === 'white-in') {
        whiteIns += 1;
      }
    });
    expect(whiteIns).toBe(320);
  });

  it('routes every relocated CN white-in cue through the same box-gone phase', () => {
    let whiteIns = 0;
    Object.values(CN_EFFECT_DATA.stories).forEach((story) => {
      Object.values(story.lines).forEach((entry) => {
        (entry.cg ?? []).filter((token) => token.startsWith('visual:')).forEach((token) => {
          const command = parseVisualDirective(token, 1);
          expect(command).not.toBeNull();
          expect(visualEffectPhase(command!.kind))
            .toBe(command!.kind === 'white-in' ? 'dialogueBoxDisappear' : 'lineStart');
          if (command!.kind === 'white-in') {
            whiteIns += 1;
          }
        });
      });
    });
    expect(whiteIns).toBeGreaterThan(0);
  });
});

describe('StoryTeller white-in scheduling wiring', () => {
  it('defers box-gone white-in directives instead of assigning them at line start', () => {
    expect(teller).toMatch(
      /if \(visualEffectPhase\(command\.kind\) === 'dialogueBoxDisappear'\) \{\s+\/\/ Like box-gone mask clips, white-in waits for dialogueBoxDisappear\s+\/\/ and only becomes an active transition when flushBoxGoneClips runs\.\s+deferredBoxGoneCoverOnLine = true;\s+pendingBoxGoneVisuals\.push\(command\);\s+\} else \{\s+nativeMaskCueOnTurn = true;\s+transitionCueActive = true;\s+scene\.value\?\.cancelMaskFx\?\.\(\);\s+visualFxCommand\.value = command;\s+currentLineMaskReveal = true;\s+pendingBoxGoneVisualGateDeadline = 0;\s+\}/,
    );
  });

  it('fires deferred white-in cues when the box-gone clips flush and sets the node gate', () => {
    expect(teller).toMatch(
      /const visuals = pendingBoxGoneVisuals;\s+pendingBoxGoneVisuals = \[\];\s+visuals\.forEach\(\(queued\) => \{[\s\S]*?visualFxCommand\.value = command;[\s\S]*?const \{ masks \} = resolvedEffects\.value;\s+const wallMs = visualCommandWallMs\(command, \{\s+reduceMotion: settings\.reduceMotion,\s+animationSpeed: NATIVE_ANIMATION_SPEED,\s+enabled: masks\.enabled,\s+\}\);\s+if \(wallMs > 0\) \{\s+pendingBoxGoneVisualGateDeadline = Math\.max\(\s+pendingBoxGoneVisualGateDeadline,\s+performance\.now\(\) \+ wallMs,\s+\);\s+\}/,
    );
  });

  it('awaits the remaining white-in gate before story.next loads the next node', () => {
    const nextLineSource = teller.slice(
      teller.indexOf('async function nextLine'),
      teller.indexOf('function peekNextNarrator'),
    );
    const gateStart = nextLineSource.indexOf('if (pendingBoxGoneVisualGateDeadline > 0) {');
    const awaitGate = nextLineSource.indexOf('await waitFxGate(remainingMs);', gateStart);
    const storyNext = nextLineSource.indexOf('let l = readNext(option);', gateStart);
    expect(gateStart).toBeGreaterThan(-1);
    expect(awaitGate).toBeGreaterThan(gateStart);
    expect(storyNext).toBeGreaterThan(awaitGate);
    expect(nextLineSource.slice(gateStart, awaitGate)).toContain(
      'const remainingMs = pendingBoxGoneVisualGateDeadline - performance.now();',
    );
    expect(nextLineSource.slice(awaitGate, storyNext)).toContain(
      'if (disposed || gateGeneration !== loadGeneration) {',
    );
    // Resets clear the deferred cue and the gate as well.
    expect(teller).toMatch(
      /pendingBoxGoneClips = \[\];\s+pendingBoxGoneVisuals = \[\];\s+pendingBoxGoneBlankFlush = false;\s+pendingBoxGoneVisualGateDeadline = 0;/,
    );
    expect(teller).toContain('if (!boxGoneClipsFireThisAdvance && pendingBoxGoneVisuals.length === 0) {');
  });
});
