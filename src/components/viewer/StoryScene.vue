<script setup lang="ts">
import type { SelectLine } from '@brocatel/mdc';
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import AnimatedText from './AnimatedText.vue';
import PortraitGlowFilterDefs from '../common/PortraitGlowFilterDefs.vue';
import CgEffectsLayer from './CgEffectsLayer.vue';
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
  commReplacedPortraitOwners, focusOverrideForSprites, isDimmedPortrait,
  portraitReplacedCommOwners, portraitTransitionKeys, portraitTransitionKey,
  portraitTransitionOwner, resolveSpeakerSpriteId,
} from '../../story/spritePresentation';
import {
  NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH, nativeSlotX,
} from '../../story/spriteGeometry';
import {
  dialogAnimationDurationMs, dialogAnimationKeyframes, dialogWordRevealDelayMs,
  type DialogAnimationKeyframes,
} from '../../story/dialogTransition';
import { sampleEyeOpenAtMs } from '../../story/eyeOpenEffect';
import { samplePrologueClip } from '../../story/prologueMotion';
import type { NativeClipName } from '../../story/prologueEffects';
import {
  isReminiscenceActive, REMINISCENCE_FILTER_IDS, REMINISCENCE_MATRICES,
} from '../../story/reminiscenceMask';
import { settings } from '../../story/settings';
import { gamepadStatus } from '../../story/gamepadStatus';
import {
  forceLandscapeActive, logicalViewportSize, readerViewportScale, UI_REFERENCE_VMIN,
} from '../../story/viewport';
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
  /** Story language for proportional Latin punctuation in English dialogue. */
  language?: 'en' | 'zh',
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
  /** Plain current speaker label, used as the fallback portrait matcher. */
  speaker?: string,
  /** Raw-bound `:speaker_sprite[...]` id (`Name/variant`), when baked. */
  speakerSprite?: string,
  sprites: SpriteImage[],
  /** Portrait keys still showing the previous line's state behind a native PicDelay. */
  heldPortraits?: readonly string[],
  options: SelectLine['select'],
  remote: Set<string>,
  /** Effective per-slot comm keys; absent callers fall back to `remote` ids. */
  framedKeys?: ReadonlySet<string>,
  textHtml: string,
  textHeight?: string,
  textWidth?: number | null,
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
  /** Hidden debug mode: show per-line jump buttons in the Log overlay. */
  debug?: boolean;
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

/** Held skim keeps the box open/visible while transitions are skipped. */
const skimReading = ref(false);
const textBox = ref<HTMLDivElement>();
const textMeasure = ref<HTMLDivElement>();
const resizeHandleSide = ref<HTMLDivElement>();
const narratorName = ref<HTMLDivElement>();
const dialogCorner = ref<HTMLDivElement>();
const dialogBg = ref<HTMLDivElement>();
const dialogFrameWrap = ref<HTMLDivElement>();
const dialogRoot = ref<HTMLDivElement>();
const dialogFrame = ref({ width: 0, height: 0, unit: 0 });
let dialogFrameObserver: ResizeObserver | undefined;
const textAnimating = ref(false);
/** Logical viewport (swapped under the Safari/iOS rotated landscape fallback). */
const viewportSize = ref(logicalViewportSize());
/** Shrink long speaker/narrator names to stay inside the raised name tab. */
function fitNarratorName() {
  const element = narratorName.value;
  if (!element || props.history) {
    return;
  }
  element.style.setProperty('--narrator-fit', '1');
  const span = element.querySelector('span') as HTMLElement | null;
  // offsetWidth is layout width unaffected by ancestor CSS rotation.
  const naturalWidth = Math.max(1, span?.offsetWidth || element.scrollWidth);
  const naturalHeight = Math.max(1, span?.offsetHeight || element.scrollHeight);
  const { width, height } = viewportSize.value;
  const vmin = UI_REFERENCE_VMIN * readerViewportScale(width, height)
    * (settings.textboxSize / 100);
  // Raised tab ends at the 45.08vmin bevel; text starts 4.3vmin in. vmin
  // already carries the Textbox size multiplier, so bracket proportions are
  // fixed while the whole textbox area scales uniformly.
  const availableWidth = Math.max(1, (45.08 - 4.3 - 2.8) * vmin);
  // The raised name tab plus the header gap before dialogue text can hold a
  // taller speaker name than the tab's own row height.
  const availableHeight = Math.max(1, 5.6 * vmin);
  // Keep the full name size until it would exceed the bracket; then shrink
  // only as much as needed on either axis.
  const widthFit = (availableWidth / naturalWidth) * 0.97;
  const heightFit = availableHeight / naturalHeight;
  const fit = Math.min(1, Math.max(0.34, Math.min(widthFit, heightFit)));
  element.style.setProperty('--narrator-fit', String(fit));
}
const fxBackgroundStyle = ref<Record<string, string>>({});
const fxMaskOpacity = ref(0);
/** BlackMask1 finished covering; keep the settled black backdrop behind UI. */
const fxMaskSettled = ref(false);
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
/** Safari caches backdrop-filter snapshots across black-veil/background swaps;
 * bumping a 0.001px blur nudge whenever the screen changes forces a fresh
 * sample without removing the blur or remounting the toolbar every frame. */
const backdropRefresh = ref(0);
const backdropNudge = computed(() => (backdropRefresh.value % 2 === 0 ? '0px' : '0.001px'));
let backdropPulseUntil = 0;
let backdropPulseFrame: number | undefined;
function pulseBackdropFor(ms: number) {
  if (typeof requestAnimationFrame === 'undefined') {
    backdropRefresh.value += 1;
    return;
  }
  backdropPulseUntil = Math.max(backdropPulseUntil, performance.now() + ms);
  if (backdropPulseFrame !== undefined) {
    return;
  }
  const tick = () => {
    if (performance.now() > backdropPulseUntil) {
      backdropPulseFrame = undefined;
      return;
    }
    backdropRefresh.value += 1;
    backdropPulseFrame = requestAnimationFrame(tick);
  };
  backdropPulseFrame = requestAnimationFrame(tick);
}
/** BlackPoint1 finished covering; keep panels as backdrop but below dialogue/portraits. */
const fxBlackPointSettled = ref(false);
const eyeOverlay = ref<{ url: string; opacity: number } | null>(null);
/** True from eye-open activation until the held dialogue turn is committed. */
const eyeRevealPending = ref(false);
const retainedSpeakerId = ref<string | null>(null);
const focusOverride = computed(() => focusOverrideForSprites(props.sprites));
const reminiscenceActive = computed(() => isReminiscenceActive(props.classes));
const heldPortraitKeys = computed(() => new Set(props.heldPortraits ?? []));
const basePortraitKeys = computed(() => portraitTransitionKeys(props.sprites));
const effectiveFramedKeys = computed<ReadonlySet<string>>(() => {
  if (props.framedKeys) return props.framedKeys;
  const keys = basePortraitKeys.value;
  return new Set(props.sprites.flatMap((sprite, index) => (
    sprite?.id && props.remote?.has(sprite.id) ? [keys[index]] : []
  )));
});
// A comm box and an on-stage portrait of the same character are distinct
// keyed elements so Vue's TransitionGroup runs their exit/entry fades.
const portraitKeys = computed(() => basePortraitKeys.value.map((key) => (
  effectiveFramedKeys.value.has(key) ? `${key}:comm` : key
)));
function isSpriteFramed(index: number): boolean {
  const key = basePortraitKeys.value[index];
  return key !== undefined && effectiveFramedKeys.value.has(key);
}
/**
 * Owners whose comm box leaves while the same character's ordinary portrait
 * replaces it. The new portrait is the same native controller continuing, so
 * it appears at rest while the old comm card runs its hide animation.
 */
const commHandoffOwners = ref<Set<string>>(new Set());
function isCommToStageHandoff(index: number): boolean {
  const key = basePortraitKeys.value[index];
  if (key === undefined || effectiveFramedKeys.value.has(key)) return false;
  return commHandoffOwners.value.has(portraitTransitionOwner(key));
}
const activeSpeakerId = computed(() => resolveSpeakerSpriteId(
  props.sprites,
  props.speaker ?? '',
  props.speakerSprite,
  retainedSpeakerId.value,
));
/**
 * Last rendered dim/focus state per portrait key. Native PicDelay holds an
 * existing controller's old sprite and old Image.color tint until UpdatePic
 * runs, then applies the new focus state in the same commit. New or committed
 * portraits always recompute, so the map cannot leave a portrait dimmed.
 */
const previousPortraitDim = new Map<string, boolean>();
function isPortraitDimmed(sprite: SpriteImage, index: number): boolean {
  const key = portraitKeys.value[index] ?? portraitTransitionKey(sprite, index);
  const legacyKey = portraitTransitionKey(sprite, index);
  if (heldPortraitKeys.value.has(key) || heldPortraitKeys.value.has(legacyKey)) {
    const held = previousPortraitDim.get(key) ?? previousPortraitDim.get(legacyKey);
    if (held !== undefined) {
      return held;
    }
  }
  let dimmed: boolean;
  // Native: while a comm box is active only the active speaker stays bright;
  // every other portrait dims to the 40% neutral multiply, including a framed
  // comm portrait when a live stage speaker is the one talking.
  if (props.remote?.size > 0) {
    // Speaker-less lines between dialogue keep the last lit portrait lit even
    // while a comm card is on stage.
    dimmed = isCommDimmedPortrait(sprite.id, activeSpeakerId.value, props.remote);
  } else if (focusOverride.value === 'dim') {
    dimmed = true;
  } else if (focusOverride.value === 'bright') {
    dimmed = false;
  } else {
    dimmed = isDimmedPortrait(sprite, props.sprites, props.speaker ?? '', retainedSpeakerId.value, props.speakerSprite);
  }
  previousPortraitDim.set(key, dimmed);
  return dimmed;
}
let eyeOpenRaf: number | undefined;
type FxClipRequest = { name: string; speed: number; delaySeconds?: number };
type FxChannel = 'mask' | 'camera';
interface FxRunner {
  raf?: number;
  timer?: ReturnType<typeof setTimeout>;
  queue: FxClipRequest[];
  active: FxClipRequest | null;
}
const MASK_FX_CLIP_NAMES: ReadonlySet<string> = new Set([
  'BlackMask1', 'BlackMask2', 'BlackPoint1', 'BlackPoint2',
]);
function createFxRunner(): FxRunner {
  return { queue: [], active: null };
}
/** Mask wipes and camera shake are independent native controllers/states, so
 * a shake/effect clip on a later line must not cancel a running BlackMask fade. */
const maskFxRunner = createFxRunner();
const cameraFxRunner = createFxRunner();
function fxRunner(channel: FxChannel): FxRunner {
  return channel === 'mask' ? maskFxRunner : cameraFxRunner;
}
function clearFxRunner(runner: FxRunner): void {
  // The shared runner object is intentionally cleared in place.
  /* eslint-disable no-param-reassign */
  if (runner.timer !== undefined) {
    clearTimeout(runner.timer);
    runner.timer = undefined;
  }
  if (runner.raf !== undefined) {
    cancelAnimationFrame(runner.raf);
    runner.raf = undefined;
  }
  /* eslint-enable no-param-reassign */
}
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
  fxMaskSettled.value = false;
  fxBlackPoint.value = null;
  fxBlackPointSettled.value = false;
}
function resetChannelVisuals(channel: FxChannel): void {
  if (channel === 'mask') {
    fxMaskOpacity.value = 0;
    fxMaskSettled.value = false;
    fxBlackPoint.value = null;
    fxBlackPointSettled.value = false;
  } else {
    fxBackgroundStyle.value = {};
  }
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
  () => [
    props.speaker ?? '',
    props.speakerSprite ?? '',
    props.sprites.map((sprite) => sprite.id).join('|'),
  ],
  () => {
    const activeId = resolveSpeakerSpriteId(props.sprites, props.speaker ?? '', props.speakerSprite);
    if (activeId) {
      retainedSpeakerId.value = activeId;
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
  const { width: viewportWidth, height: viewportHeight } = viewportSize.value;
  const unit = Math.max(
    viewportWidth / NATIVE_STAGE_WIDTH,
    viewportHeight / NATIVE_STAGE_HEIGHT,
  );
  const centerX = viewportWidth / 2 + x * unit;
  const centerY = viewportHeight / 2;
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
  // Native prologue/eye clips use 2048x1152 NewAVG stage units, matching
  // sprite placement and controller shake. Derived from width alone, 16:10
  // and other non-16:9 viewports over-translate the camera relative to the
  // rest of the stage.
  const { width, height } = viewportSize.value;
  const unit = Math.min(
    Math.max(1, width) / NATIVE_STAGE_WIDTH,
    Math.max(1, height) / NATIVE_STAGE_HEIGHT,
  );
  return `translate(${tx * unit}px, ${-ty * unit}px) `
    + `rotate(${deg}deg) scale(${sx}, ${sy})`;
}

function startNextFxClip(channel: FxChannel) {
  const runner = fxRunner(channel);
  clearFxRunner(runner);
  const request = runner.queue.shift();
  if (!request) {
    runner.active = null;
    return;
  }
  runner.active = request;
  const control = clipControl(request.name);
  if (!control.enabled) {
    runner.active = null;
    resetChannelVisuals(channel);
    startNextFxClip(channel);
    return;
  }
  const begin = () => {
    runner.timer = undefined;
    const started = performance.now();
    // A cover that starts while the opposite mask layer (or an earlier
    // BlackPoint cover) is still mounted must not clear it first; otherwise a
    // back-to-back cover briefly exposes the background between clips.
    const preservePointCoverOnBlackMask = channel === 'mask'
      && request.name === 'BlackMask1' && fxBlackPoint.value !== null;
    const preservePointCoverOnPoint1 = channel === 'mask'
      && request.name === 'BlackPoint1' && fxBlackPoint.value !== null;
    if (channel === 'mask') {
      if (request.name.includes('BlackPoint')) {
        // A newly entering BlackPoint clip owns the foreground wipe again.
        fxBlackPointSettled.value = false;
      } else {
        fxMaskSettled.value = false;
      }
    } else if (request.name === 'RunFast') {
      fxMaskSettled.value = false;
    }
    const step = (now: number) => {
      const clip = request.name as NativeClipName;
      const frame = samplePrologueClip(clip, now - started, request.speed, NATIVE_ANIMATION_SPEED);
      if (channel === 'mask') {
        if (request.name.includes('BlackPoint')) {
          // Paint this clip's frame first, then drop the opposite channel:
          // the previous painted cover holds until this sample overwrites it,
          // so a family switch never flashes an uncovered frame.
          if (!preservePointCoverOnPoint1) {
            fxBlackPoint.value = frame.blackPointX === null
              ? null
              : blackPointPanels(frame.blackPointX);
          }
          if (request.name === 'BlackPoint2') {
            // The reveal panels start covering the frame, so the old mask can
            // clear underneath them.
            fxMaskOpacity.value = 0;
            fxMaskSettled.value = false;
          }
        } else {
          const sampledAlpha = Math.min(1, Math.max(0, frame.blackMaskAlpha));
          // A cover clip may be queued while an earlier cover is still opaque
          // (or settled). Never let its tween restart alpha from 0 and uncover
          // the background before refilling.
          fxMaskOpacity.value = request.name === 'BlackMask1'
            ? Math.max(fxMaskOpacity.value, sampledAlpha)
            : sampledAlpha;
          if (!preservePointCoverOnBlackMask) {
            fxBlackPoint.value = null;
            fxBlackPointSettled.value = false;
          }
        }
      } else {
        const {
          scaleX, scaleY, rotationDeg, positionX, positionY,
        } = frame;
        fxBackgroundStyle.value = {
          transform: clipTransform(scaleX, scaleY, rotationDeg, positionX, positionY),
          filter: `brightness(${frame.backgroundShade})`,
        };
        // RunFast is the one camera clip that also drives the BlackMask alpha.
        if (request.name === 'RunFast') {
          fxMaskOpacity.value = Math.min(1, Math.max(0, frame.blackMaskAlpha));
        }
      }
      if (frame.done) {
        runner.raf = undefined;
        runner.active = null;
        if (channel === 'mask') {
          if (request.name === 'BlackPoint2') {
            // The reveal panels end fully offscreen left: the cover is gone,
            // never leave stale panels detectable as an unresolved mask.
            fxBlackPoint.value = null;
            fxBlackPointSettled.value = false;
          } else if (request.name === 'BlackPoint1') {
            // Cover reached: keep the panels as the black backdrop behind the
            // script's [blank] dialogue/portraits until the scripted reveal.
            // Land the settled full cover explicitly even when a preserved
            // earlier panel layer skipped this clip's visual frames.
            fxBlackPoint.value = blackPointPanels(-1920);
            fxBlackPointSettled.value = true;
          } else if (request.name === 'BlackMask1') {
            if (preservePointCoverOnBlackMask) {
              fxBlackPoint.value = null;
              fxBlackPointSettled.value = false;
            }
            fxMaskSettled.value = true;
          } else if (request.name === 'BlackMask2') {
            fxMaskSettled.value = false;
          }
        }
        if (runner.queue.length > 0) {
          startNextFxClip(channel);
        }
        return;
      }
      runner.raf = requestAnimationFrame(step);
    };
    runner.raf = requestAnimationFrame(step);
  };
  const delayMs = Math.max(0, request.delaySeconds ?? 0) * 1000;
  if (delayMs > 0) {
    runner.timer = setTimeout(begin, delayMs);
  } else {
    begin();
  }
}

let lastPlayedFxRevision = 0;
watch(() => props.fxClips, (clips) => {
  if (!clips?.length) {
    [maskFxRunner, cameraFxRunner].forEach((runner) => {
      // Shared runners are intentionally cleared in place.
      /* eslint-disable no-param-reassign */
      clearFxRunner(runner);
      runner.queue = [];
      runner.active = null;
      /* eslint-enable no-param-reassign */
    });
    resetFxVisuals();
    return;
  }
  // StoryTeller keeps an append-only cue log; play only newly added clips.
  const fresh = clips.filter(({ revision }) => revision > lastPlayedFxRevision);
  if (fresh.length === 0) {
    return;
  }
  lastPlayedFxRevision = fresh[fresh.length - 1].revision;
  const maskClips = fresh
    .filter(({ name }) => MASK_FX_CLIP_NAMES.has(name))
    .map(({ name, speed, delaySeconds }) => ({ name, speed, delaySeconds }));
  const cameraClips = fresh
    .filter(({ name }) => !MASK_FX_CLIP_NAMES.has(name))
    .map(({ name, speed, delaySeconds }) => ({ name, speed, delaySeconds }));
  if (maskClips.length > 0) {
    clearFxRunner(maskFxRunner);
    maskFxRunner.active = null;
    maskFxRunner.queue = maskClips;
    startNextFxClip('mask');
  }
  if (cameraClips.length > 0) {
    clearFxRunner(cameraFxRunner);
    cameraFxRunner.active = null;
    cameraFxRunner.queue = cameraClips;
    startNextFxClip('camera');
  }
});

/** Native BlackMask/WhiteMask share one Animator Image; a new mask state
 *  (e.g. WhiteMask1/2 or a BlackMask) replaces the whole mask clip/state. */
function cancelMaskFx(): void {
  clearFxRunner(maskFxRunner);
  maskFxRunner.queue = [];
  maskFxRunner.active = null;
  resetChannelVisuals('mask');
}

/**
 * Finish all queued/active BlackMask/BlackPoint clips at their native terminal
 * pose. Skimming uses this so a half-swept dotted cover cannot linger over the
 * next turn; passing the current clip list also covers clips queued in the same
 * tick before Vue has propagated the prop to this child.
 */
function hasActiveMaskFx(): boolean {
  return maskFxRunner.active !== null || maskFxRunner.timer !== undefined
    || maskFxRunner.queue.length > 0;
}

function flushMaskFx(clips = props.fxClips): void {
  const maskClips = (clips ?? []).filter(({ name }) => MASK_FX_CLIP_NAMES.has(name));
  if (maskClips.length > 0) {
    lastPlayedFxRevision = Math.max(
      lastPlayedFxRevision,
      maskClips[maskClips.length - 1].revision,
    );
  }
  const hadActiveMask = hasActiveMaskFx();
  const cameraRunFast = cameraFxRunner.active?.name === 'RunFast'
    || cameraFxRunner.queue.some((clip) => clip.name === 'RunFast');
  clearFxRunner(maskFxRunner);
  maskFxRunner.active = null;
  maskFxRunner.queue = [];
  if (cameraRunFast && !hadActiveMask) {
    // RunFast is still driving the shared BlackMask alpha; an older mask clip
    // in the append-only log must not overwrite its live cover state.
    return;
  }
  const last = maskClips[maskClips.length - 1];
  if (!last || !clipControl(last.name).enabled) {
    resetChannelVisuals('mask');
    return;
  }
  fxBlackPointSettled.value = false;
  fxMaskSettled.value = false;
  if (last.name === 'BlackPoint1') {
    // Settled full-stage dotted cover awaits its scripted BlackPoint2 reveal.
    fxBlackPoint.value = blackPointPanels(-1920);
    fxMaskOpacity.value = 0;
    fxBlackPointSettled.value = true;
  } else if (last.name === 'BlackPoint2') {
    fxBlackPoint.value = null;
    fxMaskOpacity.value = 0;
  } else {
    // BlackMask1/BlackMask2 share the native black mask Image.
    fxBlackPoint.value = null;
    const opaque = last.name === 'BlackMask1';
    fxMaskOpacity.value = opaque ? 1 : 0;
    fxMaskSettled.value = opaque;
  }
}

/** Counterpart reveal needed for an unresolved cover, or 'running' when a
 *  cover/reveal transition is still active; null when no cover remains. */
function unresolvedMaskCounterpart(): 'BlackPoint2' | 'BlackMask2' | 'running' | null {
  const queued = [maskFxRunner.active?.name, ...maskFxRunner.queue.map((clip) => clip.name)];
  const cameraQueued = [
    cameraFxRunner.active?.name,
    ...cameraFxRunner.queue.map((clip) => clip.name),
  ];
  const pointReveal = queued.includes('BlackPoint2');
  const maskReveal = queued.includes('BlackMask2');
  if (queued.includes('BlackPoint1')) {
    // A BlackPoint1 wipe is still playing; wait for its cover handoff.
    return 'running';
  }
  if (fxBlackPoint.value !== null) {
    return pointReveal ? 'running' : 'BlackPoint2';
  }
  if (queued.includes('BlackMask1') || cameraQueued.includes('RunFast')) {
    // BlackMask1/RunFast are still fading the shared black mask to opaque.
    return 'running';
  }
  if (maskReveal) {
    return 'running';
  }
  if (fxMaskOpacity.value > 0.001) {
    return maskReveal ? 'running' : 'BlackMask2';
  }
  return null;
}

/** True while a BlackMask/BlackPoint cover is opaque, running, or queued. */
function hasUnresolvedBlackMask(): boolean {
  return unresolvedMaskCounterpart() !== null;
}

/** Stop the active clip (only when it belongs to the disabled effect). */
function stopActiveFxClipFor(name: string): void {
  const channel: FxChannel = MASK_FX_CLIP_NAMES.has(name) ? 'mask' : 'camera';
  const runner = fxRunner(channel);
  if (!runner.active) {
    return;
  }
  clearFxRunner(runner);
  runner.queue = [];
  runner.active = null;
  resetChannelVisuals(channel);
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

/** Finish an active eye-open clip immediately without suppressing new cues. */
function skipEyeOpen(): boolean {
  if (eyeOpenRaf === undefined) {
    return false;
  }
  cancelEyeOpen();
  return true;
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
  const applySample = (elapsedMs: number) => {
    const sampled = sampleEyeOpenAtMs(elapsedMs, {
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
    return sampled.done;
  };
  // Commit the first opaque eyelid frame synchronously, in the same render
  // flush that clears the old black mask; otherwise a cleared mask can paint
  // one uncovered background frame before the first rAF sample arrives.
  if (applySample(0)) {
    eyeOverlay.value = null;
    fxBackgroundStyle.value = {};
    return;
  }
  const step = (now: number) => {
    if (applySample(now - started)) {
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
  const edge = unit * 0.211;
  const half = edge / 2;
  const bevelK = Math.SQRT2 - 1;
  const bevelEnd = Math.min(unit * 45.08, width * 0.45);
  const bevelStart = Math.min(unit * 41.42, bevelEnd - unit * 3.66);
  const bevelY = Math.min(unit * 3.657, height * 0.22);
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
  // Use the exact numeric CSS multipliers that produce --dialog-vmin.
  // getComputedStyle().borderTopWidth is snapped to whole pixels by Blink,
  // so deriving the unit from the border makes the SVG bevel diverge from
  // the CSS clip-path at non-integer stroke widths.
  const rootStyle = getComputedStyle(document.documentElement);
  const viewportScale = Number.parseFloat(
    rootStyle.getPropertyValue('--reader-viewport-scale'),
  );
  const textboxScale = Number.parseFloat(
    rootStyle.getPropertyValue('--reader-textbox-scale'),
  );
  const viewport = viewportSize.value;
  const unit = UI_REFERENCE_VMIN
    * (Number.isFinite(viewportScale) && viewportScale > 0
      ? viewportScale : readerViewportScale(viewport.width, viewport.height))
    * (Number.isFinite(textboxScale) && textboxScale > 0
      ? textboxScale : settings.textboxSize / 100);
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
const spriteMotionViews = new Map<string, PortraitMotionHandle>();
function registerSpriteMotionView(key: string | undefined, view: unknown): void {
  if (key === undefined) return;
  const handle = view as PortraitMotionHandle | null;
  if (handle) {
    spriteMotionViews.set(key, handle);
  } else {
    spriteMotionViews.delete(key);
  }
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

/** Resolve the auto-zoom cover crop for a given box and background URL. */
function coverGeometryFor(
  url: string,
  boxWidth: number,
  boxHeight: number,
  minimumVisible: number,
) {
  const isCg = isCgArtwork(url);
  const { width: imageWidth, height: imageHeight } = backgroundNatural.value;
  return resolveCoverGeometry({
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
    const geometry = coverGeometryFor(url, boxWidth, boxHeight, minimumVisible);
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
/**
 * Pan duplicate alignment relative to the 16:9 cover reference: zoom ratio
 * and focal shift from resolveCoverGeometry's auto-zoom crop. At 16:9 the
 * ratio is 1 and the shift is 0, keeping the verified 16:9 pan unchanged.
 */
const backgroundPanAlign = computed(() => {
  const style = backgroundImageStyle.value;
  if (typeof style !== 'object' || style === null || style.objectFit !== 'cover'
    || !('transform' in style)) {
    return { zoom: 1, x: 0, y: 0 };
  }
  const { width: boxWidth, height: boxHeight } = backgroundBox.value;
  const { width: imageWidth, height: imageHeight } = backgroundNatural.value;
  if (boxWidth <= 0 || boxHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return { zoom: 1, x: 0, y: 0 };
  }
  const minimumVisible = props.cgVisible ?? 80;
  const referenceWidth = Math.max(boxWidth, (boxHeight * 16) / 9);
  const referenceHeight = (referenceWidth * 9) / 16;
  const current = coverGeometryFor(props.backgroundUrl, boxWidth, boxHeight, minimumVisible);
  const reference = coverGeometryFor(
    props.backgroundUrl,
    referenceWidth,
    referenceHeight,
    minimumVisible,
  );
  return {
    zoom: reference.zoom > 0 ? current.zoom / reference.zoom : 1,
    x: (current.x - reference.x) / 100,
    y: (current.y - reference.y) / 100,
  };
});
/** Native BackGroundTemp clone uses its own incoming image/fit above the base. */
const backgroundSlowInImageStyle = computed(() => {
  const overlay = props.backgroundSlowIn;
  return overlay
    ? resolveBackgroundImageStyle(overlay.url, overlay.style)
    : {};
});
function countViewportResize() {
  viewportSize.value = logicalViewportSize();
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  measureStage();
  fitNarratorName();
  pulseBackdropFor(250);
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
  (event: 'jump-history', sourceLine: number): void,
  (event: 'choose', option: number): void,
  (event: 'animation-finished'): void,
  (event: 'unhide'): void,
  (event: 'update:textHeight', value: number): void,
  (event: 'reset:textHeight'): void,
  (event: 'update:textWidth', value: number): void,
  (event: 'reset:textWidth'): void,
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
function jumpToHistoryLine(sourceLine?: number) {
  if (sourceLine !== undefined) {
    emit('jump-history', sourceLine);
  }
}
let heldDialogAnimations: Animation[] = [];
let dialogTimer: ReturnType<typeof setTimeout> | undefined;
let suppressNextDialogReveal = false;
/** A reveal was cancelled by an advance: the next hide must collapse without
 *  painting the box at its rest pose for the 5-frame disappear hold. */
let interruptRevealForAdvance = false;
const nodeRevealPending = ref(false);
const nodeSpriteRevealPending = ref(false);
/** Inline boss cut-in: hold portraits/textbox until the curtain has lifted. */
const cutinRevealPending = ref(false);
/** Fresh mounts start with no line yet: keep the empty box hidden until its reveal. */
const dialogPreReveal = ref(true);
/** True once the DialogueBoxIn word alpha is fully visible (or no reveal runs). */
const dialogWordVisible = ref(true);
let dialogWordTimer: ReturnType<typeof setTimeout> | undefined;
let nodeRevealTimer: ReturnType<typeof setTimeout> | undefined;
let nodeSpriteRevealTimer: ReturnType<typeof setTimeout> | undefined;
/** Outgoing portraits after a line-start transition reveal must not play the
 *  normal 233.333 ms leave fade over the incoming background. */
const transitionLeaveSuppressed = ref(false);
/**
 * Keep transition leave nodes hidden across the first rendered frames too.
 * Vue's TransitionGroup leave hook can land after the suppression microtasks on
 * a delayed render; a late node would otherwise become visible as soon as the
 * patch-tick class drops. The frame guard is dropped only after two animation
 * frames of leave cleanup have run with the class still applied.
 */
const transitionLeaveFrameGuard = ref(false);
let transitionLeaveRaf: number | undefined;
/** Invalidate pending suppression callbacks when a newer transition or unmount wins. */
let transitionLeaveGeneration = 0;
const SUPPRESSED_PORTRAIT_CLASS = 'sprite-leave-guarded';
/**
 * Mark the cast that is on stage when a transition suppresses leaves. Only
 * marked nodes are hidden/detached by the guard, so an ordinary leave started
 * on a later line can never be killed by a lingering transition guard.
 */
function markSuppressedLeavingPortraits() {
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  backgroundSpace.value?.querySelectorAll('.sprites .sprite')
    .forEach((el) => {
      el.classList.add(SUPPRESSED_PORTRAIT_CLASS);
    });
}
function clearSuppressedLeavingMarks() {
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  backgroundSpace.value?.querySelectorAll(`.${SUPPRESSED_PORTRAIT_CLASS}`)
    .forEach((el) => {
      el.classList.remove(SUPPRESSED_PORTRAIT_CLASS);
    });
}
/**
 * Vue TransitionGroup leave nodes hidden by CSS can outlive the suppression
 * tick; detach marked leaving nodes after the patch so they cannot resurface at
 * full opacity. Clear the class on the next tick too, so ordinary leaves on
 * later lines keep their native fade/slide instead of being suppressed for a
 * fixed window.
 */
function dropSuppressedLeavingPortraits() {
  const selector = `.sprites .sprite.${SUPPRESSED_PORTRAIT_CLASS}.sprite-leave-active`;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  backgroundSpace.value?.querySelectorAll(selector)
    .forEach((el) => {
      el.parentNode?.removeChild(el);
    });
}
function suppressTransitionPortraitLeave() {
  transitionLeaveGeneration += 1;
  const generation = transitionLeaveGeneration;
  markSuppressedLeavingPortraits();
  transitionLeaveSuppressed.value = true;
  transitionLeaveFrameGuard.value = true;
  if (transitionLeaveRaf !== undefined) {
    window.cancelAnimationFrame(transitionLeaveRaf);
    transitionLeaveRaf = undefined;
  }
  // One tick waits for the incoming reactive patch; the second runs after the
  // render flush so every suppressed leave node is present and can be dropped.
  nextTick(() => {
    nextTick(() => {
      if (generation !== transitionLeaveGeneration) {
        return;
      }
      dropSuppressedLeavingPortraits();
      transitionLeaveSuppressed.value = false;
    });
  });
  // Vue leave hooks on a delayed render can create their DOM node after the
  // tick cleanup above. Keep the CSS guard for two rendered frames and detach
  // any marked leave node that arrived in that window before it can paint.
  let guardFrames = 2;
  const guard = () => {
    transitionLeaveRaf = undefined;
    if (generation !== transitionLeaveGeneration) {
      return;
    }
    dropSuppressedLeavingPortraits();
    if (guardFrames > 0) {
      guardFrames -= 1;
      transitionLeaveRaf = window.requestAnimationFrame(guard);
      return;
    }
    clearSuppressedLeavingMarks();
    transitionLeaveFrameGuard.value = false;
  };
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    transitionLeaveRaf = window.requestAnimationFrame(guard);
  } else {
    dropSuppressedLeavingPortraits();
    clearSuppressedLeavingMarks();
    transitionLeaveFrameGuard.value = false;
  }
}
/**
 * Detach an outgoing ordinary portrait when the same character's comm box takes
 * over the stage on this line. Vue's leave tween starts only after two frames;
 * leaving the node attached keeps the old portrait fully opaque while the comm
 * card is still at its enter-from pose. Drop only matching owners so ordinary
 * portrait swaps and unrelated comm boxes keep their normal fades.
 */
function dropLeavingPortraitsReplacedByComm(owners: readonly string[]) {
  if (owners.length === 0) return;
  const replaced = new Set(owners);
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  backgroundSpace.value
    ?.querySelectorAll('.sprites .sprite-leave-active:not(.comm-box)')
    .forEach((el) => {
      const key = el.getAttribute('data-portrait-key');
      if (key && replaced.has(portraitTransitionOwner(key))) {
        el.parentNode?.removeChild(el);
      }
    });
}
watch(portraitKeys, (current, previous) => {
  commHandoffOwners.value = new Set(
    portraitReplacedCommOwners(previous ?? [], current),
  );
}, { flush: 'sync' });
watch(portraitKeys, (current, previous) => {
  dropLeavingPortraitsReplacedByComm(
    commReplacedPortraitOwners(previous ?? [], current),
  );
}, { flush: 'post' });

function clearDialogWordTimer() {
  if (dialogWordTimer !== undefined) {
    clearTimeout(dialogWordTimer);
    dialogWordTimer = undefined;
  }
}
/** Pop-char animations run only while the dialogue word is actually visible. */
const typewriterStart = computed(() => (
  dialogWordVisible.value
  && !dialogPreReveal.value
  && !nodeRevealPending.value
  && !cutinRevealPending.value
  && !eyeRevealPending.value
  && !skimReading.value
  && !props.history
  && !props.hideText
  && !props.hideDialogue
));

function clearNodeRevealTimer() {
  if (nodeRevealTimer !== undefined) {
    clearTimeout(nodeRevealTimer);
    nodeRevealTimer = undefined;
  }
}

function clearNodeSpriteRevealTimer() {
  if (nodeSpriteRevealTimer !== undefined) {
    clearTimeout(nodeSpriteRevealTimer);
    nodeSpriteRevealTimer = undefined;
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
  clearDialogWordTimer();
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
  cutinRevealPending.value = false;
  nodeRevealPending.value = false;
  eyeRevealPending.value = false;
  suppressNextDialogReveal = false;
  interruptRevealForAdvance = false;
  dialogPreReveal.value = true;
}

/**
 * Inline boss cut-in: hide both portraits and textbox while the movie/curtain
 * is up, and hold the next line in its pre-entrance pose until the curtain
 * finishes lifting. The reaction line then reveals like a fresh story node.
 */
function prepareCutinReveal() {
  prepareDialogForVideo();
  nodeSpriteRevealPending.value = true;
  cutinRevealPending.value = true;
}

function cancelCutinReveal() {
  cutinRevealPending.value = false;
}

/** Curtain fully lifted: run the normal node-start portrait/textbox reveal. */
function revealAfterCutin() {
  if (!cutinRevealPending.value) return;
  cutinRevealPending.value = false;
  nodeRevealPending.value = false;
  nodeSpriteRevealPending.value = false;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  playDialogReveal();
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

/** Collapse/extend the whole .dialog root so the speaker name, words and
 * corner move together with the beveled frame; Safari mis-clips transformed
 * clip-path siblings when only the frame layers are animated. */
function dialogCollapseAnimations(
  keyframes: DialogAnimationKeyframes,
  duration: number,
): Animation[] {
  const boxOpacity: Keyframe[] = keyframes.box.map(({ offset, opacity }) => ({
    offset, opacity,
  }));
  return [
    ...(dialogFrameWrap.value
      ? [dialogFrameWrap.value.animate(keyframes.box, {
        duration, easing: 'linear', fill: 'forwards',
      })]
      : []),
    // The side width-extension pill sits outside the animated frame wrapper;
    // tie its alpha to the frame so a collapsed/hidden textbox never leaves a
    // floating grab pill behind.
    ...(resizeHandleSide.value
      ? [resizeHandleSide.value.animate(boxOpacity, {
        duration, easing: 'linear', fill: 'forwards',
      })]
      : []),
    ...animateDialogWord(
      [narratorName.value, textBox.value, dialogCorner.value],
      keyframes.word,
      duration,
    ),
  ];
}

/** Hide the outgoing dialogue box at once when a choice is selected so the
 * previous line cannot flash while the chosen line or node is loading. */
function collapseDialogImmediately() {
  clearNodeRevealTimer();
  cancelRunningDialog();
  clearHeldDialogAnimations();
  clearDialogWordTimer();
  interruptRevealForAdvance = false;
  dialogWordVisible.value = false;
  dialogPreReveal.value = true;
}

/** Native DialogueBoxIn (clip 2822): background grows/fades, Word fades later. */
function playDialogReveal() {
  clearNodeRevealTimer();
  cancelRunningDialog();
  clearHeldDialogAnimations();
  interruptRevealForAdvance = false;
  dialogWordVisible.value = false;
  if (cutinRevealPending.value) {
    // Inline boss cut-in still behind its curtain: keep the box hidden until
    // revealAfterCutin() fires after the curtain has fully faded out.
    nodeRevealPending.value = true;
    dialogPreReveal.value = false;
    suppressNextDialogReveal = false;
    return;
  }
  if (skimReading.value) {
    // Fast-reading keeps the dialogue box open instead of collapsing between
    // turns; new lines simply swap their text in place.
    nodeRevealPending.value = false;
    dialogPreReveal.value = false;
    suppressNextDialogReveal = false;
    dialogWordVisible.value = true;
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
    dialogWordVisible.value = true;
    return;
  }
  if (!dialogMotionEnabled()) {
    dialogPreReveal.value = false;
    dialogWordVisible.value = true;
    return;
  }
  const background = dialogBg.value;
  if (!background) {
    dialogWordVisible.value = true;
    return;
  }
  const duration = dialogAnimationDurationMs(NATIVE_ANIMATION_SPEED);
  if (!(duration > 0)) {
    dialogPreReveal.value = false;
    dialogWordVisible.value = true;
    return;
  }
  // Unhide and start the WAAPI reveal in the same tick so the first painted
  // frame is the collapsed/transparent keyframe, not the rest box.
  dialogPreReveal.value = false;
  const keyframes = dialogAnimationKeyframes('in');
  const animations = dialogCollapseAnimations(keyframes, duration);
  pulseBackdropFor(duration);
  runningDialog = { direction: 'in', animations };
  // DialogueBoxIn keeps Word at alpha 0 until 7/30 s and reaches alpha 1 at
  // 4/15 s. Only then may pop-char reveal the first character.
  const wordVisibleMs = dialogWordRevealDelayMs(NATIVE_ANIMATION_SPEED);
  if (wordVisibleMs <= 0) {
    dialogWordVisible.value = true;
  } else {
    dialogWordTimer = setTimeout(() => {
      dialogWordTimer = undefined;
      if (runningDialog?.animations === animations) {
        dialogWordVisible.value = true;
      }
    }, wordVisibleMs);
  }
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
  if (interruptRevealForAdvance) {
    // The incoming DialogueBoxIn was cancelled by this advance: drop straight
    // to the hidden pose so the box never flashes at rest before vanishing.
    collapseDialogImmediately();
    onDone();
    return true;
  }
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
  const keyframes = dialogAnimationKeyframes('out');
  const animations = dialogCollapseAnimations(keyframes, duration);
  pulseBackdropFor(duration);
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
  if (interruptRevealForAdvance) {
    collapseDialogImmediately();
    onDone();
    return true;
  }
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
 * Node-end closeout: play the native closing transition for a still-open
 * dialogue box (DialogueBoxDisappear, or NarratorExit for centered narration)
 * before the cross-node fade covers the scene. Returns false when nothing is
 * open, or when an outgoing hide is already in progress (wait for it).
 */
function playNodeClosing(onDone: () => void): boolean {
  if (props.history || props.hideText || props.hideDialogue
    || dialogPreReveal.value || heldDialogAnimations.length > 0) {
    return false;
  }
  if (runningDialog?.direction === 'out') {
    const animation = runningDialog.animations[0];
    if (animation) {
      animation.finished.then(() => onDone(), () => onDone());
      return true;
    }
    return false;
  }
  if (props.narratorMode) {
    return playNarratorExit(onDone);
  }
  return playDialogHide(onDone);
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
  clearDialogWordTimer();
  runningDialog = undefined;
  if (state.direction === 'in') {
    cancelAnimations(state.animations);
    dialogWordVisible.value = true;
    if (!skimReading.value) {
      interruptRevealForAdvance = true;
      // Let a click's synchronous playDialogHide consume the flag; clear it
      // when the same input merely re-opens for a same-speaker continuation.
      queueMicrotask(() => { interruptRevealForAdvance = false; });
    }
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
watch(() => props.nodeTransitionActive, (active) => {
  if (active) {
    cutinRevealPending.value = false;
    clearNodeSpriteRevealTimer();
    nodeSpriteRevealPending.value = true;
    return;
  }
  if (!nodeSpriteRevealPending.value) {
    return;
  }
  clearNodeSpriteRevealTimer();
  const fadeMs = masksEnabled.value ? 280 : 0;
  nodeSpriteRevealTimer = setTimeout(() => {
    nodeSpriteRevealTimer = undefined;
    nodeSpriteRevealPending.value = false;
  }, fadeMs);
});
watch(textboxEnabled, (enabled) => {
  if (!enabled) {
    // A toggle mid-hide must finish the outgoing transition and run its
    // pending line advance, not cancel the WAAPI animations and leave the
    // reader waiting for another input.
    if (runningDialog?.direction === 'out') {
      skipDialogTransition();
    } else {
      cancelRunningDialog();
    }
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
  // Native BlackMask/BlackPoint wipes keep running while dialogue advances;
  // only camera clips are skipped by the player's advance.
  if (cameraFxRunner.timer !== undefined || cameraFxRunner.raf !== undefined
    || cameraFxRunner.queue.length > 0 || Object.keys(fxBackgroundStyle.value).length > 0) {
    const finishesRunFast = cameraFxRunner.active?.name === 'RunFast'
      || cameraFxRunner.queue.some((clip) => clip.name === 'RunFast');
    clearFxRunner(cameraFxRunner);
    cameraFxRunner.active = null;
    cameraFxRunner.queue = [];
    fxBackgroundStyle.value = {};
    if (finishesRunFast) {
      // RunFast also drives the shared BlackMask to opaque; skipping its camera
      // motion must complete that cover instead of freezing a partial alpha.
      fxMaskOpacity.value = 1;
      fxMaskSettled.value = false;
    }
    skipped = true;
  }
  if (skipEyeOpen()) {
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
  let cleared = false;
  [maskFxRunner, cameraFxRunner].forEach((runner) => {
    if (runner.timer !== undefined || runner.raf !== undefined || runner.queue.length > 0) {
      // Shared runners are intentionally cleared in place.
      /* eslint-disable no-param-reassign */
      clearFxRunner(runner);
      runner.active = null;
      runner.queue = [];
      /* eslint-enable no-param-reassign */
      cleared = true;
    }
  });
  if (cleared) {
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
  // A new line held behind its DialogueBoxIn reveal shows a blank textbox
  // before the word/typewriter starts. The first advance must snap the reveal
  // to rest and finish the complete line instead of skipping the turn; only a
  // later press may emit the advance click.
  const revealWasRunning = runningDialog?.direction === 'in';
  if (skipDialogTransition()) {
    return;
  }
  if (animatedText.value?.skip()) {
    return;
  }
  if (revealWasRunning) {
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
  interruptRevealForAdvance = false;
  if (!active) {
    return;
  }
  cancelRunningDialog();
  clearHeldDialogAnimations();
  clearNodeRevealTimer();
  cutinRevealPending.value = false;
  nodeRevealPending.value = false;
  dialogPreReveal.value = false;
  dialogWordVisible.value = true;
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
  // Let a newly triggered eyelid clip start playing, then complete it on the
  // next fast advance instead of leaving it running over later lines.
  skipEyeOpen();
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
  prepareCutinReveal,
  cancelCutinReveal,
  revealAfterCutin,
  keepDialogOpenForNextLine,
  collapseDialogImmediately,
  skipDialogTransition,
  skipPresentationAnimation,
  advanceFromKey,
  advanceFast,
  setSkimReading,
  cancelControllerShake,
  cancelMaskFx,
  flushMaskFx,
  hasActiveMaskFx,
  hasUnresolvedBlackMask,
  unresolvedMaskCounterpart,
  suppressTransitionPortraitLeave,
  playNodeClosing,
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
const stageMetrics = ref(logicalViewportSize());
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
  return forceLandscapeActive();
}
let boxStartX = 0;
let boxStartY = 0;
let boxStartHeight = 0;
let boxStartWidth = 0;
let boxWidthResizing = false;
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
/** Right-edge pill: extend the textbox horizontally (width only). */
function startWidthResize(event: PointerEvent) {
  const dialog = textBox.value?.closest('.dialog') as HTMLElement | null;
  if (!props.resizable || props.history || props.narratorMode || !dialog) {
    return;
  }
  boxWidthResizing = true;
  boxStartX = event.clientX;
  boxStartY = event.clientY;
  boxStartWidth = dialog.clientWidth;
  resizing.value = false;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  event.preventDefault();
}
function moveWidthResize(event: PointerEvent) {
  if (!boxWidthResizing) {
    return;
  }
  const rotated = fakeLandscape();
  const horizontal = rotated
    ? event.clientY - boxStartY
    : event.clientX - boxStartX;
  if (Math.abs(horizontal) < 2) {
    return;
  }
  resizing.value = true;
  const available = viewportSize.value.width;
  emit('update:textWidth', Math.round(Math.min(
    available - 16,
    Math.max(180, boxStartWidth + horizontal * 2),
  )));
}
function endWidthResize(event: PointerEvent) {
  if (!boxWidthResizing) {
    return;
  }
  boxWidthResizing = false;
  resizing.value = false;
  (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  suppressAdvanceClick = true;
  setTimeout(() => { suppressAdvanceClick = false; }, 0);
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
const ABSOLUTE_MIN_TEXT_FIT = 0.05;
let fitFrame: number | undefined;
let textFitObserver: ResizeObserver | undefined;

function textOverflows(element: HTMLElement): boolean {
  return element.scrollHeight > element.clientHeight + 0.5
    || element.scrollWidth > element.clientWidth + 0.5;
}

/**
 * Shrink the rendered dialogue text just enough for the complete line to fit
 * the current textbox without scrolling. Measurement uses a hidden twin of
 * `.text` so the full line is measured even while the typewriter is still
 * revealing it; only a local `--dialog-text-fit` CSS variable changes, never
 * the user's text size setting, box height, or persisted state.
 */
function applyTextFit() {
  const dialog = dialogRoot.value;
  const measure = textMeasure.value;
  if (!dialog || !measure || props.history) {
    dialog?.style.setProperty('--dialog-text-fit', '1');
    return;
  }
  if (dialog.offsetParent === null) {
    // Hidden by v-show: refit once the textbox becomes visible again.
    return;
  }
  if (resizing.value || boxResizing) {
    // Never rewrite font size mid-drag; reschedule once the drag ends.
    return;
  }
  const setFit = (fit: number) => {
    dialog.style.setProperty('--dialog-text-fit', String(fit));
  };
  setFit(1);
  if (!textOverflows(measure)) {
    return;
  }
  let lower = MIN_TEXT_FIT;
  let upper = 1;
  setFit(lower);
  while (textOverflows(measure) && lower > ABSOLUTE_MIN_TEXT_FIT) {
    lower = Math.max(ABSOLUTE_MIN_TEXT_FIT, lower - 0.05);
    setFit(lower);
  }
  if (textOverflows(measure)) {
    return;
  }
  for (let step = 0; step < 12; step += 1) {
    const middle = (lower + upper) / 2;
    setFit(middle);
    if (textOverflows(measure)) {
      upper = middle;
    } else {
      lower = middle;
    }
  }
  // Round down so a borderline wrap never crosses onto an extra line.
  let fit = Math.floor(lower * 1000) / 1000;
  setFit(fit);
  while (fit > MIN_TEXT_FIT && textOverflows(measure)) {
    fit = Math.max(MIN_TEXT_FIT, Math.round((fit - 0.002) * 1000) / 1000);
    setFit(fit);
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

watch(() => [
  props.narratorHtml, props.lineRevision, props.typographyRevision,
  props.textWidth, props.history,
], () => {
  fitNarratorName();
}, { flush: 'post' });

watch(() => [
  props.textHtml, props.textHeight, props.textWidth,
  props.typographyRevision, props.history, props.narratorMode,
  props.hideText, props.hideDialogue, resizing.value,
], () => {
  nextTick(scheduleTextFit);
}, { flush: 'post' });
watch(textAnimating, (animating) => {
  if (!animating) {
    scheduleTextFit();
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
watch(() => [
  props.backgroundUrl,
  props.backgroundStyle,
  props.backgroundRect ? `${props.backgroundRect.left},${props.backgroundRect.top},${props.backgroundRect.width},${props.backgroundRect.height}` : '',
  props.classes.join('|'),
  props.history,
  props.hideText,
  props.narratorMode,
  props.nodeTransitionActive,
  props.cgPan,
  props.cgSpark,
  props.cgScratch,
  props.cgFrame,
  fxMaskOpacity.value,
  fxMaskSettled.value,
  fxBlackPoint.value?.map((panel) => `${panel.left}:${panel.top}:${panel.width}:${panel.height}`).join('|') ?? '',
  fxBackgroundStyle.value,
  backgroundControllerLayerStyle.value,
  controllerShakeOffset.value,
  props.sprites.map((sprite, index) => `${index}:${sprite.id}:${sprite.layoutPosition?.join(',') ?? ''}`).join('|'),
  reminiscenceActive.value,
], () => { backdropRefresh.value += 1; }, { flush: 'sync' });

onMounted(() => {
  observeBackground();
  measureStage();
  if (typeof ResizeObserver !== 'undefined' && backgroundSpace.value) {
    stageObserver = new ResizeObserver(measureStage);
    stageObserver.observe(backgroundSpace.value);
  }
  nextTick(() => {
    fitNarratorName();
    scheduleTextFit();
  });
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      fitNarratorName();
      scheduleTextFit();
    }).catch(() => undefined);
  }
  if (typeof ResizeObserver !== 'undefined' && textBox.value) {
    textFitObserver = new ResizeObserver(() => scheduleTextFit());
    textFitObserver.observe(textBox.value);
  }
  window.addEventListener('resize', scheduleTextFit);
  if ((props.lineRevision ?? 0) > 0 && !props.history) {
    playDialogReveal();
  }
  if (typeof ResizeObserver !== 'undefined' && dialogBg.value) {
    dialogFrameObserver = new ResizeObserver(() => measureDialogFrame());
    dialogFrameObserver.observe(dialogBg.value);
  }
  window.addEventListener('resize', measureDialogFrame);
  watch(() => settings.textboxSize, () => {
    nextTick(() => {
      fitNarratorName();
      measureDialogFrame();
      scheduleTextFit();
    });
  });
  measureDialogFrame();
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
  textFitObserver = undefined;
  if (fitFrame !== undefined) {
    cancelAnimationFrame(fitFrame);
    fitFrame = undefined;
  }
  window.removeEventListener('resize', scheduleTextFit);
  dialogFrameObserver?.disconnect();
  window.removeEventListener('resize', measureDialogFrame);
  if (backdropPulseFrame !== undefined) {
    cancelAnimationFrame(backdropPulseFrame);
    backdropPulseFrame = undefined;
  }
  cancelRunningDialog();
  historyHeightAnimation?.cancel();
  historyHeightAnimation = undefined;
  clearFxRunner(maskFxRunner);
  clearFxRunner(cameraFxRunner);
  if (eyeOpenRaf !== undefined) {
    cancelAnimationFrame(eyeOpenRaf);
    eyeOpenRaf = undefined;
  }
  cancelControllerShake();
  clearNodeRevealTimer();
  clearNodeSpriteRevealTimer();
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
watch(() => settings.landscapeLock, async () => {
  await nextTick();
  countViewportResize();
});
watch(() => props.history, async (history) => {
  if (history) {
    historyLoadedCount.value = HISTORY_LOAD_CHUNK;
    historyLoadingEarlier = false;
  }
  // Animate the bottom-anchored .dialog root, not .dialog-frame-wrap (its
  // inset is top+bottom, so animating its height grows downward from the top).
  const dialog = dialogRoot.value;
  // Layout height; getBoundingClientRect would swap axes under CSS rotation.
  const startHeight = dialog?.offsetHeight ?? 0;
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
  const endHeight = dialog.offsetHeight;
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
// Safari sometimes drops the CSS transitionend for leaving portraits (notably
// when a comm box replaces a dialogue portrait), leaving them painted until
// the next interaction. Nudge only stuck leaving elements after their native
// 233.333 ms fade; each element gets its own timer so rapid line changes never
// postpone cleanup and running exit animations are never cut short.
const spriteLeaveCleanupTimers = new Map<Element, ReturnType<typeof setTimeout>>();
const SPRITE_LEAVE_CLEANUP_MS = 300;
function scheduleSpriteLeaveCleanup() {
  nextTick(() => {
    if (transitionLeaveSuppressed.value) dropSuppressedLeavingPortraits();
    const leaving = backgroundSpace.value
      ?.querySelectorAll('.sprites .sprite-leave-active') ?? [];
    leaving.forEach((el) => {
      if (spriteLeaveCleanupTimers.has(el)) return;
      const timer = setTimeout(() => {
        spriteLeaveCleanupTimers.delete(el);
        if (!el.isConnected || !el.classList.contains('sprite-leave-active')) return;
        if (typeof TransitionEvent === 'undefined') return;
        el.dispatchEvent(new TransitionEvent('transitionend', {
          bubbles: true,
          propertyName: 'opacity',
        }));
      }, SPRITE_LEAVE_CLEANUP_MS);
      spriteLeaveCleanupTimers.set(el, timer);
    });
  });
}
watch(() => portraitKeys.value.join('|'), scheduleSpriteLeaveCleanup);
onUnmounted(() => {
  spriteLeaveCleanupTimers.forEach((timer) => clearTimeout(timer));
  spriteLeaveCleanupTimers.clear();
  if (transitionLeaveRaf !== undefined) {
    window.cancelAnimationFrame(transitionLeaveRaf);
    transitionLeaveRaf = undefined;
  }
  transitionLeaveFrameGuard.value = false;
  transitionLeaveGeneration += 1;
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
      'node-sprites-reveal-pending': nodeSpriteRevealPending,
      'eye-reveal-pending': eyeRevealPending,
      'native-mask-transition': suppressCompiledFade,
      'transition-leave-suppressed': transitionLeaveSuppressed,
      'transition-leave-frame-guard': transitionLeaveFrameGuard,
      'skim-reading': skimReading,
      'options-open': options.length > 0 && !history,
      'motion-disabled': reduceMotion }]"
    :style="{ '--backdrop-nudge': backdropNudge }"
    :lang="language"
    @click.capture="releaseToolbarFocus"
    @click="handleRootClick">
    <portrait-glow-filter-defs />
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
        <filter :id="REMINISCENCE_FILTER_IDS.background" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="REMINISCENCE_MATRICES.background" />
        </filter>
      </defs>
    </svg>
    <div :key="`buttons:${backgroundUrl}:${!!history}`" class="button-slot" v-show="!history">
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
      <cg-effects-layer
        :scratch="!!cgScratch"
        :frame="!!cgFrame"
        :pan="!!cgPan"
        :pan-key="cgPanKey ?? 0"
        :hold-pan="backgroundUrl.includes('storycg5')"
        :background-url="backgroundUrl"
        :background-zoom="backgroundPanAlign.zoom"
        :background-position="[backgroundPanAlign.x, backgroundPanAlign.y]"
        :spark="!!cgSpark"
        :spark-delay="cgSparkDelay ?? 0"
        :spark-key="cgSparkKey ?? 0"
        :enabled="cgFxEnabled"
        :reduce-motion="!!reduceMotion"
      />
      <!-- Native PSR orders <50 (rain/fire/snow/smoke/etc.): above the
           background canvas, below portraits, dialogue, toolbox and timeline. -->
      <slot name="ambientFx"
        :background-url="backgroundUrl"
        :background-style="backgroundImageStyle"></slot>
      <transition-group name="sprite" tag="div" class="sprites" v-if="backgroundSpace">
        <sprite-image-view
          v-for="sprite, i in sprites"
          :ref="(el) => registerSpriteMotionView(portraitKeys[i], el)"
          :sprite="sprite"
          :center="computeCenter(i)"
          :container="backgroundSpace!"
          :framed="isSpriteFramed(i)"
          :handoff-from-comm="isCommToStageHandoff(i)"
          :comm-slot="commBoxSlotForIndex(i, sprites.length)"
          :dimmed="isPortraitDimmed(sprite, i)"
          :portrait-key="portraitKeys[i]"
          :key="portraitKeys[i]"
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
        :style="{
          width: !narratorMode && !history && textWidth
            ? `max(calc(48 * var(--dialog-vmin)),
        calc(${textWidth * readerViewportScale(viewportSize.width, viewportSize.height)}px
        * var(--reader-textbox-scale, 1)))`
            : undefined,
          maxWidth: !narratorMode && !history && textWidth ? 'none' : undefined,
          minWidth: !narratorMode && !history && textWidth ? '0' : undefined,
          '--dialog-current-width': !narratorMode && textWidth
            ? `max(calc(48 * var(--dialog-vmin)),
        calc(${textWidth * readerViewportScale(viewportSize.width, viewportSize.height)}px
        * var(--reader-textbox-scale, 1)))`
            : undefined,
        }">
        <div ref="dialogFrameWrap" class="dialog-frame-wrap" aria-hidden="true">
          <div ref="dialogBg" class="dialog-bg">
            <div class="dialog-logo"><span v-html="gfSystemSvg"></span></div>
          </div>
          <div class="narrator-corner"></div>
          <svg v-if="dialogFrame.width > 0" class="dialog-outline"
            :viewBox="`0 0 ${dialogFrame.width} ${dialogFrame.height}`"
            preserveAspectRatio="none">
            <polygon :points="dialogOutlinePoints" fill="none"
              stroke="rgba(239, 239, 239, 0.36)"
              :stroke-width="dialogFrame.unit * 0.211" stroke-linejoin="miter" />
          </svg>
        </div>
        <div v-if="resizable && !history && !narratorMode" ref="resizeHandleSide"
          class="resize-handle-side"
          @pointerdown="startWidthResize" @pointermove="moveWidthResize"
          @pointerup="endWidthResize" @pointercancel="endWidthResize"
          @dblclick.stop="emit('reset:textWidth')">
        </div>
        <div class="narrator-box" :class="{ 'box-resizable': resizable && !history }"
          @pointerdown="startBoxResize" @pointermove="moveBoxResize"
          @pointerup="endBoxResize" @pointercancel="endBoxResize"
          @dblclick.stop="emit('reset:textHeight')">
          <div ref="narratorName" class="narrator"
            v-html="history ? '' : narratorHtml"
          >
          </div>
        </div>
        <div v-if="!history" ref="textMeasure" class="text text-measure"
          aria-hidden="true"
          :style="{ height: narratorMode ? undefined : textHeight }"
          v-html="textHtml">
        </div>
        <div ref="textBox" class="text" :class="{ resizing, 'is-typing': textAnimating }"
          @scroll.passive="handleHistoryScroll"
          :style="{ height: history ? undefined : textHeight }">
          <animated-text ref="animatedText" v-show="!history"
            :html="textHtml" :duration-ms="popCharAnimationInterval"
            :enabled="typewriterEnabled" :start="typewriterStart"
            :instant="skimReading"
            v-model:animating="textAnimating">
          </animated-text>
          <div v-if="history">
            <div class="history-lines">
              <div v-for="entry in visibleHistory"
                :key="entry.index" class="history-row">
                <div class="history-name" v-html="entry.line.narrator"></div>
                <div class="history-body" v-html="entry.line.line"></div>
                <button v-if="debug && entry.line.sourceLine !== undefined"
                  type="button" class="history-jump"
                  :title="`Jump to raw script line ${entry.line.sourceLine}`"
                  @click.stop="jumpToHistoryLine(entry.line.sourceLine)">
                  Go to line {{ entry.line.sourceLine }}
                </button>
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
    <div class="prologue-black-mask"
      :class="{ 'mask-cover-settled': fxMaskSettled }"
      :style="{ opacity: fxMaskOpacity }" aria-hidden="true"></div>
    <div v-if="fxBlackPoint" class="prologue-black-point"
      :class="{ 'black-point-settled': fxBlackPointSettled }" aria-hidden="true">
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
/* Reader UI/home-screen webfont is loaded globally with unicode-range CSS;
 * the exact native AVG Noto faces (PIDs 3191/3197) are self-hosted via
 * @font-face in src/assets/ui-theme.css. */

/* Logical viewport size for viewport-unit math. Under the Safari/iOS
 * forced-landscape rotation the #app box is swapped, so fx/layers must follow
 * the landscape box instead of the physical portrait vw/vh axes. */
:root {
  --viewport-width: 100dvw;
  --viewport-height: 100dvh;
  --stage-safe-top: env(safe-area-inset-top, 0px);
  --stage-safe-right: env(safe-area-inset-right, 0px);
  --stage-safe-bottom: env(safe-area-inset-bottom, 0px);
  --stage-safe-left: env(safe-area-inset-left, 0px);
}
@supports not (height: 100dvh) {
  :root {
    --viewport-width: 100vw;
    --viewport-height: 100vh;
  }
  @media (orientation: portrait) {
    html.force-landscape {
      --viewport-width: 100vh;
      --viewport-height: 100vw;
    }
  }
}
@media (orientation: portrait) {
  html.force-landscape {
    --viewport-width: 100dvh;
    --viewport-height: 100dvw;
    /* Rotated 90deg: logical top/right/bottom/left map to physical
     * right/bottom/left/top, matching native landscape safe-area placement. */
    /* Logical LEFT = physical top notch/status bar; logical RIGHT = physical
     * bottom home indicator / round corners. Keep a small corner guard so the
     * timeline stays close to the edge. */
    --stage-safe-top: min(env(safe-area-inset-right, 0px), 12px);
    --stage-safe-right: min(env(safe-area-inset-bottom, 0px), 8px);
    --stage-safe-bottom: min(env(safe-area-inset-left, 0px), 12px);
    --stage-safe-left: env(safe-area-inset-top, 0px);
  }
  /* Keep the rotated stage inside the browser's visible viewport; on iOS
   * Safari the bottom chrome covers the physical right edge and cannot be
   * reliably painted over in fake landscape. */
}

.story-background .button-slot {
  /* Native 1264x711 toolbar metrics scaled by the UI size setting. */
  --toolbar-scale: var(
    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))
  );
  --toolbar-button: calc(78px * var(--toolbar-scale));
  --toolbar-icon: calc(39px * var(--toolbar-scale));
  --toolbar-icon-inset: calc(10.5px * var(--toolbar-scale));
  --toolbar-icon-top: calc(12px * var(--toolbar-scale));
  --toolbar-label-size: calc(26px * var(--toolbar-scale));
  position: absolute;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-content: center;
  /* Native NEWAVG child Canvas is ScreenSpaceOverlay sortingOrder 100,
   * above the root AVG Canvas60 (dialogue, black/colour masks, frame). */
  z-index: 10;
  /* Native 1264×711 frame: 87px squares at x18/y12, 46.5px horizontal gap. */
  margin: calc(calc(18px * var(--toolbar-scale)) + var(--stage-safe-top, 0px)) 0 0
    calc(calc(27px * var(--toolbar-scale)) + var(--stage-safe-left, 0px));
  gap: calc(16.5px * var(--toolbar-scale));
  max-width: calc(100% - calc(54px * var(--toolbar-scale)));
}
/* Transient Hide control: leave only the background artwork and portraits. */
.story-background.ui-hidden .button-slot,
.story-background.ui-hidden .dialog,
.story-background.ui-hidden .options,
.story-background.ui-hidden .timeline-widget:not(.video-skip-mode),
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
.story-background.eye-reveal-pending .options,
.story-background.eye-reveal-pending .sprites {
  visibility: hidden;
}
/* Entering/incoming sprites do not tween behind the veil, but outgoing
 * sprites keep their closing leave animations so they collapse while the
 * node fade plays. */
.story-background.is-node-switching .sprites .sprite:not(.sprite-leave-active),
.story-background.is-node-switching .sprites .sprite:not(.sprite-leave-active) * {
  animation: none !important;
  transition: none !important;
}
.story-background.node-swap-reveal-pending .sprites .sprite-leave-active {
  display: none !important;
}
/* Native line-start reveal in progress (BlackPoint2 / eye / narrator lead):
 * the previous turn's portraits and textbox are already gone when the new
 * background appears; never let them linger over the incoming reveal. */
.story-background.transition-content-pending .sprites,
.story-background.transition-content-pending .dialog {
  visibility: hidden !important;
}
/* A branch choice owns the stage while its menu is open. Hide every scene
 * layer behind the options so portraits/background that already faded out
 * during the node closeout cannot become visible again behind the choice. */
.story-background.options-open {
  background: black;
}
.story-background.options-open .background-image,
.story-background.options-open .narrator-background-dim,
.story-background.options-open .sprites,
.story-background.options-open .prologue-black-mask,
.story-background.options-open .prologue-black-point,
.story-background.options-open .prologue-eye-overlay,
.story-background.options-open .story > :not(.options) {
  visibility: hidden !important;
  opacity: 0 !important;
}
/* An active scene reveal/gate replaces the scene as a unit; outgoing ordinary
 * portraits must not fade/slide over the incoming background while it plays. */
.story-background.transition-leave-suppressed
  .sprites .sprite-leave-active.sprite-leave-guarded:not(.comm-box) {
  display: none !important;
}
/* A scene-level transition also drops a leaving comm box immediately; its
 * standalone comm-hide lifecycle applies only to ordinary between-line leaves. */
.story-background.transition-leave-suppressed
  .sprites .sprite.comm-box.sprite-leave-active.sprite-leave-guarded {
  display: none !important;
}
/* First-frames guard for marked leave nodes that Vue creates after the tick
 * cleanup (delayed patch/TransitionGroup leave hook). */
.story-background.transition-leave-frame-guard
  .sprites .sprite-leave-active.sprite-leave-guarded:not(.comm-box),
.story-background.transition-leave-frame-guard
  .sprites .sprite.comm-box.sprite-leave-active.sprite-leave-guarded {
  display: none !important;
}
/* Native log playback hides the other playback controls while LOG is open. */
.story-background.is-logging .button-slot button:not(:nth-child(2)),
.story-background.is-logging .timeline-widget {
  display: none;
}
.story-background .button-slot button {
  color: #cbcecc;
  background: rgba(30, 33, 35, 0.24);
  border: 1.5px solid #c0c4c2;
  border-radius: 0;
  box-sizing: border-box;
  width: var(--toolbar-button);
  height: var(--toolbar-button);
  padding: 0;
  position: relative;
  isolation: isolate;
  backdrop-filter: blur(calc(3px + var(--backdrop-nudge, 0px))) saturate(0.88);
  -webkit-backdrop-filter: blur(calc(3px + var(--backdrop-nudge, 0px))) saturate(0.88);
  box-shadow: 0 0 9px rgba(0, 0, 0, 0.55), 0 0 4.5px rgba(0, 0, 0, 0.55);
  filter: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.story-background .button-slot button.toggled {
  color: #fdb300;
  border-color: #e8b548;
  background: rgba(48, 38, 14, 0.26);
  box-shadow: 0 0 9px rgba(0, 0, 0, 0.55), 0 0 4.5px rgba(0, 0, 0, 0.55);
}
.story-background .button-slot button:not(:first-child) {
  margin-left: 0;
}
.story-background .button-slot button:hover {
  border-color: #fff;
  background: rgba(48, 52, 54, 0.32);
  box-shadow: 0 0 9px rgba(0, 0, 0, 0.55), 0 0 4.5px rgba(0, 0, 0, 0.55);
}
.story-background .button-slot button:active {
  background-color: rgba(18, 20, 22, 0.4);
  box-shadow: 0 0 9px rgba(0, 0, 0, 0.55), 0 0 4.5px rgba(0, 0, 0, 0.55);
}
.story-background .button-slot button > svg {
  position: absolute;
  left: var(--toolbar-icon-inset);
  top: var(--toolbar-icon-top);
  width: var(--toolbar-icon);
  height: var(--toolbar-icon);
  filter: drop-shadow(0 0 2.25px rgba(0, 0, 0, 0.75)) drop-shadow(0 0 4.5px rgba(0, 0, 0, 0.45));
}
.story-background .button-slot button > svg.native-log-icon {
  left: var(--toolbar-icon-inset);
  top: calc(var(--toolbar-icon-top) + calc(3px * var(--toolbar-scale)));
  width: calc(39px * var(--toolbar-scale));
  height: calc(25.5px * var(--toolbar-scale));
  color: #cbcecc;
}
.story-background .button-slot button > svg.native-auto-icon {
  left: var(--toolbar-icon-inset);
  top: var(--toolbar-icon-top);
  width: calc(22.5px * var(--toolbar-scale));
  height: calc(31.5px * var(--toolbar-scale));
}
.story-background .button-slot button > svg.native-menu-icon {
  left: var(--toolbar-icon-inset);
  top: calc(var(--toolbar-icon-top) + calc(3px * var(--toolbar-scale)));
  width: calc(34.5px * var(--toolbar-scale));
  height: calc(25.5px * var(--toolbar-scale));
  color: #cbcecc;
}
.story-background .button-slot button > svg.native-hide-icon {
  left: calc(var(--toolbar-icon-inset) - calc(3px * var(--toolbar-scale)));
  top: var(--toolbar-icon-top);
  width: calc(39px * var(--toolbar-scale));
  height: calc(28.5px * var(--toolbar-scale));
  color: #cbcecc;
}
.story-background .button-slot button > svg.native-full-icon {
  left: var(--toolbar-icon-inset);
  top: calc(var(--toolbar-icon-top) + calc(1.5px * var(--toolbar-scale)));
  width: calc(28.5px * var(--toolbar-scale));
  height: calc(28.5px * var(--toolbar-scale));
  color: #cbcecc;
}
.story-background .button-slot button > svg.native-land-icon {
  left: var(--toolbar-icon-inset);
  top: var(--toolbar-icon-top);
  width: calc(31.5px * var(--toolbar-scale));
  height: calc(31.5px * var(--toolbar-scale));
  color: #cbcecc;
}
.story-background .button-slot button > span {
  position: absolute;
  right: calc(6px * var(--toolbar-scale));
  bottom: 0;
  color: #cdd0ce;
  font-family: 'Barlow', sans-serif;
  font-size: var(--toolbar-label-size);
  font-weight: 300;
  font-stretch: condensed;
  line-height: 1;
  letter-spacing: 0;
  text-transform: uppercase;
  text-shadow: 0 0 3px rgba(0, 0, 0, 0.8), 0 0 6px rgba(0, 0, 0, 0.45);
  /* Self-hosted Barlow Condensed Light (75%, size-adjust 101%) is used on
   * every platform so PC and mobile share the same narrow toolbox labels. */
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
/* Rotated 90deg: logical left is the physical top notch/status bar. Start
 * the background after that guard and stop at the browser's visible edge. */
html.force-landscape .story-background .background-image {
  left: var(--stage-safe-left, 0px);
  width: calc(100% - var(--stage-safe-left, 0px));
}
/* Desktop uses the same Barlow label proportions as compact layouts, with a
 * tighter right inset matching the native toolbox frame. */
@media (min-width: 701px) and (min-height: 541px) {
  .story-background .button-slot {
    --toolbar-label-size: calc(30px * var(--toolbar-scale));
  }
  .story-background .button-slot button > span {
    right: calc(4.5px * var(--toolbar-scale));
    bottom: calc(1.5px * var(--toolbar-scale));
  }
}
/* Compact phone scale: taller labels with a small bottom lift so they do not
 * sit on the lower button border under forced landscape rotation. */
@media (max-width: 700px), (max-height: 540px) {
  .story-background .button-slot {
    --toolbar-label-size: calc(30px * var(--toolbar-scale));
  }
  .story-background .button-slot button > span {
    bottom: calc(3px * var(--toolbar-scale));
  }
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

/* The native Noto CJK faces give curly quotes (U+2018-U+201D) fullwidth 1em
 * advances, which look like a blank space after English apostrophes. The
 * shipped pwid feature maps them to proportional Latin quote glyphs; apply it
 * only to English story text so Chinese fullwidth punctuation stays intact. */
.story-background[lang="en"] {
  font-feature-settings: "pwid" 1;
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
  /* One 1920x1080 reference unit from StoryTeller: 10.8px (1vmin) at the
   * reference frame, scaled identically at every aspect ratio and rotation. */
  --dialog-vmin: calc(10.8px * var(--reader-viewport-scale, 1)
    * var(--reader-textbox-scale, 1));
  /* Speaker-tab chrome unit: the raised name tab, its text box and the
   * orange accent shrink together with the UI size setting. */
  --dialog-ui-vmin: var(--dialog-vmin);
  /* Cap the raised tab bevel so short/narrow dragged boxes never show the
   * bevel edge cutting horizontally through the middle of the textbox. */
  --dialog-bevel-y: min(calc(3.657 * var(--dialog-ui-vmin)), 22%);
  --dialog-bevel-end: min(calc(45.08 * var(--dialog-ui-vmin)), 45%);
  --dialog-band-h: calc(1.688 * var(--dialog-ui-vmin));
  --dialog-band-y2: calc(var(--dialog-bevel-y) + var(--dialog-band-h));
  /* Purely proportional screen edges keep the box at the same relative
   * position on desktop and phones (fixed px clamps made mobile look larger). */
  --dialog-safe-left: max(calc(2 * var(--dialog-vmin)), var(--stage-safe-left, 0px));
  --dialog-safe-right: max(calc(2 * var(--dialog-vmin)), var(--stage-safe-right, 0px));
  --dialog-layout-width: min(
    calc(100% - var(--dialog-safe-left) - var(--dialog-safe-right)),
    calc(120 * var(--dialog-vmin)),
    90%
  );
  --dialog-current-width: var(--dialog-layout-width);
  position: absolute;
  z-index: 4;
  bottom: 0;
  box-sizing: border-box;
  min-width: var(--dialog-layout-width);
  min-height: 0;
  margin: auto;
  margin-bottom: max(
    calc(2.6 * var(--dialog-vmin)),
    var(--stage-safe-bottom, 0px)
  );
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
    'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif;
  font-size: calc(4.167 * var(--dialog-vmin));
  color: #f5f6f5;
}
/* Single transform target for the whole beveled frame: keeps clipped
 * siblings in one compositing subtree on Safari without squashing words. */
.dialog-frame-wrap {
  position: absolute;
  inset: calc(-0.211 * var(--dialog-vmin));
  z-index: 0;
  pointer-events: none;
  transform-origin: 50% 50%;
}
.dialog-bg {
  position: absolute;
  inset: 0;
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
  /* SVG dot tile instead of a CSS radial-gradient: Safari leaves a single
   * seam line from a tiny gradient tile inside the rotated fake-landscape
   * textbox. Circle r/100 matches the prior 0.105-0.134 vmin dot radius. */
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='12.5' fill='%23fff' fill-opacity='0.11'/%3E%3C/svg%3E");
  background-repeat: repeat;
  background-size: calc(0.872 * var(--dialog-vmin)) calc(0.872 * var(--dialog-vmin));
  background-position: calc(0.25 * var(--dialog-vmin)) calc(0.25 * var(--dialog-vmin));
  /* L-shaped fill: keeps the name tab and lower box, leaves the orange band
   * strip free so its translucency reveals the stage without dots or seams. */
  clip-path: polygon(0 0,
    min(calc(41.42 * var(--dialog-ui-vmin)),
      calc(var(--dialog-bevel-end) - 3.66 * var(--dialog-ui-vmin))) 0,
    var(--dialog-bevel-end) var(--dialog-bevel-y),
    calc(var(--dialog-bevel-end) + calc(1.69 * var(--dialog-ui-vmin)))
      var(--dialog-band-y2),
    100% var(--dialog-band-y2), 100% 100%, 0 100%);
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
  --gfs-scale: var(--reader-textbox-unit-scale, var(--reader-textbox-scale, 1));
  right: calc(10.5px * var(--gfs-scale));
  bottom: calc(17.1px * var(--gfs-scale));
  width: calc(127.5px * var(--gfs-scale));
  height: calc(22.5px * var(--gfs-scale));
  line-height: 0;
}
.dialog-bg .dialog-logo svg {
  display: block;
  width: 100%;
  height: 100%;
}
.dialog .narrator-corner {
  display: block;
  position: absolute;
  z-index: 0;
  inset: 0;
  background: rgba(255, 178, 0, 0.702);
  clip-path: polygon(var(--dialog-bevel-end) var(--dialog-bevel-y),
    100% var(--dialog-bevel-y),
    100% var(--dialog-band-y2),
    calc(var(--dialog-bevel-end) + calc(1.69 * var(--dialog-ui-vmin)))
      var(--dialog-band-y2));
  box-shadow: none;
  pointer-events: none;
}
.dialog .corner {
  position: absolute;
  z-index: 1;
  /* Keep the continue circle and gamepad A badge anchored to the same
   * bottom-right corner of the G.F.System-marked frame at every UI size. */
  --corner-scale: var(--reader-textbox-unit-scale, var(--reader-textbox-scale, 1));
  right: calc(9px * var(--corner-scale));
  bottom: calc(35.1px * var(--corner-scale));
  width: calc(28.5px * var(--corner-scale));
  height: calc(28.5px * var(--corner-scale));
  padding: 0;
}
.dialog .corner .loaded-circle {
  display: block;
  width: calc(18px * var(--corner-scale));
  height: calc(18px * var(--corner-scale));
}
.dialog .corner .loaded-circle svg {
  display: block;
  width: calc(18px * var(--corner-scale));
  height: calc(18px * var(--corner-scale));
  margin: 0;
  transform: scale(1.583333);
  transform-box: fill-box;
  transform-origin: 50% 50%;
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
  width: calc(18px * var(--corner-scale));
  height: calc(18px * var(--corner-scale));
}
.dialog .corner .continue-ring__outer svg,
.dialog .corner .continue-ring__inner svg {
  display: block;
  width: 100%;
  height: 100%;
  transform-box: fill-box;
  transform-origin: 50% 50%;
}
.dialog .corner .continue-ring__outer svg {
  animation: continue-spin 6s linear infinite;
}
.dialog .corner .continue-ring__inner svg {
  animation: continue-spin 2s linear infinite;
}

.dialog .text {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  font-family:
    var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);
  font-weight: 500;
  font-size: calc(
    3.646 * var(--dialog-vmin) * var(--reader-text-scale, 1)
    * var(--dialog-text-fit, 1)
  );
  line-height: calc(
    4.371 * var(--dialog-vmin) * var(--reader-text-scale, 1)
    * var(--dialog-text-fit, 1)
  );
  /* Keep glyphs clear of the right resize pill/logo and the frame edge. */
  margin:
    calc(4.45 * var(--dialog-ui-vmin))
    calc(3.4 * var(--dialog-vmin))
    0
    calc(4.5 * var(--dialog-vmin));
  /* Mirror the top inset at the bottom so text stays above the G.F.System
   * mark and long lines scale via --dialog-text-fit into the available area. */
  padding-bottom: calc(4.45 * var(--dialog-ui-vmin));
  color: #f5f6f5;
  word-wrap: break-word;
  /* Long lines auto-size via --dialog-text-fit instead of scrolling. */
  overflow: hidden;
  height: calc(
    19.3 * var(--dialog-vmin) * var(--reader-text-scale, 1)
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
/* Hidden full-line twin used to measure the per-instance text fit while the
 * typewriter is still revealing characters. Shares `.text` metrics but not
 * its scrolling/positioning, and never receives pointer events. */
.dialog .text-measure {
  position: absolute;
  left: calc(4.5 * var(--dialog-vmin));
  right: calc(3.4 * var(--dialog-vmin));
  top: calc(4.45 * var(--dialog-ui-vmin));
  /* Absolute offsets already carry the .text margins; zero them out so the
   * hidden twin's content box matches .text exactly for overflow measurement. */
  margin: 0;
  z-index: -1;
  visibility: hidden;
  pointer-events: none;
  overflow: hidden;
}
.dialog .text.is-typing {
  overflow-y: hidden;
}
.dialog .text.resizing {
  transition: none;
}
/* Vertical grab pill on the right edge: horizontal width extension only.
 * No top pill. Vertical extension is exclusively from the raised name tab. */
.dialog .resize-handle-side {
  position: absolute;
  right: 0;
  /* Center on the main textbox body below the raised name tab, not the
     outer box or the lower text-content rows alone. */
  top: calc(3.657 * var(--dialog-ui-vmin));
  bottom: 0;
  width: 14px;
  z-index: 2;
  cursor: ew-resize;
  touch-action: none;
}
.dialog .resize-handle-side::after {
  content: "";
  position: absolute;
  right: 4px;
  top: 50%;
  width: 2px;
  height: 36px;
  margin-top: -18px;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.16);
  transition: background 0.16s ease;
}
.dialog .resize-handle-side:hover::after,
.dialog .resize-handle-side:active::after {
  background: rgba(255, 255, 255, 0.46);
}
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
.dialog.narrator-mode .dialog-frame-wrap,
.dialog.narrator-mode .narrator-box,
.dialog.narrator-mode .corner {
  display: none;
}
.dialog.narrator-mode .text-measure {
  left: 0;
  right: 0;
  top: 0;
  max-height: calc(var(--viewport-height, 100vh) * 0.72);
}
.dialog.narrator-mode .text {
  /* Centered narration has no fixed box to shrink into: keep the same native
   * dialogue font metrics at full text scale instead of applying story-fit. */
  font-size: calc(3.646 * var(--dialog-vmin) * var(--reader-text-scale, 1)
    * var(--dialog-text-fit, 1));
  line-height: calc(4.371 * var(--dialog-vmin) * var(--reader-text-scale, 1)
    * var(--dialog-text-fit, 1));
  height: auto !important;
  max-height: calc(var(--viewport-height, 100vh) * 0.72);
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
  /* Shrink width and height together when short landscape viewports clamp
   * the height, so the native 1404/1055 frame ratio stays intact. */
  --history-height-limit: calc(
    var(--viewport-height, 100dvh)
      - max(clamp(10px, calc(3.798 * var(--dialog-vmin)), 27px),
        var(--stage-safe-bottom, 0px))
      - calc(2 * var(--dialog-vmin))
  );
  /* Width follows the current textbox (including manual horizontal drag);
   * only the height is capped so the frame never exceeds its vertical limit. */
  --history-width: var(--dialog-current-width);
  width: var(--history-width);
  min-width: var(--history-width);
  aspect-ratio: 1404 / 1055;
  height: auto;
  max-height: var(--history-height-limit);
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
.history-jump {
  flex: 0 0 auto;
  align-self: flex-start;
  margin-left: 1%;
  padding: 0.1em 0.55em;
  border: 1px solid #f0b53b;
  background: rgba(51, 39, 12, 0.88);
  color: #fdb300;
  font: inherit;
  font-size: calc(2.4 * var(--dialog-vmin) * var(--reader-text-scale, 1));
  line-height: 1.25;
  cursor: pointer;
}
.history-jump:hover {
  background: rgba(66, 50, 15, 0.95);
}

.loaded-circle svg {
  display: block;
}

.narrator-box {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  /* Tall enough to contain the larger speaker name with no transform/clip;
   * negative margin keeps the overall textbox height and text position. */
  height: calc(6.2 * var(--dialog-ui-vmin));
  margin-bottom: calc(-2.543 * var(--dialog-ui-vmin));
}
.narrator-box .narrator {
  display: flex;
  align-items: flex-start;
  height: 100%;
  vertical-align: middle;
  font-family:
    var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);
  font-size: calc(
    4.4 * var(--dialog-vmin) * var(--reader-text-scale, 1)
  );
}
.narrator-box.box-resizable {
  /* Only the raised speaker/name tab is draggable; the rest of the textbox
   * top edge stays transparent to pointer/touch input. */
  width: min(100%, var(--dialog-bevel-end));
  cursor: ns-resize;
  touch-action: none;
}
.narrator-box.box-resizable::before {
  /* Widen the touch hit strip around the thin name tab so a finger staying
   * near the tab does not lose the drag on mobile Safari. */
  content: "";
  position: absolute;
  inset: -10px 0;
}
.narrator-box.box-resizable .narrator {
  /* Resize from the raised name tab/border, never by dragging the name text. */
  pointer-events: none;
  user-select: none;
}
.narrator-box .narrator span {
  display: inline-block;
  margin-left: calc(4.3 * var(--dialog-vmin));
  margin-top: calc(1.2 * var(--dialog-ui-vmin));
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
/* Settled covers stay above the background but behind dialogue/portraits.
 * Native scripts keep [blank] dialogue between BlackPoint1 and BlackPoint2
 * (and between BlackMask/white pairs); the full-screen cover must not hide
 * that dialogue or the portraits for the whole interval. */
.story-background.mask-cover-behind-content .prologue-black-mask.mask-cover-settled,
.story-background.mask-cover-behind-content .prologue-black-point.black-point-settled {
  z-index: 1;
}
.story-background .loading-spinner {
  --spinner-scale: var(
    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))
  );
  position: absolute;
  right: 0;
  bottom: 0;
  width: calc(96px * var(--spinner-scale));
  height: calc(96px * var(--spinner-scale));
  z-index: 10;
  margin: calc(24px * var(--spinner-scale));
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
  /* Safari resolves transform-origin against the SVG user space unless
   * transform-box is set, which otherwise makes the rings orbit. */
  transform-box: fill-box;
  transform-origin: 50% 50%;
}
.story-background .loading-spinner__outer svg {
  animation: loading-ring-spin 6s linear infinite;
}
.story-background .loading-spinner__inner svg {
  animation: loading-ring-spin 2s linear infinite;
}

/* All kinds of effects. */
.night.story-background .background-image {
  /* Native AVGNight material (PID 17) multiplies the background by its
   * serialized _Color = (0.345098, 0.627451, 1.0) = #58a0ff. */
  background-color: #58a0ff;
  isolation: isolate;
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
 * - The background Image also receives the warm AVGMask multiply (#DB9169,
 *   recovered _Color.rgb) so the flashback filter covers the whole stage.
 * - Reader-visible focus mapping: idle portraits use the darker focused
 *   palette (#C5A17A), while the active speaker uses the lighter unfocused
 *   palette (#FFE5C9). */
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
.reminiscence-active .background-image > img {
  filter: url(#remin-background-tint);
}
.reminiscence-active .sprite.speaker-dimmed:not(.stealth) {
  filter: none;
}
.reminiscence-active .sprite:not(.stealth) .sprite-frame img {
  filter: url(#portrait-glow-cleanup) url(#remin-portrait-focused-tint);
}
.reminiscence-active .sprite:not(.speaker-dimmed):not(.stealth) .sprite-frame img {
  filter: url(#portrait-glow-cleanup) url(#remin-portrait-unfocused-tint);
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
/* Exception: an active native transition gate or node swap still owns the
 * stage; force-hiding the box here keeps a stale/empty textbox from flashing
 * over the wipe while the player holds fast-advance. */
.story-background.skim-reading.transition-content-pending .dialog,
.story-background.skim-reading.dialog-awaiting-reveal .dialog,
.story-background.skim-reading.dialog-pre-reveal .dialog,
.story-background.skim-reading.eye-reveal-pending .dialog {
  visibility: hidden !important;
}

/* One universal 1920x1080 reference unit drives the textbox at every aspect
 * ratio, viewport size and orientation; safe-area env() still wins for insets. */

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
