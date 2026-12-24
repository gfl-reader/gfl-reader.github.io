import { describe, expect, it } from 'vitest';
import { samplePrologueClip } from '../src/story/prologueMotion';

describe('native prologue background animation sampling', () => {
  it('applies the native .3s Shake rotation/scale pulses and self-restores', () => {
    expect(samplePrologueClip('Shake', 33.334).rotationDeg).toBeCloseTo(1.031, 2);
    expect(samplePrologueClip('Shake', 66).rotationDeg).toBeCloseTo(1.5, 1);
    expect(samplePrologueClip('Shake', 66).scaleX).toBeGreaterThan(1.059);
    expect(samplePrologueClip('Shake', 133).rotationDeg).toBeCloseTo(-1, 1);
    const settled = samplePrologueClip('Shake', 300);
    expect(settled).toMatchObject({
      scaleX: 1, scaleY: 1, rotationDeg: 0, done: true,
    });
  });

  it('keeps Fire as a 0.2s background recoil rather than a particle emitter', () => {
    const peak = samplePrologueClip('Fire', 66.667);
    expect(peak.scaleX).toBeCloseTo(1.063, 3);
    expect(peak.positionX).toBeCloseTo(42, 1);
    expect(peak.rotationDeg).toBeGreaterThan(1);
    expect(samplePrologueClip('Fire', 200).done).toBe(true);
    expect(samplePrologueClip('Fire', 50).blackMaskAlpha).toBe(0);
  });

  it('holds RunFast zoomed and black at its end, then resets on the next Play', () => {
    const running = samplePrologueClip('RunFast', 130);
    expect(running.scaleX).toBeGreaterThan(1.24);
    expect(running.positionX).toBeLessThan(0);
    const end = samplePrologueClip('RunFast', 1033.334);
    expect(end.scaleX).toBeCloseTo(2.9, 4);
    expect(end.positionX).toBeCloseTo(70.3, 3);
    expect(end.positionY).toBeCloseTo(-284.1, 2);
    expect(end.blackMaskAlpha).toBeGreaterThan(0.98);
    const held = samplePrologueClip('RunFast', 5000);
    expect(held.scaleX).toBeCloseTo(2.9, 4);
    expect(held.blackMaskAlpha).toBeCloseTo(1, 3);
    expect(held.done).toBe(true);
    // BlackMask2 is the next Play: it enters with default transform reset and fades black out.
    const fade = samplePrologueClip('BlackMask2', 125, 4);
    expect(fade.scaleX).toBe(1);
    expect(fade.positionX).toBe(0);
    expect(fade.blackMaskAlpha).toBeLessThan(1);
    expect(fade.blackMaskAlpha).toBeGreaterThan(0);
  });

  it('settles BlackScale to normal framing/shade and honors animation speed', () => {
    const early = samplePrologueClip('BlackScale', 180);
    expect(early.scaleX).toBeGreaterThan(3.8);
    expect(early.positionY).toBeLessThan(-400);
    expect(early.backgroundShade).toBeGreaterThan(0);
    expect(samplePrologueClip('BlackScale', 2200)).toMatchObject({
      scaleX: 1, positionY: 0, backgroundShade: 1, done: true,
    });
    expect(samplePrologueClip('Shake', 150, 1, 200).done).toBe(true);
  });
});
