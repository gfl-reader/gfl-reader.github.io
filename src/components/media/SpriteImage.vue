<script setup lang="ts">
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';

import type { SpriteImage } from '../../story/interpreter';
import type { CommBoxSlot } from '../../story/communicationBox';
import { portraitMotionStyle } from '../../story/portraitMotion';
import { effectivePortraitScale, resolvePortraitPrefab } from '../../story/portraitPrefabs';
import { computeSpriteGeometry } from '../../story/spriteGeometry';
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
        rawPosition: sprite.layoutPosition,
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
updateImageProperties();
onMounted(() => {
  window.addEventListener('resize', updateImageProperties);
  updateImageProperties();
});
onUnmounted(() => window.removeEventListener('resize', updateImageProperties));
watch(() => props.framed, updateImageProperties);
</script>

<template>
  <CommBoxArt v-if="framed" :sprite="sprite" :unit="commUnit"
    :comm-slot="resolvedCommSlot" :dimmed="dimmed"
  />
  <div v-else class="sprite" :class="[sprite.effects ?? [], { 'speaker-dimmed': dimmed }]"
    :style="{ left: `${center}px`, ...portraitMotionStyle(center, container.clientWidth) }"
  >
    <div class="sprite-frame"
      :style="{
        left: `${boxLeft}px`,
        top: `${boxTop}px`,
        width: `${boxWidth}px`,
        height: `${boxHeight}px`,
      }"
    >
      <img :src="sprite.image.classList.contains('failed') ? '' : sprite.image.src"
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
