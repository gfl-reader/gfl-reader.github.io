<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

// eslint-disable-next-line import/no-unresolved
import layerBordArt from '../../assets/comm/LayerBord_Graphic.svg?raw&comm-reload=2';
// eslint-disable-next-line import/no-unresolved
import layerBordAudioArt from '../../assets/comm/LayerBord_Audio.svg?raw&comm-reload=2';
// eslint-disable-next-line import/no-unresolved
import layerBordTopArt from '../../assets/comm/LayerBord_Top.svg?raw';
// eslint-disable-next-line import/no-unresolved
import layerBordLabelsArt from '../../assets/comm/LayerBord_Labels.svg?raw';
// eslint-disable-next-line import/no-unresolved
import lineArt from '../../assets/comm/line.svg?raw';
// eslint-disable-next-line import/no-unresolved
import scanArt from '../../assets/comm/scan.svg?raw';
import type { SpriteImage } from '../../story/interpreter';
import type { CommBoxSlot } from '../../story/communicationBox';
import { COMM_BOX_SLOT_X } from '../../story/communicationBox';
import {
  COMM_GLITCH_REFERENCE_FPS,
  COMM_SCAN_DEFAULTS,
  type CommGlitchBurst,
  type CommGlitchUniforms,
  sampleCommGlitchFrame,
  sampleCommGlitchBurst,
  sampleCommIdleGlitch,
} from '../../story/commScanEffect';
import {
  audioBracketBandTips,
  audioBracketFixedTips,
  graphicBracketTips,
} from '../../story/commBracketTips';
import { settings } from '../../story/settings';
import { effectivePortraitScale, resolvePortraitPrefab } from '../../story/portraitPrefabs';
import { resolveAnimationControls } from '../../story/animationControls';
import { PORTRAIT_FADE_CSS_EASING } from '../../story/portraitMotion';
import {
  PORTRAIT_FOCUS_TWEEN,
  REMINISCENCE_PORTRAIT_COLORS,
} from '../../story/reminiscenceMask';

const svgUrl = (source: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}")`;
const FRAME_ART_URL = svgUrl(layerBordArt);
const AUDIO_ART_URL = svgUrl(layerBordAudioArt);
const PATTERN_ART_URL = svgUrl(layerBordTopArt);
const LABEL_ART_URL = svgUrl(layerBordLabelsArt);
const LINE_ART_URL = svgUrl(lineArt);
const SCAN_ART_URL = svgUrl(scanArt);

const MASK_HEIGHT_SETTLED = 825 - 94.7;
const PORTRAIT_UNITS = 1024;
const MAX_CANVAS_SIDE = 8192;
const SCAN_COLOR_UNIFORM = [...COMM_SCAN_DEFAULTS.scanColor];
const NEUTRAL_DIM_TINT = REMINISCENCE_PORTRAIT_COLORS.neutralFocused.bytes[0] / 255;
// CSS-only fallback keeps the reader's previous soft teal scanline appearance
// when WebGL is unavailable; WebGL uses the native shader and scan recreation.
const FALLBACK_SCAN_SPACING = MASK_HEIGHT_SETTLED * 0.574;
const FALLBACK_SCAN_SWEEP_SECONDS = FALLBACK_SCAN_SPACING
  / ((2.37 / (640 / 2048)) * 30);

const props = defineProps<{
  sprite: SpriteImage,
  unit: number,
  dimmed?: boolean,
  commSlot?: CommBoxSlot,
}>();

const slot = computed<CommBoxSlot>(() => props.commSlot ?? 'M');
/**
 * The sprite whose normalization geometry and texture are on screen. Holding
 * the previous sprite until the incoming image has loaded prevents the old
 * portrait from being drawn under the incoming expression's scale/offset/
 * rotation for a frame (which visibly nudged comm portraits on swaps).
 */
const presentedSprite = ref(props.sprite);
const src = computed(() => (presentedSprite.value.image.classList.contains('failed')
  ? '' : presentedSprite.value.image.src));

const portrait = computed(() => {
  const { naturalWidth, naturalHeight } = presentedSprite.value.image;
  const prefab = resolvePortraitPrefab(
    presentedSprite.value.image.src,
    presentedSprite.value.scale,
  );
  const scale = effectivePortraitScale(
    presentedSprite.value.image.src,
    presentedSprite.value.scale,
  );
  const width = PORTRAIT_UNITS * props.unit * scale;
  const aspect = naturalWidth > 0 && naturalHeight > 0
    ? naturalHeight / naturalWidth : 1;
  const height = width * aspect;
  const [nativeOffsetX, nativeOffsetY] = prefab?.offset ?? [0, 0];
  const [artworkOffsetX, artworkOffsetY] = prefab?.artworkOffset ?? [0, 0];
  const offsetX = nativeOffsetX + artworkOffsetX;
  const offsetY = nativeOffsetY + artworkOffsetY;
  const rotationDeg = prefab?.artworkRotation ?? 0;
  return {
    width,
    height,
    nativeWidth: PORTRAIT_UNITS * scale,
    nativeHeight: PORTRAIT_UNITS * scale * aspect,
    offsetX,
    offsetY,
    rotationDeg,
  };
});

const portraitStyle = computed(() => {
  const {
    width, height, offsetX, offsetY, rotationDeg,
  } = portrait.value;
  return {
    width: `${width}px`,
    height: `${height}px`,
    left: `calc(50% + (var(--cu) * ${offsetX.toFixed(4)}) - ${(width / 2).toFixed(2)}px)`,
    top: `calc(50% + (var(--cu) * ${(320 - offsetY).toFixed(4)}) - ${(height / 2).toFixed(2)}px)`,
    rotate: rotationDeg ? `${rotationDeg}deg` : undefined,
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
/** Comm lifetime/scan/glitch has its own enable control. */
const commEffect = computed(() => resolveAnimationControls(settings).effects.comm);
const commBracketEffect = computed(() => resolveAnimationControls(settings).effects['comm-brackets']);
const motionReduced = computed(() => prefersReducedMotion()
  || !commEffect.value.enabled);
const bracketMotionReduced = computed(() => prefersReducedMotion()
  || !commBracketEffect.value.enabled);

const rootStyle = computed<Record<string, string>>(() => {
  // 0 while motion is disabled or the OS prefers reduced motion; otherwise
  // native 100% timing. This also matches the reduced-motion media query
  // that disables the child comm keyframes.
  const durationScale = motionReduced.value ? 0 : 1;
  return {
    '--cu': `${props.unit}px`,
    '--comm-raw': String(COMM_BOX_SLOT_X[slot.value]),
    '--comm-art': FRAME_ART_URL,
    '--comm-audio': AUDIO_ART_URL,
    '--comm-top': PATTERN_ART_URL,
    '--comm-labels': LABEL_ART_URL,
    '--comm-fallback-scan-spacing': String(FALLBACK_SCAN_SPACING),
    '--comm-fallback-scan-duration': `${(FALLBACK_SCAN_SWEEP_SECONDS * durationScale).toFixed(3)}s`,
    // Comm motion uses its own variables so portrait setting changes never
    // leak into the comm lifecycle, focus envelope or slot slide.
    '--comm-move-duration': `${(233.333 * durationScale).toFixed(3)}ms`,
    // Native AVGCommunicationBoxController.Loop expands 273->825 in four
    // 16.667 ms steps (66.667 ms) while the slide/fade runs 233.333 ms.
    '--comm-height-duration': `${(66.667 * durationScale).toFixed(3)}ms`,
    '--comm-focus-duration': `${(266.667 * durationScale).toFixed(3)}ms`,
    '--comm-focus-delay': `${(233.333 * durationScale).toFixed(3)}ms`,
    '--comm-fade-ease': PORTRAIT_FADE_CSS_EASING,
  };
});

interface CommTintTransition {
  from: number;
  to: number;
  startAt: number;
  delay: number;
  duration: number;
}

function commTintTarget(dimmed: boolean): number {
  return dimmed ? NEUTRAL_DIM_TINT : 1;
}

let tintTransition: CommTintTransition = {
  from: commTintTarget(Boolean(props.dimmed)),
  to: commTintTarget(Boolean(props.dimmed)),
  startAt: 0,
  delay: 0,
  duration: 0,
};

function commTintAt(now: number): number {
  if (tintTransition.duration <= 0) {
    return tintTransition.to;
  }
  const progress = Math.min(1, Math.max(
    0,
    (now - tintTransition.startAt - tintTransition.delay) / tintTransition.duration,
  ));
  return tintTransition.from + (tintTransition.to - tintTransition.from) * progress;
}

const canvasRef = ref<HTMLCanvasElement | null>(null);
const rootRef = ref<HTMLDivElement | null>(null);
const webglReady = ref(false);
/**
 * The WebGL shader also carries static tint layers (scan/line tint, teal haze
 * and focus/dim vertex tint). Keep it visible whenever WebGL is available;
 * reduced motion freezes the shader clock/offsets into one static frame.
 */
const shaderVisible = computed(() => webglReady.value);

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  // Unity UI UVs use a bottom-left origin. Textures are uploaded flipped so
  // the shipped shader's native UV equations can be applied unchanged.
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Port of the shipped `Unlit/UGUITexEffect` ps_4_0 pixel shader. The original
 * DXBC uses bottom-left UVs, t0=_ScanTex, t1=_LineTex, t2=white _AlphaTex and
 * t3=_MainTex; the default white alpha texture folds out of the split term.
 * The pass blends SrcAlpha/OneMinusSrcAlpha, so this shader emits the clamped
 * native fragment premultiplied for the WebGL canvas.
 */
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_scanTex;
uniform sampler2D u_lineTex;
uniform float u_time;
uniform vec4 u_vertexColor;
uniform vec4 u_scanColor;
uniform float u_scanDistance;
uniform float u_scanSpeed;
uniform float u_scanDisturb;
uniform float u_scanMix;
uniform vec4 u_offR;
uniform vec4 u_offG;
uniform vec4 u_offB;
uniform float u_moveX;
uniform float u_lineYMove;
uniform float u_lineYPower;
uniform float u_step;

vec4 cleanPortraitSample(vec4 sample) {
  // Ignore the baked 1..4/255 white haze these portrait PNGs carry in their
  // canvas corners, matching the CSS/SVG portrait-glow-cleanup filter.
  return sample.a <= 0.031372549 ? vec4(0.0) : sample;
}

void main() {
  vec2 uv = v_uv;
  float timeX = u_time / 20.0;
  vec2 scanCoord = vec2(
    uv.x,
    uv.y * u_scanDistance + u_scanSpeed * timeX
  );
  vec4 scan = texture2D(u_scanTex, scanCoord) * u_vertexColor * u_scanMix;
  vec2 qD = uv + scan.rr * u_scanDisturb;
  // Native line2 is opaque everywhere, so multiplying its alpha by ScanColor
  // would paint alpha 0.924 over the entire quad and hide the audio box and
  // background behind the mask. Drive the scan contribution's alpha from the
  // reproduced band luminance instead, matching the reader's older transparent
  // look while keeping the native RGB/max compositing.
  float scanBand = max(scan.r, max(scan.g, scan.b));
  vec4 scanAdd = vec4(
    scan.rgb * u_scanColor.rgb * 1.5,
    scanBand * u_scanColor.a * 1.5
  );

  vec2 qR = (qD + u_offR.xy - 0.5) * u_offR.zw + 0.5;
  vec2 qG = (qD + u_offG.xy - 0.5) * u_offG.zw + 0.5;
  vec2 qB = (qD + u_offB.xy - 0.5) * u_offB.zw + 0.5;
  vec2 qRGB = qD + u_offR.xy + u_offG.xy + u_offB.xy;

  float row = floor(qRGB.y * u_step);
  float rowParity = fract(row * 0.5);
  float rowShift = rowParity > 0.0 ? u_moveX * 0.02 : -u_moveX * 0.02;
  vec4 shifted = cleanPortraitSample(
    texture2D(u_tex, vec2(qRGB.x + rowShift, qRGB.y))
  );

  vec4 sampleR = cleanPortraitSample(texture2D(u_tex, qR));
  vec4 sampleG = cleanPortraitSample(texture2D(u_tex, qG));
  vec4 sampleB = cleanPortraitSample(texture2D(u_tex, qB));
  // Keep the portrait's channel-split colours even while a glitch row tear
  // displaces the shifted sample onto transparent padding; multiplying RGB by
  // shifted.a painted opaque black rows for the whole burst.
  vec4 splitBase = vec4(
    sampleR.r,
    sampleG.g,
    sampleB.b,
    max(max(sampleR.a, sampleG.a), sampleB.a)
  );

  vec2 lineUV = vec2(
    uv.x,
    floor((uv.y + u_lineYMove) * u_lineYPower * u_step) / u_step
  );
  float lineAmt = clamp(texture2D(u_lineTex, lineUV).r - 0.1, 0.0, 1.0);
  // Only let a glitch streak replace the portrait where the displaced sample
  // actually contains portrait pixels; otherwise it would punch transparent
  // or black holes through the character during the entrance burst.
  vec4 result = mix(splitBase, shifted, lineAmt * shifted.a);
  // Keep the reader's behind-frame transparency: apply the native constant
  // teal haze only where the portrait has coverage. Transparent portrait
  // texels still receive the real scan bands in the max() below, but no longer
  // turn the whole canvas quad into an opaque extra layer over the audio/bg.
  float coverage = max(splitBase.a, shifted.a);
  result += u_scanColor * 0.2 * coverage;
  result = max(result, scanAdd);
  result *= u_vertexColor;
  result = clamp(result, 0.0, 1.0);
  gl_FragColor = vec4(result.rgb * result.a, result.a);
}
`;

interface GlTexture {
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  texture: WebGLTexture,
  lineTexture: WebGLTexture,
  scanTexture: WebGLTexture,
  loaded: { portrait: boolean; line: boolean; scan: boolean },
  canvas: HTMLCanvasElement,
  sourceWidth: number,
  sourceHeight: number,
  uniforms: Record<string, WebGLUniformLocation | null>,
}

let glTexture: GlTexture | null = null;
interface ActiveGlitchBurst {
  burst: CommGlitchBurst;
  startedAt: number;
  /** Wall-clock burst length: sampled coroutine frames * 0.032 s. */
  durationSeconds: number;
}
/**
 * PlayEffect advances 0.032 s per rendered coroutine frame (13-19 frames).
 * Present those frames at a stable 60 Hz reference cadence (0.217-0.317 s),
 * with fractional envelope sampling each rAF for smoothness across displays.
 */
let glitchBurst: ActiveGlitchBurst | null = null;
let idleGlitch: CommGlitchUniforms = sampleCommIdleGlitch();
/** Shader timestamp captured when motion becomes reduced, so static tint stays fixed. */
let reducedFrameTime: number | null = null;
let raf = 0;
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
  // Low-latency / high-performance context hints can break or drop WebGL on
  // Chromium derivatives with software/composited GL; fall back to plain webgl.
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
  const scanTexture = gl.createTexture();
  if (!texture || !lineTexture || !scanTexture) {
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, lineTexture);
  // Original `line` texture: Clamp + bilinear with mipmaps.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, scanTexture);
  // Original `line2` texture: Repeat + bilinear, no mipmaps.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  const uniformNames = [
    'u_tex', 'u_scanTex', 'u_lineTex', 'u_time', 'u_vertexColor',
    'u_scanColor', 'u_scanDistance', 'u_scanSpeed', 'u_scanDisturb', 'u_scanMix',
    'u_offR', 'u_offG', 'u_offB', 'u_moveX', 'u_lineYMove', 'u_lineYPower',
    'u_step',
  ];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  uniformNames.forEach((name) => {
    uniforms[name] = gl.getUniformLocation(program, name);
  });
  gl.useProgram(program);
  gl.uniform1i(uniforms.u_tex, 0);
  gl.uniform1i(uniforms.u_lineTex, 1);
  gl.uniform1i(uniforms.u_scanTex, 2);
  return {
    gl,
    program,
    texture,
    lineTexture,
    scanTexture,
    loaded: { portrait: false, line: false, scan: false },
    canvas,
    uniforms,
    sourceWidth: presentedSprite.value.image.naturalWidth || PORTRAIT_UNITS,
    sourceHeight: presentedSprite.value.image.naturalHeight || PORTRAIT_UNITS,
  };
}

function resizeCanvas() {
  const state = glTexture;
  if (!state) {
    return;
  }
  // CSS `rotate` (and the rotated Safari landscape fallback) changes
  // getBoundingClientRect; size from the unrotated layout box instead.
  const cssWidth = portrait.value.width || state.canvas.clientWidth;
  const cssHeight = portrait.value.height || state.canvas.clientHeight;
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

function markTextureReady(state: GlTexture) {
  const { loaded } = state;
  if (glTexture !== state || !loaded.portrait || !loaded.line || !loaded.scan) {
    return;
  }
  webglReady.value = true;
  resizeCanvas();
  // Paint the first frame before Vue swaps the fallback <img> for the canvas
  // so the comm portrait never shows an empty/transparent canvas frame.
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  drawFrame(performance.now());
}

function stopShaderMotion() {
  if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  glitchBurst = null;
}

function triggerGlitch() {
  if (disposed || motionReduced.value) {
    glitchBurst = null;
    return;
  }
  const burst = sampleCommGlitchBurst();
  glitchBurst = {
    burst,
    startedAt: performance.now(),
    durationSeconds: burst.frames / COMM_GLITCH_REFERENCE_FPS,
  };
}

/**
 * Load the incoming portrait before committing its normalization geometry.
 * `state` is null on the <img> fallback path, where the same preload keeps the
 * old src (and old CSS box) visible until the new image is decoded.
 */
function loadTexture(state: GlTexture | null) {
  loadToken += 1;
  const token = loadToken;
  const incoming = props.sprite;
  const nextSrc = incoming.image.classList.contains('failed') ? '' : incoming.image.src;
  const shown = presentedSprite.value;
  const currentSrc = shown.image.classList.contains('failed') ? '' : shown.image.src;
  if (!nextSrc) {
    if (state) {
      const { loaded } = state;
      loaded.portrait = false;
      webglReady.value = false;
      stopShaderMotion();
    }
    presentedSprite.value = incoming;
    return;
  }
  // A scale-only update on the same artwork needs no texture reload.
  if (nextSrc === currentSrc && (!state || state.loaded.portrait)) {
    presentedSprite.value = incoming;
    if (state && webglReady.value) {
      resizeCanvas();
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      drawFrame(performance.now());
    }
    return;
  }
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    if (disposed || token !== loadToken || (state && glTexture !== state)) {
      return;
    }
    if (state) {
      const { gl, texture } = state;
      try {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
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
        presentedSprite.value = props.sprite;
        return;
      }
      const glState = state;
      glState.sourceWidth = image.naturalWidth || PORTRAIT_UNITS;
      glState.sourceHeight = image.naturalHeight || PORTRAIT_UNITS;
      glState.loaded.portrait = true;
    }
    // Commit the new CSS normalization geometry with the new texture/src in
    // the same tick, so the old portrait never jumps to the incoming pose.
    presentedSprite.value = props.sprite;
    if (state) markTextureReady(state);
  };
  image.onerror = () => {
    if (disposed || token !== loadToken) return;
    if (state && glTexture === state) {
      const { loaded } = state;
      loaded.portrait = false;
      webglReady.value = false;
      stopShaderMotion();
    }
    presentedSprite.value = props.sprite;
  };
  image.src = nextSrc;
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
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      // The vector line spaces carry opacity in alpha; premultiplication turns
      // that into the grayscale red channel the native shader samples.
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
    } catch {
      // Glitch streaks are optional; the portrait itself still renders.
    } finally {
      gl.activeTexture(gl.TEXTURE0);
    }
    const { loaded } = state;
    loaded.line = true;
    markTextureReady(state);
  };
  image.src = LINE_ART_URL.slice(5, -2);
}

function loadScanTexture(state: GlTexture) {
  const image = new Image();
  image.onload = () => {
    if (disposed || glTexture !== state) {
      return;
    }
    const { gl, scanTexture } = state;
    try {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, scanTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    } catch {
      // Scan texture upload failures leave the portrait usable.
    } finally {
      gl.activeTexture(gl.TEXTURE0);
    }
    const { loaded } = state;
    loaded.scan = true;
    markTextureReady(state);
  };
  image.src = SCAN_ART_URL.slice(5, -2);
}

function drawFrame(now: number) {
  const state = glTexture;
  if (!state) {
    return;
  }
  const {
    gl, uniforms,
  } = state;
  const reduced = motionReduced.value;
  let offsets = idleGlitch;
  if (!reduced && glitchBurst) {
    const elapsedMs = Math.max(0, now - glitchBurst.startedAt);
    if (elapsedMs >= glitchBurst.durationSeconds * 1000) {
      glitchBurst = null;
      idleGlitch = sampleCommIdleGlitch();
      offsets = idleGlitch;
    } else {
      const step = (elapsedMs / 1000) * COMM_GLITCH_REFERENCE_FPS;
      offsets = sampleCommGlitchFrame(glitchBurst.burst, step);
    }
  }
  if (reduced) {
    if (reducedFrameTime === null) {
      reducedFrameTime = now;
    }
  } else {
    reducedFrameTime = null;
  }
  gl.useProgram(state.program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.texture);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, state.lineTexture);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, state.scanTexture);
  gl.activeTexture(gl.TEXTURE0);
  const tint = reduced
    ? commTintTarget(Boolean(props.dimmed))
    : commTintAt(now);
  gl.uniform1f(
    uniforms.u_time,
    (reduced && reducedFrameTime !== null ? reducedFrameTime : now) / 1000,
  );
  gl.uniform4f(uniforms.u_vertexColor, tint, tint, tint, 1);
  gl.uniform4fv(uniforms.u_scanColor, SCAN_COLOR_UNIFORM);
  gl.uniform1f(uniforms.u_scanDistance, COMM_SCAN_DEFAULTS.scanDistance);
  gl.uniform1f(uniforms.u_scanSpeed, COMM_SCAN_DEFAULTS.scanSpeed);
  gl.uniform1f(uniforms.u_scanDisturb, COMM_SCAN_DEFAULTS.scanDisturb);
  gl.uniform1f(uniforms.u_scanMix, reduced ? 0 : 1);
  gl.uniform4fv(uniforms.u_offR, offsets.offR);
  gl.uniform4fv(uniforms.u_offG, offsets.offG);
  gl.uniform4fv(uniforms.u_offB, offsets.offB);
  gl.uniform1f(uniforms.u_moveX, offsets.moveX);
  gl.uniform1f(uniforms.u_lineYMove, offsets.lineYMove);
  gl.uniform1f(uniforms.u_lineYPower, offsets.lineYPower);
  gl.uniform1f(uniforms.u_step, offsets.step);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function frame(now: number) {
  if (disposed || !glTexture) {
    raf = 0;
    return;
  }
  if (motionReduced.value) {
    drawFrame(now);
    raf = 0;
    return;
  }
  if (webglReady.value) {
    drawFrame(now);
  }
  raf = requestAnimationFrame(frame);
}

function resumeShaderMotion() {
  stopShaderMotion();
  if (disposed || !glTexture) {
    return;
  }
  if (motionReduced.value) {
    drawFrame(performance.now());
    return;
  }
  raf = requestAnimationFrame(frame);
}

watch(() => props.dimmed, (dimmed) => {
  const now = performance.now();
  const from = commTintAt(now);
  const target = commTintTarget(Boolean(dimmed));
  const enabled = commEffect.value.enabled ? 1 : 0;
  tintTransition = {
    from,
    to: target,
    startAt: now,
    // Native show path never runs colorLerp; FocusOrDefocus tint starts with
    // no 233.333 ms delay (the reference card is bright at 66.6-133.3 ms).
    delay: 0,
    duration: PORTRAIT_FOCUS_TWEEN.durationMs * enabled,
  };
  if (motionReduced.value && webglReady.value && glTexture) {
    drawFrame(now);
  }
});

watch(motionReduced, (reduced) => {
  if (reduced) {
    stopShaderMotion();
    if (glTexture && webglReady.value) {
      drawFrame(performance.now());
    }
  } else if (glTexture) {
    resumeShaderMotion();
  }
});

watch(() => props.sprite, () => {
  loadTexture(glTexture);
});
watch(() => [props.unit, portrait.value.height], () => {
  resizeCanvas();
  if (motionReduced.value && webglReady.value) {
    drawFrame(performance.now());
  }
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
  loadToken += 1;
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
  loadScanTexture(state);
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
  loadScanTexture(state);
  resumeShaderMotion();
  triggerGlitch();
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
    gl.deleteTexture(state.scanTexture);
    gl.deleteProgram(state.program);
  }
});

/**
 * Advance skip for comm CSS lifecycle only (root opacity transition, card
 * show/hide keyframes and focus transitions). The WebGL scan/glitch loop is
 * intentionally left running like native ShowMessageEffect.
 */
function skipCommCssMotion(): boolean {
  const root = rootRef.value;
  if (!root) return false;
  const elements = [root, ...root.querySelectorAll<HTMLElement>('.comm-card')];
  let skipped = false;
  elements.forEach((element) => {
    if (typeof element.getAnimations !== 'function') return;
    const running = element.getAnimations()
      .filter((animation) => animation.playState === 'running');
    running.forEach((animation) => {
      try {
        animation.finish();
      } catch (_) {
        // Already finished/cancelled by a concurrent update.
      }
    });
    if (running.length > 0) skipped = true;
  });
  return skipped;
}
defineExpose({ skipCommCssMotion });
</script>

<template>
  <div ref="rootRef" class="sprite comm-box"
    :class="[`comm-slot-${slot}`, {
      'comm-dimmed': dimmed,
      'comm-reduced-motion': motionReduced,
      'comm-tip-motion-off': bracketMotionReduced,
    }]"
    :style="rootStyle" aria-hidden="true"
  >
    <div class="comm-card">
      <!-- 1. WHOLE white box underneath; 2. portrait; 3. color backdrop;
           4. WHOLE orange box over everything, casting downward shadow. -->
      <div class="comm-white" aria-hidden="true">
        <div class="comm-tips" aria-hidden="true">
          <span v-for="tip in audioBracketFixedTips" :key="tip.key"
            class="comm-tip" :style="tip.style"
          ></span>
          <div class="comm-tip-band">
            <span v-for="tip in audioBracketBandTips" :key="tip.key"
              class="comm-tip" :style="tip.style"
            ></span>
          </div>
        </div>
      </div>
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
          class="comm-canvas"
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
      <div class="comm-back">
        <div class="comm-tips" aria-hidden="true">
          <span v-for="tip in graphicBracketTips" :key="tip.key"
            class="comm-tip" :style="tip.style"
          ></span>
        </div>
      </div>
      <!-- Point (LayerBord_Top, Tiled) is drawn after portrait and backdrop. -->
      <div class="comm-pattern" aria-hidden="true"></div>
      <!-- Conthrax labels live in their own 9-sliced layer. -->
      <div class="comm-labels" aria-hidden="true"></div>
    </div>
  </div>
</template>

<style scoped>
.sprite.comm-box {
  --comm-fade-ease: linear;
  position: absolute;
  inset: 0;
  top: 0;
  left: 0 !important;
  width: 100%;
  height: 100%;
  transform: none !important;
  /* Opacity and the position tween below both run linearly for a gradual
   * entrance over the native 233.333 ms interval. */
  transition: opacity var(--comm-move-duration, 233.333ms)
    var(--comm-fade-ease);
  filter: none;
  overflow: visible;
  pointer-events: none;
}
/* Leave keeps a root-level timeline animation so Vue waits for the child
 * comm-hide keyframes instead of stripping leave classes after one frame.
 * Enter relies purely on the root opacity transition, avoiding the animation
 * taking precedence over opacity transition-end detection. */
.sprite.comm-box.sprite-leave-active {
  animation: comm-lifecycle var(--comm-move-duration, 233.333ms) linear both;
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
  transform: translate(-50%, -50%)
    translateX(calc(var(--cu) * (var(--comm-raw) - 79)));
  transition:
    transform var(--comm-move-duration, 233.333ms) linear,
    height var(--comm-height-duration, 66.667ms) linear;
  background: transparent;
  isolation: isolate;
  will-change: transform, opacity;
}
.sprite.comm-box.sprite-enter-active .comm-card {
  animation: comm-show var(--comm-move-duration, 233.333ms) linear both;
}
.sprite.comm-box.sprite-leave-active .comm-card {
  animation: comm-hide var(--comm-move-duration, 233.333ms) linear both;
}
/* AVGPicController.DestroySelf -> CommunicationBoxEffect(false) hides the
 * comm frame through AVGCommunicationBoxController.Loop's stepped image alpha
 * (comm-hide above). It does not call DoFadePosition, so the wrapper must not
 * add a second opacity fade over the exiting card. */
.sprite.comm-box.sprite-leave-active {
  transition: none;
}
.sprite.comm-box.sprite-leave-to {
  opacity: 1;
}
/* A node-switch veil covers the incoming scene. Hold new comm cards in their
 * native pre-entrance pose while hidden; removing this class after the veil
 * lifts lets the ordinary opacity, slide and height transitions play. */
.story-background.node-sprites-reveal-pending .sprites .sprite.comm-box {
  opacity: 0;
}
.story-background.node-sprites-reveal-pending .sprites .sprite.comm-box .comm-card {
  height: calc(var(--cu) * 273);
  transform: translate(-50%, -50%)
    translateX(calc(var(--cu) * var(--comm-raw)));
  transition: none;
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
.comm-portrait {
  position: absolute;
  max-width: none;
  display: block;
  pointer-events: none;
  user-select: none;
  transition: filter var(--comm-focus-duration, 0.266667s) linear
    var(--comm-focus-delay, 0.233333s);
}
.comm-canvas {
  position: absolute;
  max-width: none;
  display: block;
  pointer-events: none;
  user-select: none;
}
.comm-portrait-dimmed {
  filter: url(#portrait-glow-cleanup) brightness(0.4);
  transition-delay: 0s;
}
.comm-portrait:not(.comm-portrait-dimmed) {
  filter: url(#portrait-glow-cleanup) brightness(1.10);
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
  background-size: 100% calc(var(--cu) * var(--comm-fallback-scan-spacing));
  background-repeat: repeat-y;
  mix-blend-mode: screen;
  animation: comm-scan-sweep var(--comm-fallback-scan-duration) linear infinite;
}
.comm-dimmed .comm-scanlines-fallback {
  opacity: 0.16;
}
/* The WebGL shader's transparent bands expose the teal backdrop; dim it
 * alongside the FocusOrDefocus tint (#666666) so dark pixels match native. */
.comm-dimmed .comm-backdrop {
  filter: brightness(0.4);
  transition: filter var(--comm-focus-duration, 266.667ms) linear;
}
/* Reduced motion removes the scanline overlay entirely rather than pausing it. */
.comm-reduced-motion .comm-scanlines-fallback {
  display: none;
  animation: none;
}
@keyframes comm-scan-sweep {
  from { background-position-y: 0; }
  to { background-position-y: calc(var(--cu) * var(--comm-fallback-scan-spacing)); }
}
.comm-pattern {
  position: absolute;
  left: calc(var(--cu) * 57.86);
  top: calc(var(--cu) * 19.75);
  width: calc(var(--cu) * 510.28);
  bottom: calc(var(--cu) * 74.95);
  z-index: 6;
  background-color: rgba(150, 184, 255, 0.102);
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
  top: calc(var(--cu) * 9.5);
  width: calc(var(--cu) * 39);
  height: calc(var(--cu) * 39);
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
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw))));
  }
  7.1429% {
    height: calc(var(--cu) * 438.6);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 5.642857)));
  }
  14.2857% {
    height: calc(var(--cu) * 604.2);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 11.285714)));
  }
  21.4286% {
    height: calc(var(--cu) * 769.8);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 16.928571)));
  }
  28.5714% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 22.571429)));
  }
  35.7143% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 28.214286)));
  }
  42.8571% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 33.857143)));
  }
  50% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 39.5)));
  }
  57.1429% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 45.142857)));
  }
  64.2857% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 50.785714)));
  }
  71.4286% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 56.428571)));
  }
  78.5714% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 62.071429)));
  }
  85.7143% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 67.714286)));
  }
  92.8571% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 73.357143)));
  }
  100% {
    height: calc(var(--cu) * 825);
    opacity: 1;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 79)));
  }
}
@keyframes comm-hide {
  0% {
    height: calc(var(--cu) * 825);
    opacity: 0.6;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 79)));
  }
  14.2857% {
    height: calc(var(--cu) * 658.5);
    opacity: 0.2;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 67.714286)));
  }
  28.5714% {
    height: calc(var(--cu) * 492);
    opacity: 0;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 56.428571)));
  }
  42.8571% {
    height: calc(var(--cu) * 325.5);
    opacity: 0;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 45.142857)));
  }
  57.1429% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 33.857143)));
  }
  71.4286% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 22.571429)));
  }
  85.7143% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    transform: translate(-50%, -50%) translateX(calc(var(--cu) * (var(--comm-raw) - 11.285714)));
  }
  100% {
    height: calc(var(--cu) * 270);
    opacity: 0;
    transform: translate(-50%, -50%)
    translateX(calc(var(--cu) * var(--comm-raw)));
  }
}
/* Split L-bracket ends: each tip is one stationary fused shape matching the
 * static SVG tip; its two line-end coordinates animate independently through
 * registered custom properties, so the lines move separately while staying
 * adjacent with no gap and aligned to the existing line thickness. */
.comm-tips {
  position: absolute;
  left: calc(var(--cu) * -170);
  top: calc(var(--cu) * -93);
  right: calc(var(--cu) * -111);
  bottom: calc(var(--cu) * -132);
  pointer-events: none;
}
.comm-tip-band {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(var(--cu) * 93);
  bottom: calc(var(--cu) * 132);
}
.comm-tip {
  position: absolute;
  display: block;
  animation-name: comm-tip-line-a, comm-tip-line-b;
  animation-duration: var(--tip-a-duration, 2s), var(--tip-b-duration, 2s);
  animation-timing-function: ease-in-out, ease-in-out;
  animation-delay: var(--tip-a-delay, 0s), var(--tip-b-delay, 0s);
  animation-iteration-count: infinite, infinite;
}
.comm-white .comm-tip {
  background: #ffffff;
}
.comm-back .comm-tip {
  background: #e8c000;
}
.comm-tip-motion-off .comm-tip {
  animation: none;
}
@property --tip-a {
  syntax: '<percentage>';
  inherits: false;
  initial-value: 50%;
}
@property --tip-b {
  syntax: '<percentage>';
  inherits: false;
  initial-value: 50%;
}
@keyframes comm-tip-line-a {
  0%, 100% { --tip-a: var(--tip-a-base); }
  50% { --tip-a: var(--tip-a-peak); }
}
@keyframes comm-tip-line-b {
  0%, 100% { --tip-b: var(--tip-b-base); }
  50% { --tip-b: var(--tip-b-peak); }
}
@media (prefers-reduced-motion: reduce) {
  .comm-scanlines-fallback,
  .comm-tip,
  .sprite.comm-box.sprite-enter-active .comm-card,
  .sprite.comm-box.sprite-leave-active .comm-card {
    animation: none;
  }
}
</style>
