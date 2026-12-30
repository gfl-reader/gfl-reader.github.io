<script setup lang="ts">
import { computed } from 'vue';

import {
  oldEdCssBox, oldEdLineHeightPx, oldEdTextAlignment,
  type OldEdNode, type OldEdNodeFrame,
} from '../../story/nativeOldEd';
import NativeOldEdLightCanvas from './NativeOldEdLightCanvas.vue';

defineOptions({ name: 'NativeOldEdNode' });

// Native leftbackground sprite 左右渐变 (189x200) alpha ramp, sampled every
// 10 columns from x0..181 (all rows share the same alpha). CSS border-image
// leaves 1px transparent seams at the slice boundaries in Chromium, so draw
// the exact UGUI 9-slice profile as one seamless gradient instead.
const LEFT_FADE_RAMP: readonly (readonly [number, number])[] = [
  [0, 1], [10, 9], [20, 18], [30, 30], [40, 42],
  [50, 56], [60, 71], [70, 87], [80, 103], [90, 120],
  [100, 137], [110, 153], [120, 169], [130, 185], [140, 200],
  [150, 214], [160, 227], [170, 238], [180, 247], [181, 248],
];
const LEFT_FADE_GRADIENT = (() => {
  const stops = LEFT_FADE_RAMP.map(
    ([x, alpha]) => `rgba(0, 0, 0, ${(alpha / 255).toFixed(6)}) ${x}px`,
  );
  stops.push(
    `rgba(0, 0, 0, ${(252 / 255).toFixed(6)}) calc(100% - 3px)`,
    `rgba(0, 0, 0, ${(254 / 255).toFixed(6)}) 100%`,
  );
  return `linear-gradient(to right, ${stops.join(', ')})`;
})();

const props = defineProps<{
  node: OldEdNode;
  childrenMap: Record<string, OldEdNode[]>;
  frames: Record<string, OldEdNodeFrame>;
  parentWidth: number;
  parentHeight: number;
  /** Stage-space top-left of this node's parent content box. */
  originX: number;
  originY: number;
  /** Native Timeline clock in seconds. */
  timelineTime: number;
  /** Logical 2048x1152 stage to rendered CSS pixel scale. */
  renderScale?: number;
  /** Top-left of the rendered 2048x1152 stage inside the viewport, CSS px. */
  stageOffsetX?: number;
  stageOffsetY?: number;
  /** Show native stacked Chinese 感    谢 + THANK YOU on the closing card. */
  chineseThanks?: boolean;
}>();

interface FlipFlags { x: boolean; y: boolean }

/**
 * Native UGUI RectTransforms with a 180-degree axis rotation mirror their
 * Image content: leftbackground (Z 180) and train-pass oldlady (Y 180) both
 * have quaternion w=0 with z=1 or y=1. The generated data normally exposes
 * image.flipX/flipY, and rect.rot is also accepted when present.
 */
function oldEdImageFlip(node: OldEdNode): FlipFlags {
  const image = node.image as (NonNullable<OldEdNode['image']> & {
    flipX?: boolean;
    flipY?: boolean;
  }) | null | undefined;
  let x = image?.flipX === true;
  let y = image?.flipY === true;
  const { rot } = node.rect as OldEdNode['rect'] & { rot?: unknown };
  if (!rot) return { x, y };
  let qx = 0;
  let qy = 0;
  let qz = 0;
  let qw = 1;
  if (Array.isArray(rot) && rot.length >= 4) {
    [qx, qy, qz, qw] = rot.map((value) => Number(value) || 0);
  } else if (typeof rot === 'object') {
    const r = rot as { x?: number; y?: number; z?: number; w?: number };
    qx = Number(r.x) || 0;
    qy = Number(r.y) || 0;
    qz = Number(r.z) || 0;
    qw = typeof r.w === 'number' ? r.w : 1;
  }
  const eps = 1e-4;
  const axisX = Math.abs(qx);
  const axisY = Math.abs(qy);
  const axisZ = Math.abs(qz);
  if (Math.abs(qw) < eps && axisX < eps) {
    if (Math.abs(axisY - 1) < eps && axisZ < eps) x = true;
    else if (Math.abs(axisZ - 1) < eps && axisY < eps) {
      x = true;
      y = true;
    }
  } else if (Math.abs(qw) < eps && axisY < eps && axisZ < eps
    && Math.abs(axisX - 1) < eps) {
    y = true;
  }
  return { x, y };
}

const imageFlip = computed(() => oldEdImageFlip(props.node));
const flipTransform = computed(() => {
  if (!imageFlip.value.x && !imageFlip.value.y) return undefined;
  return `scale(${imageFlip.value.x ? -1 : 1}, ${imageFlip.value.y ? -1 : 1})`;
});

const frame = computed(() => props.frames[props.node.id]);

const visibleChildren = computed(() => {
  const own = props.childrenMap[props.node.id] ?? [];
  return own.filter((child) => props.frames[child.id]?.ownActive);
});

const box = computed(() => {
  const f = frame.value;
  if (!f) {
    return {
      left: 0, top: 0, width: 0, height: 0,
    };
  }
  return oldEdCssBox(props.node, f, props.parentWidth, props.parentHeight);
});

const nodeStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  if (!f) return {};
  const { node } = props;
  const opacity = Math.max(0, Math.min(1, f.groupOpacity * f.tweenOpacity));
  const style: Record<string, string> = {
    left: `${box.value.left}px`,
    top: `${box.value.top}px`,
    width: `${box.value.width}px`,
    height: `${box.value.height}px`,
    opacity: `${opacity}`,
  };
  if (node.clip) style.overflow = 'hidden';
  // Fixed Point / Longitudinal character portrait columns are native 1150-tall
  // clips, but the visible background band from Background3 (frontpage matte)
  // is stage y=140..1012. Clip the portrait columns vertically just inside
  // that band so their scaled sprites can never spill past the background's
  // visible part (the frame's local y starts at stage y=1).
  if (node.clip && node.path.startsWith('Character/')) {
    style.clipPath = 'inset(140px 0 140px 0)';
  }
  // UGUI scales a RectTransform around its pivot. Timeline's CG track records 1→1.2.
  if (f.scale[0] !== 1 || f.scale[1] !== 1) {
    style.transform = `scale(${f.scale[0]}, ${f.scale[1]})`;
    style.transformOrigin = `${node.rect.pivot[0] * 100}% ${(1 - node.rect.pivot[1]) * 100}%`;
  }
  return style;
});

const isTrainLight = computed(() => props.node.image?.lightEffect === 'train-pass');
const slicedImageStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  const { image } = props.node;
  if (!f || !image?.slicedBorders) return {};
  const { left, right } = image.slicedBorders;
  const lum = (f.color[0] + f.color[1] + f.color[2]) / 3;
  const style: Record<string, string> = {
    opacity: `${Math.max(0, Math.min(1, f.color[3]))}`,
    backgroundColor: 'transparent',
    boxSizing: 'border-box',
  };
  if (flipTransform.value) style.transform = flipTransform.value;
  // Native leftbackground is a UGUI Sliced Image (border left 181, right 3)
  // over the 189x200 horizontal alpha ramp (alpha 1/255..254/255, RGB 23
  // multiplied by m_Color RGB 0). Chromium leaves 1px transparent seams at
  // border-image slice boundaries, leaking the train behind; reproduce the
  // same 9-slice alpha profile with one seamless gradient instead.
  if (image.rawWidth === 189 && left === 181 && right === 3) {
    style.backgroundImage = LEFT_FADE_GRADIENT;
    style.backgroundRepeat = 'no-repeat';
    style.backgroundSize = '100% 100%';
    return style;
  }
  // Generic sliced fallback.
  style.borderStyle = 'solid';
  style.borderColor = 'transparent';
  style.borderWidth = `0 ${right}px 0 ${left}px`;
  style.borderImageSource = `url(${image.src})`;
  style.borderImageSlice = `0 ${right} 0 ${left} fill`;
  style.borderImageWidth = `0 ${right}px 0 ${left}px`;
  style.borderImageRepeat = 'stretch';
  // Native m_Color is (0,0,0,0.996): multiply RGB to black while preserving alpha.
  if (Math.abs(lum - 1) > 0.002) style.filter = `brightness(${lum})`;
  return style;
});

const solidImageStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  const { image } = props.node;
  if (!f || !image) return {} as Record<string, string>;
  return {
    backgroundColor: `rgb(${Math.round(f.color[0] * 255)}, ${Math.round(f.color[1] * 255)}, ${Math.round(f.color[2] * 255)})`,
    opacity: `${Math.max(0, Math.min(1, f.color[3]))}`,
  };
});

function rgbOpacity(color: readonly [number, number, number, number]): string {
  return `rgba(${Math.round(color[0] * 255)}, ${Math.round(color[1] * 255)}, ${Math.round(color[2] * 255)}, ${Math.max(0, Math.min(1, color[3]))})`;
}

const imageStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  const { image } = props.node;
  if (!f || !image) return {};
  const style: Record<string, string> = {
    opacity: `${Math.max(0, Math.min(1, f.color[3]))}`,
  };
  if (image.preserveAspect) style.objectFit = 'contain';
  else style.objectFit = 'fill';
  // Every non-white image tint in the three prefabs is neutral greyscale
  // (black masks, 0.824 railway, 0.257 Kalina silhouette).
  const needsTint = Math.abs(f.color[0] - 1) > 0.002
    || Math.abs(f.color[1] - 1) > 0.002
    || Math.abs(f.color[2] - 1) > 0.002;
  if (needsTint) {
    const lum = (f.color[0] + f.color[1] + f.color[2]) / 3;
    style.filter = `brightness(${lum})`;
  }
  if (flipTransform.value) style.transform = flipTransform.value;
  return style;
});

const textStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  const t = props.node.text;
  if (!f || !t) return {};
  const align = oldEdTextAlignment(t.alignment);
  const lineHeight = oldEdLineHeightPx(t.fontSize, t.lineSpacing, t.font.ratio);
  const style: Record<string, string> = {
    justifyContent: align.justifyContent,
    textAlign: align.textAlign,
    fontSize: `${t.fontSize}px`,
    lineHeight: `${lineHeight}px`,
    fontFamily: t.font.family,
    // UGUI fades the whole text graphic (glyph fill AND Shadow effect) via
    // m_Color.a. CSS text-shadow is independent of the fill colour's alpha, so
    // put alpha on element opacity and keep the fill/shadow opaque here.
    color: rgbOpacity([f.color[0], f.color[1], f.color[2], 1]),
    opacity: `${Math.max(0, Math.min(1, f.color[3]))}`,
  };
  if (t.shadow) {
    const c = t.shadow.color;
    const shadowColor = `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${c.a})`;
    style.textShadow = `${t.shadow.distance.x}px ${-t.shadow.distance.y}px 0 ${shadowColor}`;
  }
  return style;
});

const chineseThankEn = computed(() => (
  props.chineseThanks === true && props.node.path.endsWith('/Tex_ThankEn')
));
const displayedText = computed(() => {
  if (props.chineseThanks && props.node.path.endsWith('/Tex_Thank')) {
    return props.node.text?.textZh ?? '感    谢';
  }
  return props.node.text?.text ?? '';
});

const childWidth = computed(() => box.value.width);
const childHeight = computed(() => box.value.height);

// Runtime GunPic prefabs are instantiated as a child of the controller node,
// with localPosition=item.offset and localScale=item.scale (LoadGunPic).
const gunPicStyle = computed<Record<string, string>>(() => {
  const runtime = props.node.runtimeChild;
  const f = frame.value;
  if (!runtime || !f) return {} as Record<string, string>;
  const parentW = box.value.width;
  const parentH = box.value.height;
  const [pivotX, pivotY] = props.node.rect.pivot;
  const [ox, oy] = runtime.offset;
  const left = parentW * pivotX + ox - runtime.width * runtime.pivot[0];
  const top = parentH * (1 - pivotY) - oy - runtime.height * (1 - runtime.pivot[1]);
  return {
    left: `${left}px`,
    top: `${top}px`,
    width: `${runtime.width}px`,
    height: `${runtime.height}px`,
    transform: `scale(${runtime.scale[0]}, ${runtime.scale[1]})`,
    transformOrigin: `${runtime.pivot[0] * 100}% ${(1 - runtime.pivot[1]) * 100}%`,
  };
});
</script>

<template>
  <div v-if="frame" class="old-ed-node" :data-gid="node.id" :style="nodeStyle">
    <native-old-ed-light-canvas v-if="node.image && node.image.enabled && isTrainLight"
      :src="node.image.src"
      :stage-left="originX + box.left"
      :stage-top="originY + box.top"
      :width="box.width"
      :height="box.height"
      :render-scale="renderScale ?? 1"
      :stage-offset-x="stageOffsetX ?? 0" :stage-offset-y="stageOffsetY ?? 0"
      :flip-x="imageFlip.x" :flip-y="imageFlip.y" />
    <div v-else-if="node.image && node.image.enabled && node.image.slicedBorders"
      class="old-ed-image old-ed-sliced-vignette"
      :style="slicedImageStyle" :data-image="node.image.name"></div>
    <div v-else-if="node.image && node.image.enabled && node.image.kind === 'solid'"
      class="old-ed-image old-ed-solid-image"
      :style="solidImageStyle" :data-image="node.image.name"></div>
    <img v-else-if="node.image && node.image.enabled" class="old-ed-image"
      :class="{ 'old-ed-contain': node.image.preserveAspect }"
      :src="node.image.src" :alt="node.image.name" :style="imageStyle"
      draggable="false" decoding="async" />
    <img v-if="node.runtimeChild" class="old-ed-gunpic"
      :src="node.runtimeChild.src" :alt="node.runtimeChild.gunCode"
      :style="gunPicStyle" draggable="false" decoding="async" />
    <div v-if="node.text && (node.text.enabled || chineseThankEn) && displayedText !== ''"
      class="old-ed-textbox" :data-lanid="node.text.lanid ?? undefined"
      :style="textStyle">{{ displayedText }}</div>
    <native-old-ed-node v-for="child in visibleChildren" :key="child.id"
      :node="child" :children-map="childrenMap" :frames="frames"
      :parent-width="childWidth" :parent-height="childHeight"
      :origin-x="originX + box.left" :origin-y="originY + box.top"
      :timeline-time="timelineTime" :render-scale="renderScale ?? 1"
      :stage-offset-x="stageOffsetX ?? 0" :stage-offset-y="stageOffsetY ?? 0"
      :chinese-thanks="chineseThanks" />
  </div>
</template>

<style>
.old-ed-node {
  position: absolute;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  pointer-events: none;
  user-select: none;
}
.old-ed-image,
.old-ed-gunpic {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  width: 100%;
  height: 100%;
  max-width: none;
  margin: 0;
  padding: 0;
  border: 0;
  user-select: none;
  pointer-events: none;
}
.old-ed-image.old-ed-contain {
  object-fit: contain;
}
.old-ed-sliced-vignette {
  box-sizing: border-box;
}
.old-ed-gunpic {
  position: absolute;
  display: block;
  max-width: none;
}
.old-ed-textbox {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  white-space: pre-wrap;
  overflow: visible;
  font-kerning: normal;
  font-synthesis: none;
  font-weight: 400;
  font-style: normal;
  margin: 0;
  padding: 0;
  border: 0;
  overflow-wrap: break-word;
}
</style>
