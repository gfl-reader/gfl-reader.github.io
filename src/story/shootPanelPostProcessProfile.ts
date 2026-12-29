/**
 * Enabled values of the native PostProcessing/2024WinterAVG profile
 * (resources.assets, ScriptableObject PostProcessingProfile, path_id 216839).
 * Recovered from `runtime-assets/pp/2024WinterAVG.json`; the shader maths are
 * ported from Unity's PostProcessing Stack v1 (Unity Companion License,
 * https://github.com/Unity-Technologies/PostProcessing/tree/v1).
 *
 * AVGShootPanelController.CheckShowShootEffect adds a PostProcessingBehaviour
 * on Camera.main and assigns this profile when the first shot's
 * gunShootMotion is "203"; AVGController.DestroyPostProcessEffect destroys it
 * 0.8 s after the "202" shot; CompleteDestory disables it and Init re-enables
 * the existing component on later ShootPanel lines.
 */
export const SHOOT_PANEL_POSTPROCESS_PROFILE = Object.freeze({
  bloom: Object.freeze({
    enabled: true,
    intensity: 3.0,
    threshold: 0.95,
    softKnee: 0.2,
    radius: 1.2,
    antiFlicker: false,
  }),
  colorGrading: Object.freeze({
    enabled: true,
    tonemapper: 'Neutral' as const,
    postExposure: 0,
    saturation: 1.0,
    contrast: 1.8,
    channelMixer: Object.freeze({
      red: Object.freeze([0.5, 0.5, 0.5]),
      green: Object.freeze([0.5, 0.5, 0.5]),
      blue: Object.freeze([0.5, 0.5, 0.5]),
    }),
    neutral: Object.freeze({
      blackIn: 0.0,
      whiteIn: 10.0,
      blackOut: 0.0,
      whiteOut: 10.0,
      whiteLevel: 5.3,
      whiteClip: 10.0,
    }),
    logWheels: Object.freeze({
      slope: Object.freeze([0.9965189695358276, 1.0, 0.9930381178855896, 0.0]),
      power: Object.freeze([0.9999998807907104, 0.9999999403953552, 1.0, 0.0]),
      offset: Object.freeze([0.996519148349762, 0.9930384755134583, 1.0, 0.0]),
    }),
    linearWheels: Object.freeze({
      lift: Object.freeze([1.0, 1.0, 1.0, 0.0]),
      gamma: Object.freeze([1.0, 1.0, 1.0, 0.0]),
      gain: Object.freeze([1.0, 1.0, 1.0, 0.0]),
    }),
  }),
  chromaticAberration: Object.freeze({ enabled: true, intensity: 0.7 }),
  grain: Object.freeze({
    enabled: true, colored: true, intensity: 0.75, size: 0.85, luminanceContribution: 0.85,
  }),
  vignette: Object.freeze({
    enabled: true,
    mode: 'Classic' as const,
    color: Object.freeze([0.0, 0.0, 0.0]),
    center: Object.freeze([0.5, 0.5]),
    intensity: 0.3,
    smoothness: 1.0,
    roundness: 1.0,
    opacity: 1.0,
    rounded: false,
  }),
});

/** Lift/gamma/gain derived vectors as ColorGradingComponent computed them. */
export function shootPanelLiftGammaGain(): { lift: number[]; invGamma: number[]; gain: number[] } {
  // The profile linear wheels store (1,1,1,0); GetLiftValue/GammaValue/GainValue
  // normalise RGB so all three become neutral (0 lift, 1 gamma, 1 gain).
  return { lift: [0, 0, 0], invGamma: [1, 1, 1], gain: [1, 1, 1] };
}

function normalizeColor(c: readonly number[]): number[] {
  const sum = (c[0] + c[1] + c[2]) / 3;
  if (Math.abs(sum) < 1e-6) return [1, 1, 1];
  return [c[0] / sum, c[1] / sum, c[2] / sum];
}

export function shootPanelLogWheels(): { slope: number[]; power: number[]; offset: number[] } {
  const { slope, power, offset } = SHOOT_PANEL_POSTPROCESS_PROFILE.colorGrading.logWheels;
  const ns = normalizeColor(slope);
  const avgS = (ns[0] + ns[1] + ns[2]) / 3;
  const slopeOut = [0, 1, 2].map((i) => (
    Math.min(4, Math.max(0, (ns[i] - avgS) * 0.1 + slope[3] * 0.5 + 1))
  ));
  const np = normalizeColor(power);
  const avgP = (np[0] + np[1] + np[2]) / 3;
  const powerOut = [0, 1, 2].map((i) => {
    const v = (np[i] - avgP) * 0.1 + power[3] * 0.5 + 1;
    return Math.min(2.5, Math.max(0.5, 1 / Math.max(0.01, v)));
  });
  const no = normalizeColor(offset);
  const avgO = (no[0] + no[1] + no[2]) / 3;
  const offsetOut = [0, 1, 2].map((i) => (
    Math.min(0.8, Math.max(-0.8, (no[i] - avgO) * 0.05 + offset[3] * 0.5))
  ));
  return { slope: slopeOut, power: powerOut, offset: offsetOut };
}

/** ColorGradingComponent.StandardIlluminantY / CIExyToLMS for temp=tint=0. */
export function shootPanelWhiteBalance(): number[] {
  const x = 0.31271;
  const y = 2.87 * x - 3 * x * x - 0.27509507;
  const Y = 1;
  const X = (Y * x) / y;
  const Z = (Y * (1 - x - y)) / y;
  const L = 0.7328 * X + 0.4296 * Y - 0.1624 * Z;
  const M = -0.7036 * X + 1.6975 * Y + 0.0061 * Z;
  const S = 0.003 * X + 0.0136 * Y + 0.9834 * Z;
  return [0.949237 / L, 1.03542 / M, 1.08728 / S];
}

/** NeutralTonemapperParams1/2 computed by ColorGradingComponent. */
export function shootPanelNeutralParams(): { p1: number[]; p2: number[] } {
  const t = SHOOT_PANEL_POSTPROCESS_PROFILE.colorGrading.neutral;
  const scaleFactor = 20;
  const scaleFactorHalf = 10;
  const inBlack = t.blackIn * scaleFactor + 1;
  const outBlack = t.blackOut * scaleFactorHalf + 1;
  const inWhite = t.whiteIn / scaleFactor;
  const outWhite = 1 - t.whiteOut / scaleFactor;
  const blackRatio = inBlack / outBlack;
  const whiteRatio = inWhite / outWhite;
  const a = 0.2;
  const b = Math.max(0, 0.57 + (0.37 - 0.57) * blackRatio);
  const c = 0.01 + (0.24 - 0.01) * whiteRatio;
  const d = Math.max(0, 0.02 + (0.20 - 0.02) * blackRatio);
  const e = 0.02;
  const f = 0.30;
  return {
    p1: [a, b, c, d],
    p2: [e, f, t.whiteLevel, t.whiteClip / scaleFactorHalf],
  };
}
