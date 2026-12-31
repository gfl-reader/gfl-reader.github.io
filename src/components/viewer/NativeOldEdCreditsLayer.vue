<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref,
} from 'vue';

import {
  NATIVE_OLD_ED, clampOldEd, evaluateOldEdNode, getNativeOldEd,
  oldEdLyricNodeTimelineTime, oldEdSongEndTimelineSeconds, poincareLyricRevealOpacity,
  poincareLyricOpacity, poincareLyricsBranchActive,
  isOldEdLyricNode, isOldEdLyricsBranch, oldEdCssBox, oldEdLineHeightPx,
  oldEdTextAlignment, sampleOldEdHermite, sampleOldEdLinear,
  type NativeOldEdId, type OldEdNode, type OldEdNodeFrame,
} from '../../story/nativeOldEd';
import { SLOW_SHOCK_CREDITS } from '../../story/slowShockCredits';
import { isCompactViewport } from '../../story/readerLayout';
import { settings } from '../../story/settings';
import { forceLandscapeActive, logicalViewportSize } from '../../story/viewport';
import { samplePoincareLogoFrame, type PoincareLogoLayerFrame } from '../../story/poincareLogoAnimation';
import CgEffectsLayer from './CgEffectsLayer.vue';
import NativeOldEdNode from './NativeOldEdNode.vue';

const props = defineProps<{
  endingId: NativeOldEdId;
  /** performance.now() when the raw BGM line actually started the ED song. */
  songStartedAt: number | null;
  /** Present for the blocking Credits2 presentation; omitted for early floating lyrics. */
  creditsStartedAt?: number | null;
  /** performance.now() timestamp when a non-looping ED song ends naturally. */
  songEndsAt?: number | null;
  /** Whether sparks were already running in the story before credits opened. */
  sparkCarried?: boolean;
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
const stageOffsetX = ref(0);
const stageOffsetY = ref(0);
const stagePlacement = ref<Record<string, string>>({});
let rafHandle: number | undefined;
let resizeObserver: ResizeObserver | undefined;
let completeSent = false;

const childrenMap: Record<string, OldEdNode[]> = {};
ending.nodes.forEach((node) => {
  if (node.parent) {
    (childrenMap[node.parent] ??= []).push(node);
  }
});
const rootNodes = ending.nodes.filter((node) => node.parent === null);
const nodeById: Record<string, OldEdNode> = {};
ending.nodes.forEach((node) => {
  nodeById[node.id] = node;
});

const creditsTime = computed(() => {
  if (typeof props.creditsStartedAt !== 'number') return -1;
  return (nowMs.value - props.creditsStartedAt) / 1000;
});
const songTime = computed(() => {
  if (typeof props.songStartedAt !== 'number') return -1;
  return (nowMs.value - props.songStartedAt) / 1000;
});
const lyricSourceTime = computed(() => (
  typeof props.songStartedAt === 'number' ? songTime.value : creditsTime.value
));
function lyricTimeForNode(node: OldEdNode): number {
  return oldEdLyricNodeTimelineTime(props.endingId, node.path, lyricSourceTime.value);
}
/**
 * Native prefab Timeline clock: logo, opening credits, portraits, closing
 * cards and the Many thanks card all run from the Credits2 cue, never from the
 * earlier song start. Only lyric graphics are timed on the audible song clock.
 */
const FIXED_POINT_SONG_TIME_PATHS = new Set([
  'Background1',
  'Background2',
]);
const isSongClockNode = (node: OldEdNode) => {
  // Lyric graphics and the Fixed Point background/portrait roll play on the
  // audible song clock so they line up with the ED song; every other node
  // (logo, CGs, opening cards, thank card) plays the authored credits
  // sequence on the prefab clock instead.
  if (props.endingId === '2022winter') {
    if (node.path.startsWith('Lyrics/')) return true;
    if (node.path.startsWith('Character/')) return true;
    if (FIXED_POINT_SONG_TIME_PATHS.has(node.name)) return true;
  }
  return false;
};
const timelineTime = computed(() => {
  if (!isFull.value || typeof props.songStartedAt !== 'number') return creditsTime.value;
  if (props.endingId === '2022summer') return songTime.value - 1;
  return creditsTime.value;
}); const lyricRevealOpacity = computed(() => {
  if (!isFull.value) return 1;
  if (props.endingId === '2021summer') {
    return poincareLyricRevealOpacity(creditsTime.value);
  }
  return 1;
});

const chineseThanks = computed(() => settings.language === 'zh');
const closingNode = ending.nodes.find((node) => node.path === 'ThankAgain');
const closingStartSeconds = typeof closingNode?.act?.[0]?.[0] === 'number'
  ? closingNode.act[0][0]
  : null;
/** Credits-timeline coordinate of the natural song end (non-looping only). */
const songEndTimelineSeconds = computed(() => {
  if (typeof props.songEndsAt !== 'number'
    || typeof props.creditsStartedAt !== 'number'
    || typeof props.songStartedAt !== 'number') {
    return null;
  }
  return oldEdSongEndTimelineSeconds(props.creditsStartedAt, props.songEndsAt);
});
/** Hold the closing card until the non-looping song ends (or the normal end). */
const effectiveEndSeconds = computed(() => Math.max(
  ending.native.visibleEndSeconds,
  songEndTimelineSeconds.value ?? Number.NEGATIVE_INFINITY,
));
const closingOverride = computed(() => {
  const base = NATIVE_OLD_ED.closingAnimator;
  if (closingStartSeconds === null) return base;
  return {
    ...base,
    cardSeconds: Math.max(
      base.cardSeconds ?? (ending.native.visibleEndSeconds - closingStartSeconds),
      effectiveEndSeconds.value - closingStartSeconds,
    ),
  };
});
/**
 * Fixed Point ED credit CanvasGroup fades out at credits time 18.65s; lyrics
 * should only become visible after that.
 */
const fixedPointLyricVisibilityGate = computed(() => {
  if (props.endingId !== '2022winter') return 1;
  return clampOldEd((creditsTime.value - 18.65) / 0.5);
});

const THANKS_LYRIC_FADE_SECONDS = 0.5;
const thanksNode = ending.nodes.find((node) => node.path === 'Thanks' || node.name === 'Thanks');
const thanksActStartSeconds = typeof thanksNode?.act?.[0]?.[0] === 'number'
  ? thanksNode.act[0][0]
  : null;
/** Fade full-stage lyric content out over 0.5s ending at the Thanks act start. */
const thanksLyricFadeOpacity = computed(() => {
  if (!isFull.value || thanksActStartSeconds === null) return 1;
  return clampOldEd((thanksActStartSeconds - timelineTime.value) / THANKS_LYRIC_FADE_SECONDS);
});

const frames = computed<Record<string, OldEdNodeFrame>>(() => {
  const result: Record<string, OldEdNodeFrame> = {};
  if (!isFull.value) return result;
  ending.nodes.forEach((node) => {
    const isLyrics = isOldEdLyricsBranch(node);
    let t: number;
    if (isLyrics) {
      t = lyricTimeForNode(node);
    } else if (props.endingId === '2022winter' && isSongClockNode(node)) {
      t = songTime.value + 0.55;
    } else {
      t = timelineTime.value;
    }
    const frame = evaluateOldEdNode(node, t, closingOverride.value);
    if (node.path === 'ThankAgain' && closingStartSeconds !== null) {
      frame.ownActive = timelineTime.value >= closingStartSeconds
        && timelineTime.value < effectiveEndSeconds.value;
    }
    if (isLyrics && props.endingId === '2021summer') {
      if (node.path === 'Lyrics') {
        frame.ownActive = poincareLyricsBranchActive(lyricSourceTime.value);
      } else if (node.path.startsWith('Lyrics/')) {
        frame.color[3] = poincareLyricOpacity(node, lyricSourceTime.value);
      }
    }
    if (isLyrics && lyricRevealOpacity.value < 1) {
      frame.color[3] *= lyricRevealOpacity.value;
    }
    if (isLyrics && props.endingId === '2022winter' && fixedPointLyricVisibilityGate.value < 1) {
      frame.color[3] *= fixedPointLyricVisibilityGate.value;
    }
    if (isLyrics && thanksLyricFadeOpacity.value < 1) {
      frame.color[3] *= thanksLyricFadeOpacity.value;
    }
    result[node.id] = frame;
  });
  return result;
});

const floatingLyrics = computed(() => {
  if (isFull.value || typeof props.songStartedAt !== 'number') return [];
  // Fixed Point's lyrics belong only to its Credits2 presentation and are
  // revealed after the opening credits sequence; do not float them over the
  // preceding ending prose before the credits roll opens.
  if (props.endingId === '2022winter') return [];
  const items: Array<{ key: string; text: string; style: Record<string, string> }> = [];
  ending.nodes.forEach((node) => {
    if (!isOldEdLyricNode(node) || !node.text) return;
    const frame = evaluateOldEdNode(node, lyricTimeForNode(node));
    if (props.endingId === '2021summer') {
      frame.color[3] = poincareLyricOpacity(node, lyricSourceTime.value);
    }
    if (frame.color[3] <= 0.0001) return;
    const box = oldEdCssBox(node, frame, 2048, 1152);
    const align = oldEdTextAlignment(node.text.alignment);
    const lineHeight = oldEdLineHeightPx(
      node.text.fontSize,
      node.text.lineSpacing,
      node.text.font.ratio,
    );
    const { shadow } = node.text;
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
  });
  return items;
});

const stageStyle = computed(() => ({
  ...stagePlacement.value,
  transform: `translate(-50%, -50%) scale(${stageScale.value})`,
}));

/**
 * Poincaré's opening Logo is the native 3D mesh composition recreated as
 * full-alpha layers (poincare-logo-ring.png, poincare-logo-brush.png,
 * poincare-logo-title-poincare.png, poincare-logo-title-recurrence.png) and
 * animated with the installed huodong_cl_dh Animator clip (0.483333-3.5s
 * activation, 2.25s clip then held final pose).
 */
const poincareLogoFrame = computed(() => (
  props.endingId === '2021summer' && isFull.value
    ? samplePoincareLogoFrame(creditsTime.value)
    : null
));
function poincareLayerStyle(layer: PoincareLogoLayerFrame): Record<string, string> {
  return {
    left: `${layer.left}px`,
    top: `${layer.top}px`,
    width: `${layer.width}px`,
    height: `${layer.height}px`,
    opacity: `${layer.opacity}`,
    transform: layer.transform,
    ...(layer.transformOrigin ? { transformOrigin: layer.transformOrigin } : {}),
  };
}
const poincareLogoLayers = computed(() => {
  const frame = poincareLogoFrame.value;
  if (!frame) return null;
  return {
    ring: { src: frame.ring.src, style: poincareLayerStyle(frame.ring) },
    brush: { src: frame.brush.src, style: poincareLayerStyle(frame.brush) },
    titlePoincare: {
      src: frame.titlePoincare.src,
      style: poincareLayerStyle(frame.titlePoincare),
    },
    titleRecurrence: {
      src: frame.titleRecurrence.src,
      style: poincareLayerStyle(frame.titleRecurrence),
    },
  };
});

function measureStage() {
  const el = rootEl.value;
  const innerWidth = window.innerWidth || 0;
  const innerHeight = window.innerHeight || 0;
  const logical = logicalViewportSize(innerWidth, innerHeight);
  const forceLandscape = forceLandscapeActive();
  const compact = typeof document !== 'undefined'
    && (document.documentElement.dataset.logicalCompact === 'true'
      || forceLandscape
      || isCompactViewport(logical.width, logical.height));
  const geometry = credits2StageGeometry({
    width: el?.clientWidth || 0,
    height: el?.clientHeight || 0,
    innerWidth,
    innerHeight,
    logicalWidth: logical.width,
    logicalHeight: logical.height,
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
    visualViewport: window.visualViewport,
    forceLandscape,
    compact,
  });
  stageScale.value = geometry.scale;
  stageOffsetX.value = geometry.offsetX;
  stageOffsetY.value = geometry.offsetY;
  // Only compact/mobile/rotated layouts get explicit left/top; desktop keeps
  // the native CSS 50%/50% + translate(-50%,-50%) scale(...) positioning.
  stagePlacement.value = geometry.left === null || geometry.top === null
    ? {}
    : { left: `${geometry.left}px`, top: `${geometry.top}px` };
}

function onViewportResize() {
  measureStage();
}

function tick(now: number) {
  nowMs.value = now;
  if (isFull.value && !completeSent && timelineTime.value >= effectiveEndSeconds.value) {
    completeSent = true;
    emit('complete');
  }
  rafHandle = requestAnimationFrame(tick);
}

// ---------- Shared native Produce Animator template (Sunborn / Mica Team) ----------
const TPL = SLOW_SHOCK_CREDITS.intro;
const produceTime = computed(() => timelineTime.value);
const produceLocal = computed(() => produceTime.value - ending.produce.start);
const produceVisible = computed(() => isFull.value
  && produceTime.value >= ending.produce.start
  && produceTime.value < ending.produce.end
  && ending.produce.alpha.length > 0
  && clampOldEd(sampleOldEdHermite(ending.produce.alpha, produceTime.value)) > 0);
const produceAlpha = computed(() => (produceVisible.value
  ? clampOldEd(sampleOldEdHermite(ending.produce.alpha, produceTime.value)) : 0));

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
      style: boxStyle(
        sun.centerX + el.anchorX,
        sun.centerY + picDy + el.anchorY,
        el.width,
        el.height,
        el.pivotU,
        el.pivotV,
        {
          transform: `scale(${sx}, ${sy})`,
          transformOrigin: `${el.pivotU * 100}% ${el.pivotV * 100}%`,
        },
      ),
    };
  });
});
const sunbornNameRender = computed(() => {
  if (!produceVisible.value) return null;
  const sun = TPL.sunborn;
  const curves = sun.curves as unknown as Record<string, Array<[number, number]>>;
  const alpha = clampOldEd(
    sampleOldEdLinear(curves[String(sun.name.alphaCurve)], produceLocal.value),
  );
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
      style: boxStyle(
        mica.centerX + scaleX * cx,
        mica.centerY + picY + scaleY * cy,
        width,
        height,
        0.5,
        0.5,
      ),
    };
  });
});
const micaNameRender = computed(() => {
  if (!produceVisible.value) return null;
  const { mica } = TPL;
  const curves = mica.curves as unknown as Record<string, Array<[number, number]>>;
  const alpha = clampOldEd(
    sampleOldEdLinear(curves[String(mica.name.alphaCurve)], produceLocal.value),
  );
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
  window.addEventListener('resize', onViewportResize);
  window.addEventListener('orientationchange', onViewportResize);
  window.visualViewport?.addEventListener('resize', onViewportResize);
  window.visualViewport?.addEventListener('scroll', onViewportResize);
  rafHandle = requestAnimationFrame(tick);
});
onUnmounted(() => {
  if (rafHandle !== undefined) cancelAnimationFrame(rafHandle);
  resizeObserver?.disconnect();
  window.removeEventListener('resize', onViewportResize);
  window.removeEventListener('orientationchange', onViewportResize);
  window.visualViewport?.removeEventListener('resize', onViewportResize);
  window.visualViewport?.removeEventListener('scroll', onViewportResize);
});
</script>

<script lang="ts">
export function boxStyle(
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

/**
 * Physical-display geometry for the two native 2048x1152 Credits2 stages.
 *
 * Desktop keeps the exact native CSS `left: 50%; top: 50%` +
 * `translate(-50%, -50%) scale(stageScale)`. Compact/mobile/rotated viewports
 * instead derive the center and fit scale from the visible physical display
 * (visualViewport + screen + forced-landscape rotation): the browser's layout
 * viewport (`clientWidth/clientHeight`, `innerWidth/innerHeight`, `100dvh`
 * minus Safari bottom chrome) can differ from the physical screen center and
 * push the closing "Many thanks." card toward a corner.
 */
export interface Credits2StageGeometryInput {
  /** rootEl.clientWidth / clientHeight (0 is possible before first layout). */
  width: number;
  height: number;
  innerWidth: number;
  innerHeight: number;
  /** logicalViewportSize() output (swapped #app box under forced landscape). */
  logicalWidth: number;
  logicalHeight: number;
  screenWidth?: number;
  screenHeight?: number;
  visualViewport?: {
    width: number;
    height: number;
    offsetLeft: number;
    offsetTop: number;
    scale?: number;
  } | null;
  /** html.force-landscape is actively rotating #app 90deg. */
  forceLandscape: boolean;
  /** Compact/phone or rotated layout. */
  compact: boolean;
}

export interface Credits2StageGeometry {
  scale: number;
  /** null on desktop: keep CSS left:50%; top:50% unchanged. */
  left: number | null;
  top: number | null;
  transform: string;
  /** Top-left of the scaled 2048x1152 stage in rootEl coordinates. */
  offsetX: number;
  offsetY: number;
}

export const CREDITS2_STAGE_WIDTH = 2048;
export const CREDITS2_STAGE_HEIGHT = 1152;

function positive(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function credits2StageGeometry(input: Credits2StageGeometryInput): Credits2StageGeometry {
  const {
    width, height, innerWidth, innerHeight, logicalWidth, logicalHeight,
    screenWidth, screenHeight, visualViewport, forceLandscape, compact,
  } = input;
  const fallbackW = positive(logicalWidth, positive(innerWidth, positive(screenWidth, 1920)));
  const fallbackH = positive(logicalHeight, positive(innerHeight, positive(screenHeight, 1080)));
  const rootWidth = positive(width, fallbackW);
  const rootHeight = positive(height, fallbackH);

  // Desktop reference: CSS 50%/50% + translate(-50%,-50%) scale(...) untouched.
  if (!compact) {
    const scale = Math.min(rootWidth / CREDITS2_STAGE_WIDTH, rootHeight / CREDITS2_STAGE_HEIGHT);
    return {
      scale,
      left: null,
      top: null,
      transform: `translate(-50%, -50%) scale(${scale})`,
      offsetX: (rootWidth - CREDITS2_STAGE_WIDTH * scale) / 2,
      offsetY: (rootHeight - CREDITS2_STAGE_HEIGHT * scale) / 2,
    };
  }

  const vvWidth = positive(visualViewport?.width, 0);
  const vvHeight = positive(visualViewport?.height, 0);
  const vvLeft = visualViewport?.offsetLeft ?? 0;
  const vvTop = visualViewport?.offsetTop ?? 0;
  const sw = positive(screenWidth, 0);
  const sh = positive(screenHeight, 0);
  const hasScreen = sw > 0 && sh > 0;
  const fallbackLong = Math.max(rootWidth, rootHeight, innerWidth, innerHeight);
  const fallbackShort = Math.min(rootWidth, rootHeight, innerWidth, innerHeight);
  const screenLong = hasScreen ? Math.max(sw, sh) : fallbackLong;
  const screenShort = hasScreen ? Math.min(sw, sh) : fallbackShort;

  // Visible display rect in physical screen axes (portrait axes when rotated).
  const widthFallback = forceLandscape ? screenShort : screenLong;
  const heightFallback = forceLandscape ? screenLong : screenShort;
  const physicalVisibleWidth = positive(vvWidth, positive(innerWidth, widthFallback));
  const physicalVisibleHeight = positive(vvHeight, positive(innerHeight, heightFallback));
  const physicalCenterX = vvLeft + physicalVisibleWidth / 2;
  const physicalCenterY = vvTop + physicalVisibleHeight / 2;

  // Map the visible rect and center into rootEl's logical axes. Forced
  // landscape applies rotate(90deg) translateY(-100%) from #app's top left:
  // logical (x, y) -> physical (rootHeight - y, x), so the inverse is
  // logical (x, y) = (physicalY, rootHeight - physicalX).
  const visibleLogicalWidth = forceLandscape ? physicalVisibleHeight : physicalVisibleWidth;
  const visibleLogicalHeight = forceLandscape ? physicalVisibleWidth : physicalVisibleHeight;
  const left = forceLandscape ? physicalCenterY : physicalCenterX;
  const top = forceLandscape ? rootHeight - physicalCenterX : physicalCenterY;
  const scale = Math.min(
    visibleLogicalWidth / CREDITS2_STAGE_WIDTH,
    visibleLogicalHeight / CREDITS2_STAGE_HEIGHT,
  );

  return {
    scale,
    left,
    top,
    transform: `translate(-50%, -50%) scale(${scale})`,
    offsetX: left - (CREDITS2_STAGE_WIDTH * scale) / 2,
    offsetY: top - (CREDITS2_STAGE_HEIGHT * scale) / 2,
  };
}
</script>

<template>
  <div v-if="isFull" ref="rootEl" class="old-ed-root old-ed-full" aria-hidden="true">
    <div class="old-ed-stage" :style="stageStyle">
      <native-old-ed-node v-for="node in rootNodes" :key="node.id"
        :node="node" :children-map="childrenMap" :frames="frames"
        :parent-width="2048" :parent-height="1152"
        :origin-x="0" :origin-y="0" :timeline-time="creditsTime"
        :render-scale="stageScale"
        :stage-offset-x="stageOffsetX" :stage-offset-y="stageOffsetY"
        :chinese-thanks="chineseThanks" />
      <div v-if="poincareLogoLayers" class="old-ed-poincare-logo" aria-hidden="true">
        <img class="old-ed-poincare-layer" data-poincare-layer="ring"
          :src="poincareLogoLayers.ring.src" :style="poincareLogoLayers.ring.style"
          alt="" draggable="false" />
        <img class="old-ed-poincare-layer" data-poincare-layer="brush"
          :src="poincareLogoLayers.brush.src" :style="poincareLogoLayers.brush.style"
          alt="" draggable="false" />
        <img class="old-ed-poincare-layer" data-poincare-layer="title-poincare"
          :src="poincareLogoLayers.titlePoincare.src"
          :style="poincareLogoLayers.titlePoincare.style" alt="" draggable="false" />
        <img class="old-ed-poincare-layer" data-poincare-layer="title-recurrence"
          :src="poincareLogoLayers.titleRecurrence.src"
          :style="poincareLogoLayers.titleRecurrence.style" alt="" draggable="false" />
      </div>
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
    <!-- Fixed Point's native ending <火花> Spark embers have no stop cue and
         keep compositing over the opaque Credits2 prefab in the installed
         game; render them above the credits stage as well. -->
    <div v-if="endingId === '2022winter'" class="old-ed-sparks" aria-hidden="true">
      <!-- Carried sparks keep running; direct entry spawns fresh. -->
      <cg-effects-layer
        :spark="true"
        :reduce-motion="settings.reduceMotion"
        :spark-key="sparkCarried ? 0 : 1"
      />
    </div>
  </div>
  <div v-else ref="rootEl" class="old-ed-root old-ed-float" aria-hidden="true">
    <div class="old-ed-stage" :style="stageStyle">
      <div v-for="line in floatingLyrics" :key="line.key" class="old-ed-node"
        :data-floating-lyric="line.key">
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
.old-ed-sparks {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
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
.old-ed-poincare-logo {
  position: absolute;
  left: 0;
  top: 0;
  width: 2048px;
  height: 1152px;
  max-width: none;
  margin: 0;
  padding: 0;
  pointer-events: none;
  user-select: none;
}
.old-ed-poincare-layer {
  position: absolute;
  display: block;
  max-width: none;
  margin: 0;
  padding: 0;
  border: 0;
  pointer-events: none;
  user-select: none;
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
