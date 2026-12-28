<script setup lang="ts">
/**
 * Procedural recreation of the native prologue CG effects:
 * - Scratch (`<刮花>`): five white film-dust plates, additive, switching every
 *   0.04s with a random non-repeating plate and random horizontal/vertical flip;
 * - Spark (`<火花>`): native `火花粒子` additive stretch-billboard embers
 *   emitted from the lower-left of the 2048x1152 stage.
 * - Grunge frame (`<边框>2</边框>`): native black `CGframe` matte, drawn as a
 *   procedural rounded-rectangle grunge border over everything else.
 * - CG pan (`<平移>`): native stretched 3540x2655 duplicate sweeping from
 *   x=+745 to x=-745 over 6s, then disappearing (one-shot).
 *
 * Accessibility: `reduceMotion` (or `speed <= 0`) removes the animated
 * Scratch, Spark and pan layers completely instead of freezing a still
 * film-dust/ember frame. The static CGframe grunge matte is not motion and
 * stays; switching reduced motion back on restarts live Scratch/Spark/pan.
 *
 * No extracted native PNG is loaded: scratch marks are vector strokes built
 * from `scratchMark` descriptors and embers are drawn from a runtime canvas
 * gradient. The component is standalone, transparent, and never intercepts
 * pointer events, so it can sit above `.background-image` and below sprites
 * and dialogue UI.
 */
import {
  computed, onBeforeUnmount, onMounted, ref, watch,
} from 'vue';

import {
  CG_PAN_NATIVE,
  CG_STAGE_HEIGHT,
  CG_STAGE_WIDTH,
  SPARK_DEFAULT_SEED,
  GRUNGE_FRAME_NATIVE,
  SCRATCH_IMAGE_ALPHA,
  SCRATCH_INTERVAL_SECONDS,
  SCRATCH_PLATES,
  SCRATCH_PLATE_HEIGHT,
  SCRATCH_PLATE_WIDTH,
  generateGrungeFrameAlpha,
  nextScratchFrame,
  panCenterXAt,
  sparkParticlesAt,
  type ScratchFrame,
  type ScratchMark,
} from '../../story/cgEffects';
import { getCachedImage } from '../../story/assetCache';

const props = withDefaults(defineProps<{
  /** Play the native Scratch film-dust overlay. */
  scratch?: boolean;
  /** Play the native Spark ember particle system. */
  spark?: boolean;
  /** Delay before a newly started Spark begins, in seconds (`<火花>1.7` = 1.7). */
  sparkDelay?: number;
  /** Change this key while `spark` stays true to restart the delayed start. */
  sparkKey?: string | number;
  /** Show the native `<边框>2</边框>` CGframe grunge matte. */
  frame?: boolean;
  /** Play the native one-shot `<平移>` pan when enabled. */
  pan?: boolean;
  /** Change this key while `pan` stays true to replay the 6s pan. */
  panKey?: string | number;
  /** Background image URL used as the stretching pan duplicate. */
  backgroundUrl?: string;
  /** Keep the final translated viewport after the pan finishes (CG5). */
  holdPan?: boolean;
  /** Master toggle for both effects. */
  enabled?: boolean;
  /** Accessibility: remove animated Scratch/Spark/pan layers (no timers or rAF). */
  reduceMotion?: boolean;
  /** 1 = native speed, 0 (or less) = animated overlays off, larger = faster. */
  speed?: number;
  /** Deterministic emitter/static frame seed. */
  seed?: number;
  /** Map the native 2048x1152 stage to the overlay box. */
  stageFit?: 'cover' | 'contain';
}>(), {
  scratch: false,
  spark: false,
  sparkDelay: 0,
  sparkKey: 0,
  frame: false,
  pan: false,
  panKey: 0,
  backgroundUrl: '',
  holdPan: false,
  enabled: true,
  reduceMotion: false,
  speed: 1,
  seed: SPARK_DEFAULT_SEED,
  stageFit: 'cover',
});

const root = ref<HTMLDivElement | null>(null);
const scratchCanvas = ref<HTMLCanvasElement | null>(null);
const sparkCanvas = ref<HTMLCanvasElement | null>(null);
const frameCanvas = ref<HTMLCanvasElement | null>(null);
const panImage = ref<HTMLImageElement | null>(null);

const activeSpeed = computed(() => Math.max(0.01, props.speed));
/** Animated film-dust, sparks and pan only exist while motion is enabled. */
const motionEnabled = computed(() => props.enabled && !props.reduceMotion
  && props.speed > 0);
const scratchVisible = computed(() => motionEnabled.value && props.scratch);
const sparkVisible = computed(() => motionEnabled.value && props.spark);
/** The grunge matte is a static native frame, not an animation. */
const frameVisible = computed(() => props.frame);
const panVisible = computed(() => motionEnabled.value && props.pan
  && !!props.backgroundUrl);

/** Native 128x128 particle quad aspects; drawn only inside this component. */
const SCRATCH_PLATE_SCALE = 2;
/** PSR 87881: renderMode Stretch, lengthScale 1.5, velocityScale 0. */
const SPARK_LENGTH_SCALE = 1.5;
const SPARK_HEIGHT_SCALE = 1;
const SPARK_ALPHA_SCALE = 1;
const MAX_DEVICE_PIXEL_RATIO = 2;

const scratchPlateCache: HTMLCanvasElement[] = [];
let scratchTimer: number | undefined;
let lastScratchFrame: ScratchFrame | null = null;
let sparkSprite: HTMLCanvasElement | null = null;
let sparkBloom: HTMLCanvasElement | null = null;
let sparkTexture: HTMLImageElement | null = null;
let sparkTextureReady = false;
let lastSparkAge = 0;
let sparkFrameRequest = 0;
let sparkDelayTimer: number | undefined;
let sparkStartTime = 0;
const panActive = ref(false);
let panFrameRequest = 0;
let panStartTime = 0;
let lastPanCenterX: number = CG_PAN_NATIVE.fromX;
let grungeSprite: { seed: number; canvas: HTMLCanvasElement } | null = null;
let resizeObserver: ResizeObserver | undefined;
let resizeListener: (() => void) | undefined;

function devicePixelRatio(): number {
  if (typeof window === 'undefined') {
    return 1;
  }
  return Math.min(MAX_DEVICE_PIXEL_RATIO, Math.max(1, window.devicePixelRatio || 1));
}

function fitCanvas(canvas: HTMLCanvasElement): {
  width: number; height: number; dpr: number;
} | null {
  const host = root.value;
  if (!host) {
    return null;
  }
  const rect = host.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const dpr = devicePixelRatio();
  const width = Math.max(1, Math.round(rect.width * dpr));
  const height = Math.max(1, Math.round(rect.height * dpr));
  const element = canvas;
  if (element.width !== width || element.height !== height) {
    element.width = width;
    element.height = height;
  }
  return { width: rect.width, height: rect.height, dpr };
}

function strokeMark(ctx: CanvasRenderingContext2D, mark: ScratchMark): void {
  const [x, y, length, width, angle, opacity] = mark;
  ctx.save();
  ctx.translate(x * SCRATCH_PLATE_SCALE, y * SCRATCH_PLATE_SCALE);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
  ctx.lineWidth = width * SCRATCH_PLATE_SCALE;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo((-length * SCRATCH_PLATE_SCALE) / 2, 0);
  ctx.lineTo((length * SCRATCH_PLATE_SCALE) / 2, 0);
  ctx.stroke();
  ctx.restore();
}

function scratchPlate(index: number): HTMLCanvasElement {
  const cached = scratchPlateCache[index];
  if (cached) {
    return cached;
  }
  const plate = document.createElement('canvas');
  plate.width = SCRATCH_PLATE_WIDTH * SCRATCH_PLATE_SCALE;
  plate.height = SCRATCH_PLATE_HEIGHT * SCRATCH_PLATE_SCALE;
  const ctx = plate.getContext('2d');
  if (ctx) {
    // The native Add shader sums overlapping white coverages.
    ctx.globalCompositeOperation = 'lighter';
    SCRATCH_PLATES[index].forEach((mark) => strokeMark(ctx, mark));
  }
  scratchPlateCache[index] = plate;
  return plate;
}

function clearCanvas(canvas: HTMLCanvasElement | null): void {
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/** Extract of native Texture2D 2045 `jiaopianhuohua 1` (material huohualizi). */
const SPARK_TEXTURE_URL = './cg-fx/spark-particle.png';
function ensureSparkTexture(): void {
  if (sparkTexture || typeof Image === 'undefined') {
    return;
  }
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    sparkTextureReady = image.naturalWidth > 0 && image.naturalHeight > 0;
    if (sparkTextureReady && sparkVisible.value) {
      // drawSparkFrame is a hoisted function declaration below.
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      drawSparkFrame(lastSparkAge);
    }
  };
  image.src = SPARK_TEXTURE_URL;
  sparkTexture = image;
}

function drawScratchFrame(frame: ScratchFrame): void {
  const canvas = scratchCanvas.value;
  const fitted = canvas ? fitCanvas(canvas) : null;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx || !fitted) {
    return;
  }
  const nativePlate = getCachedImage(`./cg-fx/scratch-plate-${frame.plate}.png`);
  const plate = nativePlate && nativePlate.complete && nativePlate.naturalWidth > 0
    ? nativePlate
    : scratchPlate(frame.plate);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  // Scale the 512x286 plate over the whole stage (native Image is Simple with
  // preserveAspect off), optionally flipped on either axis by ChangeSprite.
  // The native 2048x1152 stage is uniformly cover-scaled and centered so the
  // film marks never stretch or squash with the viewport aspect ratio.
  const stageScale = Math.max(
    fitted.width / CG_STAGE_WIDTH,
    fitted.height / CG_STAGE_HEIGHT,
  );
  const stageWidth = CG_STAGE_WIDTH * stageScale;
  const stageHeight = CG_STAGE_HEIGHT * stageScale;
  const offsetX = (fitted.width - stageWidth) / 2;
  const offsetY = (fitted.height - stageHeight) / 2;
  ctx.setTransform(fitted.dpr, 0, 0, fitted.dpr, 0, 0);
  ctx.translate(
    offsetX + (frame.flipX ? stageWidth : 0),
    offsetY + (frame.flipY ? stageHeight : 0),
  );
  ctx.scale(
    (frame.flipX ? -1 : 1) * (stageWidth / plate.width),
    (frame.flipY ? -1 : 1) * (stageHeight / plate.height),
  );
  ctx.globalAlpha = SCRATCH_IMAGE_ALPHA;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(plate, 0, 0);
  ctx.restore();
}

function stopScratchTimer(): void {
  if (scratchTimer !== undefined) {
    window.clearInterval(scratchTimer);
    scratchTimer = undefined;
  }
}

function startScratch(): void {
  stopScratchTimer();
  if (!scratchVisible.value) {
    lastScratchFrame = null;
    clearCanvas(scratchCanvas.value);
    return;
  }
  const paintNext = () => {
    const frame = nextScratchFrame(lastScratchFrame?.plate ?? -1, Math.random);
    lastScratchFrame = frame;
    drawScratchFrame(frame);
  };
  paintNext();
  const interval = Math.max(16, (SCRATCH_INTERVAL_SECONDS * 1000) / activeSpeed.value);
  scratchTimer = window.setInterval(paintNext, interval);
}

/** Runtime-generated stand-in for texture 2045 `jiaopianhuohua 1`. */
function buildSparkSprite(): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = 128;
  sprite.height = 128;
  const ctx = sprite.getContext('2d');
  if (!ctx) {
    return sprite;
  }
  // Outer orange/red bloom.
  let gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 47);
  gradient.addColorStop(0, 'rgba(255, 118, 18, 0.38)');
  gradient.addColorStop(0.36, 'rgba(230, 70, 10, 0.22)');
  gradient.addColorStop(0.72, 'rgba(150, 25, 0, 0.08)');
  gradient.addColorStop(1, 'rgba(80, 10, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(64, 64, 47, 0, Math.PI * 2);
  ctx.fill();

  // Soft warm horizontal streak.
  ctx.save();
  ctx.translate(64, 64);
  ctx.scale(1, 0.34);
  gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 38);
  gradient.addColorStop(0, 'rgba(255, 188, 54, 0.58)');
  gradient.addColorStop(0.55, 'rgba(255, 112, 18, 0.34)');
  gradient.addColorStop(1, 'rgba(200, 48, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bright yellow core, matching texture RGB peak (255, 220, 38) and the
  // native stretched ~3:1 core before the renderer's length stretch.
  ctx.save();
  ctx.translate(64, 64);
  ctx.scale(1, 0.19);
  gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 28);
  gradient.addColorStop(0, 'rgba(255, 250, 196, 1)');
  gradient.addColorStop(0.5, 'rgba(255, 224, 66, 0.96)');
  gradient.addColorStop(0.82, 'rgba(255, 166, 26, 0.55)');
  gradient.addColorStop(1, 'rgba(255, 116, 8, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return sprite;
}

/** Additive soft bloom around the native yellow ember core (`huohualizi`). */
function buildSparkBloom(): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = 128;
  sprite.height = 128;
  const ctx = sprite.getContext('2d');
  if (!ctx) {
    return sprite;
  }
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255, 200, 82, 0.34)');
  gradient.addColorStop(0.24, 'rgba(255, 146, 30, 0.22)');
  gradient.addColorStop(0.5, 'rgba(240, 82, 14, 0.10)');
  gradient.addColorStop(0.76, 'rgba(170, 34, 0, 0.035)');
  gradient.addColorStop(1, 'rgba(80, 10, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  return sprite;
}

function drawSparkFrame(ageSeconds: number): void {
  const canvas = sparkCanvas.value;
  const fitted = canvas ? fitCanvas(canvas) : null;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx || !fitted) {
    return;
  }
  if (!sparkSprite) {
    sparkSprite = buildSparkSprite();
  }
  if (!sparkBloom) {
    sparkBloom = buildSparkBloom();
  }
  ensureSparkTexture();
  lastSparkAge = ageSeconds;
  const sprite = sparkTextureReady && sparkTexture ? sparkTexture : sparkSprite;
  const bloom = sparkBloom;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const stageScale = props.stageFit === 'contain'
    ? Math.min(fitted.width / CG_STAGE_WIDTH, fitted.height / CG_STAGE_HEIGHT)
    : Math.max(fitted.width / CG_STAGE_WIDTH, fitted.height / CG_STAGE_HEIGHT);
  const offsetX = (fitted.width - CG_STAGE_WIDTH * stageScale) / 2;
  const offsetY = (fitted.height - CG_STAGE_HEIGHT * stageScale) / 2;
  const particles = sparkParticlesAt(ageSeconds, props.seed);

  ctx.save();
  ctx.setTransform(fitted.dpr, 0, 0, fitted.dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  particles.forEach((particle) => {
    if (particle.alpha > 0.004) {
      const x = offsetX + particle.x * stageScale;
      const y = offsetY + particle.y * stageScale;
      const size = particle.size * stageScale;
      const drawWidth = size * SPARK_LENGTH_SCALE;
      const drawHeight = size * SPARK_HEIGHT_SCALE;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(particle.directionY, particle.directionX));
      // Native huohualizi is additive with a bright core and warm bloom.
      ctx.globalAlpha = Math.min(1, particle.alpha * 0.55);
      ctx.drawImage(
        bloom,
        -drawWidth * 0.85,
        -drawHeight * 1.1,
        drawWidth * 1.7,
        drawHeight * 2.2,
      );
      ctx.globalAlpha = Math.min(1, particle.alpha * SPARK_ALPHA_SCALE);
      ctx.drawImage(sprite, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      ctx.restore();
    }
  });
  ctx.restore();
}

function stopSparkTimer(): void {
  if (sparkDelayTimer !== undefined) {
    window.clearTimeout(sparkDelayTimer);
    sparkDelayTimer = undefined;
  }
  if (sparkFrameRequest) {
    window.cancelAnimationFrame(sparkFrameRequest);
    sparkFrameRequest = 0;
  }
  sparkStartTime = 0;
}

function animateSpark(now: number): void {
  if (!sparkVisible.value) {
    sparkFrameRequest = 0;
    return;
  }
  const age = ((now - sparkStartTime) / 1000) * activeSpeed.value;
  drawSparkFrame(Math.max(0, age));
  sparkFrameRequest = window.requestAnimationFrame(animateSpark);
}

function startSpark(): void {
  stopSparkTimer();
  if (!sparkVisible.value) {
    clearCanvas(sparkCanvas.value);
    return;
  }
  const delayMs = (Math.max(0, props.sparkDelay) / activeSpeed.value) * 1000;
  const begin = () => {
    sparkDelayTimer = undefined;
    if (!sparkVisible.value) {
      return;
    }
    sparkStartTime = performance.now();
    drawSparkFrame(0);
    sparkFrameRequest = window.requestAnimationFrame(animateSpark);
  };
  if (delayMs > 0) {
    clearCanvas(sparkCanvas.value);
    sparkDelayTimer = window.setTimeout(begin, delayMs);
  } else {
    begin();
  }
}

function buildGrungeSprite(): HTMLCanvasElement {
  if (grungeSprite && grungeSprite.seed === props.seed) {
    return grungeSprite.canvas;
  }
  const [width, height] = GRUNGE_FRAME_NATIVE.textureSize;
  const sprite = document.createElement('canvas');
  sprite.width = width;
  sprite.height = height;
  const ctx = sprite.getContext('2d');
  if (ctx) {
    const image = ctx.createImageData(width, height);
    const alpha = generateGrungeFrameAlpha(width, height, props.seed);
    for (let i = 0; i < alpha.length; i += 1) {
      // Native CGframe RGB is pure black everywhere; only alpha carries art.
      image.data[i * 4] = 0;
      image.data[i * 4 + 1] = 0;
      image.data[i * 4 + 2] = 0;
      image.data[i * 4 + 3] = Math.round(alpha[i] * 255);
    }
    ctx.putImageData(image, 0, 0);
  }
  grungeSprite = { seed: props.seed, canvas: sprite };
  return sprite;
}

function drawGrungeFrame(): void {
  const canvas = frameCanvas.value;
  const fitted = canvas ? fitCanvas(canvas) : null;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx || !fitted) {
    return;
  }
  const nativeGrungeFrame = getCachedImage('./cg-fx/CGframe.png');
  const nativeReady = nativeGrungeFrame !== undefined && nativeGrungeFrame.complete
    && nativeGrungeFrame.naturalWidth > 0;
  const sprite = nativeReady ? nativeGrungeFrame : buildGrungeSprite();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Keep the entire native dirty matte on screen at every aspect ratio.
  // Uniformly contain the 16:9 art (never stretch or crop its edges); solid
  // black outside it continues the native outer matte into the letterbox.
  const stageScale = Math.min(
    fitted.width / CG_STAGE_WIDTH,
    fitted.height / CG_STAGE_HEIGHT,
  );
  const drawWidth = CG_STAGE_WIDTH * stageScale;
  const drawHeight = CG_STAGE_HEIGHT * stageScale;
  const offsetX = (fitted.width - drawWidth) / 2;
  const offsetY = (fitted.height - drawHeight) / 2;
  ctx.setTransform(fitted.dpr, 0, 0, fitted.dpr, 0, 0);
  ctx.drawImage(sprite, offsetX, offsetY, drawWidth, drawHeight);
  // Continue the matte's solid-black outer edge only in the letterbox
  // margins; never paint behind the transparent centre where the CG shows.
  ctx.fillStyle = '#000';
  if (offsetY > 0) {
    ctx.fillRect(0, 0, fitted.width, offsetY);
    ctx.fillRect(0, offsetY + drawHeight, fitted.width, fitted.height - offsetY - drawHeight);
  }
  if (offsetX > 0) {
    ctx.fillRect(0, offsetY, offsetX, drawHeight);
    ctx.fillRect(offsetX + drawWidth, offsetY, fitted.width - offsetX - drawWidth, drawHeight);
  }
}

function applyPanTransform(centerX: number): void {
  const image = panImage.value;
  const host = root.value;
  if (!image || !host) {
    return;
  }
  const rect = host.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return;
  }
  const stageScale = props.stageFit === 'contain'
    ? Math.min(rect.width / CG_STAGE_WIDTH, rect.height / CG_STAGE_HEIGHT)
    : Math.max(rect.width / CG_STAGE_WIDTH, rect.height / CG_STAGE_HEIGHT);
  const offsetX = (rect.width - CG_STAGE_WIDTH * stageScale) / 2;
  const offsetY = (rect.height - CG_STAGE_HEIGHT * stageScale) / 2;
  const width = CG_PAN_NATIVE.width * stageScale;
  // The mirrored storycg5-fixed asset already has its native black padding
  // cropped to the 2048x683 artwork strip (the installed texture was a
  // 2048x1024 padded canvas). Keep the native 3540-unit width and restore the
  // visible artwork height (~1181 units) so the pan duplicate is not squashed.
  const height = (props.backgroundUrl.includes('storycg5')
    ? width * (683 / 2048)
    : CG_PAN_NATIVE.height * stageScale);
  const left = offsetX
    + (CG_PAN_NATIVE.stageCenterX + centerX) * stageScale - width / 2;
  const top = offsetY + CG_PAN_NATIVE.stageCenterY * stageScale - height / 2;
  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  image.style.transform = `translate3d(${left}px, ${top}px, 0)`;
}

function stopPan(): void {
  if (panFrameRequest) {
    window.cancelAnimationFrame(panFrameRequest);
    panFrameRequest = 0;
  }
  panActive.value = false;
}

function animatePan(now: number): void {
  if (!panVisible.value) {
    stopPan();
    return;
  }
  const elapsed = ((now - panStartTime) / 1000) * activeSpeed.value;
  const centerX = panCenterXAt(elapsed);
  lastPanCenterX = centerX;
  applyPanTransform(centerX);
  if (elapsed >= CG_PAN_NATIVE.defaultDurationSeconds) {
    lastPanCenterX = CG_PAN_NATIVE.toX;
    applyPanTransform(lastPanCenterX);
    panFrameRequest = 0;
    if (!props.holdPan) {
      panActive.value = false;
    }
    return;
  }
  panFrameRequest = window.requestAnimationFrame(animatePan);
}

function startPan(): void {
  stopPan();
  if (!panVisible.value) {
    return;
  }
  panActive.value = true;
  panStartTime = performance.now();
  lastPanCenterX = CG_PAN_NATIVE.fromX;
  applyPanTransform(lastPanCenterX);
  panFrameRequest = window.requestAnimationFrame(animatePan);
}

function handleResize(): void {
  if (scratchVisible.value && lastScratchFrame) {
    drawScratchFrame(lastScratchFrame);
  }
  if (frameVisible.value) {
    drawGrungeFrame();
  }
  if (panActive.value) {
    applyPanTransform(lastPanCenterX);
  }
  if (sparkVisible.value) {
    if (sparkStartTime > 0) {
      drawSparkFrame(
        Math.max(0, ((performance.now() - sparkStartTime) / 1000) * activeSpeed.value),
      );
    }
  }
}

watch(
  [scratchVisible, activeSpeed],
  () => startScratch(),
);
watch(
  [
    sparkVisible,
    activeSpeed,
    () => props.sparkDelay,
    () => props.sparkKey,
    () => props.seed,
    () => props.stageFit,
  ],
  () => startSpark(),
);
watch(
  [frameVisible, () => props.seed],
  () => {
    if (frameVisible.value) {
      drawGrungeFrame();
    } else {
      clearCanvas(frameCanvas.value);
    }
  },
);
watch(
  [panVisible, () => props.panKey],
  () => startPan(),
);

onMounted(() => {
  // Native Scratch plates and the CGframe matte are preloaded by the node
  // asset cache when this node uses scratch-start/frame-start. The procedural
  // fallbacks remain only for unavailable or missing assets.
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
    if (root.value) {
      resizeObserver.observe(root.value);
    }
  } else {
    resizeListener = handleResize;
    window.addEventListener('resize', resizeListener);
  }
  ensureSparkTexture();
  startScratch();
  startSpark();
  if (frameVisible.value) {
    drawGrungeFrame();
  }
  startPan();
});

onBeforeUnmount(() => {
  stopScratchTimer();
  stopSparkTimer();
  stopPan();
  resizeObserver?.disconnect();
  resizeObserver = undefined;
  if (resizeListener) {
    window.removeEventListener('resize', resizeListener);
    resizeListener = undefined;
  }
});
</script>

<template>
  <div
    ref="root"
    class="cg-dirty-effect"
    :class="{
      'is-scratch-on': scratchVisible,
      'is-spark-on': sparkVisible,
      'is-pan-on': panActive,
    }"
    aria-hidden="true"
  >
    <img
      v-show="panActive"
      ref="panImage"
      class="cg-dirty-effect__pan"
      :src="backgroundUrl || undefined"
      alt=""
      draggable="false"
    />
    <canvas v-show="scratchVisible" ref="scratchCanvas" class="cg-dirty-effect__scratch"></canvas>
    <canvas v-show="sparkVisible" ref="sparkCanvas" class="cg-dirty-effect__spark"></canvas>
  </div>
  <!-- Native root Canvas60 sibling2 `backgroundFrame`: a separate stacking
       layer above portraits and UI cut-ins, below the dialogue/mask layers. -->
  <canvas v-show="frameVisible" ref="frameCanvas" class="cg-dirty-effect__frame"
    :class="{ 'is-frame-on': frameVisible }"></canvas>
</template>

<style scoped>
.cg-dirty-effect {
  position: absolute;
  inset: 0;
  /* Own background-tier stacking context for native Canvas40-equivalent
   * Scratch/pan/Spark; the frame matte is rendered as a second root outside. */
  z-index: 0;
  isolation: isolate;
  overflow: hidden;
  pointer-events: none;
}

.cg-dirty-effect__scratch,
.cg-dirty-effect__spark {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  /* Native materials are both additive (SrcAlpha, One). Screen blending the
   * transparent canvases reproduces that brightening without darkening the CG;
   * plus-lighter is the exact premultiplied additive compositing where
   * supported and gracefully falls back to screen. */
  mix-blend-mode: screen;
  mix-blend-mode: plus-lighter;
}

.cg-dirty-effect__scratch {
  z-index: 1;
}

.cg-dirty-effect__spark {
  z-index: 2;
}

/* Native CG duplicate: 3540x2655 stage units, stretched Simple Image,
 * translated in stage pixels by the component's rAF pan loop. */
.cg-dirty-effect__pan {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 0;
  display: block;
  max-width: none;
  max-height: none;
  object-fit: fill;
  pointer-events: none;
  user-select: none;
  will-change: transform;
}

/* Native root Canvas60 sibling2 CGframe matte: opaque black with alpha grunge
 * border, above portraits (1) and UI cut-ins (2), below dialogue (4)/masks. */
.cg-dirty-effect__frame {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
