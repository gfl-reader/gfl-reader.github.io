import { describe, expect, it } from 'vitest';
import {
  COMM_GLITCH_PRESENTATION_SCALE,
  COMM_SCAN_PRESENTATION_SPACING_FACTOR,
  COMM_SCAN_STRIPE_SPEED_NATIVE,
  sampleCommGlitchBurst,
} from '../src/story/commScanEffect';

describe('comm reader presentation tuning', () => {
  it('trims the glitch burst by 20% while retaining its native random range', () => {
    expect(COMM_GLITCH_PRESENTATION_SCALE).toBe(0.8);
    const shortest = sampleCommGlitchBurst(() => 0);
    const longest = sampleCommGlitchBurst(() => 1);
    expect(shortest.durationMs * COMM_GLITCH_PRESENTATION_SCALE).toBe(320);
    expect(longest.durationMs * COMM_GLITCH_PRESENTATION_SCALE).toBe(480);
  });

  it('uses native stripe spacing so a stripe is always on screen', () => {
    expect(COMM_SCAN_PRESENTATION_SPACING_FACTOR).toBe(0.574);
    const maskHeight = 825 - 94.7;
    const spacing = maskHeight * COMM_SCAN_PRESENTATION_SPACING_FACTOR;
    const sweepSeconds = spacing / COMM_SCAN_STRIPE_SPEED_NATIVE;
    expect(sweepSeconds).toBeGreaterThan(1.7);
    expect(sweepSeconds).toBeLessThan(2);
  });
});
