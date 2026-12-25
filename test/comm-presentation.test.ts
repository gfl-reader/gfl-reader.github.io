import { describe, expect, it } from 'vitest';
import {
  COMM_GLITCH_FRAME_STEP_SECONDS,
  COMM_SCAN_PRESENTATION_SPACING_FACTOR,
  COMM_SCAN_STRIPE_SPEED_NATIVE,
  sampleCommGlitchBurst,
} from '../src/story/commScanEffect';

describe('comm reader presentation tuning', () => {
  it('keeps the native per-frame 0.032 s burst duration without a wall-clock trim', () => {
    const shortest = sampleCommGlitchBurst(() => 0);
    const longest = sampleCommGlitchBurst(() => 1);
    expect(COMM_GLITCH_FRAME_STEP_SECONDS).toBe(0.032);
    expect(shortest.durationMs).toBe(400);
    expect(longest.durationMs).toBe(600);
    // PlayEffect advances t by 0.032 per rendered frame and ends once t >= time.
    expect(shortest.frames).toBe(Math.ceil(0.4 / 0.032));
    expect(longest.frames).toBe(Math.ceil(0.6 / 0.032));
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
