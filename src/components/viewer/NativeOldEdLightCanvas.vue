<script setup lang="ts">
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';

/**
 * Exact native `UI/UI-LightMove` portrait material for the twelve
 * Longitudinal train-pass nodes. See
 * `.scratch/credits-ed-tools/research-shader-report.md` for the recovered
 * DXBC math: full-colour texture multiplied by the moving circular specular
 * light, clamped to an LDR target before SrcAlpha blending.
 */
const props = defineProps<{
  src: string;
  /** Stage-space (2048x1152) top-left of this portrait rect. */
  stageLeft: number;
  stageTop: number;
  width: number;
  height: number;
  /** Logical-stage to rendered CSS pixel scale. */
  renderScale: number;
  /** Top-left of the rendered 2048x1152 stage inside the viewport, CSS px. */
  stageOffsetX?: number;
  stageOffsetY?: number;
  /** Optional fixed-logical-RenderTexture mode; default is physical backbuffer. */
  logicalSpace?: boolean;
  /** Device pixel ratio of the physical backbuffer; 1 when omitted on headless/SSR. */
  pixelRatio?: number;
  /** Native RectTransform/content mirror flags (180-degree axis rotations). */
  flipX?: boolean;
  flipY?: boolean;
}>();

const VERTEX_SHADER = `
attribute vec2 aPos;
uniform float uFlipX;
uniform float uFlipY;
varying vec2 vUv;
void main() {
  float u = aPos.x * 0.5 + 0.5;
  float v = 0.5 - aPos.y * 0.5;
  vUv = vec2(mix(u, 1.0 - u, uFlipX), mix(v, 1.0 - v, uFlipY));
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;
uniform sampler2D uTex;
uniform float uTimeX;
uniform vec2 uOriginStage;
uniform float uCanvasHeight;
uniform float uStageScale;
uniform float uPixelDepth;
uniform vec2 uStageOffset;
uniform float uPixelRatio;
uniform float uLogicalSpace;
varying vec2 vUv;

const float W = 2048.0;
const float H = 1152.0;
const float SPEED = 150.0;
const float CONTROLX = 1.0;
const float LIGHTX = 0.0;
const float LIGHTY = 0.5;
const float LIGHTZ = 5.0;
const float SPECGLOSS = 5.0;
const float SPECFINAL = 0.55;
const float SPECPOWER = 1.5;
const vec3 SPECCOLOR = vec3(0.7573529481887817);

float signedFrac(float x) {
  float a = abs(x);
  float f = a - floor(a);
  return x < 0.0 ? -f : f;
}

void main() {
  // Native SV_Position is in physical render-target pixels. The canvas backing
  // store is CSS size * devicePixelRatio, so map its fragments to physical
  // backbuffer coordinates; uLogicalSpace switches to the alternate fixed
  // 2048x1152 render-target coordinate model.
  vec2 local = vec2(gl_FragCoord.x, uCanvasHeight - gl_FragCoord.y);
  vec2 physical = (uStageOffset + uOriginStage * uStageScale) * uPixelRatio + local;
  vec2 logical = uOriginStage + local / max(uStageScale * uPixelRatio, 0.0001);
  vec2 p = mix(physical, logical, uLogicalSpace);
  float q = (SPEED * uTimeX * 1000.0 + W * LIGHTX + LIGHTX) / (W * CONTROLX);
  float beamX = signedFrac(q) * (W * CONTROLX);
  float dx = p.x - beamX;
  float dy = p.y - H * LIGHTY;
  float dz = LIGHTZ - uPixelDepth;
  float ratio = sqrt(dx * dx + dy * dy + dz * dz) / dz;
  float y = exp2(-SPECGLOSS);
  float e = 40.0 * SPECFINAL * y;
  float intensity = max(0.0, 1.0 - y * exp2(log2(ratio) * e));

  vec4 texel = texture2D(uTex, vUv);
  vec3 rgb = intensity * (texel.rgb * SPECCOLOR) * SPECPOWER;
  float a = (2.0 * (texel.a * 1.0) * intensity) * SPECPOWER + texel.a * 1.0;
  rgb = clamp(rgb, 0.0, 1.0);
  a = clamp(a, 0.0, 1.0);
  gl_FragColor = vec4(rgb * a, a);
}
`;

function effectivePixelRatio(): number {
  if (typeof props.pixelRatio === 'number' && props.pixelRatio > 0) return props.pixelRatio;
  if (typeof window !== 'undefined' && window.devicePixelRatio > 0) return window.devicePixelRatio;
  return 1;
}

const canvasEl = ref<HTMLCanvasElement | null>(null);
const failed = ref(false);
let gl: WebGLRenderingContext | null = null;
let program: WebGLProgram | null = null;
let buffer: WebGLBuffer | null = null;
let texture: WebGLTexture | null = null;
let raf: number | undefined;
let disposed = false;
let imageReady = false;
let uniformLocations: Record<string, WebGLUniformLocation | null> = {};
let loadGeneration = 0;

function flipTransform(flipX?: boolean, flipY?: boolean): string | undefined {
  if (!flipX && !flipY) return undefined;
  return `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})`;
}

const fallbackStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    filter: 'brightness(1.1360294)',
    opacity: '1',
  };
  const transform = flipTransform(props.flipX, props.flipY);
  if (transform) style.transform = transform;
  return style;
});

function compile(glc: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = glc.createShader(type);
  if (!shader) return null;
  glc.shaderSource(shader, source);
  glc.compileShader(shader);
  if (!glc.getShaderParameter(shader, glc.COMPILE_STATUS)) {
    glc.deleteShader(shader);
    return null;
  }
  return shader;
}

function initGl(): boolean {
  const canvas = canvasEl.value;
  if (!canvas) return false;
  // Conservative context attrs with a plain fallback for software/composited
  // GL (e.g. Chromium derivatives on Linux without hardware acceleration).
  const context = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
  }) || canvas.getContext('webgl');
  if (!context) return false;
  gl = context;
  const vs = compile(context, context.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compile(context, context.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) return false;
  const prog = context.createProgram();
  if (!prog) return false;
  context.attachShader(prog, vs);
  context.attachShader(prog, fs);
  context.linkProgram(prog);
  context.deleteShader(vs);
  context.deleteShader(fs);
  if (!context.getProgramParameter(prog, context.LINK_STATUS)) {
    context.deleteProgram(prog);
    return false;
  }
  program = prog;
  buffer = context.createBuffer();
  context.bindBuffer(context.ARRAY_BUFFER, buffer);
  context.bufferData(
    context.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    context.STATIC_DRAW,
  );
  const loc = context.getAttribLocation(prog, 'aPos');
  context.enableVertexAttribArray(loc);
  context.vertexAttribPointer(loc, 2, context.FLOAT, false, 0, 0);
  texture = context.createTexture();
  uniformLocations = {
    uTex: context.getUniformLocation(prog, 'uTex'),
    uTimeX: context.getUniformLocation(prog, 'uTimeX'),
    uOriginStage: context.getUniformLocation(prog, 'uOriginStage'),
    uCanvasHeight: context.getUniformLocation(prog, 'uCanvasHeight'),
    uStageScale: context.getUniformLocation(prog, 'uStageScale'),
    uPixelDepth: context.getUniformLocation(prog, 'uPixelDepth'),
    uStageOffset: context.getUniformLocation(prog, 'uStageOffset'),
    uPixelRatio: context.getUniformLocation(prog, 'uPixelRatio'),
    uLogicalSpace: context.getUniformLocation(prog, 'uLogicalSpace'),
    uFlipX: context.getUniformLocation(prog, 'uFlipX'),
    uFlipY: context.getUniformLocation(prog, 'uFlipY'),
  };
  return true;
}

function resizeCanvas(): void {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const pixelRatio = effectivePixelRatio();
  const width = Math.max(1, Math.round(props.width * props.renderScale * pixelRatio));
  const height = Math.max(1, Math.round(props.height * props.renderScale * pixelRatio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  if (gl) gl.viewport(0, 0, width, height);
}

function uploadTexture(image: HTMLImageElement): void {
  if (!gl || !texture || !program) return;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  try {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  } catch {
    // Cross-origin or lost-context texture uploads fall back to the plain <img>.
    imageReady = false;
    failed.value = true;
    return;
  }
  if (gl.isContextLost()) {
    imageReady = false;
    failed.value = true;
    return;
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.useProgram(program);
  gl.uniform1i(uniformLocations.uTex, 0);
  gl.activeTexture(gl.TEXTURE0);
  imageReady = true;
}

function draw(now: number): void {
  if (disposed) return;
  const canvas = canvasEl.value;
  if (gl && canvas && imageReady && !gl.isContextLost()) {
    resizeCanvas();
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    // Unity _Time.x = seconds / 20; native beam wraps every W/(SPEED*1000)
    // _Time.x units. Reduce in JS double so long page uptimes keep a smooth
    // linear sweep instead of quantizing in float32.
    const timeXPeriod = 2048 / (150 * 1000);
    gl.uniform1f(uniformLocations.uTimeX, ((now / 1000) / 20) % timeXPeriod);
    gl.uniform2f(
      uniformLocations.uOriginStage,
      props.stageLeft,
      props.stageTop,
    );
    gl.uniform1f(uniformLocations.uCanvasHeight, canvas.height);
    gl.uniform1f(uniformLocations.uStageScale, props.renderScale);
    gl.uniform1f(uniformLocations.uPixelDepth, 0);
    gl.uniform2f(
      uniformLocations.uStageOffset,
      props.stageOffsetX ?? 0,
      props.stageOffsetY ?? 0,
    );
    gl.uniform1f(uniformLocations.uLogicalSpace, props.logicalSpace ? 1 : 0);
    gl.uniform1f(uniformLocations.uPixelRatio, effectivePixelRatio());
    gl.uniform1f(uniformLocations.uFlipX, props.flipX ? 1 : 0);
    gl.uniform1f(uniformLocations.uFlipY, props.flipY ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  raf = requestAnimationFrame(draw);
}

function loadTexture(): void {
  const generation = loadGeneration + 1;
  loadGeneration = generation;
  imageReady = false;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.decoding = 'async';
  image.onload = () => {
    if (disposed || generation !== loadGeneration) return;
    if (!initGl()) {
      failed.value = true;
      return;
    }
    resizeCanvas();
    uploadTexture(image);
  };
  image.onerror = () => {
    if (disposed || generation !== loadGeneration) return;
    failed.value = true;
  };
  image.src = props.src;
}

function handleContextLost(event: Event) {
  event.preventDefault();
  imageReady = false;
  failed.value = true;
}

function handleContextRestored() {
  if (disposed) return;
  failed.value = false;
  loadTexture();
}

watch(() => [props.width, props.height, props.renderScale], resizeCanvas);
watch(() => props.src, () => {
  failed.value = false;
  loadTexture();
});

watch(canvasEl, (canvas) => {
  if (!canvas) return;
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);
});

onMounted(() => {
  loadTexture();
  raf = requestAnimationFrame(draw);
});

onUnmounted(() => {
  disposed = true;
  const canvas = canvasEl.value;
  canvas?.removeEventListener('webglcontextlost', handleContextLost);
  canvas?.removeEventListener('webglcontextrestored', handleContextRestored);
  if (raf !== undefined) cancelAnimationFrame(raf);
  if (gl) {
    if (texture) gl.deleteTexture(texture);
    if (buffer) gl.deleteBuffer(buffer);
    if (program) gl.deleteProgram(program);
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
  }
  gl = null;
  program = null;
  buffer = null;
  texture = null;
});
</script>

<template>
  <canvas v-show="!failed" ref="canvasEl" class="old-ed-image old-ed-light-canvas"
    aria-hidden="true" />
  <img v-if="failed" class="old-ed-image old-ed-light-fallback" :src="src" alt=""
    :style="fallbackStyle" draggable="false" decoding="async" />
</template>

<style>
.old-ed-light-canvas,
.old-ed-light-fallback {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  user-select: none;
}
</style>
