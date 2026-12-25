<script setup lang="ts">
/**
 * Native common-effect overlay for codes that CommonEffectsLayer cannot draw
 * from extracted sprites.
 *
 * UI cut-ins: original native PNG layers and solid quads driven by decoded
 * Animator keyframes for alpha, RGB tint, position, size, scale and z-rotation.
 * Particles: original textures colourised per particle from native Start Color
 * RGB/alpha and colour-over-lifetime, sliced by native WholeSheet UV curves,
 * rotated at native angular rates, with native forces and prewarm. Direction,
 * noise sway and material transfer remain approximations, not Unity itself.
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
  atlasColumn,
  createSeededRandom,
  easeTweenProgress,
  lerp,
  nativeFxDescriptor,
  nativeFxFileUrl,
  nativeCoverStage,
  projectNativePoint,
  sampleParticleColor,
  sampleUiAnimation,
  sampleUiCurve,
  type FxParticleSpec,
  type NativeFxDescriptor,
} from '../../story/nativeCommonFx';
import {
  NATIVE_SNOW_TUNING,
  isNativeSnow,
  nativeSnowSpeed,
  tuneNativeSnowSpec,
} from './nativeSnowFx';
import { getCachedImage } from '../../story/assetCache';

const props = defineProps<{
  codes: string[];
  reduceMotion?: boolean;
  animationSpeed?: number;
  ambientEffects?: boolean;
}>();
const emit = defineEmits<{
  'native-fallback': [code: string];
}>();

const STAGE_W = 2048;
const STAGE_H = 1152;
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
interface TemplateParticle {
  birthX: number;
  birthY: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  maxLife: number;
  size: number;
  startColor: RGBA;
  curveBias: number;
  startRotation: number;
  spin: number;
  phase: number;
  tileRow: number;
  flipU: boolean;
  flipV: boolean;
}
interface ParticleState {
  age: number;
  maxLife: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  size: number;
  startColor: RGBA;
  curveBias: number;
  rotation: number;
  spin: number;
  phase: number;
  tileRow: number;
  flipU: boolean;
  flipV: boolean;
}
interface Pool {
  code: string;
  spec: FxParticleSpec;
  particles: ParticleState[];
  carry: number;
  firedBursts: number;
  random: () => number;
  start: number;
}
interface Runtime {
  elapsed: number;
  pools: Pool[];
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
function normalizedSpeed(code: string, spec: FxParticleSpec, rawSpeed: number): number {
  const span = Math.max(1e-6, spec.speed[1] - spec.speed[0]);
  const u = Math.min(1, Math.max(0, (rawSpeed - spec.speed[0]) / span));
  if (spec.motion === 0) return 0;
  if (code === '202412_kx_yan') {
    return spec.node.startsWith('lizi') ? lerp(0.05, 0.3, u) : lerp(0.08, 0.25, u);
  }
  if (code === 'CJX_xm_yan') {
    return spec.file === 'cj_xm_yan.png' ? lerp(0.035, 0.09, u) : lerp(0.018, 0.055, u);
  }
  if (code === 'CJ_WC_piaofu') {
    return spec.node === 'weichen_piaofu01' ? lerp(0.006, 0.022, u) : lerp(0.005, 0.02, u);
  }
  if (isNativeSnow(code)) return nativeSnowSpeed(u);
  return (rawSpeed * spec.renderScale) / STAGE_H;
}
function swayFor(spec: FxParticleSpec): number {
  if (spec.file === 'penqi_yan.png' || spec.file === 'sbt_yan.png') return 0.006;
  if (spec.file === 'huaban.png') return 0.01;
  if (spec.file === 'xuehua.png') return NATIVE_SNOW_TUNING.sway;
  if (spec.file === 'avg_qipao.png') return 0.008;
  if (spec.file === 'cj_piaodai.png') return 0.02;
  if (spec.file === 'juyuan_huo01.png' || spec.file === 'juyuan_huo02.png') return 0.008;
  if (spec.file === 'ddl_an_lz.png') return 0.004;
  return 0;
}

function spawnTemplate(pool: Pool): TemplateParticle {
  const { spec, random: rng } = pool;
  const maxLife = lerp(spec.life[0], spec.life[1], rng());
  const size = lerp(spec.size[0], spec.size[1], rng());
  const rawSpeed = lerp(spec.speed[0], spec.speed[1], rng());
  const colorMix = rng();
  const startColor: RGBA = [
    lerp(spec.startColorMin[0], spec.startColorMax[0], colorMix),
    lerp(spec.startColorMin[1], spec.startColorMax[1], colorMix),
    lerp(spec.startColorMin[2], spec.startColorMax[2], colorMix),
    lerp(spec.startColorMin[3], spec.startColorMax[3], colorMix),
  ];
  const curveBias = rng();
  // Native shape radius times hierarchy scale, normalized to the stage.
  const rr = spec.motion === 0 ? 0 : Math.sqrt(rng());
  const od = rng() * Math.PI * 2;
  const birthX = spec.anchor[0] + Math.cos(od) * rr * spec.spawnRadius[0];
  const birthY = spec.anchor[1] + Math.sin(od) * rr * spec.spawnRadius[1];
  const normalized = normalizedSpeed(pool.code, spec, rawSpeed);
  const cone = (spec.shapeAngle * Math.PI) / 360;
  const theta = (rng() - 0.5) * 2 * cone;
  // normalizedSpeed is native units per second expressed in stage heights.
  // X positions are stage widths, so convert the horizontal component by
  // H/W; otherwise the cone is stretched 2048/1152=1.777x sideways.
  let vx = Math.sin(theta) * normalized * (STAGE_H / STAGE_W);
  const vy = spec.motion * Math.cos(theta) * normalized;
  // Approximate lateral noise / force-driven drifts.
  if (pool.code === 'AVG_chuxian_yan') {
    vx += (spec.node === 'AVG_cx_yan01' ? 1 : -1) * 0.05;
  }
  if (pool.code === 'AVG_yinghua' || pool.code === 'AVG_yinghua_bai') {
    vx += (rng() - 0.5) * 0.03;
  }
  if (pool.code === '202412_kx_yan') {
    const drift = spec.node === 'lizi03' ? 0.28 : 0.12;
    vx += (rng() - 0.5) * (spec.node.startsWith('lizi') ? drift : drift * 0.45);
  }
  if (pool.code === 'CJX_xm_yan') vx += (rng() - 0.5) * 0.045;
  if (pool.code === 'CJ_WC_piaofu') vx += (rng() - 0.5) * 0.008;
  if (pool.code === 'CJ_piaodai') vx += (rng() - 0.5) * 0.035;
  const ax = (lerp(spec.forceX[0], spec.forceX[1], rng()) * spec.renderScale) / STAGE_W;
  const gravityY = (spec.gravity * 9.81 * spec.renderScale) / STAGE_H;
  const ay = -(lerp(spec.forceY[0], spec.forceY[1], rng()) * spec.renderScale) / STAGE_H
    + gravityY;
  let tileRow = 0;
  if (spec.atlas) {
    tileRow = spec.atlas.randomRow ? Math.floor(rng() * spec.atlas.tilesY) : spec.atlas.rowIndex;
  }
  const flipU = spec.atlas ? rng() < spec.atlas.flipU : false;
  const flipV = spec.atlas ? rng() < spec.atlas.flipV : false;
  return {
    birthX,
    birthY,
    vx,
    vy,
    ax,
    ay,
    maxLife,
    size,
    startColor,
    curveBias,
    startRotation: lerp(spec.startRotation[0], spec.startRotation[1], rng()),
    spin: lerp(spec.rotationVelocity[0], spec.rotationVelocity[1], rng()),
    phase: rng() * Math.PI * 2,
    tileRow,
    flipU,
    flipV,
  };
}
function stateFromTemplate(t: TemplateParticle, age: number): ParticleState {
  const a = Math.max(0, Math.min(age, t.maxLife - 1e-4));
  return {
    age: a,
    maxLife: t.maxLife,
    x: t.birthX + t.vx * a + 0.5 * t.ax * a * a,
    y: t.birthY + t.vy * a + 0.5 * t.ay * a * a,
    vx: t.vx + t.ax * a,
    vy: t.vy + t.ay * a,
    ax: t.ax,
    ay: t.ay,
    size: t.size,
    startColor: t.startColor,
    curveBias: t.curveBias,
    rotation: t.startRotation + t.spin * a,
    spin: t.spin,
    phase: t.phase,
    tileRow: t.tileRow,
    flipU: t.flipU,
    flipV: t.flipV,
  };
}
function burstSpawn(pool: Pool, count: number, probability: number, particles: ParticleState[]) {
  if (probability <= 0 || count <= 0) return;
  let emitCount = Math.floor(count);
  if (probability < 1) {
    let hits = 0;
    for (let i = 0; i < emitCount; i += 1) if (pool.random() < probability) hits += 1;
    emitCount = hits;
  }
  for (let i = 0; i < emitCount && particles.length < pool.spec.maxParticles; i += 1) {
    particles.push(stateFromTemplate(spawnTemplate(pool), 0));
  }
}
function poolRate(pool: Pool): number {
  const { rateMin, rateMax } = pool.spec;
  return rateMax > rateMin ? lerp(rateMin, rateMax, pool.random()) : rateMax;
}
function ageParticles(particles: ParticleState[], step: number): ParticleState[] {
  const kept: ParticleState[] = [];
  particles.forEach((p) => {
    const nextAge = p.age + step;
    if (nextAge >= p.maxLife) return;
    const nextVx = p.vx + p.ax * step;
    const nextVy = p.vy + p.ay * step;
    kept.push({
      ...p,
      age: nextAge,
      vx: nextVx,
      vy: nextVy,
      x: p.x + p.vx * step + 0.5 * p.ax * step * step,
      y: p.y + p.vy * step + 0.5 * p.ay * step * step,
      rotation: p.rotation + p.spin * step,
    });
  });
  return kept;
}
/**
 * Unity prewarm: simulate the native system length at its 60 Hz step before
 * first paint, including native bursts, emission range, cap, ageing, forces,
 * rotation and lifetime. This replaces the former random-age steady pool.
 */
function warmPool(pool: Pool): { particles: ParticleState[]; carry: number; firedBursts: number } {
  const { spec } = pool;
  const step = 1 / 60;
  let particles: ParticleState[] = [];
  let { carry } = pool;
  let { firedBursts } = pool;
  const total = Math.max(0, Math.round(spec.lengthSeconds / step));
  for (let tick = 0; tick < total; tick += 1) {
    const time = tick * step;
    for (; firedBursts < spec.bursts.length; firedBursts += 1) {
      const [burstTime, count, probability] = spec.bursts[firedBursts];
      if (burstTime <= time + 1e-9) burstSpawn(pool, count, probability, particles);
    }
    const rate = poolRate(pool);
    if (rate > 0) {
      const nextCarry = carry + rate * step;
      const count = Math.floor(nextCarry);
      carry = nextCarry - count;
      for (let i = 0; i < count && particles.length < spec.maxParticles; i += 1) {
        particles.push(stateFromTemplate(spawnTemplate(pool), 0));
      }
    }
    particles = ageParticles(particles, step);
  }
  return { particles, carry, firedBursts };
}
function makePool(
  code: string,
  spec: FxParticleSpec,
  index: number,
  start: number,
  broken: Set<string>,
): Pool | null {
  const tunedSpec = tuneNativeSnowSpec(code, spec);
  if (!texture(tunedSpec.file)) {
    broken.add(spec.file);
    return null;
  }
  const pool: Pool = {
    code,
    spec: tunedSpec,
    particles: [],
    carry: 0,
    firedBursts: 0,
    random: createSeededRandom(spec.seed + index * 131),
    start,
  };
  if (tunedSpec.prewarm) {
    const warm = warmPool(pool);
    pool.particles = warm.particles;
    pool.carry = warm.carry;
    pool.firedBursts = warm.firedBursts;
  }
  return pool;
}

function addNewPools(code: string, list: Pool[], broken: Set<string>) {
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
    const { spec } = pool;
    const entry = descriptor(pool.code);
    if (!entry) return;
    const age = rt.elapsed - pool.start;
    if (entry.windowSeconds !== null && age >= entry.windowSeconds) {
      if (pool.particles.length > 0) rt.pools[index] = { ...pool, particles: [] };
      return;
    }
    const emitting = spec.loop || age <= spec.lengthSeconds;
    let { carry, firedBursts } = pool;
    const particles = [...pool.particles];
    if (emitting) {
      for (; firedBursts < spec.bursts.length; firedBursts += 1) {
        const [time, count, probability] = spec.bursts[firedBursts];
        if (age >= time) burstSpawn(pool, count, probability, particles);
      }
    }
    const rate = poolRate(pool);
    if (emitting && rate > 0) {
      const nextCarry = carry + rate * step;
      const count = Math.floor(nextCarry);
      carry = nextCarry - count;
      for (let i = 0; i < count && particles.length < spec.maxParticles; i += 1) {
        particles.push(stateFromTemplate(spawnTemplate(pool), 0));
      }
    }
    const kept = ageParticles(particles, step);
    rt.pools[index] = {
      ...pool, particles: kept, carry, firedBursts,
    };
  });
}

function paintParticles(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Uniform cover: one px-per-native-unit scale for the whole stage. The
  // stage is centred and may overflow (be cropped) on the shorter axis; field
  // positions and particle diameters never stretch with viewport aspect.
  const stageScale = nativeCoverStage(w, h).scale;
  rt.pools.forEach((pool) => {
    const { spec } = pool;
    const img = texture(spec.file);
    if (!img) return;
    ctx.globalCompositeOperation = spec.blend === 1 ? 'lighter' : 'source-over';
    const sourceW = img.naturalWidth;
    const sourceH = img.naturalHeight;
    const sway = swayFor(spec);
    pool.particles.forEach((p) => {
      const lifeFraction = Math.max(0, Math.min(1, p.age / p.maxLife));
      const color = sampleParticleColor(spec, p.startColor, lifeFraction);
      const alpha = Math.min(1, color[3]);
      if (alpha <= 0.003) return;
      if (spec.blend === 1 && color[0] + color[1] + color[2] <= 0) return;
      const maxFactor = sampleUiCurve(spec.sizeKeysMax ?? undefined, lifeFraction, 1) ?? 1;
      let factor = maxFactor;
      if (spec.sizeKeysMin) {
        const minFactor = sampleUiCurve(spec.sizeKeysMin, lifeFraction, maxFactor) ?? maxFactor;
        factor = lerp(minFactor, maxFactor, p.curveBias);
      }
      const rawDraw = p.size * spec.renderScale * stageScale * factor;
      if (rawDraw <= 0.02) return;
      const draw = spec.atlas ? Math.max(1.25, rawDraw) : Math.max(1.1, rawDraw);
      const nativeX = p.x + Math.sin(p.age * 1.3 + p.phase) * sway;
      const nativeY = p.y + Math.cos(p.age * 1.1 + p.phase) * sway * 0.55;
      const [x, y] = projectNativePoint(nativeX, nativeY, w, h);
      const cols = Math.max(1, spec.atlas?.tilesX ?? 1);
      const rows = Math.max(1, spec.atlas?.tilesY ?? 1);
      const column = spec.atlas ? atlasColumn(spec.atlas, lifeFraction) : 0;
      const row = Math.max(0, Math.min(rows - 1, p.tileRow));
      const sw = sourceW / cols;
      const sh = sourceH / rows;
      // AVG_xiaxue is pure white with no atlas sheet: multiply-by-white is an
      // identity, so draw the original texture directly. This removes a
      // per-flake offscreen recolour and keeps the denser field cheap.
      const sprite = isNativeSnow(pool.code) && !spec.atlas
        ? img
        : colorizedSprite(img, column * sw, row * sh, sw, sh, color);
      if (!sprite) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(p.rotation);
      if (spec.renderMode === 1 && !spec.atlas) ctx.scale(2.4, 1);
      if (p.flipU || p.flipV) ctx.scale(p.flipU ? -1 : 1, p.flipV ? -1 : 1);
      ctx.drawImage(
        sprite,
        0,
        0,
        Math.ceil(sw),
        Math.ceil(sh),
        -draw / 2,
        -draw / 2,
        draw,
        draw,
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
  visibleCodes.value.forEach((code) => {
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
    aria-hidden="true"
  />
</template>

<style scoped>
.native-fx-ui {
  position: absolute;
  inset: 0;
  z-index: 5;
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
  z-index: 5;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
