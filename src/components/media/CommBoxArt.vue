<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

// eslint-disable-next-line import/no-unresolved
import layerBordArt from '../../assets/comm/LayerBord.svg?raw';
// eslint-disable-next-line import/no-unresolved
import layerBordTopArt from '../../assets/comm/LayerBord_Top.svg?raw';
import type { SpriteImage } from '../../story/interpreter';
import type { CommBoxSlot } from '../../story/communicationBox';
import { COMM_BOX_SLOT_X } from '../../story/communicationBox';
import {
  COMM_SCAN_DEFAULTS,
  COMM_SCAN_STRIPE_SPEED_NATIVE,
  commGlitchEnvelopeAtFrame,
  sampleCommGlitchBurst,
} from '../../story/commScanEffect';
import { effectivePortraitScale, resolvePortraitPrefab } from '../../story/portraitPrefabs';

const svgUrl = (source: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}")`;
const FRAME_ART_URL = svgUrl(layerBordArt);
const PATTERN_ART_URL = svgUrl(layerBordTopArt);

const MASK_HEIGHT_SETTLED = 825 - 94.7;
const PORTRAIT_UNITS = 1024;
/**
 * _ScanDistance = 1.0 spans the settled mask height (825 - 94.7 = 730.3 u);
 * keep one scan disturbance in the mask at a time.
 */
const SCAN_STRIPE_SPACING = MASK_HEIGHT_SETTLED / COMM_SCAN_DEFAULTS.scanDistance;

const props = defineProps<{
  sprite: SpriteImage,
  unit: number,
  dimmed?: boolean,
  commSlot?: CommBoxSlot,
}>();

const slot = computed<CommBoxSlot>(() => props.commSlot ?? 'M');
const src = computed(() => (props.sprite.image.classList.contains('failed')
  ? '' : props.sprite.image.src));

const portrait = computed(() => {
  const { naturalWidth, naturalHeight } = props.sprite.image;
  const prefab = resolvePortraitPrefab(props.sprite.image.src, props.sprite.scale);
  const scale = effectivePortraitScale(props.sprite.image.src, props.sprite.scale);
  const width = PORTRAIT_UNITS * props.unit * scale;
  const aspect = naturalWidth > 0 && naturalHeight > 0
    ? naturalHeight / naturalWidth : 1;
  const height = width * aspect;
  const [offsetX, offsetY] = prefab?.offset ?? [0, 0];
  return {
    width,
    height,
    nativeWidth: PORTRAIT_UNITS * scale,
    nativeHeight: PORTRAIT_UNITS * scale * aspect,
    offsetX,
    offsetY,
  };
});

const portraitStyle = computed(() => {
  const {
    width, height, offsetX, offsetY,
  } = portrait.value;
  return {
    width: `${width}px`,
    height: `${height}px`,
    left: `calc(50% + (var(--cu) * ${offsetX.toFixed(4)}) - ${(width / 2).toFixed(2)}px)`,
    top: `calc(50% + (var(--cu) * ${(320 - offsetY).toFixed(4)}) - ${(height / 2).toFixed(2)}px)`,
  };
});

const rootStyle = computed<Record<string, string>>(() => ({
  '--cu': `${props.unit}px`,
  '--comm-raw': String(COMM_BOX_SLOT_X[slot.value]),
  '--comm-art': FRAME_ART_URL,
  '--comm-top': PATTERN_ART_URL,
}));

const canvasRef = ref<HTMLCanvasElement | null>(null);
const webglReady = ref(false);

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Approximation of the shipped `Unlit/UGUITexEffect` material, driven by the
 * properties PicControlEffect writes:
 *   _ScanTex / _ScanColor / _ScanDistance / _ScanSpeed / _ScanDisturb
 *   _OffsetR/G/B, _MoveX, _LineYMove, _LineYPower, _Step
 * The scan stripe travels down in native mask coordinates and locally warps
 * the portrait UVs around itself. RGB samples are read at channel offsets
 * during the ShowMessageEffect burst; procedural white glitch streaks follow
 * _MoveX / _LineYMove / _LineYPower / _Step.
 */
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_time;
uniform float u_portraitH;
uniform float u_portraitTop;
uniform vec2 u_offR;
uniform vec2 u_offG;
uniform vec2 u_offB;
uniform float u_scanDisturb;
uniform vec3 u_scanColor;
uniform float u_scanSpeed;
uniform float u_scanSpacing;
uniform float u_glitchEnv;
uniform float u_power;
uniform float u_moveX;
uniform float u_lineYMove;
  uniform float u_lineYPower;
  uniform float u_step;
  uniform float u_frameSeed;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main() {
  float maskY = u_portraitTop + v_uv.y * u_portraitH;
  float wobble = sin(v_uv.x * 44.0 + u_time * 7.0) * 1.35
    + sin(v_uv.x * 17.0 - u_time * 3.1 + v_uv.y * 4.0) * 1.0
    + (vnoise(vec2(v_uv.x * 27.0, u_time * 2.4)) - 0.5) * 1.8;
  float travelled = mod(maskY + wobble - u_time * u_scanSpeed, u_scanSpacing);
  float d = travelled > u_scanSpacing * 0.5
    ? travelled - u_scanSpacing : travelled;
  float core = exp(-(d * d) / (2.0 * 1.55 * 1.55));
  float halo = exp(-(d * d) / (2.0 * 7.5 * 7.5));
  float band = clamp(core + halo * 0.34, 0.0, 1.0);

  // Scan-disturb UV ripple concentrated around the stripe, with a faint idle
  // breathing warp so the portrait is never perfectly rigid under the scan.
  float n1 = vnoise(vec2(v_uv.y * u_portraitH * 0.055, u_time * 3.2));
  float n2 = vnoise(vec2(v_uv.y * u_portraitH * 0.21 + 9.0, u_time * 6.0));
  float ripple = (n1 - 0.5) * 2.1 + (n2 - 0.5) * 0.8
    + sin(v_uv.y * u_portraitH * 0.23 + u_time * 21.0) * 0.34;
  float warpX = band * u_scanDisturb * ripple * 1.9
    + (n2 - 0.5) * u_scanDisturb * 0.08;
  float warpY = band * u_scanDisturb * ripple * 0.32;
  vec2 uvWarp = v_uv + vec2(warpX, warpY);

  // ShowMessageEffect: _MoveX, _LineYMove, _LineYPower and _Step randomize
  // every frame with full power. They drive horizontal band/tear sampling
  // while the RGB offsets below carry the compiled triangle-ish envelope.
  float glitchAmt = clamp(u_glitchEnv / max(u_power, 0.001), 0.0, 1.0);
  vec2 tearWarp = vec2(0.0);
  if (glitchAmt > 0.001) {
    float density = 0.3 + u_lineYPower * 0.09;
    float gy = v_uv.y * density + u_lineYMove * 0.02 + u_step * 0.011;
    float n = vnoise(vec2(gy * 3.1 + u_frameSeed, u_step * 0.17));
    float n2g = vnoise(vec2(v_uv.y * 14.0 + u_lineYMove * 0.1,
      u_step * 0.29 + u_frameSeed));
    tearWarp.x = ((n - 0.5) * 0.16 + (n2g - 0.5) * 0.035) * glitchAmt;
    tearWarp.y = (n - 0.5) * 0.016 * glitchAmt;
    float row = floor(gy * 2.2 + u_frameSeed * 3.0);
    float tear = step(0.7, hash21(vec2(row, floor(u_step))));
    tearWarp.x += tear * (hash21(vec2(row, 7.3)) - 0.5) * 0.21 * glitchAmt;
  }
  vec2 uvSample = uvWarp + tearWarp;
  vec4 base = texture2D(u_tex, uvSample);
  vec4 sampleR = texture2D(u_tex, uvSample + u_offR);
  vec4 sampleG = texture2D(u_tex, uvSample + u_offG);
  vec4 sampleB = texture2D(u_tex, uvSample + u_offB);
  // Texture is uploaded premultiplied: these channel samples are already
  // premultiplied RGB, matching the premultiplied WebGL canvas.
  vec3 col = vec3(sampleR.r, sampleG.g, sampleB.b);
  if (base.a <= 0.001) {
    col = vec3(0.0);
  }

  // _LineTex: sparse white horizontal tear streaks; density from _LineYPower,
  // row offset from _LineYMove, horizontal offset from _MoveX, row quantize
  // related to _Step.
  float lineStrength = 0.0;
  float active = step(0.0001, u_glitchEnv);
  if (active > 0.5) {
    float dens = max(u_lineYPower, 0.001) * 0.017;
    float ly = v_uv.y * u_portraitH * dens + u_lineYMove * 0.021;
    float row = floor(ly);
    float local = fract(ly);
    float thick = 0.09 + 0.08 * hash21(vec2(row, 3.17));
    float stripe = smoothstep(0.0, thick, local)
      - smoothstep(thick * 1.5, thick * 2.15, local);
    float frag = v_uv.x * (13.0 + 19.0 * hash21(vec2(row, 7.71)));
    float cell = floor(frag + hash21(vec2(row, 2.23)) * 37.0 + u_moveX * 2.0);
    float present = step(0.74, hash21(vec2(row, cell)));
    float grain = hash21(vec2(row + floor(u_step), cell + floor(u_time * 60.0)));
    lineStrength = stripe * present * (0.3 + 0.7 * grain)
      * clamp(u_glitchEnv / max(u_power, 0.001), 0.0, 1.0);
  }

  // Draw the scan stripe inside the material: at transparent portrait pixels
  // it still contributes alpha, so the cyan line spans the full mask width.
  float scanAlpha = clamp(core * 0.7 + halo * 0.08, 0.0, 1.0);
  vec3 scanHue = u_scanColor * 1.35 + vec3(0.02, 0.16, 0.19);
  col += scanHue * scanAlpha;
  col += vec3(0.82, 0.97, 1.0) * lineStrength * 0.62;
  float alpha = max(base.a, max(scanAlpha, lineStrength * 0.55));
  gl_FragColor = vec4(min(col, vec3(1.0)), clamp(alpha, 0.0, 1.0));
}
`;

interface GlTexture {
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  texture: WebGLTexture,
  canvas: HTMLCanvasElement,
  uniforms: Record<string, WebGLUniformLocation | null>,
}
interface GlitchUniforms {
  offR: [number, number],
  offG: [number, number],
  offB: [number, number],
  moveX: number,
  lineYMove: number,
  lineYPower: number,
  step: number,
  env: number,
}
const IDLE_GLITCH: GlitchUniforms = {
  offR: [0, 0],
  offG: [0, 0],
  offB: [0, 0],
  moveX: 0,
  lineYMove: 0,
  lineYPower: 1,
  step: 120,
  env: 0,
};

let glTexture: GlTexture | null = null;
let glitchBurst: { frames: number, durationSeconds: number, power: number,
  rgbRange: number, step: number } | null = null;
let raf = 0;
let startTime = 0;
let disposed = false;
let loadToken = 0;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initGl(canvas: HTMLCanvasElement): GlTexture | null {
  const gl = canvas.getContext('webgl', {
    alpha: true, premultipliedAlpha: true, antialias: true,
  });
  if (!gl) {
    return null;
  }
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  if (!texture) {
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const uniformNames = [
    'u_tex', 'u_time', 'u_portraitH', 'u_portraitTop', 'u_offR', 'u_offG',
    'u_offB', 'u_scanDisturb', 'u_scanColor', 'u_scanSpeed', 'u_scanSpacing',
    'u_glitchEnv', 'u_power', 'u_moveX', 'u_lineYMove', 'u_lineYPower',
    'u_step', 'u_frameSeed',
  ];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  uniformNames.forEach((name) => {
    uniforms[name] = gl.getUniformLocation(program, name);
  });
  gl.useProgram(program);
  gl.uniform1i(uniforms.u_tex, 0);
  return {
    gl, program, texture, canvas, uniforms,
  };
}

function resizeCanvas() {
  const state = glTexture;
  if (!state) {
    return;
  }
  const rect = state.canvas.getBoundingClientRect();
  const cssWidth = rect.width || portrait.value.width;
  const cssHeight = rect.height || portrait.value.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const width = Math.max(1, Math.round(cssWidth * dpr));
  const height = Math.max(1, Math.round(cssHeight * dpr));
  if (state.canvas.width !== width || state.canvas.height !== height) {
    state.canvas.width = width;
    state.canvas.height = height;
  }
  state.gl.viewport(0, 0, state.canvas.width, state.canvas.height);
}

function triggerGlitch() {
  if (disposed) {
    return;
  }
  if (typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    glitchBurst = null;
    return;
  }
  const burst = sampleCommGlitchBurst();
  glitchBurst = {
    frames: burst.frames,
    durationSeconds: burst.durationMs / 1000,
    power: burst.power,
    rgbRange: burst.rgbRange,
    step: 0,
  };
}

function loadTexture(state: GlTexture) {
  loadToken += 1;
  const token = loadToken;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    if (disposed || token !== loadToken || !glTexture) {
      return;
    }
    const { gl, texture } = state;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    webglReady.value = true;
    startTime = performance.now();
    resizeCanvas();
  };
  image.onerror = () => {
    webglReady.value = false;
  };
  image.src = props.sprite.image.src;
}

function drawFrame(now: number) {
  const state = glTexture;
  if (!state) {
    return;
  }
  const {
    gl, uniforms,
  } = state;
  const time = (now - startTime) / 1000;
  let offsets = IDLE_GLITCH;
  if (glitchBurst) {
    const {
      frames, durationSeconds, power, rgbRange, step,
    } = glitchBurst;
    const env = commGlitchEnvelopeAtFrame(step, durationSeconds, power);
    const randomSigned = () => (Math.random() * 2 - 1) * rgbRange * env;
    offsets = {
      offR: [randomSigned(), randomSigned()],
      offG: [randomSigned(), randomSigned()],
      offB: [randomSigned(), randomSigned()],
      moveX: (1.4 + Math.random() * 0.4) * power,
      lineYMove: (Math.random() * 10 - 5) * power,
      lineYPower: (1 + Math.random() * 1.5) * power,
      step: Math.floor(120 + Math.random() * 140),
      env,
    };
    glitchBurst.step += 1;
    if (glitchBurst.step >= frames) {
      glitchBurst = null;
    }
  }
  gl.useProgram(state.program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.texture);
  gl.uniform1f(uniforms.u_time, time);
  gl.uniform1f(uniforms.u_portraitH, portrait.value.nativeHeight);
  const portraitTop = MASK_HEIGHT_SETTLED / 2
    + (320 - portrait.value.offsetY) - portrait.value.nativeHeight / 2;
  gl.uniform1f(uniforms.u_portraitTop, portraitTop);
  gl.uniform2fv(uniforms.u_offR, offsets.offR);
  gl.uniform2fv(uniforms.u_offG, offsets.offG);
  gl.uniform2fv(uniforms.u_offB, offsets.offB);
  gl.uniform1f(uniforms.u_scanDisturb, COMM_SCAN_DEFAULTS.scanDisturb);
  gl.uniform3fv(uniforms.u_scanColor, COMM_SCAN_DEFAULTS.scanColor.slice(0, 3));
  gl.uniform1f(uniforms.u_scanSpeed, COMM_SCAN_STRIPE_SPEED_NATIVE);
  gl.uniform1f(uniforms.u_scanSpacing, SCAN_STRIPE_SPACING);
  gl.uniform1f(uniforms.u_glitchEnv, offsets.env);
  gl.uniform1f(uniforms.u_power, 3);
  gl.uniform1f(uniforms.u_moveX, offsets.moveX);
  gl.uniform1f(uniforms.u_lineYMove, offsets.lineYMove);
  gl.uniform1f(uniforms.u_lineYPower, offsets.lineYPower);
  gl.uniform1f(uniforms.u_step, offsets.step);
  gl.uniform1f(uniforms.u_frameSeed, Math.floor(time * 60) * 0.173);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function frame(now: number) {
  if (disposed) {
    return;
  }
  if (webglReady.value) {
    drawFrame(now);
  }
  raf = requestAnimationFrame(frame);
}

watch(() => props.sprite, () => {
  if (webglReady.value) {
    triggerGlitch();
  }
}, { flush: 'post' });
watch(src, () => {
  if (glTexture) {
    loadTexture(glTexture);
  }
});
watch(() => [props.unit, portrait.value.height], () => {
  resizeCanvas();
});

onMounted(async () => {
  await nextTick();
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  const state = initGl(canvas);
  if (!state) {
    webglReady.value = false;
    return;
  }
  glTexture = state;
  loadTexture(state);
  triggerGlitch();
  raf = requestAnimationFrame(frame);
});

onUnmounted(() => {
  disposed = true;
  cancelAnimationFrame(raf);
  loadToken += 1;
  const state = glTexture;
  glTexture = null;
  if (state) {
    const { gl } = state;
    gl.deleteTexture(state.texture);
    gl.deleteProgram(state.program);
  }
});
</script>

<template>
  <div class="sprite comm-box" :class="[`comm-slot-${slot}`, { 'comm-dimmed': dimmed }]"
    :style="rootStyle" aria-hidden="true"
  >
    <div class="comm-card">
      <div class="comm-base" aria-hidden="true"></div>
      <!-- Root Image `LayerBord` (Sliced 256x208). Vector recreation of the
           backing plate, white border, yellow frame, and pixel-font labels. -->
      <div class="comm-back"></div>
      <!-- 2DMask: 510.28 x (height - 94.7), centre offset (19.44, +27.6). -->
      <div class="comm-mask">
        <!-- Portrait Image carries Unlit/UGUITexEffect. The WebGL pass below
             renders scan distortion + RGB split + glitch lines directly into
             the character pixels, clipped by the mask. -->
        <canvas v-show="webglReady" ref="canvasRef"
          class="comm-canvas" :class="{ 'comm-canvas-dimmed': dimmed }"
          :style="portraitStyle"
        ></canvas>
        <img v-if="!webglReady" class="comm-portrait" :class="{ 'comm-portrait-dimmed': dimmed }"
          :src="src" :style="portraitStyle" alt=""
        />
        <!-- Fallback scan stripe when WebGL is unavailable. -->
        <div v-if="!webglReady" class="comm-scanlines-fallback" aria-hidden="true"></div>
        <!-- Point (LayerBord_Top, Tiled, borders T46 R11 B9 L49) is drawn
             after the portrait, so its translucent blue tile + dots tint the
             character and its fixed corner square sits over the top-left. -->
        <div class="comm-pattern"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sprite.comm-box {
  position: absolute;
  inset: 0;
  top: 0;
  left: 0 !important;
  width: 100%;
  height: 100%;
  transform: none !important;
  opacity: 1 !important;
  transition: none;
  filter: none;
  overflow: visible;
  pointer-events: none;
}
.sprite.comm-box.sprite-enter-active,
.sprite.comm-box.sprite-leave-active {
  animation: comm-lifecycle var(--reader-portrait-move-duration, 233.333ms) linear both;
}
@keyframes comm-lifecycle {
  from { visibility: visible; }
  to { visibility: visible; }
}
.comm-card {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--cu) * 587);
  height: calc(var(--cu) * 825);
  box-sizing: border-box;
  overflow: hidden;
  transform: translate(-50%, -50%);
  translate: calc(var(--cu) * (var(--comm-raw) - 79)) 0;
  background: transparent;
  will-change: height, transform, opacity;
}
.sprite.comm-box.sprite-enter-active .comm-card {
  animation: comm-show var(--reader-portrait-move-duration, 233.333ms) linear both;
}
.sprite.comm-box.sprite-leave-active .comm-card {
  animation: comm-hide var(--reader-portrait-move-duration, 233.333ms) linear both;
}
.comm-base {
  position: absolute;
  left: calc(var(--cu) * 57.86);
  top: calc(var(--cu) * 19.75);
  width: calc(var(--cu) * 510.28);
  bottom: calc(var(--cu) * 74.95);
  z-index: 0;
  background: #0e3443;
  pointer-events: none;
}
.comm-back {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-sizing: border-box;
  border-style: solid;
  border-width: calc(var(--cu) * 93) calc(var(--cu) * 111)
    calc(var(--cu) * 132) calc(var(--cu) * 170);
  border-image-source: var(--comm-art);
  border-image-slice: fill 70.8571 84.5714 100.5714 129.5238;
  border-image-width: calc(var(--cu) * 93) calc(var(--cu) * 111)
    calc(var(--cu) * 132) calc(var(--cu) * 170);
  border-image-repeat: stretch;
  pointer-events: none;
}
.comm-mask {
  position: absolute;
  left: calc(var(--cu) * 57.86);
  top: calc(var(--cu) * 19.75);
  width: calc(var(--cu) * 510.28);
  bottom: calc(var(--cu) * 74.95);
  z-index: 2;
  overflow: hidden;
  isolation: isolate;
  pointer-events: none;
}
.comm-portrait,
.comm-canvas {
  position: absolute;
  max-width: none;
  display: block;
  pointer-events: none;
  user-select: none;
}
.comm-portrait-dimmed {
  filter: brightness(0.4);
}
.comm-canvas-dimmed {
  filter: brightness(0.4);
}
.comm-scanlines-fallback {
  position: absolute;
  inset: 0;
  z-index: 3;
  background-image: linear-gradient(
    180deg,
    transparent 0,
    rgba(0, 163, 186, 0.24) calc(var(--cu) * 0.7),
    rgba(132, 246, 255, 0.9) calc(var(--cu) * 2.1),
    rgba(0, 163, 186, 0.5) calc(var(--cu) * 3.5),
    transparent calc(var(--cu) * 4.4),
    transparent 100%
  );
  background-size: 100% calc(var(--cu) * 730.3);
  background-repeat: repeat-y;
  mix-blend-mode: screen;
  animation: comm-scan-sweep 3.21s linear infinite;
}
@keyframes comm-scan-sweep {
  from { background-position-y: 0; }
  to { background-position-y: calc(var(--cu) * 730.3); }
}
.comm-pattern {
  position: absolute;
  inset: 0;
  z-index: 5;
  box-sizing: border-box;
  border-style: solid;
  border-width: calc(var(--cu) * 46) calc(var(--cu) * 11)
    calc(var(--cu) * 9) calc(var(--cu) * 49);
  border-image-source: var(--comm-top);
  border-image-slice: fill 46 11 9 49;
  border-image-width: calc(var(--cu) * 46) calc(var(--cu) * 11)
    calc(var(--cu) * 9) calc(var(--cu) * 49);
  border-image-repeat: repeat;
  pointer-events: none;
}
@keyframes comm-show {
  0% {
    height: calc(var(--cu) * 273);
    opacity: 1;
    translate: calc(var(--cu) * var(--comm-raw)) 0;
  }
  14.2857% {
    height: calc(var(--cu) * 438.6);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 11.285714)) 0;
  }
  28.5714% {
    height: calc(var(--cu) * 604.2);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 22.571429)) 0;
  }
  42.8571% {
    height: calc(var(--cu) * 769.8);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 33.857143)) 0;
  }
  57.1429% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 45.142857)) 0;
  }
  71.4286% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 56.428571)) 0;
  }
  85.7143% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 67.714286)) 0;
  }
  100% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    translate: calc(var(--cu) * (var(--comm-raw) - 79)) 0;
  }
}
@keyframes comm-hide {
  0% {
    height: calc(var(--cu) * 825);
    opacity: 0.6;
    translate: calc(var(--cu) * (var(--comm-raw) - 79)) 0;
  }
  14.2857% {
    height: calc(var(--cu) * 658.5);
    opacity: 0.2;
    translate: calc(var(--cu) * (var(--comm-raw) - 67.714286)) 0;
  }
  28.5714% {
    height: calc(var(--cu) * 492);
    opacity: 0;
    translate: calc(var(--cu) * (var(--comm-raw) - 56.428571)) 0;
  }
  42.8571% {
    height: calc(var(--cu) * 325.5);
    opacity: 0;
    translate: calc(var(--cu) * (var(--comm-raw) - 45.142857)) 0;
  }
  57.1429% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    translate: calc(var(--cu) * (var(--comm-raw) - 33.857143)) 0;
  }
  71.4286% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    translate: calc(var(--cu) * (var(--comm-raw) - 22.571429)) 0;
  }
  85.7143% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    translate: calc(var(--cu) * (var(--comm-raw) - 11.285714)) 0;
  }
  100% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    translate: calc(var(--cu) * var(--comm-raw)) 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .comm-scanlines-fallback,
  .sprite.comm-box.sprite-enter-active .comm-card,
  .sprite.comm-box.sprite-leave-active .comm-card {
    animation: none;
  }
}
</style>
