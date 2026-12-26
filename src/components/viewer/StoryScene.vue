<script setup lang="ts">
import type { SelectLine } from '@brocatel/mdc';
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import AnimatedText from './AnimatedText.vue';
import CgDirtyEffect from './CgDirtyEffect.vue';
import SpriteImageView from '../media/SpriteImage.vue';
import type { HistoryLine, SpriteImage } from '../../story/interpreter';
import { isCgArtwork, resolveCoverGeometry } from '../../story/coverGeometry';
import { commBoxSlotForIndex, isCommDimmedPortrait } from '../../story/communicationBox';
import type { BackgroundRectState } from '../../story/backgroundMoves';
import type { BackgroundSlowInOverlay } from '../../story/binSlowIn';
import {
  controllerShakeCssTransform, ControllerShakeSampler, controllerShakeTiming,
  type ControllerShakeCommand, type ControllerShakeParams, type ControllerShakeTiming,
} from '../../story/controllerShake';
import {
  findSpeakingSprite, focusOverrideForSprites, isDimmedPortrait, portraitTransitionKey,
} from '../../story/spritePresentation';
import {
  NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH, nativeSlotX,
} from '../../story/spriteGeometry';
import {
  dialogAnimationDurationMs, dialogAnimationKeyframes,
} from '../../story/dialogTransition';
import { sampleEyeOpenAtMs } from '../../story/eyeOpenEffect';
import { samplePrologueClip } from '../../story/prologueMotion';
import type { NativeClipName } from '../../story/prologueEffects';
import {
  isReminiscenceActive, REMINISCENCE_FILTER_IDS, REMINISCENCE_MATRICES,
} from '../../story/reminiscenceMask';
import { settings } from '../../story/settings';
import { gamepadStatus } from '../../story/gamepadStatus';
import { readerDialogVmin, readerUsesNormalizedLayout } from '../../story/readerLayout';
import {
  NATIVE_ANIMATION_SPEED,
  type AnimationEffectId, type ResolvedEffectControl,
} from '../../story/animationControls';

// eslint-disable-next-line import/no-unresolved
import circleOuterSvg from '../../assets/circle-outer.svg?raw';
// eslint-disable-next-line import/no-unresolved
import circleInnerSvg from '../../assets/circle-inner.svg?raw';
// eslint-disable-next-line import/no-unresolved
import gfSystemSvg from '../../assets/G.F.system.svg?raw';
// eslint-disable-next-line import/no-unresolved
import boxLayerSvg from '../../assets/box-layer.svg?raw';

const boxLayerSvgUrl = `url("${
  URL.createObjectURL(new Blob([boxLayerSvg], {
    type: 'image/svg+xml',
  }))
}")`;

const props = defineProps<{
  storyKey?: string,
  /** Native `<bg_move>` RectTransform state; null keeps normal cover framing. */
  backgroundRect?: BackgroundRectState | null,
  backgroundUrl: string,
  backgroundStyle: 'contain' | 'cover' | string,
  /** Native `<BIN_SlowIn>` clone fading in above the old base background. */
  backgroundSlowIn?: BackgroundSlowInOverlay | null,
  /** Native HitSeaCat clone: 2048-square prefab fading in above base art. */
  hitSeaCat?: boolean,
  hitSeaCatKey?: number,
  zoomBackgrounds?: boolean,
  zoomCgs?: boolean,
  cgVisible?: number,
  classes: string[],
  narratorHtml: string,
  /** Plain current speaker label, used to focus the matching portrait. */
  speaker?: string,
  sprites: SpriteImage[],
  /** Portrait keys still showing the previous line's state behind a native PicDelay. */
  heldPortraits?: readonly string[],
  options: SelectLine['select'],
  remote: Set<string>,
  textHtml: string,
  textHeight?: string,
  popCharAnimationInterval?: number,
  /** Typewriter reveal enabled; false renders every new line instantly. */
  typewriterEnabled?: boolean,

  loading?: boolean,
  hideText?: boolean,
  /** Native <hide_dialogue>: hide the dialogue box for this line only. */
  hideDialogue?: boolean,
  /** Native raw `<narrator>`: centered text flowing without a dialogue box. */
  narratorMode?: boolean,
  resizable?: boolean,

  history?: HistoryLine[];
  /** Monotonic revision bumped whenever a new visible story line appears. */
  lineRevision?: number,
  /** Play the native DialogueBoxIn / Disappear transitions. */
  animateTextbox?: boolean,
  /** True while the cross-node black veil covers a story swap. */
  nodeTransitionActive?: boolean,
  /** Native mask/white overlay handles this turn's fade instead of CSS. */
  suppressCompiledFade?: boolean,
  /** Disable all presentation motion for reduced-motion preferences. */
  reduceMotion?: boolean,
  /** Changes when text size/line spacing/font settings change; triggers refit. */
  typographyRevision?: string,
  /** Native Spark emitter state, driven by exact script cues in StoryTeller. */
  cgScratch?: boolean,
  cgFrame?: boolean,
  cgPan?: boolean,
  cgPanKey?: number,
  cgSpark?: boolean,
  cgSparkDelay?: number,
  cgSparkKey?: number,
  fxClips?: { name: string; speed: number; revision: number; delaySeconds?: number }[],
  eyeOpenRevision?: number,
  /** Native AVGBackgroundController.ControlledShake cues for the current line. */
  controllerShake?: ControllerShakeCommand | null,
  /** Resolved per-effect controls; when present they supersede legacy props. */
  effectControls?: Readonly<Record<AnimationEffectId, ResolvedEffectControl>>,
}>();

/**
 * Per-effect presentation capabilities. StoryTeller passes resolved controls;
 * the old coarse props remain only as a compatibility fallback.
 */
const textboxControl = computed<ResolvedEffectControl | undefined>(
  () => props.effectControls?.textbox,
);
const textboxEnabled = computed(() => {
  const control = textboxControl.value;
  if (control) return control.enabled;
  return props.animateTextbox !== false && props.reduceMotion !== true;
});
const masksControl = computed(() => props.effectControls?.masks);
const masksEnabled = computed(() => {
  const control = masksControl.value;
  if (control) return control.enabled;
  return props.reduceMotion !== true;
});
const cameraControl = computed(() => props.effectControls?.['camera-shake']);
const cameraEnabled = computed(() => {
  const control = cameraControl.value;
  if (control) return control.enabled;
  return props.reduceMotion !== true;
});
const cgFxControl = computed(() => props.effectControls?.['cg-fx']);
const cgFxEnabled = computed(() => cgFxControl.value?.enabled ?? props.reduceMotion !== true);
const typewriterEnabled = computed(() => {
  if (props.typewriterEnabled !== undefined) return props.typewriterEnabled;
  return props.reduceMotion !== true;
});

const textBox = ref<HTMLDivElement>();
const narratorName = ref<HTMLDivElement>();
const dialogCorner = ref<HTMLDivElement>();
const dialogBg = ref<HTMLDivElement>();
const dialogRoot = ref<HTMLDivElement>();
const dialogFrame = ref({ width: 0, height: 0, unit: 0 });
let dialogFrameObserver: ResizeObserver | undefined;
const textAnimating = ref(false);
const textFit = ref(1);
/** Shrink long speaker/narrator names to stay inside the raised name tab. */
function fitNarratorName() {
  const element = narratorName.value;
  if (!element || props.history) {
    return;
  }
  element.style.setProperty('--narrator-fit', '1');
  const span = element.querySelector('span') as HTMLElement | null;
  const natural = span?.getBoundingClientRect().width ?? element.scrollWidth;
  const vmin = readerDialogVmin(window.innerWidth, window.innerHeight, readerUsesNormalizedLayout() ? 'normalized' : 'native');
  // Raised tab ends at the 45.08vmin bevel; text starts 4.3vmin in. Both
  // scale with the UI size, while the name font also scales with text size.
  const uiScale = settings.uiSize / 100;
  const available = Math.max(1, (45.08 * uiScale - 4.3 - 2.8) * vmin);
  const fit = Math.min(1, Math.max(0.34, (available / Math.max(1, natural)) * 0.97));
  element.style.setProperty('--narrator-fit', String(fit));
}
const fxBackgroundStyle = ref<Record<string, string>>({});
const fxMaskOpacity = ref(0);
interface PointPanel {
  left: string;
  width: string;
  top: string;
  height: string;
  transform?: string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: string;
}
const fxBlackPoint = ref<PointPanel[] | null>(null);
const eyeOverlay = ref<{ url: string; opacity: number } | null>(null);
/** True from eye-open activation until the held dialogue turn is committed. */
const eyeRevealPending = ref(false);
const retainedSpeakerId = ref<string | null>(null);
const focusOverride = computed(() => focusOverrideForSprites(props.sprites));
const reminiscenceActive = computed(() => isReminiscenceActive(props.classes));
const heldPortraitKeys = computed(() => new Set(props.heldPortraits ?? []));
/**
 * Last rendered dim/focus state per portrait key. Native PicDelay holds an
 * existing controller's old sprite and old Image.color tint until UpdatePic
 * runs, then applies the new focus state in the same commit. New or committed
 * portraits always recompute, so the map cannot leave a portrait dimmed.
 */
const previousPortraitDim = new Map<string, boolean>();
function isPortraitDimmed(sprite: SpriteImage, index: number): boolean {
  const key = portraitTransitionKey(sprite, index);
  if (heldPortraitKeys.value.has(key)) {
    const held = previousPortraitDim.get(key);
    if (held !== undefined) {
      return held;
    }
  }
  let dimmed: boolean;
  // Native: while a comm box is active only the active speaker stays bright;
  // every other portrait dims to the 40% neutral multiply, including a framed
  // comm portrait when a live stage speaker is the one talking.
  if (props.remote?.size > 0) {
    const activeSpeaker = findSpeakingSprite(props.sprites, props.speaker ?? '');
    // Speaker-less lines between dialogue keep the last lit portrait lit even
    // while a comm card is on stage.
    dimmed = isCommDimmedPortrait(
      sprite.id,
      activeSpeaker?.id ?? retainedSpeakerId.value ?? undefined,
      props.remote,
    );
  } else if (focusOverride.value === 'dim') {
    dimmed = true;
  } else if (focusOverride.value === 'bright') {
    dimmed = false;
  } else {
    dimmed = isDimmedPortrait(sprite, props.sprites, props.speaker ?? '', retainedSpeakerId.value);
  }
  previousPortraitDim.set(key, dimmed);
  return dimmed;
}
let fxRaf: number | undefined;
let fxDelayTimer: ReturnType<typeof setTimeout> | undefined;
let eyeOpenRaf: number | undefined;
let clipQueue: { name: string; speed: number; delaySeconds?: number }[] = [];
type FxClipRequest = { name: string; speed: number; delaySeconds?: number };
let activeFxClip: FxClipRequest | null = null;
const MASK_FX_CLIP_NAMES: ReadonlySet<string> = new Set([
  'BlackMask1', 'BlackMask2', 'BlackPoint1', 'BlackPoint2',
]);
/** Motion source of a native clip: mask wipes vs camera transforms. */
function clipControl(name: string): { enabled: boolean } {
  const resolved = MASK_FX_CLIP_NAMES.has(name) ? masksControl.value : cameraControl.value;
  if (resolved) {
    return { enabled: resolved.enabled };
  }
  return {
    enabled: MASK_FX_CLIP_NAMES.has(name) ? masksEnabled.value : cameraEnabled.value,
  };
}

function resetFxVisuals() {
  fxBackgroundStyle.value = {};
  fxMaskOpacity.value = 0;
  fxBlackPoint.value = null;
}

// Native AVGBackgroundController.ControlledShake (AVGEffectType 40): DOTween
// DOShakePosition on the backGroundController RectTransform. The background
// layer is the only thing that moves; the offset is expressed in logical
// 2048x1152 stage units and composed with any bg_move/flash layer style.
const controllerShakeOffset = ref({ x: 0, y: 0 });
let controllerShakeTimers: ReturnType<typeof setTimeout>[] = [];
let controllerShakeRaf: number | undefined;
let controllerShakeGeneration = 0;
let lastControllerShakeRevision = 0;

function paintControllerShakeOffset(x: number, y: number) {
  const current = controllerShakeOffset.value;
  if (current.x === x && current.y === y) return;
  controllerShakeOffset.value = { x, y };
}

function cancelControllerShake() {
  controllerShakeGeneration += 1;
  controllerShakeTimers.forEach((timer) => clearTimeout(timer));
  controllerShakeTimers = [];
  if (controllerShakeRaf !== undefined) {
    cancelAnimationFrame(controllerShakeRaf);
    controllerShakeRaf = undefined;
  }
  paintControllerShakeOffset(0, 0);
}

function startControllerShakeMotion(
  cue: ControllerShakeParams,
  timing: ControllerShakeTiming,
  generation: number,
) {
  if (generation !== controllerShakeGeneration) return;
  const sampler = new ControllerShakeSampler(cue);
  if (!sampler.active) return;
  const started = performance.now();
  const step = (now: number) => {
    if (generation !== controllerShakeGeneration) return;
    const wallElapsedMs = Math.max(0, now - started);
    const nativeElapsedSeconds = (wallElapsedMs / timing.animationMs)
      * sampler.nativeDurationSeconds;
    const sample = sampler.sampleAt(nativeElapsedSeconds);
    paintControllerShakeOffset(sample.x, sample.y);
    if (sample.done) {
      controllerShakeRaf = undefined;
      paintControllerShakeOffset(0, 0);
      return;
    }
    controllerShakeRaf = requestAnimationFrame(step);
  };
  controllerShakeRaf = requestAnimationFrame(step);
}

/**
 * Schedule the native sequence: each cue's InvokeEffect fires after its
 * AVGEffect.delayTime (cumulative across same-line queue entries), kills the
 * previous tween, then DOTween SetDelay(delay) runs before the first sample.
 */
function startControllerShakeCommand(command: ControllerShakeCommand) {
  cancelControllerShake();
  if (command.cues.length === 0) return;
  const generation = controllerShakeGeneration;
  const camera = cameraControl.value;
  const options = {
    enabled: camera ? camera.enabled : undefined,
    reduceMotion: props.reduceMotion === true,
    animationSpeed: NATIVE_ANIMATION_SPEED,
  };
  let invocationAtMs = 0;
  command.cues.forEach((cue) => {
    const timing = controllerShakeTiming(cue, options);
    if (!timing) return;
    invocationAtMs += timing.invocationDelayMs;
    const invokeTimer = setTimeout(() => {
      if (generation !== controllerShakeGeneration) return;
      // DOTween.Kill(transform.name) replaces the previous controlled shake.
      if (controllerShakeRaf !== undefined) {
        cancelAnimationFrame(controllerShakeRaf);
        controllerShakeRaf = undefined;
      }
      paintControllerShakeOffset(0, 0);
      const delayTimer = setTimeout(() => {
        startControllerShakeMotion(cue, timing, generation);
      }, timing.setDelayMs);
      controllerShakeTimers.push(delayTimer);
    }, invocationAtMs);
    controllerShakeTimers.push(invokeTimer);
  });
}

watch(() => props.controllerShake, (command) => {
  if (!command) {
    cancelControllerShake();
    return;
  }
  if (command.revision <= lastControllerShakeRevision) return;
  lastControllerShakeRevision = command.revision;
  startControllerShakeCommand(command);
});
watch(() => [props.reduceMotion, cameraEnabled.value], () => {
  // Active timelines used the previous timing; stop cleanly at rest.
  cancelControllerShake();
});

// Narration and empty-name lines have no speaking portrait. Preserve the last
// resolved character highlight instead of un-dimming every visible portrait.
watch(
  () => [props.speaker ?? '', props.sprites.map((sprite) => sprite.id).join('|')],
  () => {
    const active = findSpeakingSprite(props.sprites, props.speaker ?? '');
    if (active?.id) {
      retainedSpeakerId.value = active.id;
    } else if (retainedSpeakerId.value
      && !props.sprites.some((sprite) => sprite.id === retainedSpeakerId.value)) {
      retainedSpeakerId.value = null;
    }
  },
  { immediate: true },
);

function blackPointPanels(x: number) {
  // Uniform cover scale preserves the native aspect ratio on every viewport
  // (zooming into the effect when needed instead of stretching its height).
  const unit = Math.max(
    window.innerWidth / NATIVE_STAGE_WIDTH,
    window.innerHeight / NATIVE_STAGE_HEIGHT,
  );
  const centerX = window.innerWidth / 2 + x * unit;
  const centerY = window.innerHeight / 2;
  // Native prefab RectTransforms: anchors stretch vertically in the 100-unit
  // parent, so sizeDelta height 1052 yields a 1152-unit full-stage panel.
  // Both children have localScale.x = 4 (displayed widths 3380 / 2160), and
  // BlackPoint(2) has localRotation z=-1 (180°) to reverse the halftone.
  // A single panel is therefore wider than the whole 2048-unit stage and
  // performs a full-screen wipe.
  const height = NATIVE_STAGE_HEIGHT * unit;
  return [
    { offset: 821, width: 845, rotate: 0 },
    { offset: 3546, width: 540, rotate: 180 },
  ].map(({ offset, width, rotate }) => {
    const displayWidth = width * 4 * unit;
    // Native Image is Sliced: Sprite 11551 has a 418px left border. The
    // textured portion is drawn uniformly at 4x (447x288 source -> 1788x1152
    // stage units); the almost-solid-black right slice plus rect remainder is
    // an opaque black tail. Nothing in the artwork is non-uniformly stretched.
    const patternWidth = (447 / 288) * height;
    const tailWidth = displayWidth - patternWidth;
    // Overlap the opaque tail a few pixels under the already-solid-black
    // right edge of the atlas. This prevents a subpixel antialias seam (a
    // thin vertical line showing the scene behind) between the two layers.
    const opaqueTailWidth = tailWidth + 8;
    return {
      left: `${(centerX + offset * unit - displayWidth / 2).toFixed(2)}px`,
      width: `${displayWidth.toFixed(2)}px`,
      top: `${(centerY - height / 2).toFixed(2)}px`,
      height: `${height.toFixed(2)}px`,
      transform: rotate === 0 ? undefined : `rotate(${rotate}deg)`,
      // Native children of BlackPointController both use Sprite 11551
      // `Transition0.25` (Texture2D 2358, RGBA black with halftone alpha), not a
      // solid fill; the material is `shanshuo 1`.
      backgroundImage: "url('/cg-fx/Transition0.25.png'), linear-gradient(#000, #000)",
      backgroundSize: `${patternWidth.toFixed(2)}px 100%, ${opaqueTailWidth.toFixed(2)}px 100%`,
      backgroundPosition: 'left top, right top',
      backgroundRepeat: 'no-repeat, no-repeat',
    };
  });
}

function clipTransform(sx: number, sy: number, deg: number, tx: number, ty: number): string {
  const unit = Math.max(1, window.innerWidth) / NATIVE_STAGE_WIDTH;
  return `translate(${tx * unit}px, ${-ty * unit}px) `
    + `rotate(${deg}deg) scale(${sx}, ${sy})`;
}

function startNextFxClip() {
  if (fxDelayTimer !== undefined) {
    clearTimeout(fxDelayTimer);
    fxDelayTimer = undefined;
  }
  if (fxRaf !== undefined) {
    cancelAnimationFrame(fxRaf);
    fxRaf = undefined;
  }
  const request = clipQueue.shift();
  if (!request) {
    activeFxClip = null;
    return;
  }
  activeFxClip = request;
  const control = clipControl(request.name);
  if (!control.enabled) {
    activeFxClip = null;
    resetFxVisuals();
    startNextFxClip();
    return;
  }
  const begin = () => {
    fxDelayTimer = undefined;
    const started = performance.now();
    const step = (now: number) => {
      const clip = request.name as NativeClipName;
      const frame = samplePrologueClip(clip, now - started, request.speed, NATIVE_ANIMATION_SPEED);
      const {
        scaleX, scaleY, rotationDeg, positionX, positionY,
      } = frame;
      fxBackgroundStyle.value = {
        transform: clipTransform(scaleX, scaleY, rotationDeg, positionX, positionY),
        filter: `brightness(${frame.backgroundShade})`,
      };
      fxMaskOpacity.value = Math.min(1, Math.max(0, frame.blackMaskAlpha));
      fxBlackPoint.value = frame.blackPointX === null ? null : blackPointPanels(frame.blackPointX);
      if (frame.done) {
        fxRaf = undefined;
        activeFxClip = null;
        if (clipQueue.length > 0) {
          startNextFxClip();
        }
        return;
      }
      fxRaf = requestAnimationFrame(step);
    };
    fxRaf = requestAnimationFrame(step);
  };
  const delayMs = Math.max(0, request.delaySeconds ?? 0) * 1000;
  if (delayMs > 0) {
    fxDelayTimer = setTimeout(begin, delayMs);
  } else {
    begin();
  }
}

let lastPlayedFxRevision = 0;
watch(() => props.fxClips, (clips) => {
  if (fxDelayTimer !== undefined) {
    clearTimeout(fxDelayTimer);
    fxDelayTimer = undefined;
  }
  if (fxRaf !== undefined) {
    cancelAnimationFrame(fxRaf);
    fxRaf = undefined;
  }
  if (!clips?.length) {
    clipQueue = [];
    activeFxClip = null;
    resetFxVisuals();
    return;
  }
  // StoryTeller keeps an append-only cue log; play only newly added clips.
  const fresh = clips.filter(({ revision }) => revision > lastPlayedFxRevision);
  if (fresh.length === 0) {
    activeFxClip = null;
    return;
  }
  activeFxClip = null;
  lastPlayedFxRevision = fresh[fresh.length - 1].revision;
  clipQueue = fresh.map(({ name, speed, delaySeconds }) => ({ name, speed, delaySeconds }));
  // Keep the previous clip's final painted frame (e.g. BlackPoint1's opaque
  // halftone cover) until the incoming clip's first sampled frame replaces it.
  // Clearing here exposed the new background for a frame between the cover and
  // the reveal wipe (BlackPoint2). resetFxVisuals() still runs on skip/unmount.
  startNextFxClip();
});

/** Stop the active clip (only when it belongs to the disabled effect). */
function stopActiveFxClipFor(name: string): void {
  if (!activeFxClip || MASK_FX_CLIP_NAMES.has(activeFxClip.name)
    !== MASK_FX_CLIP_NAMES.has(name)) {
    return;
  }
  if (fxDelayTimer !== undefined) {
    clearTimeout(fxDelayTimer);
    fxDelayTimer = undefined;
  }
  if (fxRaf !== undefined) {
    cancelAnimationFrame(fxRaf);
    fxRaf = undefined;
  }
  activeFxClip = null;
  resetFxVisuals();
  startNextFxClip();
}

/** Stop eye-open and clear its overlay/background transform. */
function cancelEyeOpen(): void {
  if (eyeOpenRaf !== undefined) {
    cancelAnimationFrame(eyeOpenRaf);
    eyeOpenRaf = undefined;
  }
  eyeOverlay.value = null;
  eyeRevealPending.value = false;
  fxBackgroundStyle.value = {};
}

watch(() => props.eyeOpenRevision, (revision) => {
  if (eyeOpenRaf !== undefined) {
    cancelAnimationFrame(eyeOpenRaf);
    eyeOpenRaf = undefined;
  }
  eyeOverlay.value = null;
  if (!revision) {
    eyeRevealPending.value = false;
    return;
  }
  if (!masksEnabled.value) {
    eyeRevealPending.value = false;
    return;
  }
  eyeRevealPending.value = true;
  const started = performance.now();
  const step = (now: number) => {
    const sampled = sampleEyeOpenAtMs(now - started, {
      enabled: masksEnabled.value,
      animationSpeed: NATIVE_ANIMATION_SPEED,
      reduceMotion: props.reduceMotion,
    });
    const { state } = sampled;
    eyeOverlay.value = state.overlayVisible && state.opacity > 0 && state.spriteUrl
      ? { url: state.spriteUrl, opacity: state.opacity }
      : null;
    fxBackgroundStyle.value = {
      transform: clipTransform(
        state.backgroundScale[0],
        state.backgroundScale[1],
        0,
        state.backgroundAnchoredPosition[0],
        state.backgroundAnchoredPosition[1],
      ),
      filter: `brightness(${state.backgroundColor[0]})`,
    };
    if (sampled.done) {
      eyeOpenRaf = undefined;
      eyeOverlay.value = null;
      fxBackgroundStyle.value = {};
      return;
    }
    eyeOpenRaf = requestAnimationFrame(step);
  };
  eyeOpenRaf = requestAnimationFrame(step);
});

/** Native beveled outline drawn as one mitered stroke, inset by half its
 * width so neither clip-path nor overlapping segments can fade/thin it. */
const dialogOutlinePoints = computed(() => {
  const { width, height, unit } = dialogFrame.value;
  if (width <= 0 || height <= 0 || unit <= 0) {
    return '';
  }
  const uiScale = settings.uiSize / 100;
  const edge = unit * 0.211;
  const half = edge / 2;
  const bevelK = Math.SQRT2 - 1;
  const bevelStart = unit * 41.42 * uiScale;
  const bevelEnd = unit * 45.08 * uiScale;
  const bevelY = unit * 3.657 * uiScale;
  const points: [number, number][] = [
    [half, half],
    [bevelStart - bevelK * half, half],
    [bevelEnd - bevelK * half, bevelY + half],
    [width - half, bevelY + half],
    [width - half, height - half],
    [half, height - half],
  ];
  return points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
});

function measureDialogFrame() {
  const element = dialogBg.value;
  if (!element) {
    return;
  }
  const style = getComputedStyle(element);
  const width = Number.parseFloat(style.width);
  const height = Number.parseFloat(style.height);
  const unit = readerDialogVmin(window.innerWidth, window.innerHeight, readerUsesNormalizedLayout() ? 'normalized' : 'native');
  if (!Number.isFinite(width) || !Number.isFinite(height) || unit <= 0) {
    return;
  }
  const previous = dialogFrame.value;
  if (Math.abs(previous.width - width) > 0.01
    || Math.abs(previous.height - height) > 0.01
    || Math.abs(previous.unit - unit) > 0.001) {
    dialogFrame.value = { width, height, unit };
  }
}
const animatedText = ref<InstanceType<typeof AnimatedText>>();
interface PortraitMotionHandle {
  skipPortraitMotion?: () => boolean;
}
/** Live portrait/comm component handles for advance-skip of JS/CSS motion. */
const spriteMotionViews: (PortraitMotionHandle | null)[] = [];
function registerSpriteMotionView(index: number, view: unknown): void {
  spriteMotionViews[index] = (view as PortraitMotionHandle | null) ?? null;
}
function skipPortraitMotions(): boolean {
  let skipped = false;
  spriteMotionViews.forEach((view) => {
    if (view?.skipPortraitMotion?.()) {
      skipped = true;
    }
  });
  return skipped;
}
const backgroundImage = ref<HTMLImageElement | null>(null);
const backgroundBox = ref({ width: 0, height: 0 });
const backgroundNatural = ref({ width: 0, height: 0 });
let backgroundObserver: ResizeObserver | undefined;

function measureBackground() {
  const image = backgroundImage.value;
  if (!image) {
    return;
  }
  const { clientWidth: width, clientHeight: height } = image;
  if (width !== backgroundBox.value.width || height !== backgroundBox.value.height) {
    backgroundBox.value = { width, height };
  }
  if (image.complete && image.naturalWidth > 0) {
    const { naturalWidth, naturalHeight } = image;
    if (naturalWidth !== backgroundNatural.value.width
      || naturalHeight !== backgroundNatural.value.height) {
      backgroundNatural.value = { width: naturalWidth, height: naturalHeight };
    }
  }
}

function observeBackground() {
  const image = backgroundImage.value;
  if (!image) {
    return;
  }
  image.addEventListener('load', measureBackground);
  if (typeof ResizeObserver !== 'undefined') {
    backgroundObserver = new ResizeObserver(measureBackground);
    backgroundObserver.observe(image);
  }
  measureBackground();
}

/**
 * Story backgrounds are square CGs with baked-in letterbox padding. Zoom and
 * pan the cover crop just enough that the artwork, rather than its padding,
 * fills the current viewport aspect ratio.
 */
function resolveBackgroundImageStyle(url: string, backgroundStyle: string) {
  if (props.backgroundRect) {
    return {
      objectFit: 'fill' as const,
      objectPosition: '50% 50%',
      transform: 'none',
      transformOrigin: '50% 50%',
    };
  }
  if (backgroundStyle === '' || backgroundStyle === 'cover') {
    const isCg = isCgArtwork(url);
    const zoomEnabled = isCg ? props.zoomCgs !== false : props.zoomBackgrounds !== false;
    if (!zoomEnabled) {
      // Turning CG auto-zoom off leaves the whole illustration visible
      // (as-is fit-in). Scenery backgrounds keep filling the stage.
      return isCg
        ? { objectFit: 'contain' as const }
        : { objectFit: 'cover' as const };
    }
    const minimumVisible = props.cgVisible ?? 80;
    const { width: boxWidth, height: boxHeight } = backgroundBox.value;
    const { width: imageWidth, height: imageHeight } = backgroundNatural.value;
    const geometry = resolveCoverGeometry({
      url,
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth,
      boxHeight,
      imageWidth,
      imageHeight,
      ...(isCg
        ? { maxAutoZoom: 100 / Math.max(50, Math.min(100, minimumVisible)) }
        : {}),
    });
    return {
      objectFit: 'cover' as const,
      objectPosition: `${geometry.x}% ${geometry.y}%`,
      transform: `scale(${geometry.zoom})`,
      transformOrigin: `${geometry.x}% ${geometry.y}%`,
    };
  }
  if (backgroundStyle === 'contain') {
    return { objectFit: 'contain' as const };
  }
  return backgroundStyle;
}
const backgroundImageStyle = computed(() => (
  resolveBackgroundImageStyle(props.backgroundUrl, props.backgroundStyle)
));
/** Native BackGroundTemp clone uses its own incoming image/fit above the base. */
const backgroundSlowInImageStyle = computed(() => {
  const overlay = props.backgroundSlowIn;
  return overlay
    ? resolveBackgroundImageStyle(overlay.url, overlay.style)
    : {};
});
const viewportSize = ref({ width: window.innerWidth, height: window.innerHeight });
function countViewportResize() {
  viewportSize.value = { width: window.innerWidth, height: window.innerHeight };
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  measureStage();
  fitNarratorName();
}
/** Native stage-space RectTransform mapped into CSS pixels for bg_move. */
const backgroundLayerStyle = computed(() => {
  const rect = props.backgroundRect;
  if (!rect) {
    return undefined;
  }
  const { width: viewportWidth, height: viewportHeight } = viewportSize.value;
  const unit = Math.min(viewportWidth / NATIVE_STAGE_WIDTH, viewportHeight / NATIVE_STAGE_HEIGHT);
  const stageLeft = (viewportWidth - NATIVE_STAGE_WIDTH * unit) / 2;
  const stageTop = (viewportHeight - NATIVE_STAGE_HEIGHT * unit) / 2;
  return {
    left: `${stageLeft + rect.left * unit}px`,
    top: `${stageTop + rect.top * unit}px`,
    width: `${rect.width * unit}px`,
    height: `${rect.height * unit}px`,
  };
});

/** Background controller layer style: bg_move rect + native clip/eye style + shake. */
const backgroundControllerLayerStyle = computed(() => {
  const style: Record<string, string | undefined> = {
    ...(backgroundLayerStyle.value ?? {}),
    ...fxBackgroundStyle.value,
  };
  const { width, height } = viewportSize.value;
  const shake = controllerShakeCssTransform(controllerShakeOffset.value, width, height);
  if (shake) {
    style.transform = style.transform ? `${shake} ${style.transform}` : shake;
  }
  return style;
});

/** Renders text immediately, without the pop-char animation (used on resume). */
function showTextInstant(html: string) {
  animatedText.value?.showInstant(html);
}

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'click'): void,
  (event: 'fast-advance'): void,
  (event: 'close-history'): void,
  (event: 'choose', option: number): void,
  (event: 'animation-finished'): void,
  (event: 'unhide'): void,
  (event: 'update:textHeight', value: number): void,
  (event: 'reset:textHeight'): void,
}>();

interface RunningDialogTransition {
  direction: 'in' | 'out';
  animations: Animation[];
  onDone?: () => void;
}

let runningDialog: RunningDialogTransition | undefined;
let historyHeightAnimation: Animation | undefined;
/** Mount only the newest chunk initially; older rows load automatically at the top edge. */
const HISTORY_LOAD_CHUNK = 80;
const historyLoadedCount = ref(HISTORY_LOAD_CHUNK);
let historyLoadingEarlier = false;
const historyTotal = computed(() => props.history?.length ?? 0);
const historyWindowStart = computed(() => {
  const start = historyTotal.value - historyLoadedCount.value;
  return Math.max(0, start);
});
const visibleHistory = computed(() => {
  const rows = props.history ?? [];
  const start = historyWindowStart.value;
  return rows.slice(start).map((line, offset) => ({
    line,
    index: start + offset,
  }));
});
async function loadEarlierHistory() {
  if (historyLoadingEarlier || historyWindowStart.value <= 0 || !props.history) return;
  const box = textBox.value;
  if (!box) return;
  historyLoadingEarlier = true;
  const previousHeight = box.scrollHeight;
  const previousTop = box.scrollTop;
  const loaded = historyLoadedCount.value + HISTORY_LOAD_CHUNK;
  historyLoadedCount.value = Math.min(historyTotal.value, loaded);
  await nextTick();
  const nextBox = textBox.value;
  if (nextBox) {
    // Preserve the visible row while earlier content is prepended.
    nextBox.scrollTop = previousTop + (nextBox.scrollHeight - previousHeight);
  }
  historyLoadingEarlier = false;
}
function handleHistoryScroll(event: Event) {
  const box = event.currentTarget as HTMLElement | null;
  if (!box || !props.history) return;
  if (box.scrollTop <= 4) loadEarlierHistory();
}
let heldDialogAnimations: Animation[] = [];
let dialogTimer: ReturnType<typeof setTimeout> | undefined;
let suppressNextDialogReveal = false;
const nodeRevealPending = ref(false);
/** Fresh mounts start with no line yet: keep the empty box hidden until its reveal. */
const dialogPreReveal = ref(true);
/** Held skim keeps the box open/visible: only background/portrait motion runs. */
const skimReading = ref(false);
let nodeRevealTimer: ReturnType<typeof setTimeout> | undefined;

function clearNodeRevealTimer() {
  if (nodeRevealTimer !== undefined) {
    clearTimeout(nodeRevealTimer);
    nodeRevealTimer = undefined;
  }
}

function cancelAnimations(animations: Animation[]) {
  animations.forEach((animation) => {
    try {
      animation.cancel();
    } catch {
      // The animation may already have been removed by the browser.
    }
  });
}

function stopDialogTimer() {
  if (dialogTimer !== undefined) {
    clearTimeout(dialogTimer);
    dialogTimer = undefined;
  }
}

function cancelRunningDialog() {
  stopDialogTimer();
  const state = runningDialog;
  runningDialog = undefined;
  if (state) {
    cancelAnimations(state.animations);
  }
}

function clearHeldDialogAnimations() {
  const held = heldDialogAnimations;
  heldDialogAnimations = [];
  cancelAnimations(held);
}

/**
 * Inline movie boundary: collapse any shown box and discard same-speaker
 * keep-open/suppression state so the next dialogue line after the movie plays
 * its normal DialogueBoxIn reveal instead of appearing already open.
 */
function prepareDialogForVideo() {
  clearNodeRevealTimer();
  cancelRunningDialog();
  clearHeldDialogAnimations();
  nodeRevealPending.value = false;
  eyeRevealPending.value = false;
  suppressNextDialogReveal = false;
  dialogPreReveal.value = true;
}

function dialogMotionEnabled(): boolean {
  return textboxEnabled.value && !props.history && !skimReading.value;
}

function animateDialogWord(
  targets: (HTMLElement | undefined)[],
  word: Keyframe[],
  duration: number,
) {
  return targets.flatMap((target) => (
    target
      ? [target.animate(word, { duration, easing: 'linear', fill: 'forwards' })]
      : []
  ));
}

/** Native DialogueBoxIn (clip 2822): background grows/fades, Word fades later. */
function playDialogReveal() {
  clearNodeRevealTimer();
  cancelRunningDialog();
  clearHeldDialogAnimations();
  if (skimReading.value) {
    // Fast-reading keeps the dialogue box open instead of collapsing between
    // turns; new lines simply swap their text in place.
    nodeRevealPending.value = false;
    dialogPreReveal.value = false;
    suppressNextDialogReveal = false;
    return;
  }
  if (props.nodeTransitionActive) {
    // The incoming node is already committed behind an opaque veil. Hold its
    // box in the pre-reveal state and play the normal DialogueBoxIn animation
    // only after the veil has completely faded out.
    nodeRevealPending.value = true;
    dialogPreReveal.value = false;
    suppressNextDialogReveal = false;
    return;
  }
  nodeRevealPending.value = false;
  if (suppressNextDialogReveal) {
    suppressNextDialogReveal = false;
    dialogPreReveal.value = false;
    return;
  }
  if (!dialogMotionEnabled()) {
    dialogPreReveal.value = false;
    return;
  }
  const background = dialogBg.value;
  if (!background) {
    return;
  }
  const duration = dialogAnimationDurationMs(NATIVE_ANIMATION_SPEED);
  if (!(duration > 0)) {
    dialogPreReveal.value = false;
    return;
  }
  // Unhide and start the WAAPI reveal in the same tick so the first painted
  // frame is the collapsed/transparent keyframe, not the rest box.
  dialogPreReveal.value = false;
  const keyframes = dialogAnimationKeyframes('in');
  const animations = [
    background.animate(keyframes.box, { duration, easing: 'linear', fill: 'forwards' }),
    ...animateDialogWord(
      [narratorName.value, textBox.value, dialogCorner.value],
      keyframes.word,
      duration,
    ),
  ];
  runningDialog = { direction: 'in', animations };
  dialogTimer = setTimeout(() => {
    dialogTimer = undefined;
    if (runningDialog?.animations === animations) {
      cancelRunningDialog();
    }
  }, duration);
}

/**
 * Native DialogueBoxDisappear (clip 2821). Returns false when no transition
 * was started (a hide is already in progress); motion-disabled callers get
 * their completion synchronous.
 */
function playDialogHide(onDone: () => void): boolean {
  if (runningDialog?.direction === 'out') {
    return false;
  }
  if (!dialogMotionEnabled() || !dialogBg.value) {
    cancelRunningDialog();
    clearHeldDialogAnimations();
    onDone();
    return true;
  }
  cancelRunningDialog();
  clearHeldDialogAnimations();
  const duration = dialogAnimationDurationMs(NATIVE_ANIMATION_SPEED);
  if (!(duration > 0)) {
    onDone();
    return true;
  }
  const background = dialogBg.value;
  const keyframes = dialogAnimationKeyframes('out');
  const animations = [
    background.animate(keyframes.box, { duration, easing: 'linear', fill: 'forwards' }),
    ...animateDialogWord(
      [narratorName.value, textBox.value, dialogCorner.value],
      keyframes.word,
      duration,
    ),
  ];
  runningDialog = { direction: 'out', animations, onDone };
  dialogTimer = setTimeout(() => {
    dialogTimer = undefined;
    if (runningDialog?.animations !== animations) {
      return;
    }
    const state = runningDialog;
    runningDialog = undefined;
    // Keep the collapsed pose filled until the next line's reveal starts (or
    // the end panel stays on top of the dismissed box).
    heldDialogAnimations = state.animations;
    state.onDone?.();
  }, duration);
  return true;
}

const NATIVE_NARRATOR_EXIT_MS = 500;
const NATIVE_NARRATOR_OUT_OPACITY = [
  1, 0.765625, 0.5625, 0.390625, 0.25, 0.140625, 0.0625, 0.015625, 0,
];

/**
 * AVGController.NarratorExit -> DOFade(canvasGroupNarratorNode, 0, 0.5 s),
 * default OutQuad: alpha = 1 - easeOutQuad(t) = 1 - t(2-t). On completion
 * native runs AnimatorEventDialogueBoxDisappear, so the pending advance is
 * released only after the outgoing narration has faded to alpha 0.
 */
function playNarratorExit(onDone: () => void): boolean {
  if (runningDialog) return false;
  if (!dialogMotionEnabled() || !dialogRoot.value) {
    onDone();
    return true;
  }
  clearHeldDialogAnimations();
  const keyframes: Keyframe[] = NATIVE_NARRATOR_OUT_OPACITY.map((opacity, index) => ({
    opacity, offset: index / (NATIVE_NARRATOR_OUT_OPACITY.length - 1),
  }));
  const animation = dialogRoot.value.animate(keyframes, {
    duration: NATIVE_NARRATOR_EXIT_MS, easing: 'linear', fill: 'forwards',
  });
  runningDialog = { direction: 'out', animations: [animation], onDone };
  dialogTimer = setTimeout(() => {
    dialogTimer = undefined;
    if (runningDialog?.animations[0] !== animation) return;
    const state = runningDialog;
    runningDialog = undefined;
    heldDialogAnimations = state.animations;
    state.onDone?.();
  }, NATIVE_NARRATOR_EXIT_MS);
  return true;
}

/** Same-speaker continuation: replace the words without collapsing the box. */
function keepDialogOpenForNextLine() {
  suppressNextDialogReveal = true;
}

/**
 * Space/click/auto advance skips a slow transition. Completing a hide runs
 * its pending line advance immediately; a reveal snaps to rest and lets the
 * same input continue to the next advance.
 */
function skipDialogTransition(): boolean {
  const state = runningDialog;
  if (!state) {
    return false;
  }
  stopDialogTimer();
  runningDialog = undefined;
  if (state.direction === 'in') {
    cancelAnimations(state.animations);
    return false;
  }
  // Skipping an outgoing transition must complete it at the native hidden
  // pose (alpha 0, collapsed), not cancel it back to the rest pose. Keep the
  // finished animations held so no textbox is visible while RunFast/CGDelay
  // or another box-less staging sequence runs; the next reveal cancels them.
  state.animations.forEach((animation) => {
    try {
      animation.finish();
    } catch {
      cancelAnimations([animation]);
    }
  });
  heldDialogAnimations = state.animations;
  state.onDone?.();
  return true;
}

watch(() => props.lineRevision, (revision, previous) => {
  if (revision !== undefined && revision !== previous) {
    eyeRevealPending.value = false;
    playDialogReveal();
  }
}, { immediate: true });
watch(() => props.textHtml, (html) => {
  // An empty script renders the "End of story" placeholder without bumping
  // lineRevision; it still needs the box visible.
  if (dialogPreReveal.value && html.trim() !== '') {
    dialogPreReveal.value = false;
  }
});
watch(() => props.nodeTransitionActive, (active, previous) => {
  clearNodeRevealTimer();
  if (active || !previous || !nodeRevealPending.value) {
    return;
  }
  // Hold the pre-reveal state until the 280ms veil fade has fully finished,
  // then play the ordinary DialogueBoxIn animation on the stable new scene.
  const fadeMs = masksEnabled.value ? 280 : 0;
  nodeRevealTimer = setTimeout(() => {
    nodeRevealTimer = undefined;
    if (props.nodeTransitionActive || !nodeRevealPending.value) {
      return;
    }
    nodeRevealPending.value = false;
    playDialogReveal();
  }, fadeMs);
});
watch(textboxEnabled, (enabled) => {
  if (!enabled) {
    cancelRunningDialog();
    clearHeldDialogAnimations();
  }
});
watch(() => [props.history, props.hideText], ([history, hideText]) => {
  if (history || hideText) {
    cancelRunningDialog();
    clearHeldDialogAnimations();
  }
});

/** Player-requested skip: finish native camera/mask/eye motion immediately. */
function skipPresentationAnimation() {
  let skipped = false;
  if (fxDelayTimer !== undefined) {
    clearTimeout(fxDelayTimer);
    fxDelayTimer = undefined;
    activeFxClip = null;
    clipQueue = [];
    resetFxVisuals();
    skipped = true;
  }
  if (fxRaf !== undefined || clipQueue.length > 0
    || Object.keys(fxBackgroundStyle.value).length > 0 || fxMaskOpacity.value > 0) {
    if (fxRaf !== undefined) {
      cancelAnimationFrame(fxRaf);
      fxRaf = undefined;
    }
    activeFxClip = null;
    clipQueue = [];
    resetFxVisuals();
    skipped = true;
  }
  if (eyeOpenRaf !== undefined) {
    cancelAnimationFrame(eyeOpenRaf);
    eyeOpenRaf = undefined;
    eyeOverlay.value = null;
    eyeRevealPending.value = false;
    fxBackgroundStyle.value = {};
    skipped = true;
  }
  if (controllerShakeTimers.length > 0 || controllerShakeRaf !== undefined
    || controllerShakeOffset.value.x !== 0 || controllerShakeOffset.value.y !== 0) {
    cancelControllerShake();
    skipped = true;
  }
  if (skipPortraitMotions()) {
    skipped = true;
  }
  return skipped;
}

/**
 * Master reduced motion: interrupt in-flight prologue camera/mask/eye motion
 * immediately instead of letting a running clip finish. Completed static final
 * poses are left alone; toggling reduced motion off resumes future clips.
 */
function stopActivePrologueMotion() {
  if (fxDelayTimer !== undefined) {
    clearTimeout(fxDelayTimer);
    fxDelayTimer = undefined;
    activeFxClip = null;
    clipQueue = [];
    resetFxVisuals();
  } else if (fxRaf !== undefined || clipQueue.length > 0) {
    if (fxRaf !== undefined) {
      cancelAnimationFrame(fxRaf);
      fxRaf = undefined;
    }
    activeFxClip = null;
    clipQueue = [];
    resetFxVisuals();
  }
  if (eyeOpenRaf !== undefined) {
    cancelAnimationFrame(eyeOpenRaf);
    eyeOpenRaf = undefined;
    eyeOverlay.value = null;
    eyeRevealPending.value = false;
    fxBackgroundStyle.value = {};
  }
}

watch(() => props.reduceMotion, (reduced) => {
  if (reduced) {
    stopActivePrologueMotion();
  }
});
watch(masksEnabled, () => {
  if (masksEnabled.value) return;
  cancelEyeOpen();
  stopActiveFxClipFor('BlackMask1');
});
watch(cameraEnabled, () => {
  if (cameraEnabled.value) return;
  cancelControllerShake();
  stopActiveFxClipFor('Shake');
});

watch(() => textAnimating.value, (animating) => {
  if (!animating) {
    emit('animation-finished');
  }
});
let clickX = 0;
let clickY = 0;
let suppressAdvanceClick = false;
function setDownPosition(event: MouseEvent) {
  clickX = event.clientX;
  clickY = event.clientY;
  const target = event.target as HTMLElement;
  const { nodeName: tag } = target;
  if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA'
    || tag === 'A' || tag === 'SELECT') {
    return;
  }
  // Pressing anywhere outside the text itself must not start a selection.
  event.preventDefault();
}
function preventSelectionOutsideText(event: Event) {
  event.preventDefault();
}
function unhideUiIfHidden(): boolean {
  if (props.hideText && !props.history) {
    emit('unhide');
    return true;
  }
  return false;
}
function next() {
  if (unhideUiIfHidden()) {
    return;
  }
  if (animatedText.value?.skip()) {
    return;
  }
  if (skipDialogTransition()) {
    return;
  }
  emit('click');
}
/** Held skim: keep the box visible, cancel only its collapse/reveal animation. */
function setSkimReading(active: boolean): void {
  if (skimReading.value === active) {
    return;
  }
  skimReading.value = active;
  if (!active) {
    return;
  }
  cancelRunningDialog();
  clearHeldDialogAnimations();
  clearNodeRevealTimer();
  nodeRevealPending.value = false;
  dialogPreReveal.value = false;
}
/** One physical Space/Enter press: restore hidden UI or take one normal step. */
function advanceFromKey(): boolean {
  if (unhideUiIfHidden()) {
    return false;
  }
  if (props.options.length > 0) {
    return false;
  }
  next();
  return true;
}
/**
 * One held-skip tick: complete active text/dialog motion and advance the turn
 * in the same tick. Returns false when held input should stop (choices/hidden
 * UI); presentation animations remain enabled for every new line.
 */
function advanceFast(): boolean {
  if (unhideUiIfHidden() || props.options.length > 0) {
    return false;
  }
  animatedText.value?.skip();
  if (skipDialogTransition()) {
    // Completing a running hide already runs its onDone -> next line.
    return true;
  }
  emit('fast-advance');
  return true;
}
defineExpose({
  showTextInstant,
  playDialogHide,
  playNarratorExit,
  prepareDialogForVideo,
  keepDialogOpenForNextLine,
  skipDialogTransition,
  skipPresentationAnimation,
  advanceFromKey,
  advanceFast,
  setSkimReading,
  cancelControllerShake,
});
function emitClick(event: MouseEvent) {
  if (props.history) {
    // The root handler closes the history view when the click is outside the
    // expanded log textbox; never let that click also advance the story.
    return;
  }
  if ((event.target as HTMLElement).nodeName === 'BUTTON') {
    return;
  }
  if (suppressAdvanceClick) {
    suppressAdvanceClick = false;
    return;
  }
  const dx = clickX - event.clientX;
  const dy = clickY - event.clientY;
  const distance = dx * dx + dy * dy;
  if (distance < 9) {
    next();
  }
}

const backgroundSpace = ref<HTMLDivElement>();
/** Reactive stage box measured from the real story container, not just vw/vh. */
const stageMetrics = ref({ width: window.innerWidth, height: window.innerHeight });
let stageObserver: ResizeObserver | undefined;
function measureStage() {
  const div = backgroundSpace.value;
  if (!div) {
    return;
  }
  const width = div.clientWidth;
  const height = div.clientHeight;
  if (width !== stageMetrics.value.width || height !== stageMetrics.value.height) {
    stageMetrics.value = { width, height };
  }
}
function computeCenter(i: number) {
  const { width, height } = stageMetrics.value;
  const stage = Math.min(
    width / NATIVE_STAGE_WIDTH,
    height / NATIVE_STAGE_HEIGHT,
  );
  const rawX = props.sprites[i].layoutPosition?.[0] ?? 0;
  return width / 2 + (nativeSlotX(i, props.sprites.length) + rawX) * stage;
}

const resizing = ref(false);
function fakeLandscape() {
  return document.documentElement.classList.contains('force-landscape')
    && window.matchMedia('(orientation: portrait)').matches;
}
let boxStartX = 0;
let boxStartY = 0;
let boxStartHeight = 0;
let boxResizing = false;
let boxResizeMoved = false;

/** Hold the speaking character's name and drag to resize the textbox. */
function startBoxResize(event: PointerEvent) {
  const dialog = textBox.value?.closest('.dialog') as HTMLElement | null;
  if (!props.resizable || props.history || !dialog || !textBox.value) {
    return;
  }
  boxResizing = true;
  boxStartX = event.clientX;
  boxStartY = event.clientY;
  boxStartHeight = textBox.value.clientHeight;
  boxResizeMoved = false;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  event.preventDefault();
}
function moveBoxResize(event: PointerEvent) {
  if (!boxResizing) {
    return;
  }
  const rotated = fakeLandscape();
  const vertical = rotated
    ? event.clientX - boxStartX
    : boxStartY - event.clientY;
  if (Math.abs(vertical) < 4) {
    return;
  }
  boxResizeMoved = true;
  resizing.value = true;
  emit('update:textHeight', boxStartHeight + vertical);
}
function endBoxResize(event: PointerEvent) {
  if (!boxResizing) {
    return;
  }
  const moved = boxResizeMoved;
  boxResizing = false;
  boxResizeMoved = false;
  resizing.value = false;
  (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  if (moved) {
    suppressAdvanceClick = true;
    setTimeout(() => { suppressAdvanceClick = false; }, 0);
  }
}

const MIN_TEXT_FIT = 0.1;
let fitFrame: number | undefined;
let textFitObserver: ResizeObserver | undefined;

function textOverflows(element: HTMLElement): boolean {
  return element.scrollHeight > element.clientHeight + 0.05
    || element.scrollWidth > element.clientWidth + 0.05;
}

/**
 * Shrink the rendered dialogue font just enough to fit the chosen box height
 * without needing a scrollbar. This only changes a local CSS variable; the
 * user's text size setting is never modified. Reading history is exempt.
 */
function applyTextFit() {
  const element = textBox.value;
  if (!element) {
    return;
  }
  if (props.history) {
    element.style.setProperty('--reader-text-fit', '1');
    if (textFit.value !== 1) {
      textFit.value = 1;
    }
    return;
  }
  element.style.setProperty('--reader-text-fit', '1');
  if (!textOverflows(element)) {
    if (textFit.value !== 1) {
      textFit.value = 1;
    }
    return;
  }
  let lower = MIN_TEXT_FIT;
  let upper = 1;
  element.style.setProperty('--reader-text-fit', String(lower));
  if (textOverflows(element)) {
    // Even the minimum readable scale cannot fit this much text in the box;
    // keep it there and let the (visually hidden) scroll area handle the rest.
    if (textFit.value !== lower) {
      textFit.value = lower;
    }
    return;
  }
  for (let step = 0; step < 12; step += 1) {
    const middle = (lower + upper) / 2;
    element.style.setProperty('--reader-text-fit', String(middle));
    if (textOverflows(element)) {
      upper = middle;
    } else {
      lower = middle;
    }
  }
  // Round down so a borderline wrap never crosses onto an extra line.
  let fit = Math.floor(lower * 1000) / 1000;
  element.style.setProperty('--reader-text-fit', String(fit));
  while (fit > MIN_TEXT_FIT && textOverflows(element)) {
    fit = Math.max(MIN_TEXT_FIT, Math.round((fit - 0.002) * 1000) / 1000);
    element.style.setProperty('--reader-text-fit', String(fit));
  }
  if (textFit.value !== fit) {
    textFit.value = fit;
  }
}

function scheduleTextFit() {
  if (typeof requestAnimationFrame === 'undefined') {
    applyTextFit();
    return;
  }
  if (fitFrame !== undefined) {
    cancelAnimationFrame(fitFrame);
  }
  fitFrame = requestAnimationFrame(() => {
    fitFrame = undefined;
    applyTextFit();
  });
}

watch(() => props.textHtml, async () => {
  await nextTick();
  scheduleTextFit();
});
watch(() => [
  props.narratorHtml, props.typographyRevision, props.history,
], async () => {
  await nextTick();
  fitNarratorName();
});
watch(() => [
  props.textHeight, props.typographyRevision, props.history,
], async () => {
  await nextTick();
  scheduleTextFit();
});
watch(textAnimating, (animating) => {
  if (!animating) {
    nextTick(scheduleTextFit);
  }
});

function handleKeyPress(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.history) {
    emit('close-history');
    event.preventDefault();
    return;
  }
  // Physical Space/Enter are handled directly on keydown in StoryTeller:
  // canceling keydown's default action suppresses the browser's later
  // keypress, so waiting for keypress would silently swallow the press.
  // Untrusted synthetic keypresses (gamepad A) still use this path.
  if (event.isTrusted) {
    return;
  }
  if (props.hideText && !props.history) {
    if (!event.altKey && !event.ctrlKey && !event.metaKey) {
      emit('unhide');
      event.preventDefault();
    }
    return;
  }
  if (props.options.length > 0) {
    return;
  }
  if (!event.repeat && (event.key === 'Enter' || event.key === ' '
    || event.code === 'Space' || event.code === 'NumpadEnter')) {
    advanceFromKey();
  }
}
/**
 * Space/Enter always belong to the story when the reader toolbar or timeline
 * owns focus. Cancel their native button activation and blur the control before
 * StoryTeller's keydown listener checks the advance context.
 */
function defuseChromeAdvance(event: KeyboardEvent) {
  if ((event.key !== ' ' && event.key !== 'Enter')
    || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }
  const active = document.activeElement as HTMLElement | null;
  if (active?.matches('.timeline-widget button.video-skip')) {
    // Space/Enter on the focused Skip button activate that button normally.
    return;
  }
  if (active?.matches('.button-slot button, .timeline-widget button')) {
    event.preventDefault();
    active.blur();
  }
}
/** Toolbar clicks must not leave focus on a button, or Space re-clicks it. */
function releaseToolbarFocus(event: MouseEvent) {
  // Keep focus when a button was activated from the keyboard (Tab + Enter/Space).
  if (event.detail === 0) {
    return;
  }
  (event.target as HTMLElement | null)?.closest('button')?.blur();
}
/** While the UI is hidden, clicking anywhere outside the story stage restores it. */
function handleRootClick(event: MouseEvent) {
  releaseToolbarFocus(event);
  if (props.history) {
    const { target } = event;
    // The click that opens the log originates on the (now hidden) toolbar and
    // must not be treated as the outside click that immediately closes it.
    if (target instanceof Element && target.closest('.button-slot')) {
      return;
    }
    if (!(target instanceof Element) || !target.closest('.dialog.is-history')) {
      emit('close-history');
    }
    return;
  }
  if (!props.hideText) {
    return;
  }
  const { target } = event;
  if (target instanceof Element) {
    // The control that just hid the UI must not restore it in the same click.
    if (target.closest('button') || target.closest('.story')) {
      return;
    }
  }
  emit('unhide');
}
onMounted(() => {
  observeBackground();
  measureStage();
  if (typeof ResizeObserver !== 'undefined' && backgroundSpace.value) {
    stageObserver = new ResizeObserver(measureStage);
    stageObserver.observe(backgroundSpace.value);
  }
  nextTick(fitNarratorName);
  if ((props.lineRevision ?? 0) > 0 && !props.history) {
    playDialogReveal();
  }
  if (typeof ResizeObserver !== 'undefined' && textBox.value) {
    textFitObserver = new ResizeObserver(() => scheduleTextFit());
    textFitObserver.observe(textBox.value);
  }
  if (typeof ResizeObserver !== 'undefined' && dialogBg.value) {
    dialogFrameObserver = new ResizeObserver(() => measureDialogFrame());
    dialogFrameObserver.observe(dialogBg.value);
  }
  window.addEventListener('resize', measureDialogFrame);
  measureDialogFrame();
  scheduleTextFit();
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => scheduleTextFit()).catch(() => undefined);
  }
  document.addEventListener('keydown', defuseChromeAdvance, true);
  document.addEventListener('keypress', handleKeyPress);
  window.addEventListener('resize', countViewportResize);
  window.addEventListener('orientationchange', countViewportResize);
  window.visualViewport?.addEventListener('resize', countViewportResize);
});
onUnmounted(() => {
  backgroundObserver?.disconnect();
  stageObserver?.disconnect();
  stageObserver = undefined;
  textFitObserver?.disconnect();
  dialogFrameObserver?.disconnect();
  window.removeEventListener('resize', measureDialogFrame);
  if (fitFrame !== undefined) {
    cancelAnimationFrame(fitFrame);
    fitFrame = undefined;
  }
  cancelRunningDialog();
  historyHeightAnimation?.cancel();
  historyHeightAnimation = undefined;
  if (fxRaf !== undefined) {
    cancelAnimationFrame(fxRaf);
    fxRaf = undefined;
  }
  if (fxDelayTimer !== undefined) {
    clearTimeout(fxDelayTimer);
    fxDelayTimer = undefined;
  }
  if (eyeOpenRaf !== undefined) {
    cancelAnimationFrame(eyeOpenRaf);
    eyeOpenRaf = undefined;
  }
  cancelControllerShake();
  clearNodeRevealTimer();
  clearHeldDialogAnimations();
  backgroundImage.value?.removeEventListener('load', measureBackground);
  document.removeEventListener('keydown', defuseChromeAdvance, true);
  document.removeEventListener('keypress', handleKeyPress);
  window.removeEventListener('resize', countViewportResize);
  window.removeEventListener('orientationchange', countViewportResize);
  window.visualViewport?.removeEventListener('resize', countViewportResize);
});
watch(() => props.backgroundUrl, async () => {
  backgroundNatural.value = { width: 0, height: 0 };
  await nextTick();
  measureBackground();
});
watch(() => props.history, async (history) => {
  if (history) {
    historyLoadedCount.value = HISTORY_LOAD_CHUNK;
    historyLoadingEarlier = false;
  }
  const dialog = dialogBg.value?.parentElement;
  const startHeight = dialog?.getBoundingClientRect().height ?? 0;
  historyHeightAnimation?.cancel();
  historyHeightAnimation = undefined;
  await nextTick();
  if (history) {
    if (textBox.value) {
      textBox.value.scrollTop = textBox.value.scrollHeight;
    }
  }
  if (!dialog || !textboxEnabled.value) {
    return;
  }
  const endHeight = dialog.getBoundingClientRect().height;
  if (Math.abs(endHeight - startHeight) < 0.5) {
    return;
  }
  // Native DialogueShowLog / DialogueDisappearLog: the tiled frame extends
  // upward (or retracts) linearly over 333.333 ms with its bottom edge fixed.
  const animation = dialog.animate(
    [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
    { duration: 1000 / 3, easing: 'linear' },
  );
  historyHeightAnimation = animation;
  animation.onfinish = () => {
    if (historyHeightAnimation === animation) {
      historyHeightAnimation = undefined;
      animation.cancel();
    }
  };
});
</script>

<template>
  <div class="story-background"
    :class="[classes, { 'ui-hidden': hideText && !history, 'is-logging': !!history,
      'textbox-motion-disabled': !textboxEnabled,
      'reminiscence-active': reminiscenceActive,
      'is-node-switching': nodeTransitionActive,
      'dialog-awaiting-reveal': nodeRevealPending,
      'dialog-pre-reveal': dialogPreReveal,
      'node-swap-reveal-pending': nodeRevealPending,
      'eye-reveal-pending': eyeRevealPending,
      'native-mask-transition': suppressCompiledFade,
      'skim-reading': skimReading,
      'motion-disabled': reduceMotion }]"
    @click.capture="releaseToolbarFocus"
    @click="handleRootClick">
    <!-- Native <回忆>/<关闭蒙版> palette. The filters are exact RGB channel
      * multipliers (AVGPicController.FocusOrDefocus Image.color targets);
      * color-interpolation-filters=sRGB keeps the multiply in display space. -->
    <svg class="reminiscence-filter-defs" aria-hidden="true" focusable="false"
      width="0" height="0">
      <defs>
        <filter :id="REMINISCENCE_FILTER_IDS.focused" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="REMINISCENCE_MATRICES.focused" />
        </filter>
        <filter :id="REMINISCENCE_FILTER_IDS.unfocused" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="REMINISCENCE_MATRICES.unfocused" />
        </filter>
        <filter :id="REMINISCENCE_FILTER_IDS.dialog" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="REMINISCENCE_MATRICES.dialog" />
        </filter>
      </defs>
    </svg>
    <div class="button-slot" v-show="!history">
      <slot></slot>
    </div>
    <slot name="topRight"></slot>
    <div class="background-image" :style="backgroundControllerLayerStyle">
      <img ref="backgroundImage" v-show="backgroundUrl.endsWith('/') ? '' : backgroundUrl"
        :src="backgroundUrl"
        :style="backgroundImageStyle"
      />
      <img v-if="backgroundSlowIn" class="background-slow-in"
        :src="backgroundSlowIn.url"
        :style="[backgroundSlowInImageStyle, { opacity: String(backgroundSlowIn.opacity) }]"
        alt="" aria-hidden="true"
      />
      <img v-if="hitSeaCat" :key="hitSeaCatKey" class="hit-sea-cat"
        src="/cg-fx/haitcat2.png"
        :style="[
          backgroundImageStyle,
          cgFxEnabled ? undefined : { animation: 'none', opacity: 1 },
        ]"
        alt="" aria-hidden="true"
      />
    </div>
    <!-- Narrative mode: dim only the background tier while narration text is
         visible. Hide-text removes the dim together with the text/UI. -->
    <div v-if="narratorMode && !history && !hideText && !hideDialogue"
      :key="lineRevision ?? 0"
      class="narrator-background-dim" aria-hidden="true"></div>
    <div ref="backgroundSpace" class="story"
      @click="emitClick"
      @mousedown="setDownPosition"
      @selectstart="preventSelectionOutsideText"
    >
      <cg-dirty-effect
        :scratch="!!cgScratch"
        :frame="!!cgFrame"
        :pan="!!cgPan"
        :pan-key="cgPanKey ?? 0"
        :hold-pan="backgroundUrl.includes('storycg5')"
        :background-url="backgroundUrl"
        :spark="!!cgSpark"
        :spark-delay="cgSparkDelay ?? 0"
        :spark-key="cgSparkKey ?? 0"
        :enabled="cgFxEnabled"
        :reduce-motion="!!reduceMotion"
      />
      <!-- Native PSR orders <50 (rain/fire/snow/smoke/etc.): above the
           background canvas, below portraits, dialogue, toolbox and timeline. -->
      <slot name="ambientFx"></slot>
      <transition-group name="sprite" tag="div" class="sprites" v-if="backgroundSpace">
        <sprite-image-view
          v-for="sprite, i in sprites"
          :ref="(el) => registerSpriteMotionView(i, el)"
          :sprite="sprite"
          :center="computeCenter(i)"
          :container="backgroundSpace!"
          :framed="remote.has(sprite.id)"
          :comm-slot="commBoxSlotForIndex(i, sprites.length)"
          :dimmed="isPortraitDimmed(sprite, i)"
          :key="portraitTransitionKey(sprite, i)"
        >
        </sprite-image-view>
      </transition-group>
      <!-- Native UI cut-ins / items / elevated particles: above portraits,
           below the dialogue box, toolbox and timeline. -->
      <slot name="effectUi"></slot>
      <div class="options" v-show="options.length > 0 && !history">
        <button v-html="option.option.text" v-for="option in options" :key="option.option.text"
          @click="emit('choose', option.key)"
        >
        </button>
      </div>
      <div ref="dialogRoot" class="dialog"
        :class="{ 'is-history': !!history, 'narrator-mode': narratorMode }"
        v-show="(!hideText && !hideDialogue) || history"
        >
        <div ref="dialogBg" class="dialog-bg" aria-hidden="true">
          <div class="narrator-corner"></div>
          <div class="dialog-logo"><span v-html="gfSystemSvg"></span></div>
          <svg v-if="dialogFrame.width > 0" class="dialog-outline"
            :viewBox="`0 0 ${dialogFrame.width} ${dialogFrame.height}`"
            preserveAspectRatio="none" aria-hidden="true">
            <polygon :points="dialogOutlinePoints" fill="none"
              stroke="rgba(239, 239, 239, 0.36)"
              :stroke-width="dialogFrame.unit * 0.211" stroke-linejoin="miter" />
          </svg>
        </div>
        <div class="narrator-box" :class="{ 'box-resizable': resizable && !history }"
          :title="resizable && !history ? 'Drag vertically to resize the textbox' : undefined"
          @pointerdown="startBoxResize" @pointermove="moveBoxResize"
          @pointerup="endBoxResize" @pointercancel="endBoxResize">
          <div ref="narratorName" class="narrator"
            v-html="history ? '' : narratorHtml"
          >
          </div>
        </div>
        <div ref="textBox" class="text" :class="{ resizing, 'is-typing': textAnimating }"
          @scroll.passive="handleHistoryScroll"
          :style="{
            height: textHeight,
            '--reader-text-fit': String(textFit),
          }">
          <animated-text ref="animatedText" v-show="!history"
            :html="textHtml" :duration-ms="popCharAnimationInterval"
            :enabled="typewriterEnabled"
            v-model:animating="textAnimating">
          </animated-text>
          <div v-if="history">
            <div class="history-lines">
              <div v-for="entry in visibleHistory"
                :key="entry.index" class="history-row">
                <div class="history-name" v-html="entry.line.narrator"></div>
                <div class="history-body" v-html="entry.line.line"></div>
              </div>
            </div>
          </div>
        </div>
        <div ref="dialogCorner" class="corner">
          <span v-if="settings.enableGamepad && gamepadStatus.connected && !history
            && options.length === 0"
            class="loaded-circle gamepad-advance-glyph" v-show="!textAnimating" aria-hidden="true">
            <kbd class="gamepad-key gamepad-key--a">A</kbd>
          </span>
          <span v-else class="loaded-circle continue-ring" v-show="!textAnimating"
            aria-hidden="true">
            <span class="continue-ring__outer" v-html="circleOuterSvg"></span>
            <span class="continue-ring__inner" v-html="circleInnerSvg"></span>
          </span>
        </div>
        <i v-if="settings.enableGamepad && gamepadStatus.connected && history"
          class="gamepad-attached-prompt gamepad-attached-prompt--closelog" aria-hidden="true">
          <kbd class="gamepad-key gamepad-key--b">B</kbd>
          <kbd class="gamepad-key gamepad-key--x">X</kbd>
        </i>
      </div>
    </div>
    <div class="prologue-black-mask" :style="{ opacity: fxMaskOpacity }" aria-hidden="true"></div>
    <div v-if="fxBlackPoint" class="prologue-black-point" aria-hidden="true">
      <div v-for="(panel, index) in fxBlackPoint" :key="index" :style="panel"></div>
    </div>
    <img v-if="eyeOverlay" class="prologue-eye-overlay"
      :src="eyeOverlay.url" :style="{ opacity: eyeOverlay.opacity }" alt="" aria-hidden="true" />
    <div v-if="loading" class="loading-spinner" aria-hidden="true">
      <span class="loading-spinner__outer" v-html="circleOuterSvg"></span>
      <span class="loading-spinner__inner" v-html="circleInnerSvg"></span>
    </div>
    <slot name="overlay"></slot>
    <slot name="timeline"></slot>
  </div>
</template>

<style>
/* Reader UI/home-screen webfont (original). The AVG body face in the installed
 * bundle is mislabelled NotoSansHans-DemiLight: its payload is byte-identical
 * to open-source NotoSansHans-Medium.otf. Medium + Regular are loaded from
 * jsDelivr's copy of frappe/fonts (SIL OFL); no Noto binaries are self-hosted. */
@import url('https://fonts.font.im/css2?family=Noto+Sans+SC&display=swap');
@font-face {
  font-family: 'GFNotoSansHansMedium';
  src: url('https://cdn.jsdelivr.net/gh/frappe/fonts@master/usr_share_fonts/noto/NotoSansHans-Medium.otf') format('opentype');
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'GFNotoSansHans';
  src: url('https://cdn.jsdelivr.net/gh/frappe/fonts@master/usr_share_fonts/noto/NotoSansHans-Regular.otf') format('opentype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

.story-background .button-slot {
  /* Fixed native toolbar metrics: identical on every viewport size. */
  --toolbar-button: 52px;
  --toolbar-icon: 28px;
  --toolbar-icon-inset: 9px;
  --toolbar-label-size: 21px;
  position: absolute;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-content: center;
  /* Native NEWAVG child Canvas is ScreenSpaceOverlay sortingOrder 100,
   * above the root AVG Canvas60 (dialogue, black/colour masks, frame). */
  z-index: 10;
  /* Native 1264×711 frame: 58px squares at x18/y12, 31px horizontal gap. */
  margin: 12px 0 0 18px;
  gap: 11px;
  max-width: calc(100% - 36px);
}
/* Transient Hide control: leave only the background artwork and portraits. */
.story-background.ui-hidden .button-slot,
.story-background.ui-hidden .dialog,
.story-background.ui-hidden .options,
.story-background.ui-hidden .timeline-widget,
.story-background.ui-hidden .viewer-overlay,
.story-background.ui-hidden .loading-spinner {
  display: none !important;
}
/* Cross-node swap: the old box is already collapsed, the incoming box waits
 * for its normal reveal until the black veil is fully gone, and old/new
 * sprites do not run enter/leave tweens behind the veil. */
.story-background.dialog-awaiting-reveal .dialog,
.story-background.dialog-pre-reveal .dialog {
  visibility: hidden;
}
.story-background.eye-reveal-pending .dialog,
.story-background.eye-reveal-pending .options {
  visibility: hidden;
}
.story-background.is-node-switching .sprites .sprite,
.story-background.is-node-switching .sprites .sprite * {
  animation: none !important;
  transition: none !important;
}
.story-background.node-swap-reveal-pending .sprites .sprite-leave-active {
  display: none !important;
}
/* Native log playback hides the other playback controls while LOG is open. */
.story-background.is-logging .button-slot button:not(:nth-child(2)),
.story-background.is-logging .timeline-widget {
  display: none;
}
.story-background .button-slot button {
  color: #e1e1de;
  background: rgba(30, 33, 35, 0.5);
  border: 1px solid rgba(214, 219, 216, 0.58);
  border-radius: 0;
  box-sizing: border-box;
  width: var(--toolbar-button);
  height: var(--toolbar-button);
  padding: 0;
  position: relative;
  backdrop-filter: blur(5px) saturate(0.88);
  -webkit-backdrop-filter: blur(5px) saturate(0.88);
  box-shadow: none;
  filter: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.story-background .button-slot button.toggled {
  color: #fdb300;
  border-color: #e8b548;
  background: rgba(48, 38, 14, 0.52);
  box-shadow: none;
}
.story-background .button-slot button:not(:first-child) {
  margin-left: 0;
}
.story-background .button-slot button:hover {
  border-color: #e7e5d8;
  background: rgba(48, 52, 54, 0.6);
  box-shadow: none;
}
.story-background .button-slot button:active {
  background-color: rgba(18, 20, 22, 0.72);
  box-shadow: none;
}
.story-background .button-slot button > svg {
  position: absolute;
  left: var(--toolbar-icon-inset);
  top: var(--toolbar-icon-inset);
  width: var(--toolbar-icon);
  height: var(--toolbar-icon);
}
.story-background .button-slot button > svg.native-log-icon {
  left: 7px;
  top: 8px;
  width: 28px;
  height: 18px;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-auto-icon {
  left: 7px;
  top: 4px;
  width: 18px;
  height: 26px;
}
.story-background .button-slot button > svg.native-menu-icon {
  left: 7px;
  top: 8px;
  width: 24px;
  height: 18px;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-hide-icon {
  left: 6px;
  top: 6.5px;
  width: 28px;
  height: 20px;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-full-icon {
  left: 8px;
  top: 7px;
  width: 20px;
  height: 20px;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-land-icon {
  left: 9px;
  top: 6px;
  width: 22px;
  height: 22px;
  color: #fafcfa;
}
.story-background .button-slot button > span {
  position: absolute;
  right: 5px;
  bottom: 1px;
  color: #a3a5a2;
  font-family: 'Bahnschrift Light', 'Bahnschrift', 'Roboto Condensed', 'Arial Narrow', sans-serif;
  font-stretch: condensed;
  font-size: var(--toolbar-label-size);
  font-weight: 300;
  line-height: 1;
  letter-spacing: 0;
  text-transform: uppercase;
  text-shadow: 0 1px 1px #000b;
  transform: scaleX(0.8);
  transform-origin: right bottom;
}
.story-background .button-slot button.toggled > span {
  color: #fdb300;
}

.story-background .background-image, .story-background > .background-image > img {
  position: absolute;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* Installed AVG prefab 打海猫2 is a background: it inherits the live base
 * background's fit, auto-zoom crop, position and zoom transform. TweenFade
 * 0->1 over 500 ms OutQuad (keyframes only animate opacity). */
.background-image .hit-sea-cat {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  opacity: 0;
  animation: hit-sea-cat-fade-in 500ms linear forwards;
}
@keyframes hit-sea-cat-fade-in {
  0% { opacity: 0; }
  12.5% { opacity: 0.234375; }
  25% { opacity: 0.4375; }
  37.5% { opacity: 0.609375; }
  50% { opacity: 0.75; }
  62.5% { opacity: 0.859375; }
  75% { opacity: 0.9375; }
  87.5% { opacity: 0.984375; }
  100% { opacity: 1; }
}
/* OutQuad fade used by the requested product dim layer once narration
 * content begins after the native 0.5 s NarratorEnter lead-in. */
@keyframes native-narrator-fade-in {
  0% { opacity: 0; }
  12.5% { opacity: 0.234375; }
  25% { opacity: 0.4375; }
  37.5% { opacity: 0.609375; }
  50% { opacity: 0.75; }
  62.5% { opacity: 0.859375; }
  75% { opacity: 0.9375; }
  87.5% { opacity: 0.984375; }
  100% { opacity: 1; }
}
.story-background > .background-image > img[src=""] {
  opacity: 0;
}
.narrator-background-dim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: rgba(0, 0, 0, 0.5);
  pointer-events: none;
  opacity: 1;
  animation: native-narrator-fade-in 500ms linear both;
}

.story-background, .story {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  z-index: 2;
}

/* Keep the sprite drop shadow off the translucent dialogue frame: a filtered
 * ancestor isolates and paints black shadow beneath the panel, making the
 * native 70.2% fill read as nearly opaque. */
.sprites {
  position: absolute;
  inset: 0;
  z-index: 1;
  filter: drop-shadow(1px 1px 3px #000c);
}

.story, .story * {
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
.story .dialog .text, .story .dialog .text * {
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}

.sprites {
  --box-border-image-source: v-bind(boxLayerSvgUrl);
}

.story .options {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  position: absolute;
  width: 100%;
  height: calc(100% - 10em);
  z-index: 5;
  filter: drop-shadow(1px 1px 2px #000);
}
.story .options button {
  position: relative;
  display: block;
  margin: 5px;
  padding: 0.8em;
  line-height: 1em;
  width: 75%;
  max-width: 42em;
  background-color: #0006;
  color: white;
  border: 1px solid #fdb300c0;
}
.story .options button::before {
  position: absolute;
  content: "";
  text-align: left;
  width: 5px;
  height: 5px;
  left: 5px;
  top: 5px;
  background-color: #fdb300c0;
}
.story .options button:hover {
  background-color: #000a;
}
.story .options button:active {
  background-color: #000f;
}

.dialog {
  /* Device-normalized design unit: equals 1vmin (7.11px) at the 1264x711
   * native desktop frame, shares one logical size across both phone
   * orientations (long edge / 1264), and keeps a readability floor. */
  --dialog-vmin: 1vmin;
  /* Speaker-tab chrome unit: the raised name tab, its text box and the
   * orange accent shrink together with the UI size setting. */
  --dialog-ui-vmin: calc(var(--dialog-vmin) * var(--reader-ui-scale, 1));
  --dialog-min-inset: 10px;
  --dialog-safe-left: max(
    clamp(var(--dialog-min-inset), calc(2 * var(--dialog-vmin)), 16px),
    env(safe-area-inset-left, 0px)
  );
  --dialog-safe-right: max(
    clamp(var(--dialog-min-inset), calc(2 * var(--dialog-vmin)), 16px),
    env(safe-area-inset-right, 0px)
  );
  --dialog-layout-width: min(
    calc(100% - var(--dialog-safe-left) - var(--dialog-safe-right)),
    calc(120 * var(--dialog-vmin))
  );
  position: absolute;
  z-index: 4;
  bottom: 0;
  box-sizing: border-box;
  min-width: var(--dialog-layout-width);
  min-height: 0;
  margin: auto;
  margin-bottom: clamp(10px, calc(3.798 * var(--dialog-vmin)), 27px);
  width: var(--dialog-layout-width);
  max-width: none;
  left: 0;
  right: 0;
  padding: 0;
  /* Preserve the native frame's inner content inset while the visible
   * border lives in the animatable .dialog-bg layer. */
  border: calc(0.211 * var(--dialog-vmin)) solid transparent;
  /* TODO: Decide what fonts to use.
   * On Firefox, using online fonts with AnimatedText seems to cause flickering text.
   */
  font-family:
    'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', 'Noto Sans', sans-serif;
  font-size: calc(4.167 * var(--dialog-vmin));
  color: #f5f6f5;
}
.dialog-bg {
  position: absolute;
  inset: calc(-0.211 * var(--dialog-vmin));
  z-index: 0;
  box-sizing: border-box;
  pointer-events: none;
  transform-origin: 50% 50%;
  /* Measured from the native 1264×711 frame: 851×188 outer box, raised
   * name area to (501,497)→(527,523), 1.5px translucent neutral outline,
   * near-black fill and a 6.2px additive dot grid at reference size. */
  border: 0;
  box-shadow: none;
  background-color: rgba(16, 12, 13, 0.702);
  background-image: radial-gradient(circle,
    rgba(255, 255, 255, 0.11) 0 calc(0.105 * var(--dialog-vmin)),
    transparent calc(0.134 * var(--dialog-vmin)));
  background-size: calc(0.872 * var(--dialog-vmin)) calc(0.872 * var(--dialog-vmin));
  background-position: calc(0.25 * var(--dialog-vmin)) calc(0.25 * var(--dialog-vmin));
  clip-path: polygon(0 0, calc(41.42 * var(--dialog-ui-vmin)) 0,
    calc(45.08 * var(--dialog-ui-vmin)) calc(3.657 * var(--dialog-ui-vmin)),
    100% calc(3.657 * var(--dialog-ui-vmin)), 100% 100%, 0 100%);
}
.dialog-outline {
  position: absolute;
  z-index: 4;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.dialog-bg .dialog-logo {
  position: absolute;
  z-index: 5;
  right: calc(7px * var(--reader-ui-scale, 1));
  bottom: calc(11.4px * var(--reader-ui-scale, 1));
  width: calc(85px * var(--reader-ui-scale, 1));
  height: calc(15px * var(--reader-ui-scale, 1));
  line-height: 0;
}
.dialog-bg .dialog-logo svg {
  display: block;
  width: 100%;
  height: 100%;
}
.dialog-bg .narrator-corner {
  display: block;
  position: absolute;
  z-index: 3;
  inset: 0;
  width: 100%;
  height: 100%;
  background: rgba(255, 178, 0, 0.702);
  clip-path: polygon(calc(45.08 * var(--dialog-ui-vmin)) calc(3.657 * var(--dialog-ui-vmin)),
    100% calc(3.657 * var(--dialog-ui-vmin)), 100% calc(5.345 * var(--dialog-ui-vmin)),
    calc(46.77 * var(--dialog-ui-vmin)) calc(5.345 * var(--dialog-ui-vmin)));
  box-shadow: none;
  pointer-events: none;
}
.dialog .corner {
  position: absolute;
  z-index: 1;
  right: 6px;
  bottom: 23.4px;
  width: 19px;
  height: 19px;
  padding: 0;
}
.dialog .corner .loaded-circle {
  display: block;
  width: 12px;
  height: 12px;
}
.dialog .corner .loaded-circle svg {
  display: block;
  width: 12px;
  height: 12px;
  margin: 0;
  transform: scale(1.583333);
  transform-origin: center;
}
/* Continue-reading rings are two layered SVGs spinning at different speeds;
 * the gamepad A prompt is a separate kbd glyph and never matches these. */
.dialog .corner .continue-ring {
  position: relative;
}
.dialog .corner .continue-ring__outer,
.dialog .corner .continue-ring__inner {
  position: absolute;
  inset: 0;
  display: block;
  width: 12px;
  height: 12px;
}
.dialog .corner .continue-ring__outer svg {
  animation: continue-spin 6s linear infinite;
}
.dialog .corner .continue-ring__inner svg {
  animation: continue-spin 2s linear infinite;
}
@media (max-height: 20rem) {
  .dialog {
    font-size: 0.8em;
  }
}

.dialog .text {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  font-family:
    var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);
  font-weight: 500;
  font-size: calc(
    3.646 * var(--dialog-vmin) * var(--reader-text-scale, 1) * var(--reader-text-fit, 1)
  );
  line-height: calc(
    4.371 * var(--dialog-vmin) * var(--reader-text-scale, 1) * var(--reader-text-fit, 1)
  );
  /* Keep glyphs clear of the right resize pill/logo and the frame edge. */
  margin:
    calc(4.45 * var(--dialog-ui-vmin))
    calc(3.4 * var(--dialog-vmin))
    0
    calc(4.5 * var(--dialog-vmin));
  padding-bottom: calc(1.05 * var(--dialog-vmin));
  color: #f5f6f5;
  word-wrap: break-word;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
  -ms-overflow-style: none;
  /* Unscaled 5em height: shrinking --reader-text-fit must not also shrink
     the target box, or overflow can never reliably resolve. */
  height: calc(
    18.23 * var(--dialog-vmin) * var(--reader-text-scale, 1)
    + 8.107 * var(--dialog-vmin) * var(--reader-text-scale, 1)
    - 8.107 * var(--dialog-ui-vmin) * var(--reader-text-scale, 1)
  );
  transition: height 0.2s;
}
.dialog .text::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
.dialog .text.is-typing {
  overflow-y: hidden;
}
.dialog .text.resizing {
  transition: none;
}
/* Width is device-normalized only. Vertical resizing is available from the
 * raised speaker/name tab hitbox below; no right-edge or full-width handle. */
.dialog .text p {
  margin: 0;
}

/* Native raw `<narrator>` mode: the textbox frame, name tab and continue
 * corner are absent; paragraph text flows in a centered mid-screen block. */
.dialog.narrator-mode {
  top: 50%;
  bottom: auto;
  transform: translateY(-50%);
  margin: 0 auto;
  width: min(
    calc(100% - var(--dialog-safe-left) - var(--dialog-safe-right)),
    calc(120 * var(--dialog-vmin))
  );
  min-width: 0;
  padding: 0;
  border: 0;
}
.dialog.narrator-mode .dialog-bg,
.dialog.narrator-mode .narrator-box,
.dialog.narrator-mode .corner {
  display: none;
}
.dialog.narrator-mode .text {
  /* Centered narration has no fixed box to shrink into: keep the same native
   * dialogue font metrics at full text scale instead of applying story-fit. */
  font-size: calc(3.646 * var(--dialog-vmin) * var(--reader-text-scale, 1));
  line-height: calc(4.371 * var(--dialog-vmin) * var(--reader-text-scale, 1));
  height: auto !important;
  max-height: 72vh;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  text-align: left;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
}
/* Native ShowLog: the DialogueBorder frame stretches upward to 1055/1404
 * aspect, Word alpha hides the live line, and a scroll viewport shows cloned
 * rows with a fixed-width white name column plus wrapping white body text. */
.dialog.is-history {
  aspect-ratio: 1404 / 1055;
  height: auto;
  max-height: calc(100% - 2.5 * var(--dialog-vmin));
}
.dialog.is-history .narrator-box,
.dialog.is-history .corner {
  display: none;
}
.dialog.is-history .text {
  position: absolute;
  top: 9.2%;
  right: 0.86%;
  bottom: 5.4%;
  left: 1%;
  height: auto !important;
  margin: 0;
  padding: 1.781% 0 0;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
  color: #fff;
  font-size: calc(3.416 * var(--dialog-vmin) * var(--reader-text-scale, 1));
  line-height: 1.108;
  scrollbar-width: thin;
  scrollbar-color: #fff transparent;
  transition: none;
  overflow-anchor: none;
}
.dialog.is-history .text::-webkit-scrollbar {
  display: block;
  width: calc(1.709 * var(--dialog-vmin));
}
.dialog.is-history .text::-webkit-scrollbar-track {
  background: transparent;
}
.dialog.is-history .text::-webkit-scrollbar-button {
  display: none;
}
.dialog.is-history .text::-webkit-scrollbar-thumb {
  background: #fff;
  border-radius: 0;
  border: 1px solid #000;
}
.history-lines {
  display: flex;
  flex-direction: column;
  width: 100%;
}
.history-row {
  display: flex;
  align-items: flex-start;
  width: 100%;
  min-height: calc(4.119 * var(--dialog-vmin) * var(--reader-text-scale, 1));
  margin-bottom: 1.425%;
}
.history-name {
  flex: 0 0 16.19%;
  min-width: 0;
  margin-right: 1.65%;
  color: #fff;
  font-size: calc(3.588 * var(--dialog-vmin) * var(--reader-text-scale, 1));
  line-height: 1.148;
  overflow-wrap: anywhere;
}
.history-body {
  flex: 1 1 auto;
  min-width: 0;
  color: #fff;
  overflow-wrap: anywhere;
}

.loaded-circle svg {
  display: block;
}

.narrator-box {
  position: relative;
  z-index: 1;
  height: calc(3.657 * var(--dialog-ui-vmin));
}
.narrator-box .narrator {
  display: inline-block;
  height: 100%;
  vertical-align: top;
  font-family:
    var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);
  font-size: calc(
    3.75 * var(--dialog-vmin) * var(--reader-text-scale, 1)
  );
}
.narrator-box.box-resizable {
  /* Only the raised speaker/name tab is draggable; the rest of the textbox
   * top edge stays transparent to pointer/touch input. */
  width: min(100%, calc(45.08 * var(--dialog-ui-vmin)));
  cursor: ns-resize;
  touch-action: none;
}
.narrator-box.box-resizable .narrator {
  /* Resize from the raised name tab/border, never by dragging the name text. */
  pointer-events: none;
  user-select: none;
}
.narrator-box .narrator span {
  display: inline-block;
  margin-left: calc(4.3 * var(--dialog-vmin));
  font-size: calc(1em * var(--narrator-fit, 1));
  font-weight: 400;
  line-height: 1;
  color: #f5f6f5;
  white-space: nowrap;
}
@keyframes continue-spin {
  from { transform: scale(1.583333) rotate(0deg); }
  to { transform: scale(1.583333) rotate(360deg); }
}
@keyframes loading-ring-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.prologue-black-mask {
  position: absolute;
  inset: 0;
  z-index: 3;
  background: #000;
  pointer-events: none;
}
.prologue-eye-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
}
.prologue-black-point {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
}
.prologue-black-point > div {
  position: absolute;
}
.story-background .loading-spinner {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 4em;
  height: 4em;
  z-index: 10;
  margin: 1em
}
.story-background .loading-spinner__outer,
.story-background .loading-spinner__inner {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.story-background .loading-spinner svg {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: center;
}
.story-background .loading-spinner__outer svg {
  animation: loading-ring-spin 6s linear infinite;
}
.story-background .loading-spinner__inner svg {
  animation: loading-ring-spin 2s linear infinite;
}

/* All kinds of effects. */
.night.story-background .background-image {
  background-color: #00f8;
}
.night.story-background .background-image > img {
  mix-blend-mode: multiply;
}

/* Native <回忆>/<关闭蒙版> palette (AVGBackgroundController.InvokeEffect
 * branches 0x181A34332 / 0x181A343F4). Both mask assignments are immediate.
 * - AVGPicController.FocusOrDefocus with AVGController.isRemin=true renders
 *   Image.color #C5A17A on the focused speaker and #FFE5C9 on the others
 *   (instead of the neutral #666666 / #FFFFFF). feColorMatrix applies that
 *   RGB channel multiply exactly while preserving the sprite's alpha/clip.
 * - The dialogue-box Image.color RGB is multiplied by #EA6B05 (the shipped
 *   template alpha is already 0, so RGB is the visible part).
 * - The background material swap to UI/AVGMask is identity at rest: its
 *   pixel shader ignores _Color.rgb and _Color.a=1 with the white background
 *   Image.color reproduces the texture unchanged, so no background sepia is
 *   invented here. */
.reminiscence-filter-defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  pointer-events: none;
}
.reminiscence-active .dialog-bg {
  filter: url(#remin-dialog-tint);
}
.reminiscence-active .sprite.speaker-dimmed:not(.stealth) {
  filter: none;
}
.reminiscence-active .sprite:not(.stealth) .sprite-frame img {
  filter: url(#remin-portrait-unfocused-tint);
}
.reminiscence-active .sprite:not(.speaker-dimmed):not(.stealth) .sprite-frame img {
  filter: url(#remin-portrait-focused-tint);
}

.story-background .background-image {
  transition: 0.5s opacity;
}
.blank.story-background .background-image {
  opacity: 0;
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
/* A blank scene keeps its background hidden; animating it would briefly flash
 * the background before opacity 0 wins again at animation end. The dialogue
 * box fades with the scene instead of popping in ahead of the background. */
.fade-in.story-background:not(.blank) .background-image,
.fade-in.story-background .sprites,
.fade-in.story-background .dialog {
  animation: fade-in 1s linear 0s 1;
}
/* When a recovered native mask/eye/white overlay owns a transition, do not
 * also play the transpiler-era CSS background/sprite fade. */
.native-mask-transition.story-background .background-image,
.native-mask-transition.story-background .background-image > img,
.native-mask-transition.story-background .sprites,
.native-mask-transition.story-background .dialog {
  animation: none !important;
  transition: none !important;
}
/* Narration content becomes visible only after NarratorEnter completes its
 * 0.5 s CanvasGroup fade (OnComplete -> InitDialogueContent). Do not add a
 * second stylesheet opacity fade on top of that gated content start. */
.story-background .dialog.narrator-mode {
  animation: none !important;
}
/* Plain per-effect Textbox toggle (and master via motion-disabled below):
 * narration text and its requested dim stay visible without tweening. */
.story-background.textbox-motion-disabled .dialog.narrator-mode,
.story-background.textbox-motion-disabled .narrator-background-dim {
  animation: none !important;
}
/* Master "Disable animations" switch: stop CSS fades and the spin as well. */
.story-background.motion-disabled .background-image,
.story-background.motion-disabled .sprites,
.story-background.motion-disabled .dialog,
.story-background.motion-disabled .narrator-background-dim,
.story-background.motion-disabled .dialog .corner .loaded-circle svg,
.story-background.motion-disabled .loading-spinner svg {
  animation: none !important;
  transition: none !important;
}
/* Held fast-reading keeps the textbox visible in place rather than fading it
 * or letting a script fade-in hide the text between skips. */
.story-background.skim-reading .dialog {
  visibility: visible !important;
  animation: none !important;
  transition: none !important;
}

@media (pointer: coarse) {
  /* Slightly wider side inset on touch screens (safe-area env() still wins). */
  .dialog {
    --dialog-min-inset: 12px;
  }
}
@media (max-width: 700px), (pointer: coarse) {
  /* Only phones/compact layouts use long-edge device normalization; desktop
   * aspects keep the original vmin geometry (including 16:10 and ultrawide). */
  .dialog {
    --dialog-vmin: max(4.6215px, calc(max(100vw, 100vh) * 0.005625));
  }
}

/* Forced landscape for browsers without the Screen Orientation API (iOS Safari):
 * the page is rendered at landscape dimensions and rotated when the device is
 * held in portrait. Rotating the device to landscape removes the rotation. */
@media (orientation: portrait) {
  html.force-landscape,
  html.force-landscape body {
    overflow: hidden;
    background: black;
  }
  html.force-landscape #app {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vh;
    height: 100vw;
    width: 100dvh;
    height: 100dvw;
    transform: rotate(90deg) translateY(-100%);
    transform-origin: top left;
    overflow: hidden;
  }
  /* The global #app/.story-background rule uses 100vh, which still resolves
   * against the portrait viewport inside the rotated app and makes the scene
   * taller than its landscape box. Pin the reader to the rotated box instead. */
  html.force-landscape #app > .n-config-provider {
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  html.force-landscape .story-background {
    width: 100%;
    height: 100%;
  }
}
</style>
