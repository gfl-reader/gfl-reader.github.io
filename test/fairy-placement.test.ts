import { describe, expect, it } from 'vitest';
import { computeSpriteGeometry } from '../src/story/spriteGeometry';

describe('small top-pivot fairy placement', () => {
  it('lifts the rabbit-eared fairy above the default 1280x720 textbox', () => {
    const g = computeSpriteGeometry({
      naturalWidth: 512,
      naturalHeight: 512,
      scale: 0.6,
      center: [-1, -1],
      containerWidth: 1280,
      containerHeight: 720,
      nativeLayout: { rawPosition: [0, 250], pivot: [0.5, 1] },
    });
    expect(g.height).toBeCloseTo(384, 6);
    expect(g.boxTop).toBeCloseTo(19.75, 6);
    // Visible alpha artwork bottom (497/512 of the 384px frame) is ~392.5px,
    // clear of the default dialog top at ~503.7px.
    expect(g.boxTop + g.height * (497 / 512)).toBeLessThan(503.67);
  });

  it('keeps centre-pivot small sprites and full-size top-pivot portraits unchanged', () => {
    const centred = computeSpriteGeometry({
      naturalWidth: 1024,
      naturalHeight: 1024,
      scale: 0.6,
      center: [-1, -1],
      containerWidth: 1280,
      containerHeight: 720,
      nativeLayout: { rawPosition: [0, 250], pivot: [0.5, 0.5] },
    });
    expect(centred.boxTop).toBeCloseTo(211.75, 6);
    const large = computeSpriteGeometry({
      naturalWidth: 1024,
      naturalHeight: 1024,
      scale: 1,
      center: [-1, -1],
      containerWidth: 1280,
      containerHeight: 720,
      nativeLayout: { rawPosition: [0, 0], pivot: [0.5, 1] },
    });
    expect(large.boxTop).toBeCloseTo(240, 6);
  });
});
