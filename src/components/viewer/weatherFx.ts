/**
 * Presentation tuning for the procedural weather fallbacks drawn by
 * CommonEffectsLayer.vue.
 *
 * The native CJ_rain effect is a short-lived fast particle system (200 max,
 * 0.2-0.4 s lifetime, downward speed), while AVG_xiaxue is a soft white flake
 * field. The reader's canvas fallback is not Unity, so these tables describe
 * the on-screen streak/flake distribution needed to match the archived
 * story-video motion rather than raw emitter constants.
 *
 * All geometry is expressed in viewport-normalized units: lengths/radii in
 * fractions of viewport height, velocities in viewport heights or widths per
 * second. That keeps streaks and flakes uniformly scaled (round) at any
 * aspect ratio instead of stretching with the viewport.
 */

export interface WeatherParticle {
  kind: 'rain' | 'snow';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  life: number;
  /** Rain streak length as a fraction of viewport height. */
  length: number;
  /** Rain stroke width in CSS px (rain only). */
  width: number;
  /** Base opacity before twinkle. */
  alpha: number;
  /** Twinkle/sway-only fields, unused by rain. */
  twinkle: number;
  sway: number;
  swayFreq: number;
  color: readonly [number, number, number];
}

interface RainStyle {
  count: number;
  /** Streak length range, fraction of viewport height. */
  length: [number, number];
  /** Stroke width range, CSS px. */
  width: [number, number];
  alpha: [number, number];
  /** Fall speed range, viewport heights per second. */
  speed: [number, number];
  /** Horizontal drift range, viewport widths per second. */
  drift: [number, number];
  color: readonly [number, number, number];
}

/**
 * Reference CJ_rain (640x360, 30 fps): ~70 px/frame downward streak travel
 * (~2100 px/s), residual components up to ~108 px long, ~190 moving
 * components per frame with a bright vertical core. The reader mixes three
 * populations so the long hero streaks coexist with dense fine drizzle, while
 * total emitted luminance stays near the former thin-streak layer.
 */
export const RAIN_STYLES: readonly RainStyle[] = [
  {
    count: 30,
    length: [0.15, 0.30],
    width: [1.25, 1.95],
    alpha: [0.17, 0.255],
    speed: [4.5, 5.8],
    drift: [-0.15, -0.01],
    color: [224, 238, 255],
  },
  {
    count: 250,
    length: [0.06, 0.17],
    width: [0.8, 1.25],
    alpha: [0.078, 0.14],
    speed: [4.4, 6.1],
    drift: [-0.26, -0.03],
    color: [205, 226, 255],
  },
  {
    count: 600,
    length: [0.03, 0.09],
    width: [0.65, 0.92],
    alpha: [0.045, 0.09],
    speed: [4.8, 6.5],
    drift: [-0.33, -0.06],
    color: [190, 216, 255],
  },
];

/** Procedural snow fallback: soft, slow, drifting flakes. */
export const SNOW_PROCEDURAL = {
  count: 360,
  /** Flake radius range, fraction of viewport height (0.5..2.0 px at 360p). */
  radius: [0.0015, 0.0056],
  /** Fall speed range, viewport heights per second (20..58 px/s at 360p). */
  fall: [0.055, 0.16],
  /** Horizontal drift range, viewport widths per second. */
  drift: [-0.018, 0.006],
  /** Base opacity range before twinkle. */
  alpha: [0.075, 0.255],
  /** Twinkle amplitude range around the base opacity. */
  twinkle: [0.018, 0.065],
  /** Horizontal sway range, fraction of viewport height. */
  sway: [0.006, 0.022],
  /** Sway angular frequency range, radians per second. */
  swayFreq: [0.5, 1.1],
  color: [244, 249, 255] as const,
} as const;

function hash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function makeRain(index: number): WeatherParticle {
  let offset = index;
  const style = RAIN_STYLES.find((candidate) => {
    if (offset < candidate.count) return true;
    offset -= candidate.count;
    return false;
  }) ?? RAIN_STYLES[RAIN_STYLES.length - 1];
  const r1 = hash(index * 3.17 + RAIN_STYLES.length * 99);
  const r2 = hash(index * 5.31 + 7);
  const r3 = hash(index * 7.73 + 13);
  const r4 = hash(index * 11.19 + 29);
  const r5 = hash(index * 13.37 + 41);
  const r6 = hash(index * 17.03 + 53);
  return {
    kind: 'rain',
    x: r1,
    y: r2,
    vx: lerp(style.drift[0], style.drift[1], r5),
    vy: lerp(style.speed[0], style.speed[1], r4),
    size: 1,
    phase: r6 * Math.PI * 2,
    life: 1,
    length: lerp(style.length[0], style.length[1], r3),
    width: lerp(style.width[0], style.width[1], r6),
    alpha: lerp(style.alpha[0], style.alpha[1], r5),
    twinkle: 0,
    sway: 0,
    swayFreq: 0,
    color: style.color,
  };
}

function makeSnow(index: number): WeatherParticle {
  const cfg = SNOW_PROCEDURAL;
  const r1 = hash(index * 3.17 + 211);
  const r2 = hash(index * 5.31 + 223);
  const r3 = hash(index * 7.73 + 227);
  const r4 = hash(index * 11.19 + 229);
  const r5 = hash(index * 13.37 + 233);
  const r6 = hash(index * 17.03 + 239);
  const r7 = hash(index * 19.91 + 241);
  const r8 = hash(index * 23.59 + 251);
  return {
    kind: 'snow',
    x: r1,
    y: r2,
    // Small flakes fall a little slower than the largest ones.
    vy: lerp(cfg.fall[0], cfg.fall[1], r3 * 0.7 + r4 * 0.3),
    vx: lerp(cfg.drift[0], cfg.drift[1], r5) + (r4 - 0.5) * 0.012,
    size: lerp(cfg.radius[0], cfg.radius[1], r4 * r4),
    phase: r6 * Math.PI * 2,
    life: 1,
    length: 0,
    width: 0,
    alpha: lerp(cfg.alpha[0], cfg.alpha[1], r7),
    twinkle: lerp(cfg.twinkle[0], cfg.twinkle[1], r8),
    sway: lerp(cfg.sway[0], cfg.sway[1], r5),
    swayFreq: lerp(cfg.swayFreq[0], cfg.swayFreq[1], r8),
    color: cfg.color,
  };
}

export function createRainParticles(): WeatherParticle[] {
  const count = RAIN_STYLES.reduce((sum, style) => sum + style.count, 0);
  return Array.from({ length: count }, (_, index) => makeRain(index));
}

export function createSnowParticles(): WeatherParticle[] {
  return Array.from({ length: SNOW_PROCEDURAL.count }, (_, index) => makeSnow(index));
}

/** Total alpha-pixel budget of the rain table, for conservation tests. */
export function rainAlphaAreaBudget(): number {
  return RAIN_STYLES.reduce((sum, style) => {
    const { count } = style;
    const length = (style.length[0] + style.length[1]) / 2;
    const width = (style.width[0] + style.width[1]) / 2;
    const alpha = (style.alpha[0] + style.alpha[1]) / 2;
    return sum + count * length * width * alpha;
  }, 0);
}
