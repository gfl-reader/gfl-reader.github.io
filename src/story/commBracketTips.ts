/**
 * Animated split ends for the comm frame brackets.
 *
 * The frame SVGs are left untouched: their original fused tips stay as the
 * static reference. Each tip is reproduced here as its two exact half-lines
 * (outer shorter, inner longer; both 2 SVG units thick) and the pair moves
 * together along the arm, so the moving end keeps the original fork shape,
 * thickness and alignment while extending the existing line.
 */

export interface CommBracketTip {
  readonly key: string;
  readonly style: Record<string, string>;
  readonly band: boolean;
}

type Rect = readonly [number, number, number, number];

interface TipDefinition {
  readonly id: string;
  readonly axis: 'h' | 'v';
  /** +1 when the free end points right/down, -1 when it points left/up. */
  readonly outward: 1 | -1;
  /** Outer-half prong: shorter free end. */
  readonly outer: Rect;
  /** Inner-half prong: 2 SVG units longer. */
  readonly inner: Rect;
}

// Exact 32-bit xorshift/multiply PRNG bit math reproduces native tip phases.
/* eslint-disable no-bitwise */
function unitRandom(seed: number): number {
  let value = (seed * 1664525 + 1013904223) >>> 0;
  value = (value ^ (value << 13)) >>> 0;
  value = (value ^ (value >>> 17)) >>> 0;
  value = (value ^ (value << 5)) >>> 0;
  return value / 0xffffffff;
}
/* eslint-enable no-bitwise */

const VIEW_WIDTH = 256;
const VIEW_HEIGHT = 208;
const CARD_WIDTH = 587;
const CARD_HEIGHT = 825;
const BORDER = {
  top: 93, right: 111, bottom: 132, left: 170,
} as const;
const SLICE = {
  top: 70.8571, right: 84.5714, bottom: 100.5714, left: 129.5238,
} as const;

const LEFT_EDGE = SLICE.left;
const RIGHT_EDGE = VIEW_WIDTH - SLICE.right;
const TOP_EDGE = SLICE.top;
const BOTTOM_EDGE = VIEW_HEIGHT - SLICE.bottom;
const LEFT_SCALE = BORDER.left / SLICE.left;
const RIGHT_SCALE = BORDER.right / SLICE.right;
const TOP_SCALE = BORDER.top / SLICE.top;
const BOTTOM_SCALE = BORDER.bottom / SLICE.bottom;
const MIDDLE_X_SCALE = (CARD_WIDTH - BORDER.left - BORDER.right)
  / (RIGHT_EDGE - LEFT_EDGE);
const Y_MIDDLE_SPAN = BOTTOM_EDGE - TOP_EDGE;
const MIDDLE_Y_SCALE = (CARD_HEIGHT - BORDER.top - BORDER.bottom) / Y_MIDDLE_SPAN;

const numberText = (value: number) => Number(value.toFixed(4)).toString();
const cu = (value: number) => `calc(var(--cu) * ${numberText(value)})`;

function xScaleFor(rect: Rect): number {
  if (rect[2] <= LEFT_EDGE) return LEFT_SCALE;
  if (rect[0] >= RIGHT_EDGE) return RIGHT_SCALE;
  return MIDDLE_X_SCALE;
}

function yScaleFor(rect: Rect): number {
  if (rect[3] <= TOP_EDGE) return TOP_SCALE;
  if (rect[1] >= BOTTOM_EDGE) return BOTTOM_SCALE;
  return MIDDLE_Y_SCALE;
}

function lineMotion(
  tipIndex: number,
  layerSeed: number,
  inner: boolean,
  minReach: number,
  maxReach: number,
) {
  const seed = layerSeed + tipIndex * 31 + (inner ? 17 : 0) + 5;
  const reach = minReach + unitRandom(seed + 301) * (maxReach - minReach);
  const duration = 1.6 + unitRandom(seed + 101) * 1.6;
  const delay = -unitRandom(seed + 211) * duration;
  return { reach, duration, delay };
}

function placeRect(rect: Rect): { style: Record<string, string>; band: boolean } {
  const [x0, y0, x1, y1] = rect;
  const style: Record<string, string> = {};
  if (x1 <= LEFT_EDGE) {
    style.left = cu(x0 * LEFT_SCALE);
    style.width = cu((x1 - x0) * LEFT_SCALE);
  } else if (x0 >= RIGHT_EDGE) {
    style.right = cu((VIEW_WIDTH - x1) * RIGHT_SCALE);
    style.width = cu((x1 - x0) * RIGHT_SCALE);
  } else {
    style.left = cu(BORDER.left + (x0 - LEFT_EDGE) * MIDDLE_X_SCALE);
    style.width = cu((x1 - x0) * MIDDLE_X_SCALE);
  }
  if (y1 <= TOP_EDGE) {
    style.top = cu(y0 * TOP_SCALE);
    style.height = cu((y1 - y0) * TOP_SCALE);
    return { style, band: false };
  }
  if (y0 >= BOTTOM_EDGE) {
    style.bottom = cu((VIEW_HEIGHT - y1) * BOTTOM_SCALE);
    style.height = cu((y1 - y0) * BOTTOM_SCALE);
    return { style, band: false };
  }
  style.top = `${numberText(((y0 - TOP_EDGE) / Y_MIDDLE_SPAN) * 100)}%`;
  style.height = `${numberText(((y1 - y0) / Y_MIDDLE_SPAN) * 100)}%`;
  return { style, band: true };
}

function tipStyle(tip: TipDefinition, tipIndex: number, layerSeed: number): CommBracketTip {
  const {
    outer: o, inner: i, axis, outward,
  } = tip;
  const bbox: Rect = [
    Math.min(o[0], i[0]),
    Math.min(o[1], i[1]),
    Math.max(o[2], i[2]),
    Math.max(o[3], i[3]),
  ];
  const axisScale = axis === 'h' ? xScaleFor(bbox) : yScaleFor(bbox);
  const stretched = axisScale > 5;
  const minReach = stretched ? 6 : 1.5;
  const maxReach = stretched ? 16 : 10;
  const ext = maxReach / axisScale;
  // Extend the stationary element only along the motion axis so both line
  // ends have room to extend beyond the static tip.
  let box: Rect;
  if (axis === 'h') {
    box = outward > 0
      ? [bbox[0], bbox[1], bbox[2] + ext, bbox[3]]
      : [bbox[0] - ext, bbox[1], bbox[2], bbox[3]];
  } else {
    box = outward > 0
      ? [bbox[0], bbox[1], bbox[2], bbox[3] + ext]
      : [bbox[0], bbox[1] - ext, bbox[2], bbox[3]];
  }
  const { style, band } = placeRect(box);

  const axisMin = axis === 'h' ? box[0] : box[1];
  const axisLength = axis === 'h' ? box[2] - box[0] : box[3] - box[1];
  const pct = (coord: number) => ((coord - axisMin) / axisLength) * 100;
  const free = (rect: Rect) => {
    if (axis === 'h') return outward > 0 ? rect[2] : rect[0];
    return outward > 0 ? rect[3] : rect[1];
  };
  const baseOuter = pct(free(o));
  const baseInner = pct(free(i));
  const motionOuter = lineMotion(tipIndex, layerSeed, false, minReach, maxReach);
  const motionInner = lineMotion(tipIndex, layerSeed, true, minReach, maxReach);
  const travelOuter = (((outward * motionOuter.reach) / axisScale) / axisLength) * 100;
  const travelInner = (((outward * motionInner.reach) / axisScale) / axisLength) * 100;

  const fmt = (value: number) => `${value.toFixed(4)}%`;
  style['--tip-a'] = fmt(baseOuter);
  style['--tip-a-base'] = fmt(baseOuter);
  style['--tip-a-peak'] = fmt(baseOuter + travelOuter);
  style['--tip-b'] = fmt(baseInner);
  style['--tip-b-base'] = fmt(baseInner);
  style['--tip-b-peak'] = fmt(baseInner + travelInner);
  style['--tip-a-duration'] = `${motionOuter.duration.toFixed(2)}s`;
  style['--tip-a-delay'] = `${motionOuter.delay.toFixed(2)}s`;
  style['--tip-b-duration'] = `${motionInner.duration.toFixed(2)}s`;
  style['--tip-b-delay'] = `${motionInner.delay.toFixed(2)}s`;

  const isOuter = (rect: Rect) => rect === o;
  const varFor = (rect: Rect) => (isOuter(rect) ? 'var(--tip-a)' : 'var(--tip-b)');
  if (axis === 'h') {
    const top = o[1] < i[1] ? o : i;
    const bottom = top === o ? i : o;
    const topV = varFor(top);
    const bottomV = varFor(bottom);
    style.clipPath = outward > 0
      ? `polygon(0% 0%, ${topV} 0%, ${topV} 50%, ${bottomV} 50%, ${bottomV} 100%, 0% 100%)`
      : `polygon(${topV} 0%, 100% 0%, 100% 100%, ${bottomV} 100%, ${bottomV} 50%, ${topV} 50%)`;
  } else {
    const left = o[0] < i[0] ? o : i;
    const right = left === o ? i : o;
    const leftV = varFor(left);
    const rightV = varFor(right);
    style.clipPath = outward > 0
      ? `polygon(0% 0%, 100% 0%, 100% ${rightV}, 50% ${rightV}, 50% ${leftV}, 0% ${leftV})`
      : `polygon(0% ${leftV}, 50% ${leftV}, 50% ${rightV}, 100% ${rightV}, 100% 100%, 0% 100%)`;
  }

  return {
    key: tip.id,
    style,
    band,
  } satisfies CommBracketTip;
}

function buildTips(defs: readonly TipDefinition[], layerSeed: number): CommBracketTip[] {
  return defs.map((tip, index) => tipStyle(tip, index, layerSeed));
}

// Rectangles are SVG user units on the 256x208 frame layers. Both halves of
// each tip are exactly 2 units thick (the original split lines) and tuck deep
// inside the static arm so moving them together never opens a gap.
const AUDIO_TIPS: readonly TipDefinition[] = [
  {
    id: 'audio-tl-h',
    axis: 'h',
    outward: 1,
    outer: [43.4, 29, 60.4, 31],
    inner: [43.4, 31, 62.4, 33],
  },
  {
    id: 'audio-tl-v',
    axis: 'v',
    outward: 1,
    outer: [0, 84.6, 2, 88.6],
    inner: [2, 84.6, 4, 90.6],
  },
  {
    id: 'audio-tr-h',
    axis: 'h',
    outward: -1,
    outer: [166.8, 29, 170.8, 31],
    inner: [164.8, 31, 170.8, 33],
  },
  {
    id: 'audio-tr-v',
    axis: 'v',
    outward: 1,
    outer: [225.4, 84.6, 227.4, 88.6],
    inner: [223.4, 84.6, 225.4, 90.6],
  },
  {
    id: 'audio-bl-v',
    axis: 'v',
    outward: -1,
    outer: [0, 147, 2, 164],
    inner: [2, 145, 4, 164],
  },
  {
    id: 'audio-bl-h',
    axis: 'h',
    outward: 1,
    outer: [43.4, 206, 60.4, 208],
    inner: [43.4, 204, 62.4, 206],
  },
  {
    id: 'audio-br-v',
    axis: 'v',
    outward: -1,
    outer: [225.4, 147, 227.4, 164],
    inner: [223.4, 145, 225.4, 164],
  },
  {
    id: 'audio-br-h',
    axis: 'h',
    outward: -1,
    outer: [166.8, 206, 170.8, 208],
    inner: [164.8, 204, 170.8, 206],
  },
];

const GRAPHIC_TIPS: readonly TipDefinition[] = [
  {
    id: 'graphic-tl-h',
    axis: 'h',
    outward: 1,
    outer: [72, 0, 89, 2],
    inner: [72, 2, 91, 4],
  },
  {
    id: 'graphic-tl-v',
    axis: 'v',
    outward: 1,
    outer: [28, 44, 30, 61],
    inner: [30, 44, 32, 63],
  },
  {
    id: 'graphic-tr-h',
    axis: 'h',
    outward: -1,
    outer: [195.8, 0, 212.8, 2],
    inner: [193.8, 2, 212.8, 4],
  },
  {
    id: 'graphic-tr-v',
    axis: 'v',
    outward: 1,
    outer: [254, 44, 256, 61],
    inner: [252, 44, 254, 63],
  },
  {
    id: 'graphic-bl-v',
    axis: 'v',
    outward: -1,
    outer: [29, 118, 31, 135],
    inner: [31, 116, 33, 135],
  },
  {
    id: 'graphic-bl-h',
    axis: 'h',
    outward: 1,
    outer: [72, 175.2, 89, 177.2],
    inner: [72, 173.2, 91, 175.2],
  },
  {
    id: 'graphic-br-v',
    axis: 'v',
    outward: -1,
    outer: [254, 118, 256, 135],
    inner: [252, 116, 254, 135],
  },
  {
    id: 'graphic-br-h',
    axis: 'h',
    outward: -1,
    outer: [194.8, 175.2, 211.8, 177.2],
    inner: [192.8, 173.2, 211.8, 175.2],
  },
];

const audioTips = buildTips(AUDIO_TIPS, 0);

export const audioBracketFixedTips = audioTips.filter((tip) => !tip.band);
export const audioBracketBandTips = audioTips.filter((tip) => tip.band);
export const graphicBracketTips = buildTips(GRAPHIC_TIPS, 97);
