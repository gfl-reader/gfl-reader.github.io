<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref,
} from 'vue';

import {
  NATIVE_OLD_ED, clampOldEd, evaluateOldEdNode, getNativeOldEd,
  oldEdLyricTimelineTime, poincareLyricRevealOpacity,
  isOldEdLyricNode, isOldEdLyricsBranch, oldEdCssBox, oldEdLineHeightPx,
  oldEdTextAlignment, sampleOldEdHermite, sampleOldEdLinear,
  type NativeOldEdId, type OldEdHermiteKey, type OldEdNode, type OldEdNodeFrame,
} from '../../story/nativeOldEd';
import { SLOW_SHOCK_CREDITS, easeSlowShockTween, clamp01 } from '../../story/slowShockCredits';
import NativeOldEdNode from './NativeOldEdNode.vue';

const props = defineProps<{
  endingId: NativeOldEdId;
  /** performance.now() when the raw BGM line actually started the ED song. */
  songStartedAt: number | null;
  /** Present for the blocking Credits2 presentation; omitted for early floating lyrics. */
  creditsStartedAt?: number | null;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  /** The full native prefab timeline reached its last closing card. */
  (event: 'complete'): void;
}>();

const ending = getNativeOldEd(props.endingId);
const isFull = computed(() => typeof props.creditsStartedAt === 'number');
const rootEl = ref<HTMLElement | null>(null);
const nowMs = ref(typeof performance === 'undefined' ? 0 : performance.now());
const stageScale = ref(1);
let rafHandle: number | undefined;
let resizeObserver: ResizeObserver | undefined;
let completeSent = false;

const childrenMap: Record<string, OldEdNode[]> = {};
for (const node of ending.nodes) {
  if (node.parent) {
    (childrenMap[node.parent] ??= []).push(node);
  }
}
const rootNodes = ending.nodes.filter((node) => node.parent === null);
const nodeById: Record<string, OldEdNode> = {};
for (const node of ending.nodes) nodeById[node.id] = node;

const creditsTime = computed(() => {
  if (typeof props.creditsStartedAt !== 'number') return -1;
  return (nowMs.value - props.creditsStartedAt) / 1000;
});
const songTime = computed(() => {
  if (typeof props.songStartedAt !== 'number') return -1;
  return (nowMs.value - props.songStartedAt) / 1000;
});
const lyricTime = computed(() => {
  const sourceTime = typeof props.songStartedAt === 'number' ? songTime.value : creditsTime.value;
  return oldEdLyricTimelineTime(props.endingId, sourceTime);
});
/**
 * Poincaré keeps its lyric schedule running on the actual song clock from 6s
 * elapsed, but the blocking prefab does not fade those lyrics onto screen
 * until its opening voice cast and ED credit cards are gone plus the native
 * spacing between them. The early floating layer has no opening ED cards and
 * is not gated; its lyrics simply follow the same tracked song clock.
 */
const lyricRevealOpacity = computed(() => (
  props.endingId === '2021summer' && isFull.value
    ? poincareLyricRevealOpacity(creditsTime.value)
    : 1
));

const frames = computed<Record<string, OldEdNodeFrame>>(() => {
  const result: Record<string, OldEdNodeFrame> = {};
  if (!isFull.value) return result;
  for (const node of ending.nodes) {
    const isLyrics = isOldEdLyricsBranch(node);
    const t = isLyrics ? lyricTime.value : creditsTime.value;
    const frame = evaluateOldEdNode(node, t);
    if (isLyrics && lyricRevealOpacity.value < 1) {
      frame.color[3] *= lyricRevealOpacity.value;
    }
    result[node.id] = frame;
  }
  return result;
});

const floatingLyrics = computed(() => {
  if (isFull.value || typeof props.songStartedAt !== 'number') return [];
  const items = [];
  for (const node of ending.nodes) {
    if (!isOldEdLyricNode(node) || !node.text) continue;
    const frame = evaluateOldEdNode(node, lyricTime.value);
    if (frame.color[3] <= 0.0001) continue;
    const box = oldEdCssBox(node, frame, 2048, 1152);
    const align = oldEdTextAlignment(node.text.alignment);
    const lineHeight = oldEdLineHeightPx(node.text.fontSize, node.text.lineSpacing, node.text.font.ratio);
    const shadow = node.text.shadow;
    const textStyle: Record<string, string> = {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      justifyContent: align.justifyContent,
      textAlign: align.textAlign,
      fontSize: `${node.text.fontSize}px`,
      lineHeight: `${lineHeight}px`,
      fontFamily: node.text.font.family,
      color: `rgb(${Math.round(frame.color[0] * 255)}, ${Math.round(frame.color[1] * 255)}, ${Math.round(frame.color[2] * 255)})`,
      opacity: `${clampOldEd(frame.color[3])}`,
    };
    if (shadow) {
      const c = shadow.color;
      textStyle.textShadow = `${shadow.distance.x}px ${-shadow.distance.y}px 0 rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${c.a})`;
    }
    items.push({ key: node.id, text: node.text.text, style: textStyle });
  }
  return items;
});

const stageStyle = computed(() => ({
  transform: `translate(-50%, -50%) scale(${stageScale.value})`,
}));

function measureStage() {
  const el = rootEl.value;
  if (!el) return;
  const { width, height } = el.getBoundingClientRect();
  if (width > 0 && height > 0) {
    stageScale.value = Math.min(width / 2048, height / 1152);
  }
}

function tick(now: number) {
  nowMs.value = now;
  if (isFull.value && !completeSent && creditsTime.value >= ending.native.visibleEndSeconds) {
    completeSent = true;
    emit('complete');
  }
  rafHandle = requestAnimationFrame(tick);
}

// ---------- Shared native Produce Animator template (Sunborn / Mica Team) ----------
const TPL = SLOW_SHOCK_CREDITS.intro;
const produceTime = computed(() => creditsTime.value);
const produceLocal = computed(() => produceTime.value - ending.produce.start);
const produceVisible = computed(() => isFull.value
  && produceTime.value >= ending.produce.start
  && produceTime.value < ending.produce.end
  && ending.produce.alpha.length > 0
  && clampOldEd(sampleOldEdHermite(ending.produce.alpha, produceTime.value)) > 0);
const produceAlpha = computed(() => (produceVisible.value
  ? clampOldEd(sampleOldEdHermite(ending.produce.alpha, produceTime.value)) : 0));

function boxStyle(
  pivotX: number,
  pivotY: number,
  width: number,
  height: number,
  pivotU: number,
  pivotV: number,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    left: `${1024 + pivotX - pivotU * width}px`,
    top: `${576 - pivotY - (1 - pivotV) * height}px`,
    width: `${width}px`,
    height: `${height}px`,
    ...extra,
  };
}

function tweenValue(
  item: { pivotX: number; pivotY: number; tweens: ReadonlyArray<{
    mode: number; duration: number; delay: number; from: number; to: number; ease: number;
  }> },
  mode: number,
  fallback: number,
  localTime: number,
): number {
  const matching = item.tweens.filter((tween) => tween.mode === mode);
  if (matching.length === 0) return fallback;
  let value = fallback;
  matching.forEach((tween) => {
    const progress = tween.duration > 0 ? clamp01((localTime - tween.delay) / tween.duration) : 1;
    value = tween.from + (tween.to - tween.from) * easeSlowShockTween(tween.ease, progress);
  });
  return value;
}

const sunbornRender = computed(() => {
  if (!produceVisible.value) return [];
  const local = produceLocal.value;
  const sun = TPL.sunborn;
  const curves = sun.curves as unknown as Record<string, Array<[number, number]>>;
  const picDy = sampleOldEdLinear(sun.picDy as unknown as Array<[number, number]>, local);
  return sun.elements.map((el) => {
    const base = el.scaleCurve;
    const sx = sampleOldEdLinear(curves[String(base)], local);
    const sy = sampleOldEdLinear(curves[String(base + 1)], local);
    return {
      key: el.key,
      src: el.src,
      name: el.name,
      style: boxStyle(sun.centerX + el.anchorX, sun.centerY + picDy + el.anchorY, el.width, el.height, el.pivotU, el.pivotV, {
        transform: `scale(${sx}, ${sy})`,
        transformOrigin: `${el.pivotU * 100}% ${el.pivotV * 100}%`,
      }),
    };
  });
});
const sunbornNameRender = computed(() => {
  if (!produceVisible.value) return null;
  const sun = TPL.sunborn;
  const curves = sun.curves as unknown as Record<string, Array<[number, number]>>;
  const alpha = clampOldEd(sampleOldEdLinear(curves[String(sun.name.alphaCurve)], produceLocal.value));
  if (alpha <= 0) return null;
  return {
    src: sun.name.src,
    style: boxStyle(sun.centerX + sun.name.x, sun.centerY + sun.name.y, sun.name.width, sun.name.height, 0.5, 0.5, { opacity: `${alpha}` }),
  };
});
const micaRender = computed(() => {
  if (!produceVisible.value) return [];
  const local = produceLocal.value;
  const { mica } = TPL;
  const curves = mica.curves as unknown as Record<string, Array<[number, number]>>;
  const scaleX = sampleOldEdLinear(curves['0'], local);
  const scaleY = sampleOldEdLinear(curves['1'], local);
  const picY = sampleOldEdLinear(curves['31'], local);
  return mica.elements.map((el) => {
    const cx = sampleOldEdLinear(curves[String(el.curveX)], local);
    const cy = sampleOldEdLinear(curves[String(el.curveY)], local);
    const width = scaleX * sampleOldEdLinear(curves[String(el.curveW)], local);
    const height = scaleY * sampleOldEdLinear(curves[String(el.curveH)], local);
    return {
      key: el.key,
      src: el.src,
      name: el.name,
      style: boxStyle(mica.centerX + scaleX * cx, mica.centerY + picY + scaleY * cy, width, height, 0.5, 0.5),
    };
  });
});
const micaNameRender = computed(() => {
  if (!produceVisible.value) return null;
  const { mica } = TPL;
  const curves = mica.curves as unknown as Record<string, Array<[number, number]>>;
  const alpha = clampOldEd(sampleOldEdLinear(curves[String(mica.name.alphaCurve)], produceLocal.value));
  if (alpha <= 0) return null;
  return {
    src: mica.name.src,
    style: boxStyle(mica.centerX + mica.name.x, mica.centerY + mica.name.y, mica.name.width, mica.name.height, 0.5, 0.5, { opacity: `${alpha}` }),
  };
});

onMounted(() => {
  measureStage();
  nextTick(measureStage);
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measureStage);
    if (rootEl.value) resizeObserver.observe(rootEl.value);
  }
  rafHandle = requestAnimationFrame(tick);
});
onUnmounted(() => {
  if (rafHandle !== undefined) cancelAnimationFrame(rafHandle);
  resizeObserver?.disconnect();
});
</script>

<template>
  <div v-if="isFull" ref="rootEl" class="old-ed-root old-ed-full" aria-hidden="true">
    <div class="old-ed-stage" :style="stageStyle">
      <native-old-ed-node v-for="node in rootNodes" :key="node.id"
        :node="node" :children-map="childrenMap" :frames="frames"
        :parent-width="2048" :parent-height="1152"
        :origin-x="0" :origin-y="0" :timeline-time="creditsTime" />
      <div v-if="produceVisible" class="old-ed-produce" :style="{ opacity: `${produceAlpha}` }">
        <div class="old-ed-sunborn">
          <img v-for="item in sunbornRender" :key="item.key" :src="item.src" :alt="item.name"
            :style="item.style" draggable="false" />
          <img v-if="sunbornNameRender" :src="sunbornNameRender.src" alt="Sunborn"
            :style="sunbornNameRender.style" draggable="false" />
        </div>
        <div class="old-ed-mica">
          <img v-for="item in micaRender" :key="item.key" :src="item.src" :alt="item.name"
            :style="item.style" draggable="false" />
          <img v-if="micaNameRender" :src="micaNameRender.src" alt="Mica Team"
            :style="micaNameRender.style" draggable="false" />
        </div>
      </div>
    </div>
  </div>
  <div v-else ref="rootEl" class="old-ed-root old-ed-float" aria-hidden="true">
    <div class="old-ed-stage" :style="stageStyle">
      <div v-for="line in floatingLyrics" :key="line.key" class="old-ed-node" :data-floating-lyric="line.key">
        <div class="old-ed-textbox" :style="line.style">{{ line.text }}</div>
      </div>
    </div>
  </div>
</template>

<style>
@font-face {
  font-family: 'OldEdBorda';
  src: url('/fonts/old-ed/OldEd-Borda.otf') format('opentype');
  font-display: swap;
}
@font-face {
  font-family: 'OldEdFangzheng';
  src: url('/fonts/old-ed/OldEd-FZYaSong.ttf') format('truetype');
  font-display: swap;
}
@font-face {
  font-family: 'OldEdNoto';
  src: url('/fonts/old-ed/OldEd-NotoDemi.otf') format('opentype');
  font-display: swap;
}
@font-face {
  font-family: 'OldEdMohave';
  src: url('/fonts/old-ed/OldEd-Mohave.otf') format('opentype');
  font-display: swap;
}
.old-ed-root {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}
.old-ed-root.old-ed-full {
  z-index: 20;
  background: #000;
  pointer-events: auto;
}
.old-ed-root.old-ed-float {
  z-index: 19;
}
.old-ed-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 2048px;
  height: 1152px;
  transform-origin: 50% 50%;
  background: #000;
  overflow: hidden;
}
.old-ed-float .old-ed-stage {
  /* Early karaoke floats over the still-running final story scene. */
  background: transparent;
}
.old-ed-produce {
  position: absolute;
  inset: 0;
  width: 2048px;
  height: 1152px;
  pointer-events: none;
}
.old-ed-produce img {
  position: absolute;
  display: block;
  max-width: none;
  margin: 0;
  padding: 0;
  border: 0;
  user-select: none;
  pointer-events: none;
}
</style>
