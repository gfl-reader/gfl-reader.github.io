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
import { commBoxSlotForIndex } from '../../story/communicationBox';
import type { BackgroundRectState } from '../../story/backgroundMoves';
import { isDimmedPortrait } from '../../story/spritePresentation';
import {
  NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH, nativeSlotX,
} from '../../story/spriteGeometry';
import {
  dialogAnimationDurationMs, dialogAnimationKeyframes,
} from '../../story/dialogTransition';

// eslint-disable-next-line import/no-unresolved
import circleSvg from '../../assets/circle.svg?raw';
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
  zoomBackgrounds?: boolean,
  zoomCgs?: boolean,
  cgVisible?: number,
  classes: string[],
  narratorHtml: string,
  /** Plain current speaker label, used to focus the matching portrait. */
  speaker?: string,
  sprites: SpriteImage[],
  options: SelectLine['select'],
  remote: Set<string>,
  textHtml: string,
  textHeight?: string,
  textWidth?: number | null,
  popCharAnimationInterval?: number,

  loading?: boolean,
  hideText?: boolean,
  resizable?: boolean,

  history?: HistoryLine[];
  /** Monotonic revision bumped whenever a new visible story line appears. */
  lineRevision?: number,
  /** Play the native DialogueBoxIn / Disappear transitions. */
  animateTextbox?: boolean,
  /** Percentage multiplier for presentation animations (100 = native). */
  animationSpeed?: number,
  /** Disable all presentation motion for reduced-motion preferences. */
  reduceMotion?: boolean,
  /** Changes when text size/line spacing/font settings change; triggers refit. */
  typographyRevision?: string,
  /** Native Spark emitter state, driven by exact script cues in StoryTeller. */
  cgScratch?: boolean,
  cgSpark?: boolean,
  cgSparkDelay?: number,
  cgSparkKey?: number,
}>();

const textBox = ref<HTMLDivElement>();
const narratorName = ref<HTMLDivElement>();
const dialogCorner = ref<HTMLDivElement>();
const dialogBg = ref<HTMLDivElement>();
const dialogFrame = ref({ width: 0, height: 0, unit: 0 });
let dialogFrameObserver: ResizeObserver | undefined;
const textAnimating = ref(false);
const textFit = ref(1);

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
  const bevelStart = unit * 41.42;
  const bevelEnd = unit * 45.08;
  const bevelY = unit * 3.657;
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
  const unit = Math.min(window.innerWidth, window.innerHeight) / 100;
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
const isStoryCg5 = computed(() => props.backgroundUrl.includes('storycg5'));
const backgroundImageStyle = computed(() => {
  if (isStoryCg5.value) {
    const speed = props.animationSpeed ?? 100;
    if (props.zoomCgs !== false && !props.reduceMotion && speed > 0) {
      // The installed corpus has no raw params for this newer mirrored script:
      // its authored presentation is a left-to-right sweep across the wide CG.
      return {
        objectFit: 'cover' as const,
        objectPosition: '0% 50%',
        transform: 'none',
        transformOrigin: '50% 50%',
        animation: `cg5-pan ${((12 * 100) / speed).toFixed(3)}s linear 1 both`,
      };
    }
    return {
      objectFit: 'contain' as const,
      objectPosition: '50% 50%',
      transform: 'none',
    };
  }
  if (props.backgroundRect) {
    return {
      objectFit: 'fill' as const,
      objectPosition: '50% 50%',
      transform: 'none',
      transformOrigin: '50% 50%',
    };
  }
  const { backgroundStyle } = props;
  if (backgroundStyle === '' || backgroundStyle === 'cover') {
    const isCg = isCgArtwork(props.backgroundUrl);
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
      url: props.backgroundUrl,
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
});
const viewportSize = ref({ width: window.innerWidth, height: window.innerHeight });
function countViewportResize() {
  viewportSize.value = { width: window.innerWidth, height: window.innerHeight };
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

/** Renders text immediately, without the pop-char animation (used on resume). */
function showTextInstant(html: string) {
  animatedText.value?.showInstant(html);
}

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'click'): void,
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
let heldDialogAnimations: Animation[] = [];
let dialogTimer: ReturnType<typeof setTimeout> | undefined;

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

function dialogMotionEnabled(): boolean {
  return props.animateTextbox !== false
    && props.reduceMotion !== true
    && (props.animationSpeed ?? 100) > 0
    && !props.history;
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
  cancelRunningDialog();
  clearHeldDialogAnimations();
  if (!dialogMotionEnabled()) {
    return;
  }
  const background = dialogBg.value;
  if (!background) {
    return;
  }
  const duration = dialogAnimationDurationMs(props.animationSpeed ?? 100);
  if (!(duration > 0)) {
    return;
  }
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
  const duration = dialogAnimationDurationMs(props.animationSpeed ?? 100);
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
  cancelAnimations(state.animations);
  state.onDone?.();
  return true;
}

watch(() => props.lineRevision, (revision, previous) => {
  if (revision !== undefined && revision !== previous) {
    playDialogReveal();
  }
}, { immediate: true });
watch(() => [props.animateTextbox, props.animationSpeed, props.reduceMotion], () => {
  if (!props.animateTextbox || props.reduceMotion || (props.animationSpeed ?? 100) <= 0) {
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

defineExpose({
  showTextInstant, playDialogHide, skipDialogTransition,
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
  if (target.closest?.('.text')) {
    return;
  }
  const { nodeName: tag } = target;
  if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA'
    || tag === 'A' || tag === 'SELECT') {
    return;
  }
  // Pressing anywhere outside the text itself must not start a selection.
  event.preventDefault();
}
function preventSelectionOutsideText(event: Event) {
  const { target } = event;
  if (target instanceof Element && target.closest('.text')) {
    return;
  }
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
function emitClick(event: MouseEvent) {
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
function computeCenter(i: number) {
  const div = backgroundSpace.value!;
  const stage = Math.min(
    div.clientWidth / NATIVE_STAGE_WIDTH,
    div.clientHeight / NATIVE_STAGE_HEIGHT,
  );
  const rawX = props.sprites[i].layoutPosition?.[0] ?? 0;
  return div.clientWidth / 2 + (nativeSlotX(i, props.sprites.length) + rawX) * stage;
}

const resizing = ref(false);
function fakeLandscape() {
  return document.documentElement.classList.contains('force-landscape')
    && window.matchMedia('(orientation: portrait)').matches;
}
let boxStartX = 0;
let boxStartY = 0;
let boxStartWidth = 0;
let boxStartHeight = 0;
let boxResizeAxis: 'width' | 'height' | null = null;
let boxResizing = false;
let boxResizeMoved = false;

/** Hold the speaking character's name and drag to resize the textbox. */
function startBoxResize(event: PointerEvent, forcedAxis?: 'width' | 'height') {
  const dialog = textBox.value?.closest('.dialog') as HTMLElement | null;
  if (!props.resizable || props.history || !dialog || !textBox.value) {
    return;
  }
  boxResizing = true;
  boxStartX = event.clientX;
  boxStartY = event.clientY;
  boxStartWidth = dialog.clientWidth;
  boxStartHeight = textBox.value.clientHeight;
  boxResizeAxis = forcedAxis ?? null;
  boxResizeMoved = false;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  event.preventDefault();
}
function startHeightResize(event: PointerEvent) {
  startBoxResize(event, 'height');
}
function moveBoxResize(event: PointerEvent) {
  if (!boxResizing) {
    return;
  }
  const rotated = fakeLandscape();
  const horizontal = rotated
    ? event.clientY - boxStartY
    : event.clientX - boxStartX;
  const vertical = rotated
    ? event.clientX - boxStartX
    : boxStartY - event.clientY;
  if (!boxResizeAxis) {
    if (Math.abs(horizontal) < 4 && Math.abs(vertical) < 4) {
      return;
    }
    boxResizeAxis = Math.abs(horizontal) > Math.abs(vertical)
      ? 'width' : 'height';
  }
  boxResizeMoved = true;
  resizing.value = true;
  if (boxResizeAxis === 'width') {
    const available = rotated ? window.innerHeight : window.innerWidth;
    const nextWidth = Math.min(
      available - 16,
      Math.max(180, boxStartWidth + horizontal * 2),
    );
    emit('update:textWidth', Math.round(nextWidth));
  } else {
    emit('update:textHeight', boxStartHeight + vertical);
  }
}
function endBoxResize(event: PointerEvent) {
  if (!boxResizing) {
    return;
  }
  const moved = boxResizeMoved;
  boxResizing = false;
  boxResizeAxis = null;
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
  return element.scrollHeight > element.clientHeight + 0.5
    || element.scrollWidth > element.clientWidth + 0.5;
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
  props.textHeight, props.textWidth, props.typographyRevision, props.history,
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
  if (document.activeElement?.tagName === 'BODY'
    && (event.key === 'Enter' || event.key === ' ')) {
    next();
  }
}
/**
 * Space always advances the story. Reader-chrome buttons can regain focus from
 * pointer clicks or when the menu drawer closes; cancel their native Space
 * activation and blur them before the advance keypress is handled.
 */
function defuseChromeSpace(event: KeyboardEvent) {
  if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  const active = document.activeElement as HTMLElement | null;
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
  if (!props.hideText || props.history) {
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
  document.addEventListener('keydown', defuseChromeSpace, true);
  document.addEventListener('keypress', handleKeyPress);
  window.addEventListener('resize', countViewportResize);
});
onUnmounted(() => {
  backgroundObserver?.disconnect();
  textFitObserver?.disconnect();
  dialogFrameObserver?.disconnect();
  window.removeEventListener('resize', measureDialogFrame);
  if (fitFrame !== undefined) {
    cancelAnimationFrame(fitFrame);
    fitFrame = undefined;
  }
  cancelRunningDialog();
  clearHeldDialogAnimations();
  backgroundImage.value?.removeEventListener('load', measureBackground);
  document.removeEventListener('keydown', defuseChromeSpace, true);
  document.removeEventListener('keypress', handleKeyPress);
  window.removeEventListener('resize', countViewportResize);
});
watch(() => props.backgroundUrl, async () => {
  backgroundNatural.value = { width: 0, height: 0 };
  await nextTick();
  measureBackground();
});
watch(() => props.history, (history) => {
  if (history) {
    nextTick(() => {
      if (textBox.value) {
        textBox.value.scrollTop = textBox.value.scrollHeight;
      }
    });
  }
});
</script>

<template>
  <div class="story-background"
    :class="[classes, { 'ui-hidden': hideText && !history, 'is-logging': !!history }]"
    @click="handleRootClick">
    <div class="button-slot" v-show="!history">
      <slot></slot>
    </div>
    <slot name="topRight"></slot>
    <div class="background-image" :style="backgroundLayerStyle">
      <img ref="backgroundImage" v-show="backgroundUrl.endsWith('/') ? '' : backgroundUrl"
        :src="backgroundUrl"
        :style="backgroundImageStyle"
      />
    </div>
    <div ref="backgroundSpace" class="story"
      @click="emitClick"
      @mousedown="setDownPosition"
      @selectstart="preventSelectionOutsideText"
    >
      <cg-dirty-effect
        :scratch="!!cgScratch"
        :spark="!!cgSpark"
        :spark-delay="cgSparkDelay ?? 0"
        :spark-key="cgSparkKey ?? 0"
        :enabled="true"
        :reduce-motion="!!reduceMotion"
        :speed="(animationSpeed ?? 100) / 100"
      />
      <transition-group name="sprite" tag="div" class="sprites" v-if="backgroundSpace">
        <sprite-image-view
          v-for="sprite, i in sprites"
          :sprite="sprite"
          :center="computeCenter(i)"
          :container="backgroundSpace!"
          :framed="remote.has(sprite.id)"
          :comm-slot="commBoxSlotForIndex(i, sprites.length)"
          :dimmed="isDimmedPortrait(sprite, sprites, speaker ?? '')"
          :key="sprite.id"
        >
        </sprite-image-view>
      </transition-group>
      <div class="options" v-show="options.length > 0 && !history">
        <button v-html="option.option.text" v-for="option in options" :key="option.option.text"
          @click="emit('choose', option.key)"
        >
        </button>
      </div>
      <div class="dialog" :class="{ 'is-history': !!history }" v-show="!hideText || history"
        :style="{
          width: textWidth ? `${textWidth}px` : undefined,
          maxWidth: textWidth ? 'none' : undefined,
        }">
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
        <div v-if="resizable && !history" class="resize-handle"
          @pointerdown="startHeightResize" @pointermove="moveBoxResize"
          @pointerup="endBoxResize" @pointercancel="endBoxResize"
          @dblclick.stop="emit('reset:textHeight')">
        </div>
        <div class="narrator-box" :class="{ 'box-resizable': resizable && !history }"
          @pointerdown="startBoxResize" @pointermove="moveBoxResize"
          @pointerup="endBoxResize" @pointercancel="endBoxResize">
          <div ref="narratorName" class="narrator"
            v-html="history ? '' : narratorHtml"
          >
          </div>
        </div>
        <div ref="textBox" class="text" :class="{ resizing, 'is-typing': textAnimating }"
          :style="{
            height: textHeight,
            '--reader-text-fit': String(textFit),
          }">
          <animated-text ref="animatedText" v-show="!history"
            :html="textHtml" :duration-ms="popCharAnimationInterval"
            v-model:animating="textAnimating">
          </animated-text>
          <div v-if="history">
            <div class="history-lines">
              <div v-for="line, i in history!" :key="i" class="history-row">
                <div class="history-name" v-html="line.narrator"></div>
                <div class="history-body" v-html="line.line"></div>
              </div>
            </div>
          </div>
        </div>
        <div ref="dialogCorner" class="corner">
          <span class="loaded-circle" v-html="circleSvg" v-show="!textAnimating" />
        </div>
      </div>
    </div>
    <div v-if="loading" class="loading-spinner" v-html="circleSvg" />
    <slot name="overlay"></slot>
    <slot name="timeline"></slot>
  </div>
</template>

<style>
@import url('https://fonts.font.im/css2?family=Noto+Sans+SC&display=swap');

.story-background .button-slot {
  position: absolute;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-content: center;
  z-index: 3;
  /* Native 1264×711 frame: 58px squares at x18/y12, 31px horizontal gap. */
  margin: 1.688vmin 0 0 2.532vmin;
  gap: 1.55vmin;
  max-width: calc(100% - 5.064vmin);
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
  width: 7.35vmin;
  height: 7.35vmin;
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
  left: 1.27vmin;
  top: 1.27vmin;
  width: 3.94vmin;
  height: 3.94vmin;
}
.story-background .button-slot button > svg.native-log-icon {
  left: 0.985vmin;
  top: 1.125vmin;
  width: 3.94vmin;
  height: 2.532vmin;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-auto-icon {
  left: 0.985vmin;
  top: 0.6vmin;
  width: 2.532vmin;
  height: 3.657vmin;
}
.story-background .button-slot button > svg.native-menu-icon {
  left: 0.985vmin;
  top: 1.125vmin;
  width: 3.375vmin;
  height: 2.532vmin;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-hide-icon {
  left: 0.985vmin;
  top: 1.125vmin;
  width: 3.657vmin;
  height: 2.672vmin;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-full-icon {
  left: 1.267vmin;
  top: 1.267vmin;
  width: 2.532vmin;
  height: 2.532vmin;
  color: #fafcfa;
}
.story-background .button-slot button > svg.native-land-icon {
  left: 1.267vmin;
  top: 0.844vmin;
  width: 3.094vmin;
  height: 3.094vmin;
  color: #fafcfa;
}
.story-background .button-slot button > span {
  position: absolute;
  right: 0.7vmin;
  bottom: 0.12vmin;
  color: #a3a5a2;
  font-family: 'Bahnschrift Light', 'Bahnschrift', 'Roboto Condensed', 'Arial Narrow', sans-serif;
  font-stretch: condensed;
  font-size: 2.95vmin;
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
.story-background > .background-image > img[src=""] {
  opacity: 0;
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
  filter: drop-shadow(1px 1px 3px #000c);
}

.story, .story * {
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
.story .dialog .text, .story .dialog .text * {
  -webkit-user-select: text;
  user-select: text;
  -webkit-touch-callout: default;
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
  z-index: 3;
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
  position: absolute;
  bottom: 0;
  box-sizing: border-box;
  min-width: min(120vmin, calc(100vw - 4vmin));
  min-height: 0;
  margin: auto;
  margin-bottom: 3.798vmin;
  width: min(120vmin, calc(100vw - 4vmin));
  max-width: none;
  left: 0;
  right: 0;
  padding: 0;
  /* Preserve the native frame's inner content inset while the visible
   * border lives in the animatable .dialog-bg layer. */
  border: 0.211vmin solid transparent;
  /* TODO: Decide what fonts to use.
   * On Firefox, using online fonts with AnimatedText seems to cause flickering text.
   */
  font-family: 'Noto Sans SC', 'Noto Sans', sans-serif;
  font-size: 4.167vmin;
  color: #f5f6f5;
}
.dialog-bg {
  position: absolute;
  inset: -0.211vmin;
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
    rgba(255, 255, 255, 0.11) 0 0.105vmin, transparent 0.134vmin);
  background-size: 0.872vmin 0.872vmin;
  background-position: 0.25vmin 0.25vmin;
  clip-path: polygon(0 0, 41.42vmin 0, 45.08vmin 3.657vmin, 100% 3.657vmin, 100% 100%, 0 100%);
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
  right: 7px;
  bottom: 11.4px;
  width: 85px;
  height: 15px;
  line-height: 0;
}
.dialog-bg .dialog-logo svg {
  display: block;
  width: 85px;
  height: 15px;
}
.dialog-bg .narrator-corner {
  display: block;
  position: absolute;
  z-index: 3;
  inset: 0;
  width: 100%;
  height: 100%;
  background: rgba(255, 178, 0, 0.702);
  clip-path: polygon(45.08vmin 3.657vmin, 100% 3.657vmin, 100% 5.345vmin, 46.77vmin 5.345vmin);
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
@media (max-height: 20rem) {
  .dialog {
    font-size: 0.8em;
  }
}

.dialog .text {
  position: relative;
  z-index: 1;
  font-family: var(--reader-font, 'Noto Sans SC', sans-serif);
  font-size: calc(3.646vmin * var(--reader-text-scale, 1) * var(--reader-text-fit, 1));
  line-height: calc(4.371vmin * var(--reader-text-scale, 1) * var(--reader-text-fit, 1));
  margin: 4.45vmin 1.4vmin 0 4.5vmin;
  color: #f5f6f5;
  word-wrap: break-word;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
  -ms-overflow-style: none;
  height: 5em;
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
/* Horizontal grab pill for vertical resizing; the whole name bar also drags. */
.dialog .resize-handle {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 14px;
  z-index: 2;
  cursor: ns-resize;
  touch-action: none;
}
.dialog .resize-handle::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 4px;
  width: 46px;
  height: 3px;
  margin-left: -23px;
  border-radius: 2px;
  background: #fff4;
}
.dialog .resize-handle:hover::after,
.dialog .resize-handle:active::after {
  background: #fff9;
}
@media (pointer: coarse) {
  .dialog .resize-handle {
    height: 30px;
  }
  .dialog .resize-handle::after {
    top: 12px;
    width: 64px;
    height: 4px;
    margin-left: -32px;
  }
}
.dialog .text p {
  margin: 0;
}
/* Native ShowLog: the DialogueBorder frame stretches upward to 1055/1404
 * aspect, Word alpha hides the live line, and a scroll viewport shows cloned
 * rows with a fixed-width white name column plus wrapping white body text. */
.dialog.is-history {
  aspect-ratio: 1404 / 1055;
  height: auto;
  max-height: calc(100vh - 2.5vmin);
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
  font-size: calc(3.416vmin * var(--reader-text-scale, 1));
  line-height: 1.108;
  scrollbar-width: thin;
  scrollbar-color: #fff transparent;
  transition: none;
}
.dialog.is-history .text::-webkit-scrollbar {
  display: block;
  width: 1.709vmin;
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
  min-height: calc(4.119vmin * var(--reader-text-scale, 1));
  margin-bottom: 1.425%;
}
.history-name {
  flex: 0 0 16.19%;
  min-width: 0;
  margin-right: 1.65%;
  color: #fff;
  font-size: calc(3.588vmin * var(--reader-text-scale, 1));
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
  height: 3.657vmin;
}
.narrator-box .narrator {
  display: inline-block;
  height: 100%;
  vertical-align: top;
}
.narrator-box.box-resizable {
  cursor: grab;
  touch-action: none;
}
.narrator-box.box-resizable:active {
  cursor: grabbing;
}
.narrator-box .narrator span {
  display: inline-block;
  margin-left: 4.3vmin;
  font-size: 1em;
  font-weight: 400;
  line-height: 1;
  color: #f5f6f5;
}
@keyframes loading-spin {
  from { transform: rotate(0); }
  50% { transform: rotate(180deg); }
  to { transform: rotate(360deg); }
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
.story-background .loading-spinner svg {
  width: 100%;
  height: 100%;
  animation: loading-spin 4s linear infinite;
}

/* All kinds of effects. */
@keyframes cg5-pan {
  from { object-position: 0% 50%; }
  to { object-position: 100% 50%; }
}
.night.story-background .background-image {
  background-color: #00f8;
}
.night.story-background .background-image > img {
  mix-blend-mode: multiply;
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
.fade-in.story-background .background-image, .fade-in.story-background .sprites {
  animation: fade-in 1s linear 0s 1;
}

@media (max-width: 700px), (pointer: coarse) {
  .dialog {
    margin-bottom: 0.65em;
  }
  .story-background .button-slot {
    margin: 0.4em 0.65em;
    row-gap: 0.35em;
  }
  .story-background .button-slot button {
    width: 38px;
    height: 38px;
  }
  .story-background .button-slot button:not(:first-child) {
    margin-left: 0.55em;
  }
  .story-background .button-slot button > svg {
    width: 23px;
    height: 23px;
    max-width: 23px;
    max-height: 23px;
  }
  .story-background .button-slot button > span {
    font-size: 9px;
    line-height: 1.1;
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
