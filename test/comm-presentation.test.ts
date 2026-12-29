import { describe, expect, it } from 'vitest';
import {
  COMM_GLITCH_FRAME_STEP_SECONDS,
  COMM_SCAN_DEFAULTS,
  COMM_SCAN_PERIOD_SECONDS,
  COMM_SCAN_TIME_DIVISOR,
  COMM_SCAN_UV_PER_SECOND,
  sampleCommGlitchBurst,
} from '../src/story/commScanEffect';

describe('comm reader presentation contracts', () => {
  it('keeps the native per-frame 0.032 s burst duration without a wall-clock trim', () => {
    const shortest = sampleCommGlitchBurst(() => 0);
    const longest = sampleCommGlitchBurst(() => 1);
    expect(COMM_GLITCH_FRAME_STEP_SECONDS).toBe(0.032);
    expect(shortest.durationMs).toBe(400);
    expect(longest.durationMs).toBe(600);
    // PlayEffect advances t by 0.032 per rendered coroutine frame and ends
    // once the accumulated time reaches the sampled duration.
    expect(shortest.frames).toBe(Math.ceil(0.4 / 0.032));
    expect(longest.frames).toBe(Math.ceil(0.6 / 0.032));
  });

  it('uses the native scan-texture period derived from ScanSpeed and Unity _Time.x', () => {
    expect(COMM_SCAN_TIME_DIVISOR).toBe(20);
    expect(COMM_SCAN_UV_PER_SECOND).toBe(COMM_SCAN_DEFAULTS.scanSpeed / 20);
    expect(COMM_SCAN_PERIOD_SECONDS).toBeCloseTo(20 / 3, 12);
  });
});
