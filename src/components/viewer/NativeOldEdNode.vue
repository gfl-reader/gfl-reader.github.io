<script setup lang="ts">
import { computed } from 'vue';

import {
  oldEdCssBox, oldEdLineHeightPx, oldEdTextAlignment,
  type OldEdNode, type OldEdNodeFrame,
} from '../../story/nativeOldEd';

defineOptions({ name: 'NativeOldEdNode' });

const props = defineProps<{
  node: OldEdNode;
  childrenMap: Record<string, OldEdNode[]>;
  frames: Record<string, OldEdNodeFrame>;
  parentWidth: number;
  parentHeight: number;
  /** Stage-space top-left of this node's parent content box. */
  originX: number;
  originY: number;
  /** Native Timeline clock in seconds (used by the custom light material). */
  timelineTime: number;
}>();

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
  // UGUI scales a RectTransform around its pivot. Timeline's CG track records 1→1.2.
  if (f.scale[0] !== 1 || f.scale[1] !== 1) {
    style.transform = `scale(${f.scale[0]}, ${f.scale[1]})`;
    style.transformOrigin = `${node.rect.pivot[0] * 100}% ${(1 - node.rect.pivot[1]) * 100}%`;
  }
  return style;
});

const isTrainLight = computed(() => props.node.image?.lightEffect === 'train-pass');
const lightBaseStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  if (!f) return {} as Record<string, string>;
  const alpha = Math.max(0, Math.min(1, f.color[3]));
  return {
    opacity: `${alpha}`,
    filter: 'grayscale(1) brightness(0.22)',
  };
});
/**
 * Native Material "light" (UI/UI-LightMove, shader asset_shader.ab):
 * _BaseColor black, _Color white, _SpecColor .757, _SpecPower 5, _SpecGloss 1.5,
 * _SpecFinal .55, _lightY .5, _lightZ 5, _Speed 150 px/s, _ControlX 1,
 * _ScreenWidth 2048. The train-pass portraits are kept as a dim monochrome
 * base and light up as the moving specular stripe sweeps across at 150 px/s.
 */
const lightSpecStyle = computed<Record<string, string>>(() => {
  const f = frame.value;
  if (!f) return {} as Record<string, string>;
  const width = 2048;
  const speed = 150;
  const beamGlobal = (((props.timelineTime * speed) % width) + width) % width;
  const beamLocal = beamGlobal - props.originX - box.value.left;
  const opacity = Math.max(0, Math.min(1, f.color[3]));
  return {
    opacity: `${opacity}`,
    filter: 'grayscale(1) brightness(1.75) contrast(1.15)',
    WebkitMaskImage: `radial-gradient(ellipse 185px 1050px at ${beamLocal}px 50%, rgba(0,0,0,1) 0%, rgba(0,0,0,.92) 24%, rgba(0,0,0,.4) 55%, transparent 78%)`,
    maskImage: `radial-gradient(ellipse 185px 1050px at ${beamLocal}px 50%, rgba(0,0,0,1) 0%, rgba(0,0,0,.92) 24%, rgba(0,0,0,.4) 55%, transparent 78%)`,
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
  if (image.flipX) {
    style.transform = 'scaleX(-1)';
  }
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
    <template v-if="node.image && node.image.enabled && isTrainLight">
      <img class="old-ed-image" :src="node.image.src" :alt="node.image.name"
        :style="lightBaseStyle" draggable="false" decoding="async" />
      <img class="old-ed-image old-ed-light-spec" :src="node.image.src"
        :alt="`${node.image.name} light`" :style="lightSpecStyle"
        draggable="false" decoding="async" />
    </template>
    <img v-else-if="node.image && node.image.enabled" class="old-ed-image"
      :class="{ 'old-ed-contain': node.image.preserveAspect }"
      :src="node.image.src" :alt="node.image.name" :style="imageStyle"
      draggable="false" decoding="async" />
    <img v-if="node.runtimeChild" class="old-ed-gunpic"
      :src="node.runtimeChild.src" :alt="node.runtimeChild.gunCode"
      :style="gunPicStyle" draggable="false" decoding="async" />
    <div v-if="node.text && node.text.enabled && node.text.text !== ''"
      class="old-ed-textbox" :data-lanid="node.text.lanid ?? undefined"
      :style="textStyle">{{ node.text.text }}</div>
    <native-old-ed-node v-for="child in visibleChildren" :key="child.id"
      :node="child" :children-map="childrenMap" :frames="frames"
      :parent-width="childWidth" :parent-height="childHeight"
      :origin-x="originX + box.left" :origin-y="originY + box.top"
      :timeline-time="timelineTime" />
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
