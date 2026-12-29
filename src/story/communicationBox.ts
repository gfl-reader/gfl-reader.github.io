/**
 * Native AVG communication box ("通讯框") presentation.
 *
 * Native sources (installed EN build):
 * - prefab `UGUIPrefabs/AVG/AVG通讯框`, root GameObject 17385 / RectTransform
 *   150759 in resources.assets: 587x273, centre pivot, Image sprite `LayerBord`
 *   (9-sliced), AVGCommunicationBoxController (lerpSpeed 10), TweenPosition,
 *   TweenColor. Children: `2DMask` (RectMask2D, stretch anchors) and `Point`
 *   (Image sprite `LayerBord_Top`, Tiled).
 * - AVGCommunicationBoxController: CommunicationBoxEffect RVA 0x1A38750,
 *   Loop RVA 0x1A388C0. Loop samples Y = Lerp(start, end, lerpTime*speed),
 *   then adds the fixed constant 0.03 to lerpTime once per Update call.
 * - AVGPicController.UpdatePic RVA 0x1DF5450 instantiates the prefab when a
 *   sprite carries AVGEffect type 8 (CommunicationBox) or 24
 *   (SpCommunicationBox). SetPicPosition(picInfo, rectTransform) RVA
 *   0x1DF4970 places the frame at L=-350, M=0 or R=+450.
 * - AVGPicController.DoFadePosition RVA 0x1DF28D0 slides the newly created
 *   portrait layer by -79 logical units on show (and +79 on hide) over
 *   0.233333 s linear while TweenFade opacity eases OutQuad; for the comm-box
 *   branch the animated TweenPosition is the prefab root's own component, so
 *   the whole card enters/exits that way. On hide `AVGPicController.DesotrySelf`
 *   calls `CommunicationBoxEffect(false)` instead of DoFadePosition; the
 *   controller's stepped Loop alpha is the card's hide fade.
 *   The pre-slide anchor positions are therefore L=-350, M=0, R=+450 and the
 *   settled show positions are L=-429, M=-79, R=+371. A 640x360 capture of
 *   the native game confirms the R card's root centre at x=435.94px
 *   (native +371) and its yellow border at x=356..527.
 *
 * All lengths are logical units on the 2048x1152 design stage. One logical
 * unit equals min(containerWidth/2048, containerHeight/1152) CSS pixels.
 */
import { NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH } from './spriteGeometry';

export const COMM_BOX_NATIVE_WIDTH = 587;
/** Authored RectTransform height while hidden / first Loop sample. */
export const COMM_BOX_NATIVE_COLLAPSED_HEIGHT = 273;
/** Settled shown height after the grow lerp. */
export const COMM_BOX_NATIVE_HEIGHT = 825;
/** Hide lerp target (Loop destroys the object once sizeDelta.y <= 270). */
export const COMM_BOX_NATIVE_HIDE_HEIGHT = 270;
/** Serialized root anchoredPosition before SetPicPosition runs. */
export const COMM_BOX_PREFAB_X = 180;

/** Per-Update lerpTime increment hard-coded in AVGCommunicationBoxController. */
export const COMM_BOX_LERP_STEP = 0.03;
/** Serialized public lerpSpeed field of AVGCommunicationBoxController. */
export const COMM_BOX_LERP_SPEED = 10;
/** Height reaches its target after four Update samples (t = 0.3, 0.6, 0.9, 1.2). */
export const COMM_BOX_HEIGHT_STEPS = 4;
/** Native horizontal slide duration in seconds (0x3e6eeeef). */
export const COMM_BOX_SLIDE_SECONDS = 0.2333333;
export const COMM_BOX_SLIDE_MS = COMM_BOX_SLIDE_SECONDS * 1000;
/** Native slide distance, shared with ordinary portraits. */
export const COMM_BOX_SLIDE_UNITS = 79;
/** Reference capture frame rate used to turn Update-step counts into time. */
export const COMM_BOX_REFERENCE_FPS = 30;
export const COMM_BOX_STEP_MS = 1000 / COMM_BOX_REFERENCE_FPS;

/**
 * Root placement set by AVGPicController.SetPicPosition(picInfo, commBoxRT).
 * The 2DMask child's anchoredPosition is (19.44, 27.6) and its sizeDelta
 * (-76.72, -94.7) with full stretch anchors.
 */
export const COMM_BOX_MASK_OFFSET_X = 19.44;
export const COMM_BOX_MASK_OFFSET_Y = 27.6;
export const COMM_BOX_MASK_WIDTH = COMM_BOX_NATIVE_WIDTH - 76.72;
export const COMM_BOX_MASK_HEIGHT_PADDING = 94.7;
/** Inner tiled art RectTransform (`Point`): size 510x730.45, centre pivot. */
export const COMM_BOX_TILE_WIDTH = 510;
export const COMM_BOX_TILE_HEIGHT = 730.45;
export const COMM_BOX_TILE_OFFSET_X = -0.09;
export const COMM_BOX_TILE_OFFSET_Y = 0.075;

/**
 * The character controller RectTransform is reparented under `2DMask` and
 * positioned at orderScale.avgOffset + (0, -320) relative to the mask centre.
 * Its centre is therefore root centre + (19.44 + offsetX, -292.4 + offsetY).
 */
export const COMM_BOX_PORTRAIT_Y = -320;
export const COMM_BOX_PORTRAIT_OFFSET_X = COMM_BOX_MASK_OFFSET_X;
export const COMM_BOX_PORTRAIT_OFFSET_Y = COMM_BOX_MASK_OFFSET_Y + COMM_BOX_PORTRAIT_Y;

/** Root frame Image (`LayerBord`) is a 256x208 sprite scaled 1.3125 UI units/px. */
export const COMM_BOX_FRAME_ART = {
  sprite: 'LayerBord',
  spriteWidth: 256,
  spriteHeight: 208,
  /** 100 / 76.190475... */
  pixelsToUnitsScale: 1.3125,
  /** 9-slice borders in UI units, in Unity border order left/bottom/right/top. */
  borderLeft: 170,
  borderBottom: 132,
  borderRight: 111,
  borderTop: 93,
  /** Image.Type.Sliced. */
  imageType: 'Sliced',
} as const;

/** Masked backdrop Image (`LayerBord_Top`) is a 75x79 sprite, Tiled. */
export const COMM_BOX_TILE_ART = {
  sprite: 'LayerBord_Top',
  spriteWidth: 75,
  spriteHeight: 79,
  borderLeft: 49,
  borderBottom: 9,
  borderRight: 11,
  borderTop: 46,
  /** Image.Type.Tiled. */
  imageType: 'Tiled',
} as const;

/** RGB of the frame Image when SetRemin receives a material (reminiscence). */
export const COMM_BOX_REMINISCENCE_TINT = '#ea6b05';

export type CommBoxSlot = 'L' | 'M' | 'R';

/**
 * Raw slot anchors written by SetPicPosition(picInfo, rectTransform).
 * These are also the X positions at slide progress 0.
 */
export const COMM_BOX_SLOT_X: Readonly<Record<CommBoxSlot, number>> = {
  L: -350,
  M: 0,
  R: 450,
};

/**
 * Settled card-centre X offsets after the show slide (-79 logical units).
 * With the 640x360 capture's 0.3125 unit this gives native screen X:
 * L=185.9px, M=295.3px, R=435.9px.
 */
export const COMM_BOX_SETTLED_X: Readonly<Record<CommBoxSlot, number>> = {
  L: COMM_BOX_SLOT_X.L - COMM_BOX_SLIDE_UNITS,
  M: COMM_BOX_SLOT_X.M - COMM_BOX_SLIDE_UNITS,
  R: COMM_BOX_SLOT_X.R - COMM_BOX_SLIDE_UNITS,
};

/** Same L/M/R allocation already used for ordinary portrait slots. */
export function commBoxSlotForIndex(index: number, count: number): CommBoxSlot {
  if (count <= 1) {
    return 'M';
  }
  if (index <= 0) {
    return 'L';
  }
  return index >= count - 1 ? 'R' : 'M';
}

/**
 * Portrait that owns focus while one or more portraits are framed as comm
 * boxes. Native `AVGPicController.FocusOrDefocus` keeps only the currently
 * speaking/active portrait bright; the comm frame itself is not a permanent
 * exemption. When the speaker label cannot be resolved to a displayed sprite,
 * a lone remote-framed portrait is the only remaining evidence of who owns
 * the active channel (native comm lines with a generic speaker label).
 *
 * Returns `undefined` when no comm focus state applies (no framed portrait, or
 * an unresolved multi-portrait comm cast).
 */
export function commFocusSpeakerId(
  activeSpeakerId: string | undefined,
  remote: ReadonlySet<string> | undefined,
): string | undefined {
  if (!remote) {
    return undefined;
  }
  // `:remote[]` used to produce Set{''}; an empty id is never a speaker.
  const remoteIds = [...remote].filter((id) => id !== '');
  if (remoteIds.length === 0) {
    return undefined;
  }
  if (activeSpeakerId !== undefined && activeSpeakerId !== '') {
    return activeSpeakerId;
  }
  if (remoteIds.length === 1) {
    return remoteIds[0];
  }
  return undefined;
}

/**
 * While a comm box is displayed, every non-speaking stage portrait dims
 * (native TweenColor to #666666 = 40% neutral multiply). This includes the
 * comm-framed portrait when a live stage speaker talks: the framed card dims
 * exactly like any other non-speaker.
 */
export function isCommDimmedPortrait(
  spriteId: string | undefined,
  activeSpeakerId: string | undefined,
  remote: ReadonlySet<string> | undefined,
): boolean {
  const speakerId = commFocusSpeakerId(activeSpeakerId, remote);
  return speakerId !== undefined && speakerId !== '' && spriteId !== speakerId;
}

export type CommBoxDirection = 'show' | 'hide';

export interface CommBoxFrame {
  /** Update-call index (0 = trigger). */
  step: number;
  /** Time of this step at the 30 fps reference cadence. */
  timeMs: number;
  /** Root RectTransform height in native logical units. */
  height: number;
  /** Progress of the 0.233333 s horizontal slide, 0..1. */
  slideProgress: number;
  /** Horizontal slide offset relative to the slot anchor, native units. */
  slideX: number;
  /** Root card centre X relative to stage centre, native units. */
  x: number;
  /** Root frame Image alpha (hide fades 0.6, 0.2, 0 then holds). */
  alpha: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/**
 * Height after `step` Loop calls. The native loop samples first and increments
 * lerpTime after, so step 0 is still the authored 273 height and step 4 is the
 * first sample where lerpTime*lerpSpeed exceeds 1.
 */
export function commBoxHeightAtStep(step: number, direction: CommBoxDirection): number {
  const t = clamp01(step * COMM_BOX_LERP_STEP * COMM_BOX_LERP_SPEED);
  return direction === 'show'
    ? lerp(COMM_BOX_NATIVE_COLLAPSED_HEIGHT, COMM_BOX_NATIVE_HEIGHT, t)
    : lerp(COMM_BOX_NATIVE_HEIGHT, COMM_BOX_NATIVE_HIDE_HEIGHT, t);
}

/** Native per-Update height samples; index is the Update call number. */
export function commBoxHeightSteps(direction: CommBoxDirection): number[] {
  return Array.from({ length: COMM_BOX_HEIGHT_STEPS + 1 }, (_, step) => (
    commBoxHeightAtStep(step, direction)
  ));
}

/**
 * Root frame alpha per Update call while hiding. Loop adds 0.4 to colorLerp
 * before evaluating Lerp(1, 0, colorLerp), then keeps the RGB channels.
 * Show never enters that branch and stays opaque.
 */
export function commBoxAlphaAtStep(step: number, direction: CommBoxDirection): number {
  if (direction === 'show') {
    return 1;
  }
  return clamp01(1 - 0.4 * (step + 1));
}

export interface CommBoxTimeState {
  height: number;
  alpha: number;
  /** Horizontal slide offset relative to the slot anchor, native units. */
  slideX: number;
  /** Root card centre X relative to stage centre, native units. */
  x: number;
}

/**
 * Frame state for a wall-clock time after trigger.
 *
 * Height/alpha advance in discrete 30 Hz Update steps like the captured
 * native game; the horizontal slide is linear over 0.233333 s. The capture
 * shows the full height reached by frame 4 (133.3 ms) and the horizontal
 * slide settling around frame 5-6 (166-200 ms), with the final offset -79.
 */
export function commBoxStateAtTime(
  timeMs: number,
  direction: CommBoxDirection,
  slot: CommBoxSlot,
): CommBoxTimeState {
  const elapsed = Math.max(0, timeMs);
  const step = Math.floor(elapsed / COMM_BOX_STEP_MS + 1e-9);
  const height = commBoxHeightAtStep(step, direction);
  const alpha = commBoxAlphaAtStep(step, direction);
  const slideProgress = clamp01(elapsed / COMM_BOX_SLIDE_MS);
  // Show starts on the raw slot anchor and moves to slot-79. Hide starts on
  // that settled slot-79 position and returns to the raw slot anchor.
  const slideX = direction === 'show'
    ? -COMM_BOX_SLIDE_UNITS * slideProgress
    : -COMM_BOX_SLIDE_UNITS + COMM_BOX_SLIDE_UNITS * slideProgress;
  return {
    height,
    alpha,
    slideX,
    x: COMM_BOX_SLOT_X[slot] + slideX,
  };
}

/** Discrete native Update-call frames used by the CSS/WAAPI keyframe builder. */
export function commBoxFrames(
  direction: CommBoxDirection,
  slot: CommBoxSlot,
): CommBoxFrame[] {
  const totalMs = Math.max(
    COMM_BOX_HEIGHT_STEPS * COMM_BOX_STEP_MS,
    COMM_BOX_SLIDE_MS,
  );
  const lastStep = Math.ceil(totalMs / COMM_BOX_STEP_MS - 1e-9);
  const frames: CommBoxFrame[] = [];
  for (let step = 0; step <= lastStep; step += 1) {
    const timeMs = Math.min(lastStep * COMM_BOX_STEP_MS, step * COMM_BOX_STEP_MS);
    const state = commBoxStateAtTime(timeMs, direction, slot);
    frames.push({
      step,
      timeMs,
      height: state.height,
      slideProgress: clamp01(timeMs / COMM_BOX_SLIDE_MS),
      slideX: state.slideX,
      x: state.x,
      alpha: state.alpha,
    });
  }
  return frames;
}

export interface CommBoxLayoutInput {
  containerWidth: number;
  containerHeight: number;
  /** Native L/M/R slot. Ignored when `x` is supplied. */
  slot?: CommBoxSlot;
  /** Explicit native card-centre X relative to stage centre. */
  x?: number;
  /** Native root height; defaults to the settled 825. */
  height?: number;
  /** orderScale.avgOffset for the portrait, in native units. */
  portraitOffset?: readonly [number, number];
}

export interface CommBoxLayout {
  /** CSS pixels per native logical unit. */
  unit: number;
  /** Stage centre in container pixels. */
  centerX: number;
  centerY: number;
  /** Root card rect (frame art) in container pixels. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** RectMask2D child rect; also the clip rect for the portrait layer. */
  maskLeft: number;
  maskTop: number;
  maskWidth: number;
  maskHeight: number;
  /** Portrait controller centre in container pixels, before image size. */
  portraitCenterX: number;
  portraitCenterY: number;
  /** Native frame border thicknesses converted to container pixels. */
  frameBorder: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
}

/**
 * Convert native comm-box rects to container CSS pixels. Height changes
 * around the centre pivot (the root's Y stays at stage centre); the mask
 * stretches vertically with the root while preserving its fixed insets.
 */
export function commBoxLayout(input: CommBoxLayoutInput): CommBoxLayout {
  const unit = Math.min(
    input.containerWidth / NATIVE_STAGE_WIDTH,
    input.containerHeight / NATIVE_STAGE_HEIGHT,
  );
  const centerX = input.containerWidth / 2;
  const centerY = input.containerHeight / 2;
  const slot = input.slot ?? 'M';
  const nativeX = input.x ?? COMM_BOX_SETTLED_X[slot];
  const nativeHeight = input.height ?? COMM_BOX_NATIVE_HEIGHT;
  const nativeCenterX = centerX + nativeX * unit;
  const width = COMM_BOX_NATIVE_WIDTH * unit;
  const height = nativeHeight * unit;
  const left = nativeCenterX - width / 2;
  const top = centerY - height / 2;

  const maskWidth = COMM_BOX_MASK_WIDTH * unit;
  const maskHeight = (nativeHeight - COMM_BOX_MASK_HEIGHT_PADDING) * unit;
  const maskCenterX = nativeCenterX + COMM_BOX_MASK_OFFSET_X * unit;
  const maskCenterY = centerY - COMM_BOX_MASK_OFFSET_Y * unit;
  const offset = input.portraitOffset ?? [0, 0];

  return {
    unit,
    centerX,
    centerY,
    left,
    top,
    width,
    height,
    maskLeft: maskCenterX - maskWidth / 2,
    maskTop: maskCenterY - maskHeight / 2,
    maskWidth,
    maskHeight,
    portraitCenterX: nativeCenterX + (COMM_BOX_PORTRAIT_OFFSET_X + offset[0]) * unit,
    portraitCenterY: centerY - (COMM_BOX_PORTRAIT_OFFSET_Y + offset[1]) * unit,
    frameBorder: {
      left: COMM_BOX_FRAME_ART.borderLeft * unit,
      top: COMM_BOX_FRAME_ART.borderTop * unit,
      right: COMM_BOX_FRAME_ART.borderRight * unit,
      bottom: COMM_BOX_FRAME_ART.borderBottom * unit,
    },
  };
}

/** Top-left portrait placement for an image of the given CSS pixel size. */
export function commBoxPortraitRect(
  layout: CommBoxLayout,
  width: number,
  height: number,
): { left: number; top: number; width: number; height: number } {
  return {
    left: layout.portraitCenterX - width / 2,
    top: layout.portraitCenterY - height / 2,
    width,
    height,
  };
}
