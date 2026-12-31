import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  DIALOG_COLLAPSED_HEIGHT, DIALOG_FULL_HEIGHT, DIALOG_SCALE_RATIO, DIALOG_TRANSITION_SECONDS,
  dialogAnimationDurationMs, dialogAnimationKeyframes, dialogHideAt, dialogRevealAt,
  dialogTransitionFrames, dialogWordRevealDelayMs,
} from '../src/story/dialogTransition';

/**
 * Expected 30 FPS values evaluated independently from the native sparse
 * cubic keys (DialogueBoxIn PID 2822 / DialogueBoxDisappear PID 2821).
 */
const REVEAL_TABLE = [
  {
    boxAlpha: 0, down: 6.2523, scaleY: 0.28875, wordAlpha: 0,
  },
  {
    boxAlpha: 0.125, down: 5.4707, scaleY: 0.32246, wordAlpha: 0,
  },
  {
    boxAlpha: 0.25, down: 4.6892, scaleY: 0.40337, wordAlpha: 0,
  },
  {
    boxAlpha: 0.375, down: 3.9077, scaleY: 0.51576, wordAlpha: 0,
  },
  {
    boxAlpha: 0.5, down: 3.1261, scaleY: 0.64392, wordAlpha: 0,
  },
  {
    boxAlpha: 0.625, down: 2.3446, scaleY: 0.77214, wordAlpha: 0,
  },
  {
    boxAlpha: 0.75, down: 1.5631, scaleY: 0.8847, wordAlpha: 0,
  },
  {
    boxAlpha: 0.875, down: 0.7815, scaleY: 0.96589, wordAlpha: 0.00001,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 1,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 1,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 1,
  },
];

const HIDE_TABLE = [
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 1,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 0.8,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 0.6,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 0.4,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 0.2,
  },
  {
    boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 0,
  },
  {
    boxAlpha: 0.864, down: 0.8503, scaleY: 0.92609, wordAlpha: 0,
  },
  {
    boxAlpha: 0.672, down: 2.0507, scaleY: 0.75099, wordAlpha: 0,
  },
  {
    boxAlpha: 0.448, down: 3.4512, scaleY: 0.54172, wordAlpha: 0,
  },
  {
    boxAlpha: 0.216, down: 4.9018, scaleY: 0.3653, wordAlpha: 0,
  },
  {
    boxAlpha: 0, down: 6.2523, scaleY: 0.28875, wordAlpha: 0,
  },
];

function expectTable(direction: 'in' | 'out', table: typeof REVEAL_TABLE) {
  const frames = dialogTransitionFrames(direction);
  expect(frames).toHaveLength(table.length);
  frames.forEach((frame, index) => {
    const expected = table[index];
    expect(frame.time).toBeCloseTo(index / 30, 8);
    expect(frame.boxAlpha).toBeCloseTo(expected.boxAlpha, 4);
    expect(frame.down).toBeCloseTo(expected.down, 3);
    expect(frame.scaleY).toBeCloseTo(expected.scaleY, 4);
    expect(frame.wordAlpha).toBeCloseTo(expected.wordAlpha, 4);
  });
}

describe('native dialogue transition curves', () => {
  it('matches the decoded 30 FPS DialogueBoxIn table', () => {
    expectTable('in', REVEAL_TABLE);
  });

  it('matches the decoded 30 FPS DialogueBoxDisappear table', () => {
    expectTable('out', HIDE_TABLE);
  });

  it('uses height ratios, not raw native deltas, for scaleY', () => {
    expect(DIALOG_FULL_HEIGHT).toBe(187);
    expect(DIALOG_COLLAPSED_HEIGHT).toBeCloseTo(54, 1);
    expect(DIALOG_SCALE_RATIO).toBeCloseTo(95 / 329, 10);
    expect(dialogRevealAt(0).scaleY).toBeCloseTo(95 / 329, 10);
    expect(dialogHideAt(DIALOG_TRANSITION_SECONDS).scaleY).toBeCloseTo(95 / 329, 4);
    // Every sampled scale must stay in the physically valid collapsed..rest range.
    [...dialogTransitionFrames('in'), ...dialogTransitionFrames('out')].forEach((frame) => {
      expect(frame.scaleY).toBeGreaterThan(0.28);
      expect(frame.scaleY).toBeLessThan(1.0001);
    });
  });

  it('holds the reveal pose after 0.266667s and the hide pose before collapsing', () => {
    const revealEnd = dialogRevealAt(4 / 15);
    expect(dialogRevealAt(0.3).boxAlpha).toBeCloseTo(revealEnd.boxAlpha, 10);
    expect(dialogRevealAt(0.333334).scaleY).toBeCloseTo(revealEnd.scaleY, 10);
    expect(dialogRevealAt(0.3).wordAlpha).toBe(1);
    expect(dialogRevealAt(0.25).wordAlpha).toBeGreaterThan(0);
    expect(dialogRevealAt(0.25).wordAlpha).toBeLessThan(1);
    // Hidden to visible: text waits until 0.233333s while the box already grows.
    expect(dialogRevealAt(7 / 30).wordAlpha).toBeCloseTo(0, 4);
    expect(dialogRevealAt(0.2).wordAlpha).toBe(0);
    expect(dialogRevealAt(0.2).scaleY).toBeGreaterThan(0.88);

    const hold = dialogHideAt(1 / 6);
    expect(hold).toMatchObject({
      boxAlpha: 1, down: 0, scaleY: 1, wordAlpha: 0,
    });
    expect(dialogHideAt(0.1).wordAlpha).toBeCloseTo(0.4, 8);
    expect(dialogHideAt(0.12).boxAlpha).toBe(1);
    expect(dialogHideAt(0.12).scaleY).toBe(1);
    expect(dialogHideAt(0.3).boxAlpha).toBeLessThan(0.3);
  });

  it('builds dense monotonic WAAPI keyframes covering the full native clip', () => {
    const reveal = dialogAnimationKeyframes('in');
    const hide = dialogAnimationKeyframes('out');
    expect(reveal.durationMs).toBeCloseTo(333.3333333333333, 8);
    expect(reveal.box).toHaveLength(41);
    expect(reveal.word).toHaveLength(41);
    expect(reveal.box[0]).toEqual({
      offset: 0,
      opacity: 0,
      transform: `translateY(${(((11 * 187) / 329) / 187) * 100}%) scaleY(${95 / 329})`,
    });
    expect(reveal.box[40].offset).toBe(1);
    expect(reveal.box[40].opacity).toBe(1);
    expect(reveal.box[40].transform).toContain('scaleY(1)');
    expect(reveal.word[32].opacity).toBe(1);

    expect(hide.box[0]).toEqual({
      offset: 0, opacity: 1, transform: 'translateY(0%) scaleY(1)',
    });
    expect(hide.box[20]).toEqual({
      offset: 0.5, opacity: 1, transform: 'translateY(0%) scaleY(1)',
    });
    expect(hide.word[20].opacity).toBe(0);
    expect(hide.box[40].offset).toBe(1);
    expect(hide.box[40].opacity).toBe(0);
    expect(hide.box[40].transform).toContain('scaleY(0.28875');

    [reveal, hide].forEach(({ box, word }) => {
      expect(box.map((key) => key.offset)).toEqual(
        Array.from({ length: 41 }, (_, index) => index / 40),
      );
      expect(word.map((key) => key.offset)).toEqual(box.map((key) => key.offset));
    });
    // Background opacity drops monotonically during the collapse half.
    for (let index = 21; index <= 40; index += 1) {
      expect(hide.box[index].opacity).toBeLessThanOrEqual(hide.box[index - 1].opacity + 1e-9);
    }
  });

  it('scales duration with animation speed without changing curve values', () => {
    expect(dialogAnimationDurationMs(100)).toBeCloseTo(1000 / 3, 6);
    expect(dialogAnimationDurationMs(200)).toBeCloseTo(1000 / 6, 6);
    expect(dialogAnimationDurationMs(50)).toBeCloseTo(2000 / 3, 6);
    expect(dialogAnimationDurationMs(0)).toBe(0);
    const normal = dialogAnimationKeyframes('in');
    const lowRate = dialogAnimationKeyframes('in', 60);
    expect(lowRate.box).toHaveLength(21);
    expect(lowRate.box[20].transform).toBe(normal.box[40].transform);
    expect(lowRate.word[16].opacity).toBe(1);
    // Pop-char waits until the DialogueBoxIn word alpha has reached 1.
    expect(dialogWordRevealDelayMs(100)).toBeCloseTo(8000 / 30, 6);
    expect(dialogRevealAt(dialogWordRevealDelayMs(100) / 1000).wordAlpha).toBe(1);
    expect(dialogWordRevealDelayMs(200)).toBeCloseTo(4000 / 30, 6);
    expect(dialogWordRevealDelayMs(0)).toBe(0);
  });

  it('collapses every frame layer together (fill, orange band, SVG outline)', () => {
    const scene = fs.readFileSync('src/components/viewer/StoryScene.vue', 'utf8');
    expect(scene).toContain('ref="dialogFrameWrap" class="dialog-frame-wrap"');
    expect(scene).toContain('function dialogCollapseAnimations(');
    expect(scene).toContain('dialogFrameWrap.value.animate(keyframes.box');
  });

  it('extends and retracts the bottom-anchored log frame from the textbox', () => {
    const scene = fs.readFileSync('src/components/viewer/StoryScene.vue', 'utf8');
    const watchStart = scene.indexOf('watch(() => props.history, async (history) => {');
    expect(watchStart).toBeGreaterThan(-1);
    const historyWatch = scene.slice(watchStart, watchStart + 1400);
    // .dialog-frame-wrap is positioned with inset (top+bottom), so animating
    // its height grows downward from the top; the .dialog root is anchored by
    // bottom: 0 and grows upward, then retracts in reverse on close.
    expect(historyWatch).toContain('const dialog = dialogRoot.value;');
    expect(historyWatch).not.toContain('dialogBg.value?.parentElement');
    expect(historyWatch).toContain('dialog.animate(');
    expect(historyWatch).toMatch(/\[\{ height: `\$\{startHeight\}px` \}, \{ height: `\$\{endHeight\}px` \}\]/);
    expect(scene).toContain('position: absolute;\n  z-index: 4;\n  bottom: 0;');
    expect(scene).toContain('/* Native ShowLog: the DialogueBorder frame stretches upward to 1055/1404');
  });
});
