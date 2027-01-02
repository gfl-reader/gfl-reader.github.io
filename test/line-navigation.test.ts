import { describe, expect, it } from 'vitest';
import {
  isTransitionOrBackgroundLine,
  resolveLastVisibleLineTarget,
  resolveNextTransitionOrBackgroundTarget,
  resolvePreviousVisibleLineTarget,
  resolveSourceLineTarget,
} from '../src/story/lineNavigation';

// Raw script line numbers include the Lua fence and blank/directive lines.
const SCRIPT = [
  '```lua global', // 1
  'extern.preloadResources("[]")', // 2
  '```', // 3
  '', // 4
  ':narrator[Griffin] :color[#fff] <p>First line.</p>', // 5
  ':background[] /images/background/next.png', // 6
  '', // 7
  ':narrator[Griffin] :color[#fff] <p>Second line.</p>', // 8
  ':narrator[Griffin] :color[#fff] <p>Third line.</p>', // 9
  ':narrator[Griffin] :color[#fff] <p>Fourth line.</p>', // 10
  ':avg_anim[BlackMask1,0]', // 11
  ':narrator[Griffin] :color[#fff] <p>Fifth line.</p>', // 12
  ':background[] /images/background/trailing.png', // 13
].join('\n');

describe('resolveSourceLineTarget', () => {
  it('maps raw script lines to visible prose targets and ordinals', () => {
    expect(resolveSourceLineTarget(SCRIPT, 5)).toEqual({
      line: 5,
      text: 'First line.',
      ordinal: 1,
    });
    expect(resolveSourceLineTarget(SCRIPT, 8)).toEqual({
      line: 8,
      text: 'Second line.',
      ordinal: 2,
    });
    expect(resolveSourceLineTarget(SCRIPT, 1)).toBeUndefined();
    expect(resolveSourceLineTarget(SCRIPT, 0)).toBeUndefined();
  });

  it('keeps the visible ordinal for non-visible directive and blank lines', () => {
    expect(resolveSourceLineTarget(SCRIPT, 6)).toEqual({
      line: 6,
      text: '',
      ordinal: 1,
    });
    expect(resolveSourceLineTarget(SCRIPT, 11)).toEqual({
      line: 11,
      text: '',
      ordinal: 4,
    });
  });
});

describe('visible line boundaries', () => {
  it('resolves the last displayed line, ignoring a trailing background change', () => {
    expect(resolveLastVisibleLineTarget(SCRIPT)).toEqual({
      line: 12,
      text: 'Fifth line.',
      ordinal: 5,
    });
  });

  it('resolves the previous displayed line before a raw line', () => {
    expect(resolvePreviousVisibleLineTarget(SCRIPT, 10)).toEqual({
      line: 9,
      text: 'Third line.',
      ordinal: 3,
    });
    expect(resolvePreviousVisibleLineTarget(SCRIPT, 8)).toEqual({
      line: 5,
      text: 'First line.',
      ordinal: 1,
    });
    expect(resolvePreviousVisibleLineTarget(SCRIPT, 5)).toBeUndefined();
  });
});

describe('transition and background target detection', () => {
  it.each([
    ':background[] /images/background/next.png',
    ':avg_anim[BlackMask1,0]',
    ':avg_anim[BlackMask2,0]',
    ':avg_anim[BlackPoint1,0]',
    ':avg_anim[BlackPoint2,0]',
    ':avg_anim[RunFast,0]',
    ':avg_anim[BlackScale,0]',
    ':avg_anim[Shake,0;BlackMask1,0]',
    ':cg_effect[clip:BlackMask1]',
    ':cg_effect[clip:BlackPoint2:0.5]',
    ':cg_effect[clip:RunFast:1]',
    ':cg_effect[clip:BlackScale]',
    ':cg_effect[visual:0.5]',
    ':cg_effect[fade:1;clip:BlackMask2]',
  ])('marks %s as a transition or background line', (rawLine) => {
    expect(isTransitionOrBackgroundLine(rawLine)).toBe(true);
  });

  it.each([
    ':narrator[Griffin] <p>Just dialogue.</p>',
    ':avg_anim[Shake,0]',
    ':cg_effect[clip:Other]',
    ':cg_effect[clip:BlackMask10]',
  ])('leaves %s as a normal line', (rawLine) => {
    expect(isTransitionOrBackgroundLine(rawLine)).toBe(false);
  });

  it('skips an event immediately after the current line and returns the displayed line before the next change', () => {
    expect(resolveNextTransitionOrBackgroundTarget(SCRIPT, 5)).toEqual({
      line: 10,
      text: 'Fourth line.',
      ordinal: 4,
    });
  });
});
