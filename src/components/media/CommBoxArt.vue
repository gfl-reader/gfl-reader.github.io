<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

// eslint-disable-next-line import/no-unresolved
import layerBordArt from '../../assets/comm/LayerBord_Graphic.svg?raw';
// eslint-disable-next-line import/no-unresolved
import layerBordTopArt from '../../assets/comm/LayerBord_Top.svg?raw';
// eslint-disable-next-line import/no-unresolved
import layerBordAudioArt from '../../assets/comm/LayerBord_Audio.svg?raw';
// eslint-disable-next-line import/no-unresolved
import layerBordLabelsArt from '../../assets/comm/LayerBord_Labels.svg?raw';
// eslint-disable-next-line import/no-unresolved
import lineArt from '../../assets/comm/line.svg?raw';
import type { SpriteImage } from '../../story/interpreter';
import type { CommBoxSlot } from '../../story/communicationBox';
import { COMM_BOX_SLOT_X } from '../../story/communicationBox';
import {
  COMM_GLITCH_FRAME_STEP_SECONDS,
  COMM_GLITCH_PRESENTATION_SCALE,
  COMM_SCAN_DEFAULTS,
  COMM_SCAN_PRESENTATION_SPACING_FACTOR,
  COMM_SCAN_STRIPE_SPEED_NATIVE,
  commGlitchEnvelopeAtFrame,
  sampleCommGlitchBurst,
} from '../../story/commScanEffect';
import { settings } from '../../story/settings';
import { effectivePortraitScale, resolvePortraitPrefab } from '../../story/portraitPrefabs';

const svgUrl = (source: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}")`;
const FRAME_ART_URL = svgUrl(layerBordArt);
const AUDIO_ART_URL = svgUrl(layerBordAudioArt);
const PATTERN_ART_URL = svgUrl(layerBordTopArt);
const LABEL_ART_URL = svgUrl(layerBordLabelsArt);
const LINE_ART_URL = svgUrl(lineArt);

const MASK_HEIGHT_SETTLED = 825 - 94.7;
const PORTRAIT_UNITS = 1024;
/**
 * _ScanDistance = 1.0 spans the settled mask height (825 - 94.7 = 730.3 u);
 * keep one scan disturbance in the mask at a time.
 */
const SCAN_STRIPE_SPACING = (MASK_HEIGHT_SETTLED * COMM_SCAN_PRESENTATION_SPACING_FACTOR)
  / COMM_SCAN_DEFAULTS.scanDistance;
const SCAN_SWEEP_SECONDS = SCAN_STRIPE_SPACING / COMM_SCAN_STRIPE_SPEED_NATIVE;
const MAX_CANVAS_SIDE = 8192;
const GLITCH_RGB_GAIN = 0.32;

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

/**
 * Accessibility: no scan stripe, UV wobble, RGB split or glitch bursts while
 * motion is reduced. The app setting is reactive; the OS preference is the
 * same fallback the CSS scanline already honours.
 */
function prefersReducedMotion(): boolean {
  return settings.reduceMotion === true || (typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
const motionReduced = computed(() => prefersReducedMotion());

const rootStyle = computed<Record<string, string>>(() => ({
  '--cu': `${props.unit}px`,
  '--comm-raw': String(COMM_BOX_SLOT_X[slot.value]),
  '--comm-art': FRAME_ART_URL,
  '--comm-audio': AUDIO_ART_URL,
  '--comm-top': PATTERN_ART_URL,
  '--comm-labels': LABEL_ART_URL,
  '--comm-scan-spacing': String(SCAN_STRIPE_SPACING),
  '--comm-scan-duration': `${(SCAN_SWEEP_SECONDS / Math.max(0.05, settings.animationSpeed / 100)).toFixed(3)}s`,
}));

const canvasRef = ref<HTMLCanvasElement | null>(null);
const rootRef = ref<HTMLDivElement | null>(null);
const webglReady = ref(false);
/** Shader output (and every procedural motion overlay) is suspended when reduced. */
const shaderVisible = computed(() => webglReady.value && !motionReduced.value);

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
uniform float u_stripePos;
uniform float u_stripeGap;
uniform float u_glitchEnv;
uniform float u_power;
uniform float u_moveX;
uniform float u_lineYMove;
  uniform float u_lineYPower;
uniform float u_step;
uniform float u_frameSeed;
uniform float u_scanFocus;
uniform sampler2D u_lineTex;

void main() {
  float maskY = u_portraitTop + v_uv.y * u_portraitH;
  float wobble = sin(v_uv.x * 44.0 + u_time * 2.4) * 1.0
    + sin(v_uv.x * 17.0 - u_time * 1.1 + v_uv.y * 4.0) * 0.7
    + sin(v_uv.x * 9.0 + u_time * 0.7) * 0.5;
  // Explicit stripe positions: the primary always moves down at a constant
  // speed; a second stripe exists only in double mode, one period behind.
  float d1 = maskY + wobble - u_stripePos;
  float d2 = d1 - u_stripeGap;
  // Thicker native scanline core; the distortion lobe is 3x wider vertically
  // (sigma 6.75 vs the old 2.25 in mask units) but only half as intense.
  float core = exp(-(d1 * d1) / (2.0 * 4.5 * 4.5));
  float band = exp(-(d1 * d1) / (2.0 * 6.75 * 6.75));
  if (u_stripeGap > 0.0) {
    core = max(core, exp(-(d2 * d2) / (2.0 * 4.5 * 4.5)));
    band = max(band, exp(-(d2 * d2) / (2.0 * 6.75 * 6.75)));
  }
  band = clamp(band + core * 0.25, 0.0, 1.0);

  // Native scan disturbance is directional: pixels are pulled left by a
  // steady offset, never alternating right on a sine lobe. It spans 3x the
  // old vertical area above, at half the amplitude of the signed ripple.
  float warpX = band * u_scanDisturb * 1.1875;
  float warpY = 0.0;
  vec2 uvWarp = v_uv + vec2(warpX, warpY);

  // ShowMessageEffect: _MoveX, _LineYMove, _LineYPower and _Step randomize
  // every frame with full power. They drive the _LineTex streak pattern and
  // its horizontal slice displacement; RGB offsets carry the compiled envelope.
  float glitchAmt = clamp(u_glitchEnv / max(u_power, 0.001), 0.0, 1.0);
  vec2 tearWarp = vec2(0.0);
  float lineMask = 0.0;
  if (glitchAmt > 0.001) {
    vec2 luv = vec2(
      v_uv.x * (0.8 + u_moveX * 0.07) + u_moveX * 0.05 + u_frameSeed * 0.13,
      v_uv.y * (0.5 + u_lineYPower * 0.08) + u_lineYMove * 0.02
        + u_step * 0.009
    );
    lineMask = texture2D(u_lineTex, fract(luv)).a;
    float m = smoothstep(0.25, 0.8, lineMask);
    tearWarp.x = (m - 0.3) * u_moveX * 0.0022 * glitchAmt;
    tearWarp.y = (m - 0.3) * 0.003 * glitchAmt;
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
  // Native comm portrait glow leans green-cyan: lift the source slightly and
  // correct the channels so the character reads green-tinted, not blue.
  col = col * 1.09 + vec3(0.0, 0.55, 0.6) * base.a
    * (1.0 - min(col, vec3(1.0))) * 0.2;
  col *= vec3(0.985, 1.035, 1.01);

  // _LineTex: sparse white horizontal tear streaks; density from _LineYPower,
  // row offset from _LineYMove, horizontal offset from _MoveX, row quantize
  // related to _Step.
  float lineStrength = lineMask * glitchAmt;

  // Draw the scan stripe inside the material: at transparent portrait pixels
  // it still contributes alpha, so the cyan line spans the full mask width.
  // Only the thin core is drawn; the wide halo previously contributed a
  // constant diffuse haze over the portrait.
  float scanAlpha = clamp(core * (0.38 + 0.30 * core), 0.0, 1.0);
  vec3 scanHue = u_scanColor * 1.0 + vec3(0.01, 0.07, 0.09);
  float scanFocus = mix(0.08, 1.0, clamp(u_scanFocus, 0.0, 1.0));
  col += scanHue * scanAlpha * scanFocus;
  col += vec3(0.82, 0.97, 1.0) * lineStrength * 0.32;
  float alpha = max(base.a, max(scanAlpha * scanFocus, lineStrength * 0.28));
  gl_FragColor = vec4(min(col, vec3(1.0)), clamp(alpha, 0.0, 1.0));
}
`;

interface GlTexture {
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  texture: WebGLTexture,
  lineTexture: WebGLTexture,
  canvas: HTMLCanvasElement,
  sourceWidth: number,
  sourceHeight: number,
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
let glitchBurst: { startedAt: number, durationSeconds: number, power: number,
  rgbRange: number } | null = null;
let raf = 0;
let startTime = 0;
/** Start one sweep above the mask so the stripe enters from the top. */
const SCAN_EDGE_MARGIN = 90;
let scanPosition = -SCAN_EDGE_MARGIN;
let scanMode: 'single' | 'double' = 'single';
let scanGapLeft = 0;
let lastScanNow = 0;
let disposed = false;
let loadToken = 0;
let classObserver: MutationObserver | undefined;
let sizeObserver: ResizeObserver | undefined;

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
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  }) || canvas.getContext('webgl');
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
  const lineTexture = gl.createTexture();
  if (!texture || !lineTexture) {
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, lineTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  const uniformNames = [
    'u_tex', 'u_time', 'u_portraitH', 'u_portraitTop', 'u_offR', 'u_offG',
    'u_offB', 'u_scanDisturb', 'u_scanColor', 'u_scanSpeed',
    'u_stripePos', 'u_stripeGap',
    'u_glitchEnv', 'u_power', 'u_moveX', 'u_lineYMove', 'u_lineYPower',
    'u_step', 'u_frameSeed', 'u_lineTex', 'u_scanFocus',
  ];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  uniformNames.forEach((name) => {
    uniforms[name] = gl.getUniformLocation(program, name);
  });
  gl.useProgram(program);
  gl.uniform1i(uniforms.u_tex, 0);
  gl.uniform1i(uniforms.u_lineTex, 1);
  return {
    gl,
    program,
    texture,
    lineTexture,
    canvas,
    uniforms,
    sourceWidth: props.sprite.image.naturalWidth || PORTRAIT_UNITS,
    sourceHeight: props.sprite.image.naturalHeight || PORTRAIT_UNITS,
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
  let renderScale = Math.min((window.devicePixelRatio || 1) * 2, 3);
  // Never magnify the 2048px source into a larger backing store: doing so was
  // why the LINEAR-filtered portrait looked softer at high DPR. Rendering at
  // most one canvas pixel per source texel keeps the canvas crisp and avoids
  // wasted fragment work.
  const sourceSide = Math.max(state.sourceWidth, state.sourceHeight);
  const backingLimit = Math.min(MAX_CANVAS_SIDE, sourceSide);
  const largestCssSide = Math.max(cssWidth, cssHeight);
  if (largestCssSide * renderScale > backingLimit) {
    renderScale = backingLimit / largestCssSide;
  }
  const width = Math.max(1, Math.round(cssWidth * renderScale));
  const height = Math.max(1, Math.round(cssHeight * renderScale));
  if (state.canvas.width !== width || state.canvas.height !== height) {
    state.canvas.width = width;
    state.canvas.height = height;
  }
  state.gl.viewport(0, 0, state.canvas.width, state.canvas.height);
}

function stopShaderMotion() {
  if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  glitchBurst = null;
}

function triggerGlitch() {
  if (disposed || prefersReducedMotion()) {
    glitchBurst = null;
    return;
  }
  const burst = sampleCommGlitchBurst();
  glitchBurst = {
    startedAt: performance.now(),
    durationSeconds: (burst.durationMs / 1000) * COMM_GLITCH_PRESENTATION_SCALE,
    power: burst.power,
    rgbRange: burst.rgbRange,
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
    try {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    } catch {
      // Some browsers reject cross-origin texture uploads even with CORS set.
      // Show the plain <img> + CSS scanline fallback instead of a blank canvas.
      webglReady.value = false;
      stopShaderMotion();
      return;
    }
    if (gl.isContextLost()) {
      webglReady.value = false;
      stopShaderMotion();
      return;
    }
    webglReady.value = true;
    startTime = performance.now();
    lastScanNow = startTime;
    scanPosition = -SCAN_EDGE_MARGIN;
    scanMode = 'single';
    scanGapLeft = 0;
    resizeCanvas();
  };
  image.onerror = () => {
    webglReady.value = false;
  };
  image.src = props.sprite.image.src;
}

function loadLineTexture(state: GlTexture) {
  const image = new Image();
  image.onload = () => {
    if (disposed || glTexture !== state) {
      return;
    }
    const { gl, lineTexture } = state;
    try {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lineTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    } catch {
      // Glitch streaks are optional; the portrait itself still renders.
    } finally {
      gl.activeTexture(gl.TEXTURE0);
    }
  };
  image.src = LINE_ART_URL.slice(5, -2);
}

function drawFrame(now: number) {
  const state = glTexture;
  if (!state || prefersReducedMotion()) {
    return;
  }
  const {
    gl, uniforms,
  } = state;
  const time = (now - startTime) / 1000;
  const scanSpeedScale = Math.max(0.05, settings.animationSpeed / 100);
  const scanDt = Math.max(0, (now - lastScanNow) / 1000) * scanSpeedScale;
  lastScanNow = now;
  if (scanSpeedScale > 0) {
    if (scanGapLeft > 0) {
      // Nothing on screen between the single and the double pass.
      scanGapLeft -= scanDt;
      if (scanGapLeft <= 0) {
        // Alternate modes only when the next sweep actually starts.
        scanMode = scanMode === 'single' ? 'double' : 'single';
        // A double sweep draws stripes at pos and pos + SCAN_STRIPE_SPACING,
        // so start one spacing further above the mask to keep BOTH off-screen
        // until they enter from the top edge (never pop in mid-box).
        scanPosition = -SCAN_EDGE_MARGIN
          - (scanMode === 'double' ? SCAN_STRIPE_SPACING : 0);
      }
    } else {
      scanPosition += scanDt * COMM_SCAN_STRIPE_SPEED_NATIVE;
      if (scanPosition > MASK_HEIGHT_SETTLED + SCAN_EDGE_MARGIN) {
        // End of sweep: gap, then the other mode.
        scanGapLeft = 2;
      }
    }
  }
  let offsets = IDLE_GLITCH;
  if (glitchBurst) {
    const {
      startedAt, durationSeconds, power, rgbRange,
    } = glitchBurst;
    const elapsedMs = Math.max(0, now - startedAt);
    if (elapsedMs >= durationSeconds * 1000) {
      glitchBurst = null;
      offsets = IDLE_GLITCH;
    } else {
      const step = elapsedMs / (COMM_GLITCH_FRAME_STEP_SECONDS * 1000);
      const env = commGlitchEnvelopeAtFrame(step, durationSeconds, power);
      const randomSigned = () => (Math.random() * 2 - 1) * rgbRange * env
        * GLITCH_RGB_GAIN;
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
    }
  }
  gl.useProgram(state.program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.texture);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, state.lineTexture);
  gl.activeTexture(gl.TEXTURE0);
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
  gl.uniform1f(uniforms.u_stripePos, scanPosition);
  gl.uniform1f(uniforms.u_stripeGap, scanMode === 'double' ? SCAN_STRIPE_SPACING : 0);
  gl.uniform1f(uniforms.u_glitchEnv, offsets.env);
  gl.uniform1f(uniforms.u_power, 3);
  gl.uniform1f(uniforms.u_moveX, offsets.moveX);
  gl.uniform1f(uniforms.u_lineYMove, offsets.lineYMove);
  gl.uniform1f(uniforms.u_lineYPower, offsets.lineYPower);
  gl.uniform1f(uniforms.u_step, offsets.step);
  gl.uniform1f(uniforms.u_frameSeed, Math.random() * 37.0);
  gl.uniform1f(uniforms.u_scanFocus, props.dimmed ? 0 : 1);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function frame(now: number) {
  if (disposed || !glTexture || prefersReducedMotion()) {
    raf = 0;
    return;
  }
  if (webglReady.value) {
    drawFrame(now);
  }
  raf = requestAnimationFrame(frame);
}

/**
 * (Re)start the animated shader from a clean state: the scan stripe re-enters
 * from above the mask and the entrance glitch burst is sampled fresh instead
 * of resuming a frozen mid-sweep frame or stale burst.
 */
function resumeShaderMotion() {
  stopShaderMotion();
  if (disposed || !glTexture || prefersReducedMotion()) {
    return;
  }
  const now = performance.now();
  startTime = now;
  lastScanNow = now;
  scanPosition = -SCAN_EDGE_MARGIN;
  scanMode = 'single';
  scanGapLeft = 0;
  triggerGlitch();
  raf = requestAnimationFrame(frame);
}

watch(motionReduced, (reduced) => {
  if (reduced) {
    stopShaderMotion();
  } else if (glTexture) {
    resumeShaderMotion();
  }
});

watch(src, () => {
  if (glTexture) {
    loadTexture(glTexture);
  }
});
watch(() => [props.unit, portrait.value.height], () => {
  resizeCanvas();
});
// The canvas is hidden by v-show until the portrait texture is ready, so the
// first resize runs with a zero rect. Re-measure once it becomes visible and
// whenever its CSS box changes (browser zoom, layout or font scaling).
watch(shaderVisible, (visible) => {
  if (visible) nextTick(resizeCanvas);
});

/**
 * Browsers can drop a WebGL context at any time (GPU reset, tab suspend,
 * driver switch — common on Linux/Vivaldi without hardware acceleration).
 * Swap immediately to the <img> + CSS scanline fallback, then rebuild the
 * shader and textures when the context comes back.
 */
function handleContextLost(event: Event) {
  event.preventDefault();
  stopShaderMotion();
  webglReady.value = false;
}

function handleContextRestored() {
  const canvas = canvasRef.value;
  if (disposed || !canvas) return;
  const state = initGl(canvas);
  if (!state) {
    webglReady.value = false;
    return;
  }
  glTexture = state;
  loadTexture(state);
  loadLineTexture(state);
  resumeShaderMotion();
}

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
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);
  if (typeof ResizeObserver !== 'undefined') {
    sizeObserver = new ResizeObserver(() => resizeCanvas());
    sizeObserver.observe(canvas);
  }
  loadTexture(state);
  loadLineTexture(state);
  resumeShaderMotion();
  if (rootRef.value) {
    classObserver = new MutationObserver(() => {
      // DesotrySelf calls CommunicationBoxEffect(false, false, this) and then
      // PicControlEffect.ShowMessageEffect(0.5): the hide transition also
      // starts a glitch burst.
      if (rootRef.value?.classList.contains('sprite-leave-active')) {
        triggerGlitch();
      }
    });
    classObserver.observe(rootRef.value, {
      attributes: true, attributeFilter: ['class'],
    });
  }
});

onUnmounted(() => {
  disposed = true;
  classObserver?.disconnect();
  sizeObserver?.disconnect();
  const canvas = canvasRef.value;
  canvas?.removeEventListener('webglcontextlost', handleContextLost);
  canvas?.removeEventListener('webglcontextrestored', handleContextRestored);
  cancelAnimationFrame(raf);
  loadToken += 1;
  const state = glTexture;
  glTexture = null;
  if (state) {
    const { gl } = state;
    gl.deleteTexture(state.texture);
    gl.deleteTexture(state.lineTexture);
    gl.deleteProgram(state.program);
  }
});
</script>

<template>
  <div ref="rootRef" class="sprite comm-box"
    :class="[`comm-slot-${slot}`, {
      'comm-dimmed': dimmed,
      'comm-reduced-motion': motionReduced,
    }]"
    :style="rootStyle" aria-hidden="true"
  >
    <div class="comm-card">
      <!-- 1. WHOLE white box underneath; 2. portrait; 3. color backdrop;
           4. WHOLE orange box over everything, casting downward shadow. -->
      <div class="comm-white" aria-hidden="true"></div>
      <!-- Semi-transparent black tint over the inner AUDIO layer. -->
      <div class="comm-audio-tint" aria-hidden="true"></div>
      <!-- CSS-only black inner tint for the underlying AUDIO layer. -->
      <div class="comm-mask">
        <!-- Green-blue tint below the portrait, filling the whole mask. -->
        <div class="comm-backdrop" aria-hidden="true"></div>
        <!-- Portrait Image carries Unlit/UGUITexEffect. The WebGL pass below
             renders scan distortion + RGB split + glitch lines directly into
             the character pixels, clipped by the mask. -->
        <canvas v-show="shaderVisible" ref="canvasRef"
          class="comm-canvas" :class="{ 'comm-canvas-dimmed': dimmed }"
          :style="portraitStyle"
        ></canvas>
        <img v-if="!shaderVisible" class="comm-portrait"
          :class="{ 'comm-portrait-dimmed': dimmed }"
          :src="src" :style="portraitStyle" alt=""
        />
        <!-- Fallback scan stripe only when WebGL is unavailable and motion is allowed. -->
        <div v-if="!webglReady && !motionReduced" class="comm-scanlines-fallback"
          aria-hidden="true"></div>
      </div>
      <div class="comm-back"></div>
      <!-- Point (LayerBord_Top, Tiled) is drawn after portrait and backdrop. -->
      <div class="comm-pattern" aria-hidden="true"></div>
      <!-- Conthrax labels live in their own 9-sliced layer. -->
      <div class="comm-labels" aria-hidden="true"></div>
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
  /* Same linear portrait color/focus envelope as ordinary sprites. */
  transition: opacity var(--reader-portrait-move-duration, 233.333ms) linear;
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
  transition: translate var(--reader-portrait-move-duration, 233.333ms) linear;
  background: transparent;
  isolation: isolate;
  will-change: height, transform, opacity;
}
.sprite.comm-box.sprite-enter-active .comm-card {
  animation: comm-show var(--reader-portrait-move-duration, 233.333ms) linear both;
}
.sprite.comm-box.sprite-leave-active .comm-card {
  animation: comm-hide var(--reader-portrait-move-duration, 233.333ms) linear both;
}
.comm-white {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-sizing: border-box;
  border-style: solid;
  border-width: calc(var(--cu) * 93) calc(var(--cu) * 111)
    calc(var(--cu) * 132) calc(var(--cu) * 170);
  border-image-source: var(--comm-audio);
  border-image-slice: fill 70.8571 84.5714 100.5714 129.5238;
  border-image-width: calc(var(--cu) * 93) calc(var(--cu) * 111)
    calc(var(--cu) * 132) calc(var(--cu) * 170);
  border-image-repeat: stretch;
  pointer-events: none;
}
.comm-back {
  position: absolute;
  inset: 0;
  z-index: 5;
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
  /* Downward shadow cast by the GRAPHIC/backdrop layer onto AUDIO. */
  filter: drop-shadow(
    0 calc(var(--cu) * 2.5) calc(var(--cu) * 3.5) rgba(0, 0, 0, 0.36)
  ) drop-shadow(
    0 calc(var(--cu) * 7) calc(var(--cu) * 9) rgba(0, 0, 0, 0.20)
  );
}
.comm-backdrop {
  /* Green-blue tint below the portrait: above AUDIO, fills the whole mask. */
  position: absolute;
  inset: 0;
  z-index: 0;
  background: rgba(11, 50, 60, 0.9);
  pointer-events: none;
}
.comm-audio-tint {
  /* Semi-transparent black tint over the inner AUDIO layer. */
  position: absolute;
  left: calc(var(--cu) * 10.5);
  right: calc(var(--cu) * 48.56);
  top: calc(var(--cu) * 48.825);
  bottom: calc(var(--cu) * 34.91);
  z-index: 2;
  background: rgba(0, 0, 0, 0.34);
  pointer-events: none;
}
.comm-mask {
  position: absolute;
  left: calc(var(--cu) * 57.86);
  top: calc(var(--cu) * 19.75);
  width: calc(var(--cu) * 510.28);
  bottom: calc(var(--cu) * 74.95);
  z-index: 3;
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
  transition: filter var(--reader-portrait-duration, 0.266667s) linear
    var(--reader-portrait-focus-delay, 0.233333s);
}
.comm-portrait-dimmed {
  filter: brightness(0.4);
  transition-delay: 0s;
}
.comm-portrait:not(.comm-portrait-dimmed) {
  filter: brightness(1.10);
}
.comm-canvas-dimmed {
  filter: brightness(0.4);
  transition-delay: 0s;
}
.comm-scanlines-fallback {
  position: absolute;
  inset: 0;
  z-index: 3;
  background-image: linear-gradient(
    180deg,
    transparent 0,
    rgba(0, 163, 186, 0.12) calc(var(--cu) * 0.9),
    rgba(170, 245, 245, 0.68) calc(var(--cu) * 4.8),
    rgba(0, 163, 186, 0.22) calc(var(--cu) * 7.5),
    transparent calc(var(--cu) * 9.3),
    transparent 100%
  );
  background-size: 100% calc(var(--cu) * var(--comm-scan-spacing));
  background-repeat: repeat-y;
  mix-blend-mode: screen;
  animation: comm-scan-sweep var(--comm-scan-duration) linear infinite;
}
.comm-dimmed .comm-scanlines-fallback {
  opacity: 0.08;
}
/* Reduced motion removes the scanline overlay entirely rather than pausing it. */
.comm-reduced-motion .comm-scanlines-fallback {
  display: none;
  animation: none;
}
@keyframes comm-scan-sweep {
  from { background-position-y: 0; }
  to { background-position-y: calc(var(--cu) * var(--comm-scan-spacing)); }
}
.comm-pattern {
  position: absolute;
  left: calc(var(--cu) * 57.86);
  top: calc(var(--cu) * 19.75);
  width: calc(var(--cu) * 510.28);
  bottom: calc(var(--cu) * 74.95);
  z-index: 6;
  background-image: var(--comm-top);
  background-repeat: repeat;
  /* Native tile scale: 15.4x23.55 texture units at 1.3125 card units each. */
  background-size: calc(var(--cu) * 20.2125) calc(var(--cu) * 30.90625);
  pointer-events: none;
}
/* Fixed yellow corner square from the native pattern, drawn once. */
.comm-pattern::before {
  content: '';
  position: absolute;
  left: calc(var(--cu) * 6.5625);
  top: calc(var(--cu) * 6.5625);
  width: calc(var(--cu) * 51.1875);
  height: calc(var(--cu) * 51.1875);
  background: #ffd800;
}
.comm-labels {
  position: absolute;
  inset: 0;
  z-index: 7;
  box-sizing: border-box;
  border-style: solid;
  border-width: calc(var(--cu) * 93) calc(var(--cu) * 111)
    calc(var(--cu) * 132) calc(var(--cu) * 170);
  border-image-source: var(--comm-labels);
  border-image-slice: 70.8571 84.5714 100.5714 129.5238;
  border-image-width: calc(var(--cu) * 93) calc(var(--cu) * 111)
    calc(var(--cu) * 132) calc(var(--cu) * 170);
  border-image-repeat: stretch;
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
