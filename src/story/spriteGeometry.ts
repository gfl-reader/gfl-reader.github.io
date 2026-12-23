/**
 * Sprite layout shared by the reader's scene renderer.
 *
 * Reference: gfl-cutscene-interpreter stylesheet `.storydoll { width: 71% }`
 * on its square 700px story canvas. Its portraits are sized by the canvas
 * width, not by each PNG's native resolution; a 512px fairy and a 2048px
 * T-Doll therefore occupy the same square. We use the short side of the
 * full-viewport scene as that square's side so the proportions survive both
 * wide desktop and narrow/mobile viewports.
 */
export const INTERPRETER_PORTRAIT_WIDTH_RATIO = 0.71;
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

export interface SpriteGeometryInput {
  naturalWidth: number;
  naturalHeight: number;
  /** Source scale, or <= 0 when the asset carries no override. */
  scale: number;
  /** Source centre, or negative sentinels when the asset carries no override. */
  center: readonly [number, number];
  containerWidth: number;
  containerHeight: number;
  framed?: boolean;
}

export function computeSpriteGeometry(input: SpriteGeometryInput): SpriteGeometry {
  const {
    naturalWidth, naturalHeight, containerWidth, containerHeight,
  } = input;
  const canvasSize = Math.min(containerWidth, containerHeight);
  const idealWidth = canvasSize * INTERPRETER_PORTRAIT_WIDTH_RATIO;
  const idealHeight = idealWidth * (naturalHeight / naturalWidth);
  const idealScale = idealWidth / naturalWidth;
  const scale = idealScale * (input.scale > 0 ? input.scale : 1);

  const width = scale * naturalWidth;
  const height = scale * naturalHeight;
  const [centerX, centerY] = input.center;

  if (!input.framed) {
    const left = -scale * (centerX > 0 ? centerX : naturalWidth / 2);
    const top = containerHeight * IDEAL_CENTER_TOP
      - scale * (centerY > 0 ? centerY : naturalHeight / 2);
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
