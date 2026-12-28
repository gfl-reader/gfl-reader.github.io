<script setup lang="ts">
/**
 * Native common-effect overlay for codes that CommonEffectsLayer cannot draw
 * from extracted sprites.
 *
 * UI cut-ins: original native PNG layers and solid quads driven by decoded
 * Animator keyframes for alpha, RGB tint, position, size, scale and rotation.
 *
 * Particles: native PNG textures colourised per particle from serialized
 * Start Color and colour/alpha gradients, sliced by native texture-sheet
 * frames, and simulated from the recovered Unity ParticleSystem modules
 * (Initial, Shape, Emission, Size, Rotation, Color, UV, Force, Velocity,
 * Noise, ClampVelocity and ParticleSystemRenderer). No per-effect size, speed,
 * sway, tint or blend guesses remain.
 *
 * A missing texture emits `native-fallback` for its code so the parent can
 * route that code to CommonEffectsLayer's procedural fallback. Rendering is
 * disabled for ambientEffects=false, reduceMotion=true and speed <= 0.
 */
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';
import {
  NATIVE_FX,
  atlasFrame,
  easeTweenProgress,
  lerp,
  nativeFxDescriptor,
  nativeFxFileUrl,
  nativeCoverStage,
  projectNativePoint,
  sampleUiAnimation,
  sampleUiCurve,
  type AnimKey,
  type FxParticleSpec,
  type NativeFxDescriptor,
} from '../../story/nativeCommonFx';
import {
  STAGE_WIDTH,
  STAGE_HEIGHT,
  advancePool,
  createSimPool,
  noiseDisplacement,
  particleColorAt,
  prewarmSimPool,
  type SimPool,
} from '../../story/nativeParticleSim';
import { getCachedImage } from '../../story/assetCache';

const props = defineProps<{
  codes: string[];
  reduceMotion?: boolean;
  animationSpeed?: number;
  ambientEffects?: boolean;
  /** Native below-portrait ambient FX (PSR orders <50) by default. */
  zLayer?: 'belowPortraits' | 'abovePortraits';
}>();
const emit = defineEmits<{
  'native-fallback': [code: string];
}>();

const STAGE_W = STAGE_WIDTH;
const STAGE_H = STAGE_HEIGHT;
type RGBA = readonly [number, number, number, number];

interface LayerView {
  id: string;
  kind: 'image' | 'solid';
  file: string | null;
  background: string | null;
  opacity: number;
  filter: string;
  objectFit?: 'contain' | 'fill';
  left: string;
  top: string;
  width: string;
  height: string;
  cssTransform: string;
}
interface Runtime {
  elapsed: number;
  pools: SimPool[];
  lastKey: string;
  canvasW: number;
  canvasH: number;
  raf: number;
  lastNow: number;
  disposed: boolean;
}

const canvasRef = ref<HTMLCanvasElement | null>(null);
const layerViews = ref<LayerView[]>([]);
const stageStyle = ref<{ width: string; height: string }>({ width: '100%', height: '100%' });
const enabled = computed(() => props.ambientEffects !== false
  && props.reduceMotion !== true && (props.animationSpeed ?? 100) > 0);
const visibleCodes = computed(() => (enabled.value ? props.codes : []));
const failedCodes = new Set<string>();
let colorScratch: HTMLCanvasElement | null = null;
const codeStarts: Record<string, number> = {};
const rt: Runtime = {
  elapsed: 0,
  pools: [],
  lastKey: '',
  canvasW: 0,
  canvasH: 0,
  raf: 0,
  lastNow: 0,
  disposed: false,
};
function descriptor(code: string): NativeFxDescriptor | undefined {
  return nativeFxDescriptor(code);
}
function speedFactor(): number {
  return Math.min(4, Math.max(0.25, (props.animationSpeed ?? 100) / 100));
}
function clockNow(): number {
  return (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
}

/** Register image load failures so the parent can route to procedural fallback. */
function textureFailed(file: string) {
  Object.values(NATIVE_FX).forEach((entry) => {
    const uses = entry.layers.some((layer) => layer.file === file)
      || entry.particles.some((particle) => particle.file === file)
      || entry.meshes.some((mesh) => mesh.file === file);
    if (uses && props.codes.includes(entry.code) && !failedCodes.has(entry.code)) {
      failedCodes.add(entry.code);
      emit('native-fallback', entry.code);
    }
  });
  rt.pools = rt.pools.filter((pool) => !failedCodes.has(pool.code));
}
function texture(file: string): HTMLImageElement | null {
  const img = getCachedImage(nativeFxFileUrl(file));
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
/**
 * Colourise one native texture/atlas cell into a reusable scratch canvas:
 * texture RGB is multiplied by the particle's RGB and original alpha is kept.
 * Canvas2D has no per-draw colour matrix, so multiply is isolated offscreen.
 */
function colorizedSprite(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  color: RGBA,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!img.complete || img.naturalWidth === 0) return null;
  if (!colorScratch) colorScratch = document.createElement('canvas');
  const canvas = colorScratch;
  const cw = Math.ceil(sw);
  const ch = Math.ceil(sh);
  if (canvas.width < cw) canvas.width = cw;
  if (canvas.height < ch) canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  const r = Math.round(color[0] * 255);
  const g = Math.round(color[1] * 255);
  const b = Math.round(color[2] * 255);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, cw, ch);
  // Multiply makes the whole scratch opaque; restore the native texture alpha.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  ctx.restore();
  return canvas;
}

function sizeFactor(
  maxKeys: readonly AnimKey[] | null,
  minKeys: readonly AnimKey[] | null,
  lifeFraction: number,
  bias: number,
): number {
  const maxFactor = sampleUiCurve(maxKeys ?? undefined, lifeFraction, 1) ?? 1;
  if (!minKeys || minKeys.length === 0) return maxFactor;
  const minFactor = sampleUiCurve(minKeys, lifeFraction, maxFactor) ?? maxFactor;
  return lerp(minFactor, maxFactor, bias);
}

function makePool(
  code: string,
  spec: FxParticleSpec,
  index: number,
  start: number,
  broken: Set<string>,
): SimPool | null {
  if (!texture(spec.file)) {
    broken.add(spec.file);
    return null;
  }
  const pool = createSimPool(code, spec, spec.seed + index * 131, start);
  let current = pool;
  if (spec.prewarm) {
    current = prewarmSimPool(pool);
    // A prewarmed looping pool begins its steady-state runtime emission at
    // the current cue time, with native bursts already consumed by the warmup.
    current.age = 0;
    current.carry = 0;
  }
  return current;
}

function addNewPools(code: string, list: SimPool[], broken: Set<string>) {
  const entry = descriptor(code);
  if (!entry) return;
  entry.layers.forEach((layer) => {
    if (layer.file && !texture(layer.file)) broken.add(layer.file);
  });
  entry.meshes.forEach((mesh) => {
    if (!texture(mesh.file)) broken.add(mesh.file);
  });
  entry.particles.forEach((spec, index) => {
    const pool = makePool(code, spec, index, rt.elapsed, broken);
    if (pool) list.push(pool);
  });
}
/** Reconcile codes: preserve existing phases; retrigger added/duplicated codes. */
function reconcilePools() {
  const key = visibleCodes.value.join('|');
  if (key === rt.lastKey) return;
  const previous = rt.lastKey.split('|').filter(Boolean);
  const previousCount: Record<string, number> = {};
  previous.forEach((code) => { previousCount[code] = (previousCount[code] ?? 0) + 1; });
  const currentCount: Record<string, number> = {};
  visibleCodes.value.forEach((code) => {
    currentCount[code] = (currentCount[code] ?? 0) + 1;
  });
  const retriggered: string[] = [];
  Object.keys(currentCount).forEach((code) => {
    if (previousCount[code] !== currentCount[code]) retriggered.push(code);
  });
  rt.pools = rt.pools.filter((pool) => (
    currentCount[pool.code] !== undefined
    && previousCount[pool.code] === currentCount[pool.code]
    && !failedCodes.has(pool.code)
  ));
  Object.keys(previousCount).forEach((code) => {
    if (currentCount[code] === undefined) delete codeStarts[code];
  });
  const broken = new Set<string>();
  retriggered.forEach((code) => {
    codeStarts[code] = rt.elapsed;
    addNewPools(code, rt.pools, broken);
  });
  broken.forEach((file) => textureFailed(file));
  rt.lastKey = key;
}

function advancePools(step: number) {
  rt.pools.forEach((pool, index) => {
    const entry = descriptor(pool.code);
    if (!entry) return;
    const age = rt.elapsed - pool.start;
    if (entry.windowSeconds !== null && age >= entry.windowSeconds) {
      if (pool.particles.length > 0) rt.pools[index] = { ...pool, particles: [] };
      return;
    }
    rt.pools[index] = advancePool(pool, step);
  });
}

function paintParticles(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Uniform cover: one px-per-native-unit scale for the whole stage. The
  // stage is centred and may overflow (be cropped) on the shorter axis; field
  // positions and particle diameters never stretch with viewport aspect.
  const stageScale = nativeCoverStage(w, h).scale;
  // Unity draws renderers by sortingOrder within the UI sorting layer (stable
  // for ties), not by cue or emitter insertion order.
  const orderedPools = [...rt.pools].sort((a, b) => a.spec.sortingOrder - b.spec.sortingOrder);
  orderedPools.forEach((pool) => {
    const { spec } = pool;
    const img = texture(spec.file);
    if (!img) return;
    ctx.globalCompositeOperation = spec.blend === 1 ? 'lighter' : 'source-over';
    const sourceW = img.naturalWidth;
    const sourceH = img.naturalHeight;
    pool.particles.forEach((p) => {
      const lifeFraction = Math.max(0, Math.min(1, p.age / p.maxLife));
      const color = particleColorAt(spec, p);
      const alpha = Math.min(1, color[3]);
      if (alpha <= 0.003) return;
      if (spec.blend === 1 && color[0] + color[1] + color[2] <= 0) return;
      let factorX: number;
      let factorY: number;
      if (spec.sizeSeparateAxes) {
        factorX = sizeFactor(spec.sizeKeysMax, spec.sizeKeysMin, lifeFraction, p.curveBias);
        factorY = sizeFactor(spec.sizeYKeysMax, spec.sizeYKeysMin, lifeFraction, p.curveBias);
      } else {
        factorX = sizeFactor(spec.sizeKeysMax, spec.sizeKeysMin, lifeFraction, p.curveBias);
        factorY = factorX;
      }
      let drawW = p.size * spec.renderScale * stageScale * factorX;
      let drawH = p.sizeY * spec.renderScale * stageScale * factorY;
      if (drawW <= 0.02 || drawH <= 0.02) return;
      let angle = p.rotation;
      if (spec.renderMode === 1 && !spec.atlas) {
        const speedPx = Math.hypot(p.vx, p.vy);
        const lengthFactor = Math.max(0.001, spec.lengthScale + spec.velocityScale * speedPx);
        drawW *= lengthFactor;
        if (speedPx > 1e-8) angle = Math.atan2(-p.vy, p.vx);
      }
      // ParticleSystemRenderer.min/maxParticleSize clamp the screen-space
      // footprint as a proportion of the viewport height.
      const largest = Math.max(drawW, drawH);
      const maxDiam = spec.maxParticleSize * h;
      if (maxDiam > 0 && largest > maxDiam) {
        const scale = maxDiam / largest;
        drawW *= scale;
        drawH *= scale;
      }
      const minDiam = spec.minParticleSize * h;
      const smallest = Math.max(drawW, drawH);
      if (minDiam > 0 && smallest < minDiam) {
        const scale = minDiam / Math.max(1e-6, smallest);
        drawW *= scale;
        drawH *= scale;
      }
      drawW = spec.atlas ? Math.max(1.25, drawW) : Math.max(1.1, drawW);
      drawH = spec.atlas ? Math.max(1.25, drawH) : Math.max(1.1, drawH);
      const [ndx, ndy] = noiseDisplacement(spec, p);
      const nativeX = 0.5 + (p.px + ndx) / STAGE_W;
      const nativeY = 0.5 - (p.py + ndy) / STAGE_H;
      const [x, y] = projectNativePoint(nativeX, nativeY, w, h);
      const cols = Math.max(1, spec.atlas?.tilesX ?? 1);
      const rows = Math.max(1, spec.atlas?.tilesY ?? 1);
      const spriteFrame = spec.atlas
        ? atlasFrame(spec.atlas, lifeFraction, p.tileRow)
        : { column: 0, row: 0 };
      const sw = sourceW / cols;
      const sh = sourceH / rows;
      const white = color[0] >= 0.999 && color[1] >= 0.999 && color[2] >= 0.999;
      // White particle RGB multiplied by the original texture is an identity;
      // skip the scratch recolour and preserve the native pixel colours.
      const sprite = white
        ? img
        : colorizedSprite(img, spriteFrame.column * sw, spriteFrame.row * sh, sw, sh, color);
      if (!sprite) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (spec.atlas && (p.flipU || p.flipV)) {
        ctx.scale(p.flipU ? -1 : 1, p.flipV ? -1 : 1);
      }
      ctx.drawImage(
        sprite,
        white ? spriteFrame.column * sw : 0,
        white ? spriteFrame.row * sh : 0,
        Math.ceil(sw),
        Math.ceil(sh),
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH,
      );
      ctx.restore();
    });
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
function paintCanvas() {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const w = canvas.clientWidth || 2048;
  const h = canvas.clientHeight || 1152;
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (pw !== rt.canvasW || ph !== rt.canvasH) {
    rt.canvasW = pw;
    rt.canvasH = ph;
    canvas.width = pw;
    canvas.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  paintParticles(ctx, w, h);
}
function updateLayers() {
  const next: LayerView[] = [];
  const host = canvasRef.value;
  const viewW = host?.clientWidth || STAGE_W;
  const viewH = host?.clientHeight || STAGE_H;
  const cover = nativeCoverStage(viewW, viewH);
  const widthCss = `${cover.width.toFixed(3)}px`;
  const heightCss = `${cover.height.toFixed(3)}px`;
  if (stageStyle.value.width !== widthCss || stageStyle.value.height !== heightCss) {
    stageStyle.value = { width: widthCss, height: heightCss };
  }
  // Canvas sortingOrder precedes root-Canvas sibling traversal on ties.
  const orderedCodes = [...visibleCodes.value].sort((a, b) => (
    (descriptor(a)?.layerOrder ?? 0) - (descriptor(b)?.layerOrder ?? 0)
  ));
  orderedCodes.forEach((code) => {
    if (failedCodes.has(code)) return;
    const entry = descriptor(code);
    if (!entry) return;
    const t = Math.max(0, rt.elapsed - (codeStarts[code] ?? rt.elapsed));
    if (entry.windowSeconds !== null && t >= entry.windowSeconds) return;
    entry.meshes.forEach((mesh) => {
      texture(mesh.file);
      if (mesh.opacity <= 0.0015) return;
      next.push({
        id: `${code}:mesh:${mesh.node}`,
        kind: 'image',
        file: mesh.file,
        background: null,
        opacity: Math.max(0, Math.min(1, mesh.opacity)),
        filter: 'none',
        objectFit: 'fill',
        left: '50%',
        top: '50%',
        width: `${((mesh.boxW / STAGE_W) * 100).toFixed(4)}%`,
        height: `${((mesh.boxH / STAGE_H) * 100).toFixed(4)}%`,
        cssTransform: 'translate(-50%,-50%)',
      });
    });
    entry.layers.forEach((layer) => {
      if (layer.file) texture(layer.file);
      const clipTime = layer.clip && layer.loop && layer.durationSeconds
        ? t % layer.durationSeconds : t;
      const sample = layer.clip ? sampleUiAnimation(layer.clip, clipTime) : null;
      const alpha = layer.color[3] * (sample?.alpha ?? 1);
      const opacity = Math.max(0, Math.min(1, alpha));
      if (opacity <= 0.0015) return;
      const x = sample?.posX ?? layer.x;
      const y = sample?.posY ?? layer.y;
      let sx = sample?.scaleX ?? layer.sx;
      let sy = sample?.scaleY ?? layer.sy;
      if (sample?.sizeX !== null && sample && layer.sizeX > 0) {
        sx *= sample.sizeX / layer.sizeX;
      }
      if (sample?.sizeY !== null && sample && layer.sizeY > 0) {
        sy *= sample.sizeY / layer.sizeY;
      }
      if (layer.tween) {
        const local = t - layer.tween.delaySeconds;
        const progress = layer.tween.durationSeconds > 0
          ? Math.max(0, Math.min(1, local / layer.tween.durationSeconds)) : 1;
        const tweenScale = lerp(
          layer.tween.from,
          layer.tween.to,
          easeTweenProgress(layer.tween.ease, progress),
        );
        sx *= tweenScale;
        sy *= tweenScale;
      }
      const rotationX = sample?.eulerX ?? 0;
      const rotationY = sample?.eulerY ?? 0;
      const rotationZ = sample?.eulerZ ?? 0;
      const left = 50 + (x / STAGE_W) * 100;
      const top = 50 - (y / STAGE_H) * 100;
      const width = (layer.boxW / STAGE_W) * 100;
      const height = (layer.boxH / STAGE_H) * 100;
      // Native Euler rotation order is applied right-to-left by CSS: Z, then
      // Y, then X. Hit's constant 18.29° Y tilt and its Z sweep are both kept.
      const cssTransform = `translate(-50%,-50%) rotateX(${rotationX.toFixed(4)}deg) `
        + `rotateY(${rotationY.toFixed(4)}deg) rotateZ(${rotationZ.toFixed(4)}deg) `
        + `scale(${sx.toFixed(5)},${sy.toFixed(5)})`;
      // Native ExImage color: prefab RGBA multiplied by Animator m_Color RGB.
      const red = layer.rgb[0] * (sample?.colorR ?? 1);
      const green = layer.rgb[1] * (sample?.colorG ?? 1);
      const blue = layer.rgb[2] * (sample?.colorB ?? 1);
      const background = layer.solid
        ? `rgb(${Math.round(Math.max(0, Math.min(1, red)) * 255)},`
          + `${Math.round(Math.max(0, Math.min(1, green)) * 255)},`
          + `${Math.round(Math.max(0, Math.min(1, blue)) * 255)})`
        : null;
      // Every non-white native RGB curve in the installed clips is achromatic
      // (m_Color.r=g=b). CSS brightness is an exact multiplicative scale there.
      const achromatic = Math.abs(red - green) < 1e-4 && Math.abs(green - blue) < 1e-4;
      const filter = !layer.solid && achromatic && Math.abs(red - 1) > 1e-4
        ? `brightness(${Math.max(0, red).toFixed(5)})` : 'none';
      next.push({
        id: `${code}:${layer.node}`,
        kind: layer.solid ? 'solid' : 'image',
        file: layer.file,
        background,
        opacity,
        filter,
        left: `${left.toFixed(4)}%`,
        top: `${top.toFixed(4)}%`,
        width: `${width.toFixed(4)}%`,
        height: `${height.toFixed(4)}%`,
        cssTransform,
      });
    });
  });
  layerViews.value = next;
}
function frame(timestamp: number) {
  if (rt.disposed) {
    rt.raf = 0;
    return;
  }
  const now = timestamp / 1000;
  const dt = Math.min(0.05, Math.max(0, now - rt.lastNow));
  rt.lastNow = now;
  const step = dt * speedFactor();
  rt.elapsed += step;
  advancePools(step);
  paintCanvas();
  updateLayers();
  if (!enabled.value || visibleCodes.value.length === 0) {
    rt.raf = 0;
    return;
  }
  rt.raf = requestAnimationFrame(frame);
}
function stopLoop() {
  if (rt.raf !== 0) cancelAnimationFrame(rt.raf);
  rt.raf = 0;
}
function startLoop() {
  if (rt.raf !== 0 || rt.disposed || !enabled.value || visibleCodes.value.length === 0) return;
  rt.lastNow = clockNow();
  rt.raf = requestAnimationFrame(frame);
}
function resetState() {
  stopLoop();
  rt.elapsed = 0;
  rt.pools = [];
  rt.lastKey = '';
  failedCodes.clear();
  Object.keys(codeStarts).forEach((code) => { delete codeStarts[code]; });
  layerViews.value = [];
  stageStyle.value = { width: '100%', height: '100%' };
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}
function syncNow() {
  if (!enabled.value) {
    resetState();
    return;
  }
  if (visibleCodes.value.length === 0) {
    rt.pools = [];
    rt.lastKey = '';
    layerViews.value = [];
    paintCanvas();
    return;
  }
  reconcilePools();
  paintCanvas();
  updateLayers();
  startLoop();
}

watch(
  () => [props.codes.join('|'), props.reduceMotion, props.animationSpeed, props.ambientEffects],
  () => {
    if (!enabled.value) {
      resetState();
      return;
    }
    reconcilePools();
    paintCanvas();
    updateLayers();
    startLoop();
  },
);
let resizeObserver: ResizeObserver | undefined;
function handleViewportResize() {
  if (rt.disposed) return;
  if (visibleCodes.value.length > 0) {
    paintCanvas();
    updateLayers();
  } else {
    stageStyle.value = { width: '100%', height: '100%' };
  }
}
onMounted(() => {
  rt.disposed = false;
  syncNow();
  if (typeof ResizeObserver !== 'undefined' && canvasRef.value) {
    resizeObserver = new ResizeObserver(handleViewportResize);
    resizeObserver.observe(canvasRef.value);
  } else {
    window.addEventListener('resize', handleViewportResize);
  }
  window.addEventListener('orientationchange', handleViewportResize);
});
onUnmounted(() => {
  rt.disposed = true;
  resizeObserver?.disconnect();
  resizeObserver = undefined;
  window.removeEventListener('resize', handleViewportResize);
  window.removeEventListener('orientationchange', handleViewportResize);
  resetState();
  colorScratch = null;
});
</script>

<template>
  <div
    v-if="visibleCodes.length > 0 && layerViews.length > 0"
    class="native-fx-ui"
    :class="{ 'native-fx-above': zLayer === 'abovePortraits' }"
    aria-hidden="true"
  >
    <div class="native-fx-stage" :style="stageStyle" aria-hidden="true">
      <template v-for="entry in layerViews" :key="entry.id">
      <img
        v-if="entry.kind === 'image'"
        class="native-fx-layer"
        :src="nativeFxFileUrl(entry.file ?? '')"
        :alt="''"
        :style="{
          opacity: entry.opacity,
          left: entry.left,
          top: entry.top,
          width: entry.width,
          height: entry.height,
          objectFit: entry.objectFit ?? 'contain',
          transform: entry.cssTransform,
          filter: entry.filter,
        }"
        :data-native-file="entry.file ?? undefined"
        draggable="false"
      />
      <div
        v-else
        class="native-fx-layer native-fx-solid"
        :style="{
          opacity: entry.opacity,
          left: entry.left,
          top: entry.top,
          width: entry.width,
          height: entry.height,
          transform: entry.cssTransform,
          backgroundColor: entry.background ?? undefined,
        }"
        :data-native-solid="'true'"
      />
      </template>
    </div>
  </div>
  <canvas
    v-show="visibleCodes.length > 0"
    ref="canvasRef"
    class="native-fx-canvas"
    :class="{ 'native-fx-above': zLayer === 'abovePortraits' }"
    aria-hidden="true"
  />
</template>

<style scoped>
.native-fx-ui {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}
.native-fx-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.native-fx-layer {
  position: absolute;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  transform-origin: center center;
  will-change: opacity, transform;
}
.native-fx-canvas {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.native-fx-ui.native-fx-above,
.native-fx-canvas.native-fx-above {
  z-index: 2;
}
</style>
