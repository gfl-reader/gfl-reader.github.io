<script setup lang="ts">
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';

import type { SpriteImage } from '../../story/interpreter';
import { resolvePortraitPrefab } from '../../story/portraitPrefabs';
import { computeSpriteGeometry } from '../../story/spriteGeometry';

const props = defineProps<{
  sprite: SpriteImage,
  center: number,
  container: HTMLDivElement,
  framed?: boolean,
  dimmed?: boolean,
}>();
const url = computed(() => `url(${props.sprite.image.src})`);

function computeImageProperties() {
  const { sprite } = props;
  const { naturalWidth, naturalHeight } = sprite.image;
  const prefab = resolvePortraitPrefab(sprite.image.src, sprite.scale);
  let effectiveScale = sprite.scale > 0 ? sprite.scale : 1;
  if (prefab) {
    const localScale = prefab.scriptScale !== undefined
      ? prefab.scriptScale * prefab.rootScale
      : prefab.scale;
    effectiveScale = localScale * (prefab.size / 1024);
  }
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

function updateImageProperties() {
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
onMounted(() => window.addEventListener('resize', updateImageProperties));
onUnmounted(() => window.removeEventListener('resize', updateImageProperties));
watch(() => props.framed, updateImageProperties);
</script>

<template>
  <div class="sprite" :class="[sprite.effects ?? [], { 'speaker-dimmed': dimmed }]"
    :style="{ left: `${center}px` }"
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
.sprite.sprite-enter-from, .sprite.sprite-leave-to {
  opacity: 0;
  transform: translateX(calc(-50% - 20px));
}
.sprite {
  transition: all 0.2s ease;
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
    opacity 0.2s ease,
    transform 0.2s ease;
}
.sprite.speaker-dimmed:not(.stealth) {
  transition:
    filter var(--reader-portrait-duration, 0.266667s) linear 0s,
    opacity 0.2s ease,
    transform 0.2s ease;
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
