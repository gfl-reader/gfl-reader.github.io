<script setup lang="ts">
import type { SelectLine } from '@brocatel/mdc';
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import AnimatedText from './AnimatedText.vue';
import SpriteImageView from '../media/SpriteImage.vue';
import type { HistoryLine, SpriteImage } from '../../story/interpreter';
import { isCgArtwork, resolveCoverGeometry } from '../../story/coverGeometry';
import { isDimmedPortrait } from '../../story/spritePresentation';
import {
  NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH, nativeSlotX,
} from '../../story/spriteGeometry';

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
}>();
const textBox = ref<HTMLDivElement>();
const textAnimating = ref(false);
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
const backgroundImageStyle = computed(() => {
  const { backgroundStyle } = props;
  if (backgroundStyle === '' || backgroundStyle === 'cover') {
    const isCg = isCgArtwork(props.backgroundUrl);
    const zoomEnabled = isCg ? props.zoomCgs !== false : props.zoomBackgrounds !== false;
    if (!zoomEnabled) {
      // Disabled still fills the viewport like the original reader; only the
      // extra auto-zoom/crop pass is skipped.
      return { objectFit: 'cover' as const };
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

/** Renders text immediately, without the pop-char animation (used on resume). */
function showTextInstant(html: string) {
  animatedText.value?.showInstant(html);
}
defineExpose({ showTextInstant });

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'click'): void,
  (event: 'choose', option: number): void,
  (event: 'animation-finished'): void,
  (event: 'update:textHeight', value: number): void,
  (event: 'reset:textHeight'): void,
  (event: 'update:textWidth', value: number): void,
  (event: 'reset:textWidth'): void,
}>();
watch(() => textAnimating.value, (animating) => {
  if (!animating) {
    emit('animation-finished');
  }
});
let clickX = 0;
let clickY = 0;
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
function next() {
  if (animatedText.value?.skip()) {
    return;
  }
  emit('click');
}
function emitClick(event: MouseEvent) {
  if ((event.target as HTMLElement).nodeName === 'BUTTON') {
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
let resizeStartY = 0;
let resizeStartX = 0;
let resizeStartHeight = 0;
function fakeLandscape() {
  return document.documentElement.classList.contains('force-landscape')
    && window.matchMedia('(orientation: portrait)').matches;
}
function startResize(event: PointerEvent) {
  if (!props.resizable || !textBox.value) {
    return;
  }
  resizing.value = true;
  resizeStartY = event.clientY;
  resizeStartX = event.clientX;
  resizeStartHeight = textBox.value.clientHeight;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  event.preventDefault();
}
function moveResize(event: PointerEvent) {
  if (!resizing.value) {
    return;
  }
  // In the rotated Safari fallback the handle's original vertical axis is the
  // physical horizontal axis, so pointer movement must be mapped to logical space.
  const delta = fakeLandscape()
    ? event.clientX - resizeStartX
    : resizeStartY - event.clientY;
  emit('update:textHeight', resizeStartHeight + delta);
}
function endResize(event: PointerEvent) {
  if (!resizing.value) {
    return;
  }
  resizing.value = false;
  (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
}

const resizingWidth = ref(false);
let widthStartX = 0;
let widthStartY = 0;
let widthStart = 0;
function startWidthResize(event: PointerEvent) {
  const dialog = textBox.value?.closest('.dialog') as HTMLElement | null;
  if (!props.resizable || !dialog) {
    return;
  }
  resizingWidth.value = true;
  widthStartX = event.clientX;
  widthStartY = event.clientY;
  widthStart = dialog.clientWidth;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  event.preventDefault();
}
function moveWidthResize(event: PointerEvent) {
  if (!resizingWidth.value) {
    return;
  }
  const rotated = fakeLandscape();
  const delta = rotated
    ? event.clientY - widthStartY
    : event.clientX - widthStartX;
  const available = rotated ? window.innerHeight : window.innerWidth;
  const nextWidth = Math.min(
    available - 16,
    Math.max(180, widthStart + delta * 2),
  );
  emit('update:textWidth', Math.round(nextWidth));
}
function endWidthResize(event: PointerEvent) {
  if (!resizingWidth.value) {
    return;
  }
  resizingWidth.value = false;
  (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
}

const autoFitHeight = ref<number | null>(null);
function fitTextHeight() {
  const element = textBox.value;
  if (!element || props.history) {
    return;
  }
  if (element.scrollHeight > element.clientHeight + 1) {
    const logicalHeight = fakeLandscape() ? window.innerWidth : window.innerHeight;
    autoFitHeight.value = Math.min(element.scrollHeight, Math.round(logicalHeight * 0.75));
  }
}
watch(() => props.textHtml, async () => {
  autoFitHeight.value = null;
  await nextTick();
  fitTextHeight();
});
watch(textAnimating, (animating) => {
  if (!animating) {
    nextTick(fitTextHeight);
  }
});

function handleKeyPress(event: KeyboardEvent) {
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
onMounted(() => {
  observeBackground();
  document.addEventListener('keydown', defuseChromeSpace, true);
  document.addEventListener('keypress', handleKeyPress);
});
onUnmounted(() => {
  backgroundObserver?.disconnect();
  backgroundImage.value?.removeEventListener('load', measureBackground);
  document.removeEventListener('keydown', defuseChromeSpace, true);
  document.removeEventListener('keypress', handleKeyPress);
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
  <div class="story-background" :class="classes" @click="releaseToolbarFocus">
    <div class="button-slot" v-show="!history">
      <slot></slot>
    </div>
    <slot name="topRight"></slot>
    <div class="background-image">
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
      <transition-group name="sprite" tag="div" class="sprites" v-if="backgroundSpace">
        <sprite-image-view
          v-for="sprite, i in sprites"
          :sprite="sprite"
          :center="computeCenter(i)"
          :container="backgroundSpace!"
          :framed="remote.has(sprite.id)"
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
      <div class="dialog" v-show="!hideText || history"
        :style="{
          width: textWidth ? `${textWidth}px` : undefined,
          maxWidth: textWidth ? 'none' : undefined,
        }">
        <div v-if="resizable && !history" class="resize-handle"
          @pointerdown="startResize" @pointermove="moveResize"
          @pointerup="endResize" @pointercancel="endResize"
          @dblclick="emit('reset:textHeight')">
        </div>
        <div v-if="resizable && !history" class="resize-handle-side"
          title="Drag to resize width" @pointerdown="startWidthResize"
          @pointermove="moveWidthResize" @pointerup="endWidthResize"
          @pointercancel="endWidthResize">
        </div>
        <div class="narrator-box">
          <div class="narrator" v-html="history ? '' : narratorHtml"></div>
          <div class="narrator-corner"></div>
        </div>
        <div ref="textBox" class="text" :class="{ resizing }"
          :style="{ height: autoFitHeight ? `${autoFitHeight}px` : textHeight }">
          <animated-text ref="animatedText" v-show="!history"
            :html="textHtml" :duration-ms="popCharAnimationInterval"
            v-model:animating="textAnimating">
          </animated-text>
          <div v-if="history">
            <table class="history-lines">
              <tr v-for="line, i in history!" :key="i">
                <td :style="{ color: line.narratorColor }" v-html="line.narrator"></td>
                <td v-html="line.line"></td>
              </tr>
            </table>
          </div>
        </div>
        <div class="corner">
          <span class="loaded-circle" v-html="circleSvg" v-show="!textAnimating" />
          <span v-html="gfSystemSvg" />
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
.story-background .button-slot button {
  color: #e1e1de;
  background:
    linear-gradient(155deg, rgba(68, 66, 61, 0.54) 0%,
      rgba(27, 27, 25, 0.7) 46%, rgba(20, 21, 20, 0.78) 100%);
  border: 1px solid rgba(196, 198, 191, 0.62);
  border-radius: 0;
  box-sizing: border-box;
  width: 8.157vmin;
  height: 8.157vmin;
  padding: 0;
  position: relative;
  backdrop-filter: blur(1px);
  -webkit-backdrop-filter: blur(1px);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.045), 0 0 3px #0008;
  filter: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.story-background .button-slot button.toggled {
  color: #fdb300;
  border-color: #e8b548;
  background:
    linear-gradient(155deg, rgba(82, 61, 26, 0.62), rgba(27, 22, 14, 0.82));
  box-shadow: inset 0 0 0 1px #ffd66b22, 0 0 5px #fdb30055;
}
.story-background .button-slot button:not(:first-child) {
  margin-left: 0;
}
.story-background .button-slot button:hover {
  border-color: #e7e5d8;
  background:
    linear-gradient(155deg, rgba(86, 83, 74, 0.64), rgba(34, 34, 30, 0.82));
  box-shadow: inset 0 0 0 1px #ffffff18, 0 0 4px #000a;
}
.story-background .button-slot button:active {
  background-color: #1a1a1fe6;
  box-shadow: inset 0 0 5px #000c;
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
.story-background .button-slot button > span {
  position: absolute;
  right: 0.7vmin;
  bottom: 0.45vmin;
  color: #a3a5a2;
  font-family: 'Bahnschrift', 'Arial Narrow', 'Roboto Condensed', sans-serif;
  font-stretch: condensed;
  font-size: 3.094vmin;
  font-weight: 400;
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
  filter: drop-shadow(1px 1px 3px black);
  z-index: 2;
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
  min-height: 26.301vmin;
  margin: auto;
  margin-bottom: 3.798vmin;
  width: min(120vmin, calc(100vw - 4vmin));
  max-width: none;
  left: 0;
  right: 0;
  padding: 0;

  /* Measured from the native 1264×711 frame: 851×188 outer box, raised
   * name area to (501,497)→(527,523), 1.5px translucent neutral outline,
   * near-black fill and a 6.2px additive dot grid at reference size. */
  border: 0.211vmin solid rgba(239, 239, 239, 0.36);
  box-shadow: inset 0 0 0 0.211vmin rgba(90, 89, 90, 0.6);
  background-color: rgba(16, 12, 13, 0.702);
  background-image: radial-gradient(circle,
    rgba(255, 255, 255, 0.11) 0 0.105vmin, transparent 0.134vmin);
  background-size: 0.872vmin 0.872vmin;
  background-position: 0.25vmin 0.25vmin;
  clip-path: polygon(0 0, 41.42vmin 0, 45.08vmin 3.657vmin, 100% 3.657vmin, 100% 100%, 0 100%);

  /* TODO: Decide what fonts to use.
   * On Firefox, using online fonts with AnimatedText seems to cause flickering text.
   */
  font-family: 'Noto Sans SC', 'Noto Sans', sans-serif;
  font-size: 4.167vmin;
  color: #f5f6f5;
}
.dialog::after {
  content: "";
  position: absolute;
  z-index: 3;
  left: 41.48vmin;
  top: 0.07vmin;
  width: 5.18vmin;
  height: 0.211vmin;
  background: rgba(239, 239, 239, 0.36);
  transform: rotate(45deg);
  transform-origin: left center;
  pointer-events: none;
}
.dialog .corner {
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 0 7px 0 0;
}
@media (max-height: 20rem) {
  .dialog {
    font-size: 0.8em;
  }
}

.dialog .text {
  font-family: var(--reader-font, 'Noto Sans SC', sans-serif);
  font-size: calc(3.646vmin * var(--reader-text-scale, 1));
  line-height: calc(4.371vmin * var(--reader-text-scale, 1));
  margin: 4.45vmin 1.4vmin 0 4.5vmin;
  color: #f5f6f5;
  word-wrap: break-word;
  overflow-y: auto;
  height: 5em;
  transition: height 0.2s;
}
.dialog .text.resizing {
  transition: none;
}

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
.dialog .resize-handle-side {
  position: absolute;
  top: 16px;
  bottom: 0;
  right: 0;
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
  width: 3px;
  height: 36px;
  margin-top: -18px;
  border-radius: 2px;
  background: #fff3;
}
.dialog .resize-handle-side:hover::after,
.dialog .resize-handle-side:active::after {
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
  .dialog .resize-handle-side {
    width: 30px;
  }
  .dialog .resize-handle-side::after {
    right: 12px;
    width: 4px;
    height: 56px;
    margin-top: -28px;
  }
}
.dialog .text p {
  margin: 0;
}
.dialog .text table.history-lines > tr > td:first-child {
  padding-right: 1em;
  vertical-align: top;
}

.loaded-circle svg {
  display: block;
  margin-left: auto;
  margin-right: 6px;
  width: 12px;
  height: 12px;
  /* Native 19px ring at the measured seam above the wordmark. */
  transform: translateY(17px) scale(1.583333);
  transform-origin: center;
}

.narrator-box {
  height: 3.657vmin;
}
.narrator-box .narrator {
  display: inline-block;
  height: 100%;
  vertical-align: top;
}
.narrator-box .narrator span {
  display: inline-block;
  margin-left: 4.3vmin;
  font-size: 1em;
  font-weight: 400;
  line-height: 1;
  color: #f5f6f5;
}
.narrator-box .narrator-corner {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: rgba(255, 178, 0, 0.702);
  clip-path: polygon(45.49vmin 3.516vmin, 100% 3.516vmin, 100% 5.204vmin, 47.18vmin 5.204vmin);
  box-shadow: none;
  pointer-events: none;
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
