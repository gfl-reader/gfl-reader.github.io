import { assert, test } from 'vitest';

import {
  COMM_EFFECT_SHADER_NAME,
  COMM_GLITCH_REFERENCE_FPS,
  COMM_GLITCH_RGB_MAX,
  COMM_GLITCH_RGB_MIN,
  COMM_GLITCH_TIME_MAX_SECONDS,
  COMM_GLITCH_TIME_MIN_SECONDS,
  COMM_SCAN_DEFAULTS,
  COMM_SCAN_PERIOD_SECONDS,
  COMM_SCAN_TEXTURE_RECREATION,
  COMM_SCAN_TEXTURES,
  COMM_SCAN_TIME_DIVISOR,
  COMM_SCAN_UV_PER_SECOND,
  COMM_SHADER_PROPERTIES,
  commGlitchEnvelopeAtFrame,
  commScanColorCss,
  sampleCommGlitchBurst,
  sampleCommGlitchFrame,
  sampleCommIdleGlitch,
} from '../src/story/commScanEffect';

const close = (actual: number, expected: number, tolerance = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

test('native communication portrait uses the shipped UGUITexEffect shader', () => {
  assert.equal(COMM_EFFECT_SHADER_NAME, 'Unlit/UGUITexEffect');
  assert.equal(COMM_SCAN_TEXTURES.line.textureName, 'line');
  assert.equal(COMM_SCAN_TEXTURES.line.width, 256);
  assert.equal(COMM_SCAN_TEXTURES.line2.textureName, 'line2');
  assert.equal(COMM_SCAN_TEXTURES.line2.height, 128);
  assert.equal(COMM_SHADER_PROPERTIES.lineTexture, '_LineTex');
  assert.equal(COMM_SHADER_PROPERTIES.lineHorizontalOffset, '_MoveX');
  assert.equal(COMM_SHADER_PROPERTIES.lineVerticalMove, '_LineYMove');
  assert.equal(COMM_SHADER_PROPERTIES.lineVerticalDensity, '_LineYPower');
  assert.equal(COMM_SHADER_PROPERTIES.channelOffsetR, '_OffsetR');
  assert.equal(COMM_SHADER_PROPERTIES.channelOffsetG, '_OffsetG');
  assert.equal(COMM_SHADER_PROPERTIES.channelOffsetB, '_OffsetB');
  assert.equal(COMM_SHADER_PROPERTIES.step, '_Step');
  assert.equal(COMM_SHADER_PROPERTIES.scanTexture, '_ScanTex');
  assert.equal(COMM_SHADER_PROPERTIES.scanColor, '_ScanColor');
  assert.equal(COMM_SHADER_PROPERTIES.scanDisturb, '_ScanDisturb');
  assert.equal(COMM_SHADER_PROPERTIES.scanDistance, '_ScanDistance');
  assert.equal(COMM_SHADER_PROPERTIES.scanSpeed, '_ScanSpeed');
});

test('prefab scan values are preserved, including the 0.01 disturbance scale', () => {
  assert.deepEqual(COMM_SCAN_DEFAULTS.scanColor, [0, 0.63758, 0.72794, 0.616]);
  assert.equal(COMM_SCAN_DEFAULTS.scanDistance, 1);
  assert.equal(COMM_SCAN_DEFAULTS.scanSpeed, 3);
  assert.equal(COMM_SCAN_DEFAULTS.scanDisturbRaw, 0.51);
  assert.equal(COMM_SCAN_DEFAULTS.scanDisturb, 0.0051);
  assert.equal(COMM_SCAN_DEFAULTS.vibrateRange, 3);
  assert.equal(COMM_SCAN_DEFAULTS.vibrateRate, 1);
  // Native shader scrolls V*ScanDistance by ScanSpeed * (seconds / 20).
  assert.equal(COMM_SCAN_TIME_DIVISOR, 20);
  close(COMM_SCAN_UV_PER_SECOND, 0.15);
  close(COMM_SCAN_PERIOD_SECONDS, 20 / 3);
  // Scan stripe colour: (0, 163, 186) at alpha 157/255.
  assert.equal(commScanColorCss(), 'rgba(0, 163, 186, 0.616)');
  assert.equal(commScanColorCss(0.5), 'rgba(0, 163, 186, 0.308)');
});

test('both scan atlas bands use the same bright single center row', () => {
  assert.deepEqual(COMM_SCAN_TEXTURE_RECREATION, {
    width: 128,
    height: 128,
    rows: [
      { y: 5, gray: 214 },
      { y: 98, gray: 214 },
    ],
  });
});

test('glitch burst samples native 0.4-0.6 s, 3 power and 0.004-0.0052 RGB ranges', () => {
  assert.equal(COMM_GLITCH_REFERENCE_FPS, 60);
  const low = sampleCommGlitchBurst(() => 0);
  assert.equal(low.durationMs, COMM_GLITCH_TIME_MIN_SECONDS * 1000);
  assert.equal(low.frames, Math.ceil(0.4 / 0.032));
  assert.equal(low.power, 3);
  assert.equal(low.rgbRange, COMM_GLITCH_RGB_MIN);
  const high = sampleCommGlitchBurst(() => 1);
  assert.equal(high.durationMs, COMM_GLITCH_TIME_MAX_SECONDS * 1000);
  assert.equal(high.frames, Math.ceil(0.6 / 0.032));
  assert.equal(high.power, 3);
  assert.equal(high.rgbRange, COMM_GLITCH_RGB_MAX);
  const mid = sampleCommGlitchBurst(() => 0.5);
  assert.equal(mid.durationMs, 500);
  assert.equal(mid.frames, 16);
  close(mid.rgbRange, 0.0046);
});

test('compiled PlayEffect envelope: flat power first half, then value*ratio*0.5', () => {
  const time = 0.48; // exactly 15 fixed 0.032 s steps
  assert.equal(commGlitchEnvelopeAtFrame(-1, time, 3), 0);
  assert.equal(commGlitchEnvelopeAtFrame(0, time, 3), 3);
  assert.equal(commGlitchEnvelopeAtFrame(6, time, 3), 3); // t=0.224 <= 0.24
  // step 7: t=0.256 > half -> 3 * (0.256/0.48) * 0.5
  close(commGlitchEnvelopeAtFrame(7, time, 3), 0.8);
  close(commGlitchEnvelopeAtFrame(14, time, 3), 1.5); // t=0.48
  assert.equal(commGlitchEnvelopeAtFrame(15, time, 3), 0);
  assert.equal(commGlitchEnvelopeAtFrame(0, 0, 3), 0);
  assert.equal(commGlitchEnvelopeAtFrame(0, time, 0), 0);
  // The reader samples the same curve continuously on the wall clock.
  close(
    commGlitchEnvelopeAtFrame(7.99, time, 3),
    3 * (((7.99 + 1) * 0.032) / time) * 0.5,
  );
});

test('each PlayEffect frame randomizes native ranges with envelope on RGB only', () => {
  const burst = {
    durationMs: 500, frames: 16, power: 3, rgbRange: 0.005,
  };
  // Frame 7 has t=8*0.032=0.256, envelope = 3*(0.256/0.5)*0.5 = 0.768.
  const low = sampleCommGlitchFrame(burst, 7, () => 0);
  close(low.moveX, 1.4 * 3);
  close(low.lineYMove, -5 * 3);
  close(low.lineYPower, 1 * 3);
  close(low.offR[0], -0.005 * 0.768);
  close(low.offR[1], -0.005 * 0.768);
  assert.deepEqual(low.offR.slice(2), [1, 1]);
  assert.deepEqual(low.offG.slice(2), [1, 1]);
  assert.deepEqual(low.offB.slice(2), [1, 1]);
  assert.equal(low.step, 120);
  const high = sampleCommGlitchFrame(burst, 7, () => 1);
  close(high.moveX, 1.8 * 3);
  close(high.lineYMove, 5 * 3);
  close(high.lineYPower, 2.5 * 3);
  close(high.offR[0], 0.005 * 0.768);
  close(high.offR[1], 0.005 * 0.768);
  assert.equal(high.step, 259);
});

test('PlayEffect completion resets to zero offsets and unpowered idle randomness', () => {
  const low = sampleCommIdleGlitch(() => 0);
  assert.deepEqual(low.offR, [0, 0, 1, 1]);
  assert.deepEqual(low.offG, [0, 0, 1, 1]);
  assert.deepEqual(low.offB, [0, 0, 1, 1]);
  assert.equal(low.moveX, 0);
  assert.equal(low.lineYMove, -5);
  assert.equal(low.lineYPower, 1);
  assert.equal(low.step, 120);
  const high = sampleCommIdleGlitch(() => 1);
  assert.equal(high.moveX, 0);
  assert.equal(high.lineYMove, 5);
  assert.equal(high.lineYPower, 2.5);
  assert.equal(high.step, 259);
});
