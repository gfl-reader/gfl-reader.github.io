<script setup lang="ts">
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';

import type { SpriteImage } from '../../story/interpreter';
import type { CommBoxSlot } from '../../story/communicationBox';
import { portraitMotionStyle } from '../../story/portraitMotion';
import { effectivePortraitScale, resolvePortraitPrefab } from '../../story/portraitPrefabs';
import { computeSpriteGeometry } from '../../story/spriteGeometry';
import {
  parsePortraitShake, portraitShakeTiming, samplePortraitShake,
} from '../../story/portraitEffects';
import {
  parsePortraitGradient, portraitGradientWallDurationMs, samplePortraitGradient,
} from '../../story/portraitGradient';
import { settings } from '../../story/settings';
import CommBoxArt from './CommBoxArt.vue';

const props = defineProps<{
  sprite: SpriteImage,
  center: number,
  container: HTMLDivElement,
  framed?: boolean,
  dimmed?: boolean,
  commSlot?: CommBoxSlot,
}>();
const url = computed(() => `url(${props.sprite.image.src})`);
const commUnit = ref(0);
const resolvedCommSlot = computed<CommBoxSlot>(() => props.commSlot ?? 'M');
const frameEl = ref<HTMLDivElement>();
const gradientEffect = computed(() => {
  if (props.framed) return null;
  return parsePortraitGradient(props.sprite.effects);
});
/**
 * Changes whenever the native gradient tween must restart: a new story line
 * (new sprite object), a different duration/kind, or presentation settings.
 */
const gradientSignature = computed(() => {
  const effect = gradientEffect.value;
  if (!effect) return '';
  return [
    effect.kind,
    effect.nativeDurationMs,
    settings.animatePortraits,
    settings.reduceMotion,
    settings.animationSpeed,
  ].join('|');
});
let gradientRaf: number | undefined;

function paintGradientBrightness(brightness: number) {
  const frame = frameEl.value;
  if (!frame) return;
  const value = Math.min(1, Math.max(0, brightness));
  frame.style.filter = `brightness(${Number(value.toFixed(6))})`;
}

function cancelGradientAnimation() {
  if (gradientRaf !== undefined) {
    cancelAnimationFrame(gradientRaf);
    gradientRaf = undefined;
  }
}

/**
 * Native AVGPicController.PicGradientShow/Hide tween the portrait Image
 * colour from black->white (Ease.InCubic) or white->black (Ease.InQuint)
 * over the raw N seconds. Re-triggered on every line carrying the effect:
 * the native tween stops and restarts from `from`, even for the same
 * expression on consecutive lines.
 */
function startGradientAnimation() {
  cancelGradientAnimation();
  const frame = frameEl.value;
  const effect = gradientEffect.value;
  if (!frame || !effect) {
    if (frame) frame.style.filter = '';
    return;
  }
  const wallDurationMs = portraitGradientWallDurationMs(effect.nativeDurationMs, {
    animatePortraits: settings.animatePortraits,
    reduceMotion: settings.reduceMotion,
    animationSpeed: settings.animationSpeed,
  });
  if (wallDurationMs <= 0) {
    // Reduced motion / portrait animations off / zero speed: snap to the
    // tween's final colour (white for show, opaque black for hide).
    paintGradientBrightness(samplePortraitGradient(effect, wallDurationMs, 0));
    return;
  }
  paintGradientBrightness(samplePortraitGradient(effect, 0, wallDurationMs));
  const started = performance.now();
  const tick = (now: number) => {
    const elapsed = Math.max(0, now - started);
    paintGradientBrightness(samplePortraitGradient(effect, elapsed, wallDurationMs));
    if (elapsed >= wallDurationMs) {
      gradientRaf = undefined;
      return;
    }
    gradientRaf = requestAnimationFrame(tick);
  };
  gradientRaf = requestAnimationFrame(tick);
}

const shakeEffect = computed(() => {
  if (props.framed) return null;
  return parsePortraitShake(props.sprite.effects);
});
/**
 * Changes whenever the native PicShake must restart: a new story line (new
 * sprite object), a different recovered delay, or presentation settings.
 */
const shakeSignature = computed(() => {
  const effect = shakeEffect.value;
  if (!effect) return '';
  return [
    effect.delaySeconds,
    effect.nativeDurationMs,
    settings.animatePortraits,
    settings.reduceMotion,
    settings.animationSpeed,
  ].join('|');
});
let shakeRaf: number | undefined;

function paintShakeOffset(units: number) {
  const frame = frameEl.value;
  if (!frame) return;
  if (!(Math.abs(units) > 1e-9)) {
    frame.style.transform = '';
    return;
  }
  // Same logical stage scalar as the native +-79 SlowIn slide and geometry.
  const unit = Math.min(
    props.container.clientWidth / 2048,
    props.container.clientHeight / 1152,
  );
  frame.style.transform = `translateX(${Number((units * unit).toFixed(4))}px)`;
}

function cancelShakeAnimation() {
  if (shakeRaf !== undefined) {
    cancelAnimationFrame(shakeRaf);
    shakeRaf = undefined;
  }
}

/**
 * Native AVGPicController.PicShake: 8 frames at 30 fps of OutQuad
 * DOLocalMoveX offsets after an optional <Shake>N</Shake> delay. Restarted
 * for every line that carries the `shake` token; the portrait returns to its
 * slot position after 0.266667 s. Disabled/reduced motion keeps it at rest.
 */
function startShakeAnimation() {
  cancelShakeAnimation();
  const effect = shakeEffect.value;
  if (!effect || gradientEffect.value) {
    paintShakeOffset(0);
    return;
  }
  const timing = portraitShakeTiming(effect, {
    animatePortraits: settings.animatePortraits,
    reduceMotion: settings.reduceMotion,
    animationSpeed: settings.animationSpeed,
  });
  if (!timing) {
    paintShakeOffset(0);
    return;
  }
  paintShakeOffset(samplePortraitShake(timing, 0));
  const started = performance.now();
  const tick = (now: number) => {
    const elapsed = Math.max(0, now - started);
    paintShakeOffset(samplePortraitShake(timing, elapsed));
    if (elapsed >= timing.totalMs) {
      shakeRaf = undefined;
      paintShakeOffset(0);
      return;
    }
    shakeRaf = requestAnimationFrame(tick);
  };
  shakeRaf = requestAnimationFrame(tick);
}

function computeImageProperties() {
  const { sprite } = props;
  const { naturalWidth, naturalHeight } = sprite.image;
  const prefab = resolvePortraitPrefab(sprite.image.src, sprite.scale);
  const effectiveScale = effectivePortraitScale(sprite.image.src, sprite.scale);
  return computeSpriteGeometry({
    naturalWidth,
    naturalHeight,
    scale: effectiveScale,
    center: sprite.center,
    containerWidth: props.container.clientWidth,
    containerHeight: props.container.clientHeight,
    framed: props.framed,
    ...(prefab ? {
      nativeLayout: {
        // Authored script Position plus any reader-side painted-figure
        // recentering for repacked artwork canvases.
        rawPosition: [
          (sprite.layoutPosition?.[0] ?? 0) + prefab.artworkOffset[0],
          (sprite.layoutPosition?.[1] ?? 0) + prefab.artworkOffset[1],
        ] as [number, number],
        offset: prefab.offset,
        rootPosition: prefab.position,
      },
    } : {}),
  });
}

const boxWidth = ref(0);
const boxHeight = ref(0);
const width = ref(0);
const height = ref(0);
const boxLeft = ref(0);
const boxTop = ref(0);
const left = ref(0);
const top = ref(0);
const clipPath = ref('');

function updateImageProperties() {
  commUnit.value = Math.min(
    props.container.clientWidth / 2048,
    props.container.clientHeight / 1152,
  );
  if (props.framed) {
    return;
  }
  const geometry = computeImageProperties();
  boxWidth.value = geometry.boxWidth;
  boxHeight.value = geometry.boxHeight;
  width.value = geometry.width;
  height.value = geometry.height;
  boxLeft.value = geometry.boxLeft;
  boxTop.value = geometry.boxTop;
  left.value = geometry.left;
  top.value = geometry.top;
  clipPath.value = geometry.clipPath;
}
watch(
  () => [
    props.sprite,
    props.sprite.image?.src,
    props.sprite.scale,
    props.sprite.center,
    props.sprite.layoutPosition,
    props.center,
    props.container,
    props.framed,
  ],
  updateImageProperties,
  { immediate: true },
);
let containerObserver: ResizeObserver | undefined;
function observeContainer() {
  containerObserver?.disconnect();
  containerObserver = undefined;
  if (typeof ResizeObserver !== 'undefined' && props.container) {
    containerObserver = new ResizeObserver(updateImageProperties);
    containerObserver.observe(props.container);
  }
}
onMounted(() => {
  window.addEventListener('resize', updateImageProperties);
  window.addEventListener('orientationchange', updateImageProperties);
  observeContainer();
  updateImageProperties();
  startGradientAnimation();
  startShakeAnimation();
});
onUnmounted(() => {
  window.removeEventListener('resize', updateImageProperties);
  window.removeEventListener('orientationchange', updateImageProperties);
  containerObserver?.disconnect();
  containerObserver = undefined;
  cancelGradientAnimation();
  cancelShakeAnimation();
});
watch(() => [props.framed, props.container], () => {
  observeContainer();
  updateImageProperties();
});
// flush:'post' waits for the frame ref/classes to reflect the new sprite.
watch(
  () => [props.sprite, gradientSignature.value],
  startGradientAnimation,
  { flush: 'post' },
);
watch(
  () => [props.sprite, shakeSignature.value],
  startShakeAnimation,
  { flush: 'post' },
);
</script>

<template>
  <CommBoxArt v-if="framed" :sprite="sprite" :unit="commUnit"
    :comm-slot="resolvedCommSlot" :dimmed="dimmed"
  />
  <div v-else class="sprite"
    :class="[sprite.effects ?? [], {
      'speaker-dimmed': dimmed && !gradientEffect,
      'portrait-gradient-active': !!gradientEffect,
    }]"
    :style="{ left: `${center}px`, ...portraitMotionStyle(center, container.clientWidth) }"
  >
    <div ref="frameEl" class="sprite-frame"
      :data-portrait-gradient="gradientEffect?.kind"
      :data-portrait-shake-delay="shakeEffect ? shakeEffect.delaySeconds : undefined"
      :style="{
        left: `${boxLeft}px`,
        top: `${boxTop}px`,
        width: `${boxWidth}px`,
        height: `${boxHeight}px`,
      }"
    >
      <img :src="sprite.image.classList.contains('failed') ? '' : sprite.image.src"
        @load="updateImageProperties"
        :style="{
          left: `${left}px`,
          top: `${top}px`,
          width: `${width}px`,
          height: `${height}px`,
          clipPath: clipPath as string,
        }"
      />
      <div class="frame-foreground" v-if="framed"></div>
      <div class="frame-background" v-if="framed"></div>
    </div>
  </div>
</template>

<style>
.sprite {
  /* Native SlowInOrDisappear slide is ±79 logical units on the 2048×1152
   * stage, so its CSS length follows the same min(W/2048, H/1152) scalar as
   * the stage. Both opacity and transform tween linearly over 0.233333 s. */
  --sprite-enter-x: min(3.857421875vw, 6.857638888888889vh);
  --sprite-leave-x: max(-3.857421875vw, -6.857638888888889vh);
  transition:
    filter 0.2s ease,
    opacity var(--reader-portrait-move-duration, 233.333ms) linear,
    transform var(--reader-portrait-move-duration, 233.333ms) linear;
  transform: translateX(-50%);
  overflow: visible;
  position: absolute;
  user-select: none;
}
.sprite .sprite-frame {
  position: absolute;
}
.sprite .sprite-frame img {
  position: absolute;
}
.sprite .sprite-frame .frame-background {
  position: relative;
  z-index: -1;
  border-image-source: var(--box-border-image-source);
  border-image-repeat: stretch;
  border-image-slice: fill 37.5% 37.5% 60% 60%;
  border-style: solid;
  border-width: 37.5px 37.5px 60px 60px;
  /* This random pixel counts are computed from the border image. */
  left: -18.15px;
  top: -5.75px;
  width: calc(100% - 73.85px);
  height: calc(100% - 68.35px);
}
.sprite .sprite-frame .frame-foreground::before {
  display: block;
  content: "";
  position: absolute;
  z-index: 2;
  left: 1px;
  top: 1px;
  width: 16px;
  height: 16px;
  background-color: #fdb300;
}
.sprite .sprite-frame .frame-foreground {
  display: block;
  content: "";
  position: absolute;
  z-index: 1;
  width: 100%;
  height: 100%;
  background-image: radial-gradient(#ccc7 0, #0ff3 0.6px);
  background-size: 3px 3px;
  overflow: hidden;
}

.sprite.stealth {
  opacity: 0.5;
  filter: drop-shadow(0 0 5px cyan) blur(2px);
}

/* Native AVGPicController.FocusOrDefocus tweens Image.color toward RGB
 * (0x66,0x66,0x66) — a 40% neutral multiply, preserving chroma rather than
 * grayscale. Tween duration 0.266667s; returning to focus delays 0.233333s. */
.sprite.speaker-dimmed:not(.stealth) {
  filter: brightness(0.4);
}
.sprite:not(.stealth) {
  transition:
    filter var(--reader-portrait-duration, 0.266667s) linear
      var(--reader-portrait-focus-delay, 0.233333s),
    opacity var(--reader-portrait-move-duration, 233.333ms) linear,
    transform var(--reader-portrait-move-duration, 233.333ms) linear;
}
.sprite.speaker-dimmed:not(.stealth) {
  transition:
    filter var(--reader-portrait-duration, 0.266667s) linear 0s,
    opacity var(--reader-portrait-move-duration, 233.333ms) linear,
    transform var(--reader-portrait-move-duration, 233.333ms) linear;
}

/* Native DoFadePosition: entering slides from ±79 logical units toward the
 * slot while fading in; leaving slides onward by ±79 while fading out.
 * Left-slot signs are the reverse of middle/right, supplied inline from
 * portraitMotionStyle(). State rules live after .stealth so the fade applies
 * to stealth portraits too. */
.sprite.sprite-enter-from {
  opacity: 0;
  transform: translateX(calc(-50% + var(--sprite-enter-x)));
}
.sprite.sprite-leave-to {
  opacity: 0;
  transform: translateX(calc(-50% + var(--sprite-leave-x)));
}
.sprite.sprite-leave-active {
  pointer-events: none;
}
/* Native gradient lines take the PicGradientShow/Hide branch instead of
 * SetPicActEffect, so a portrait that first appears with the effect does not
 * run the SlowInOrDisappear enter slide/fade. It pops in at its slot while
 * only the Image colour tween (inline brightness on .sprite-frame) moves. */
.sprite.portrait-gradient-active.sprite-enter-from {
  opacity: 1;
  transform: translateX(-50%);
}
/* PicGradientShow target (and PicGradientHide start) when isRemin is true is
 * Color32(255,229,201,255) = #FFE5C9, independent of speaker focus. The frame
 * brightness above supplies the black<->warm-channel multiplier; the img
 * carries the warm base so the two filters compose to native RGB. Higher
 * specificity than the ordinary focused/unfocused reminiscence rules. */
.story-background.reminiscence-active .sprites
  .sprite.portrait-gradient-active:not(.stealth) .sprite-frame img {
  filter: url(#remin-portrait-unfocused-tint);
}

@supports (mask-type: luminance) {
  .sprite.stealth {
    filter: blur(1px) drop-shadow(0 0 2px cyan);
    opacity: 0.6;
  }
  .sprite.stealth .sprite-frame {
    mask-image: v-bind(url);
    mask-size: cover;
    mask-mode: luminance;
    background-color: #47f;
  }
  .sprite.stealth .sprite-frame img {
    mix-blend-mode: luminosity;
    mask-image: v-bind(url);
    mask-size: cover;
    mask-mode: luminance;
    filter: grayscale(1) brightness(0.5) contrast(5);
  }
}

.sprite img[src=""] {
  opacity: 0;
}
</style>
