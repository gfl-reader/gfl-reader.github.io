/**
 * Native AVG prefabs use a 1024×1024 dialogue canvas inside the 2048×1152
 * logical stage. CanvasScaler matches width, so one logical unit is
 * viewportWidth / 2048 physical pixels. Prefab root/orderScale and scripted
 * Scale then determine the actual sprite width.
 */
export const NATIVE_STAGE_WIDTH = 2048;
export const NATIVE_STAGE_HEIGHT = 1152;
/** A standard 1024 prefab is half the 2048 logical stage width. */
export const PORTRAIT_REFERENCE_WIDTH_RATIO = 1024 / NATIVE_STAGE_WIDTH;
export const NATIVE_MIDDLE_Y = -320;
export const NATIVE_LEFT_X = -271;
export const NATIVE_RIGHT_X = 371;
const IDEAL_CENTER_TOP = 0.70;
const FRAMED_ADJUSTMENT = 0.6;
const FRAMED_WH_RATIO = 11 / 16;
const FRAMED_TOP_PADDING = 0.10;

export interface SpriteGeometry {
  boxWidth: number;
  boxHeight: number;
  width: number;
  height: number;
  boxLeft: number;
  boxTop: number;
  left: number;
  top: number;
  clipPath: string;
}

export interface NativeSpriteLayout {
  rawPosition?: [number, number];
  /** orderScale.avgOffset in native canvas units. */
  offset?: [number, number];
  /** Serialized prefab root anchoredPosition. */
  rootPosition?: [number, number];
  pivot?: [number, number];
}

export interface SpriteGeometryInput {
  naturalWidth: number;
  naturalHeight: number;
  /** Normalized effective scale (prefab root/orderScale or script override). */
  scale: number;
  /** Source centre, or negative sentinels when the asset carries no override. */
  center: readonly [number, number];
  containerWidth: number;
  containerHeight: number;
  framed?: boolean;
  /** Native AVGPicController placement when drawn as a dialogue portrait. */
  nativeLayout?: NativeSpriteLayout;
}

export function computeSpriteGeometry(input: SpriteGeometryInput): SpriteGeometry {
  const {
    naturalWidth, naturalHeight, containerWidth, containerHeight,
  } = input;
  const unit = Math.min(
    containerWidth / NATIVE_STAGE_WIDTH,
    containerHeight / NATIVE_STAGE_HEIGHT,
  );
  const idealWidth = 1024 * unit
    * (input.scale > 0 ? input.scale : 1);
  const idealHeight = idealWidth * (naturalHeight / naturalWidth);
  const scale = idealWidth / naturalWidth;

  const width = scale * naturalWidth;
  const height = scale * naturalHeight;
  const [centerX, centerY] = input.center;

  if (!input.framed) {
    let left = -scale * (centerX > 0 ? centerX : naturalWidth / 2);
    let top = containerHeight * IDEAL_CENTER_TOP
      - scale * (centerY > 0 ? centerY : naturalHeight / 2);
    if (input.nativeLayout) {
      const rawY = input.nativeLayout.rawPosition?.[1] ?? 0;
      // Native normal portraits do not apply orderScale.avgOffset; that is
      // only used by the communication-box branch. Authored prefab pivots
      // are semantically required: top-pivot art hangs below its slot point,
      // center-pivot art is centred on it.
      const pivotX = input.nativeLayout.pivot?.[0] ?? 0.5;
      const pivotY = input.nativeLayout.pivot?.[1] ?? 0.5;
      left = -pivotX * width;
      const anchorY = containerHeight / 2
        - (NATIVE_MIDDLE_Y + rawY) * unit;
      top = anchorY - (1 - pivotY) * height;
    }
    return {
      boxWidth: width,
      boxHeight: height,
      width,
      height,
      boxLeft: left,
      boxTop: top,
      left: 0,
      top: 0,
      clipPath: 'none',
    };
  }

  const boxHeight = idealHeight * FRAMED_ADJUSTMENT;
  const boxWidth = boxHeight * FRAMED_WH_RATIO;
  const boxLeft = -boxWidth / 2;
  const top = idealHeight * FRAMED_TOP_PADDING;
  const boxTop = containerHeight * IDEAL_CENTER_TOP - idealHeight / 2 - top;
  const left = boxWidth / 2 - scale * (centerX > 0 ? centerX : naturalWidth / 2);
  const clipPath = `polygon(${-left}px ${-top}px, ${boxWidth - left}px ${-top}px, \
${boxWidth - left}px ${boxHeight - top}px, ${-left}px ${boxHeight - top}px)`;
  return {
    boxWidth,
    boxHeight,
    width,
    height,
    boxLeft,
    boxTop,
    left,
    top,
    clipPath,
  };
}

/** Native horizontal slot offsets in 1440-unit stage coordinates. */
export function nativeSlotX(index: number, count: number): number {
  if (count <= 1) {
    return 0;
  }
  if (count === 2) {
    return index === 0 ? NATIVE_LEFT_X : NATIVE_RIGHT_X;
  }
  if (index === 0) {
    return NATIVE_LEFT_X;
  }
  return index === count - 1 ? NATIVE_RIGHT_X : 0;
}
