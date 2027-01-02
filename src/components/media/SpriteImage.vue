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
  finalPortraitGradientBrightness, parsePortraitGradient,
  portraitGradientWallDurationMs, samplePortraitGradient,
} from '../../story/portraitGradient';
import { settings } from '../../story/settings';
import {
  NATIVE_ANIMATION_SPEED, resolveAnimationControls,
} from '../../story/animationControls';
import CommBoxArt from './CommBoxArt.vue';

const props = defineProps<{
  sprite: SpriteImage,
  center: number,
  container: HTMLDivElement,
  framed?: boolean,
  /** Same-character comm→stage handoff: appear at rest while the comm hides. */
  handoffFromComm?: boolean,
  dimmed?: boolean,
  commSlot?: CommBoxSlot,
  portraitKey?: string,
}>();
const url = computed(() => `url(${props.sprite.image.src})`);
const commUnit = ref(0);
const resolvedCommSlot = computed<CommBoxSlot>(() => props.commSlot ?? 'M');
const frameEl = ref<HTMLDivElement>();
interface CommArtHandle {
  skipCommCssMotion?: () => boolean;
}
const commArt = ref<CommArtHandle | null>(null);
/** Resolved per-effect portrait enable/speed (master + legacy fallback applied). */
const portraitControl = computed(() => resolveAnimationControls(settings).effects.portraits);

function portraitMotionOptions() {
  const control = portraitControl.value;
  return {
    animatePortraits: control.enabled,
    reduceMotion: settings.reduceMotion,
    animationSpeed: control.enabled ? NATIVE_ANIMATION_SPEED : 0,
  };
}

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
    portraitControl.value.enabled,
    settings.reduceMotion,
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
  const wallDurationMs = portraitGradientWallDurationMs(
    effect.nativeDurationMs,
    portraitMotionOptions(),
  );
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

/** Advance skip: complete an in-flight gradient at its final colour. */
function finishGradientAnimation(): boolean {
  const effect = gradientEffect.value;
  if (!effect) return false;
  const running = gradientRaf !== undefined;
  cancelGradientAnimation();
  if (running) {
    paintGradientBrightness(finalPortraitGradientBrightness(effect.kind));
  }
  return running;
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
    portraitControl.value.enabled,
    settings.reduceMotion,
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
  const timing = portraitShakeTiming(effect, portraitMotionOptions());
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

/** Advance skip: snap an in-flight PicShake back to its rest slot. */
function finishShakeAnimation(): boolean {
  const running = shakeRaf !== undefined;
  cancelShakeAnimation();
  if (running) {
    paintShakeOffset(0);
  }
  return running;
}

/**
 * End only CSS transitions already running on this portrait (enter/leave
 * fade/slide, focus dimming). A timed blanket skip class used to swallow the
 * next line's side-to-middle slot relocation too when the player advanced
 * quickly, which made that glide snap instantly. Finishing the animations
 * that exist now leaves upcoming transitions untouched.
 */
function finishPortraitCssTransitions(): boolean {
  const root = frameEl.value?.parentElement;
  if (!root || typeof root.getAnimations !== 'function') {
    return false;
  }
  const running = root.getAnimations().filter((animation) => (
    animation.playState === 'running'
  ));
  running.forEach((animation) => {
    try {
      animation.finish();
    } catch (_) {
      // Already finished/cancelled by a concurrent update.
    }
  });
  return running.length > 0;
}

/** Advance/input skip for this portrait (PicShake, gradient and CSS tweens). */
function skipPortraitMotion(): boolean {
  let skipped = false;
  if (finishGradientAnimation()) skipped = true;
  if (finishShakeAnimation()) skipped = true;
  // Finish the comm CSS lifecycle like portraits while leaving the WebGL
  // scan/glitch loop intact.
  if (props.framed) {
    if (commArt.value?.skipCommCssMotion?.()) skipped = true;
  } else if (finishPortraitCssTransitions()) {
    skipped = true;
  }
  return skipped;
}
defineExpose({ skipPortraitMotion });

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
        // Authored script Position. Lateral script Position is applied by the
        // slot centre in StoryScene; nativeLayout handles the vertical offset.
        rawPosition: [
          sprite.layoutPosition?.[0] ?? 0,
          sprite.layoutPosition?.[1] ?? 0,
        ] as [number, number],
        // Reader-side painted-figure recentering for repacked expression
        // canvases whose artwork placement differs from the reference sprite.
        artworkOffset: prefab.artworkOffset,
        offset: prefab.offset,
        rootPosition: prefab.position,
        pivot: prefab.pivot,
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
const rotationDeg = ref(0);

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
  rotationDeg.value = resolvePortraitPrefab(
    props.sprite.image.src,
    props.sprite.scale,
  )?.artworkRotation ?? 0;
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
  <CommBoxArt v-if="framed" ref="commArt" :sprite="sprite" :unit="commUnit"
    :comm-slot="resolvedCommSlot" :dimmed="dimmed"
  />
  <div v-else class="sprite"
    :data-portrait-key="portraitKey"
    :class="[sprite.effects ?? [], {
      'comm-handoff-enter': handoffFromComm,
      'speaker-dimmed': dimmed && !gradientEffect,
      'portrait-gradient-active': !!gradientEffect,
    }]"
    :style="{
      '--sprite-center-x': `${center}px`,
      ...portraitMotionStyle(center, container.clientWidth),
    }"
  >
    <div ref="frameEl" class="sprite-frame"
      :data-portrait-gradient="gradientEffect?.kind"
      :data-portrait-shake-delay="shakeEffect ? shakeEffect.delaySeconds : undefined"
      :style="{
        left: `${boxLeft}px`,
        top: `${boxTop}px`,
        width: `${boxWidth}px`,
        height: `${boxHeight}px`,
        rotate: rotationDeg ? `${rotationDeg}deg` : undefined,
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
   * the stage. Opacity and translate both run linearly over 0.233333 s for a
   * gradual, evenly paced spawn. */
  --sprite-enter-x: min(
    calc(var(--viewport-width, 100vw) * 0.03857421875),
    calc(var(--viewport-height, 100vh) * 0.06857638888888889)
  );
  --sprite-leave-x: max(
    calc(var(--viewport-width, 100vw) * -0.03857421875),
    calc(var(--viewport-height, 100vh) * -0.06857638888888889)
  );
  --sprite-fade-ease: linear;
  --sprite-center-x: 0px;
  transition:
    filter 0.2s ease,
    opacity var(--reader-portrait-move-duration, 233.333ms)
      var(--sprite-fade-ease),
    transform var(--reader-portrait-move-duration, 233.333ms) linear;
  left: 0;
  transform: translateX(calc(var(--sprite-center-x, 0px) - 50%));
  overflow: visible;
  position: absolute;
  user-select: none;
}
.sprite .sprite-frame {
  position: absolute;
}
.sprite .sprite-frame img {
  position: absolute;
  filter: url(#portrait-glow-cleanup);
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
  /* SVG dot tile instead of a CSS radial-gradient: Safari leaves a seam line
   * from tiled gradients inside the rotated fake-landscape stage. Matches the
   * prior #ccc7 center dot over #0ff3 fill (0.6px on 3px tiles). */
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%230ff' fill-opacity='0.2'/%3E%3Ccircle cx='50' cy='50' r='20' fill='%23ccc' fill-opacity='0.4667'/%3E%3C/svg%3E");
  background-repeat: repeat;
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
    opacity var(--reader-portrait-move-duration, 233.333ms)
      var(--sprite-fade-ease),
    transform var(--reader-portrait-move-duration, 233.333ms) linear;
}
.sprite.speaker-dimmed:not(.stealth) {
  transition:
    filter var(--reader-portrait-duration, 0.266667s) linear 0s,
    opacity var(--reader-portrait-move-duration, 233.333ms)
      var(--sprite-fade-ease),
    transform var(--reader-portrait-move-duration, 233.333ms) linear;
}

/* Native DoFadePosition: entering slides from ±79 logical units toward the
 * slot while fading in; leaving slides onward by ±79 while fading out.
 * Left-slot signs are the reverse of middle/right, supplied inline from
 * portraitMotionStyle(). State rules live after .stealth so the fade applies
 * to stealth portraits too. */
.sprite.sprite-enter-from {
  opacity: 0;
  transform: translateX(calc(var(--sprite-center-x, 0px) - 50% + var(--sprite-enter-x)));
}
/* A stage portrait taking over from its own comm box is the same native
 * controller continuing: it appears at rest while the old comm card runs its
 * hide animation, instead of replaying a second portrait enter over it. */
.sprite.comm-handoff-enter.sprite-enter-from {
  opacity: 1;
  transform: translateX(calc(var(--sprite-center-x, 0px) - 50%));
}
.sprite.comm-handoff-enter.sprite-enter-active {
  transition: none;
}
/* New portraits committed behind an opaque node-switch veil are held in their
 * native enter pose until the veil has finished lifting. Removing the class
 * then starts the normal TweenFade opacity + linear slide transitions. */
.story-background.node-sprites-reveal-pending .sprites .sprite:not(.comm-box) {
  opacity: 0;
  transform: translateX(calc(var(--sprite-center-x, 0px) - 50% + var(--sprite-enter-x)));
}
.sprite.sprite-leave-to {
  opacity: 0;
  transform: translateX(calc(var(--sprite-center-x, 0px) - 50% + var(--sprite-leave-x)));
}
.sprite.sprite-leave-active {
  pointer-events: none;
}
/* Removed ordinary portraits use the native DoFadePosition leave fade/slide
 * (233.333 ms, ±79 logical units) via .sprite-leave-to above. Hide immediately
 * only during a node-swap veil; comm boxes keep their comm-hide lifecycle. */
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

@supports (mask-mode: luminance) {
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
    filter: url(#portrait-glow-cleanup) grayscale(1) brightness(0.5) contrast(5);
  }
}

.sprite img[src=""] {
  opacity: 0;
}
</style>
