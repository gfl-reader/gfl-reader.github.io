/**
 * WebGL port of the native PostProcessing Stack v1 pipeline used by
 * PostProcessing/2024WinterAVG on the ShootPanel camera.
 *
 * Shader maths follow Unity's PostProcessing Stack v1 (Unity Companion
 * License): Uber.shader, UberSecondPass.cginc, ColorGrading.cginc,
 * Tonemapping.cginc, ACES.cginc, Bloom.shader/Bloom.cginc and GrainGen.shader.
 * The source copy consulted is in .scratch/shootpanel-research/pp-shaders and
 * the recovered profile values are in shootPanelPostProcessProfile.ts.
 *
 * The panel's DOM/Pixi layers are composed into a 2D source canvas (the same
 * native WorldSpace canvas order), then run through:
 *   ChromaticAberration -> GammaToLinear -> Bloom -> Vignette ->
 *   ColorGrading (Neutral tonemapper / contrast / channel mixer / log OPS) ->
 *   LinearToGamma -> Grain.
 */
import {
  SHOOT_PANEL_POSTPROCESS_PROFILE as PROFILE,
  shootPanelLogWheels,
  shootPanelNeutralParams,
  shootPanelWhiteBalance,
} from './shootPanelPostProcessProfile';

const WIDTH = 1024;
const HEIGHT = 576;
const BLOOM_W = 512;
const BLOOM_H = 288;
const BLOOM_D1_W = 256;
const BLOOM_D1_H = 144;
const BLOOM_D2_W = 128;
const BLOOM_D2_H = 72;

const VERTEX_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const COLOR_SPACE_GLSL = `
vec3 srgbToLinear(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 a = c / 12.92;
  vec3 b = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(a, b, step(vec3(0.04045), c));
}
vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  vec3 a = c * 12.92;
  vec3 b = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(a, b, step(vec3(0.0031308), c));
}
`;

const BLOOM_FILTER_GLSL = `
vec3 downFilter(sampler2D tex, vec2 uv, vec2 texel) {
  vec4 d = texel.xyxy * vec4(-1.0, -1.0, 1.0, 1.0);
  return (texture(tex, uv + d.xy).rgb + texture(tex, uv + d.zy).rgb
        + texture(tex, uv + d.xw).rgb + texture(tex, uv + d.zw).rgb) * 0.25;
}
`;

const PREFILTER_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uMainTex;
uniform float uThreshold;
uniform vec3 uCurve;
${COLOR_SPACE_GLSL}
void main() {
  vec3 m = texture(uMainTex, vUv).rgb;
  m = srgbToLinear(m);
  float br = max(m.r, max(m.g, m.b));
  float rq = clamp(br - uCurve.x, 0.0, uCurve.y);
  rq = uCurve.z * rq * rq;
  m *= max(rq, br - uThreshold) / max(br, 1e-5);
  outColor = vec4(max(m, vec3(0.0)), 1.0);
}`;

const DOWNSAMPLE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uMainTex;
uniform vec2 uTexel;
${BLOOM_FILTER_GLSL}
void main() {
  outColor = vec4(max(downFilter(uMainTex, vUv, uTexel), vec3(0.0)), 1.0);
}`;

const UPSAMPLE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uMainTex;
uniform sampler2D uBaseTex;
uniform vec2 uTexel;
uniform float uSampleScale;
vec3 upFilter(sampler2D tex, vec2 uv, vec2 texel, float sampleScale) {
  vec4 d = texel.xyxy * vec4(1.0, 1.0, -1.0, 0.0) * sampleScale;
  vec3 s = texture(tex, uv - d.xy).rgb;
  s += texture(tex, uv - d.wy).rgb * 2.0;
  s += texture(tex, uv - d.zy).rgb;
  s += texture(tex, uv + d.zw).rgb * 2.0;
  s += texture(tex, uv).rgb * 4.0;
  s += texture(tex, uv + d.xw).rgb * 2.0;
  s += texture(tex, uv + d.zy).rgb;
  s += texture(tex, uv + d.wy).rgb * 2.0;
  s += texture(tex, uv + d.xy).rgb;
  return s * (1.0 / 16.0);
}
void main() {
  vec3 base = texture(uBaseTex, vUv).rgb;
  vec3 blur = upFilter(uMainTex, vUv, uTexel, uSampleScale);
  outColor = vec4(max(base + blur, vec3(0.0)), 1.0);
}`;

const GRAIN_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uPhase;
float noise(vec2 n, float x) {
  n += x;
  return fract(sin(dot(n.xy, vec2(12.9898, 78.233))) * 43758.5453);
}
float step1(vec2 uv, float n) {
  float b = 2.0, c = -12.0;
  return (1.0 / (4.0 + b * 4.0 + abs(c))) * (
    noise(uv + vec2(-1.0, -1.0), n)
    + noise(uv + vec2(0.0, -1.0), n) * b
    + noise(uv + vec2(1.0, -1.0), n)
    + noise(uv + vec2(-1.0, 0.0), n) * b
    + noise(uv + vec2(0.0, 0.0), n) * c
    + noise(uv + vec2(1.0, 0.0), n) * b
    + noise(uv + vec2(-1.0, 1.0), n)
    + noise(uv + vec2(0.0, 1.0), n) * b
    + noise(uv + vec2(1.0, 1.0), n)
  );
}
float step2(vec2 uv, float n) {
  float b = 2.0, c = 4.0;
  return (1.0 / (4.0 + b * 4.0 + abs(c))) * (
    step1(uv + vec2(-1.0, -1.0), n)
    + step1(uv + vec2(0.0, -1.0), n) * b
    + step1(uv + vec2(1.0, -1.0), n)
    + step1(uv + vec2(-1.0, 0.0), n) * b
    + step1(uv + vec2(0.0, 0.0), n) * c
    + step1(uv + vec2(1.0, 0.0), n) * b
    + step1(uv + vec2(-1.0, 1.0), n)
    + step1(uv + vec2(0.0, 1.0), n) * b
    + step1(uv + vec2(1.0, 1.0), n)
  );
}
void main() {
  vec2 uv = vUv * vec2(192.0, 192.0);
  float phase = fract(uPhase);
  float a = step2(uv, 0.07 * phase);
  float b = step2(uv, 0.11 * phase);
  float c = step2(uv, 0.13 * phase);
  outColor = vec4(a, b, c, 1.0);
}`;

const FINAL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uMainTex;
uniform sampler2D uBloomTex;
uniform sampler2D uGrainTex;
uniform vec2 uResolution;
uniform vec2 uBloomTexel;
uniform float uBloomIntensity;
uniform float uBloomSampleScale;
uniform float uCA;
uniform vec2 uGrainScale;
uniform vec2 uGrainOffset;
uniform float uGrainLum;
uniform float uGrainIntensity;
uniform vec3 uWbBalance;
uniform vec3 uLogOffset;
uniform vec3 uLogPower;
uniform vec3 uLogSlope;
uniform vec3 uMixerR;
uniform vec3 uMixerG;
uniform vec3 uMixerB;
uniform vec4 uNeutralP1;
uniform vec4 uNeutralP2;
uniform vec3 uVignetteColor;
uniform vec4 uVignetteSettings;
uniform vec2 uVignetteCenter;

${COLOR_SPACE_GLSL}

vec3 spectrum(float u) {
  if (u < 1.0 / 6.0) return vec3(1.0, 0.0, 0.0);
  if (u < 0.5) return mix(vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), (u - 1.0 / 6.0) / (1.0 / 3.0));
  if (u < 5.0 / 6.0) return mix(vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0), (u - 0.5) / (1.0 / 3.0));
  return vec3(0.0, 0.0, 1.0);
}
vec3 upsampleFilter(sampler2D tex, vec2 uv, vec2 texel, float sampleScale) {
  vec4 d = texel.xyxy * vec4(1.0, 1.0, -1.0, 0.0) * sampleScale;
  vec3 s = texture(tex, uv - d.xy).rgb;
  s += texture(tex, uv - d.wy).rgb * 2.0;
  s += texture(tex, uv - d.zy).rgb;
  s += texture(tex, uv + d.zw).rgb * 2.0;
  s += texture(tex, uv).rgb * 4.0;
  s += texture(tex, uv + d.xw).rgb * 2.0;
  s += texture(tex, uv + d.zy).rgb;
  s += texture(tex, uv + d.wy).rgb * 2.0;
  s += texture(tex, uv + d.xy).rgb;
  return s * (1.0 / 16.0);
}

vec3 mulS2AP0(vec3 v) {
  return vec3(
    dot(vec3(0.4397010, 0.3829780, 0.1773350), v),
    dot(vec3(0.0897923, 0.8134230, 0.0967616), v),
    dot(vec3(0.0175440, 0.1115440, 0.8707040), v));
}
vec3 mulAP02SRGB(vec3 v) {
  return vec3(
    dot(vec3(2.52169, -1.13413, -0.38756), v),
    dot(vec3(-0.27648, 1.37272, -0.09624), v),
    dot(vec3(-0.01538, -0.15298, 1.16835), v));
}
vec3 mulAP02AP1(vec3 v) {
  return vec3(
    dot(vec3(1.4514393161, -0.2365107469, -0.2149285693), v),
    dot(vec3(-0.0765537734, 1.1762296998, -0.0996759264), v),
    dot(vec3(0.0083161484, -0.0060324498, 0.9977163014), v));
}
vec3 mulAP12AP0(vec3 v) {
  return vec3(
    dot(vec3(0.6954522414, 0.1406786965, 0.1638690622), v),
    dot(vec3(0.0447945634, 0.8596711185, 0.0955343182), v),
    dot(vec3(-0.0055258826, 0.0040252103, 1.0015006723), v));
}
vec3 whiteBalance(vec3 c, vec3 balance) {
  vec3 lms = vec3(
    dot(vec3(0.390405, 0.549941, 0.00892632), c),
    dot(vec3(0.0708416, 0.963172, 0.00135775), c),
    dot(vec3(0.0231082, 0.128021, 0.936245), c));
  lms *= balance;
  return vec3(
    dot(vec3(2.85847, -1.62879, -0.0248910), lms),
    dot(vec3(-0.210182, 1.15820, 0.000324281), lms),
    dot(vec3(-0.0418120, -0.118169, 1.06867), lms));
}
float acesToAcescc(float x) {
  x = max(x, 0.0);
  if (x < 0.00003051757) return (log2(0.00001525878 + x * 0.5) + 9.72) / 17.52;
  return (log2(max(x, 1e-30)) + 9.72) / 17.52;
}
float acesccToAces(float x) {
  if (x < -0.3013698630) return (pow(2.0, x * 17.52 - 9.72) - pow(2.0, -16.0)) * 2.0;
  if (x < (log2(65504.0) + 9.72) / 17.52) return pow(2.0, x * 17.52 - 9.72);
  return 65504.0;
}
vec3 offsetPowerSlope(vec3 c, vec3 offset, vec3 power, vec3 slope) {
  vec3 so = c * slope + offset;
  return vec3(
    so.r > 0.0 ? pow(so.r, power.r) : so.r,
    so.g > 0.0 ? pow(so.g, power.g) : so.g,
    so.b > 0.0 ? pow(so.b, power.b) : so.b);
}
vec3 neutralCurve(vec3 x, vec4 p1, vec4 p2) {
  float a = p1.x, b = p1.y, c = p1.z, d = p1.w;
  float e = p2.x, f = p2.y;
  return ((x * (a * x + c * b) + d * e) / (x * (a * x + b) + d * f)) - e / f;
}
vec3 neutralTonemap(vec3 x, vec4 p1, vec4 p2) {
  x = max(vec3(0.0), x);
  float whiteLevel = p2.z;
  float whiteClip = p2.w;
  float whiteScale = 1.0 / neutralCurve(vec3(whiteLevel), p1, p2).x;
  x = neutralCurve(x * whiteScale, p1, p2);
  x *= whiteScale;
  x /= whiteClip;
  return x;
}
vec3 colorGrade(vec3 colorLinear) {
  // LutGen ColorGrade for the recovered profile: Linear -> ACES -> ACEScc,
  // log OPS wheel values, saturation 1, contrast 1.8, back to ACEScg,
  // white balance, channel mixer 0.5/0.5/0.5, Neutral tonemap, -> Unity.
  vec3 aces = mulS2AP0(colorLinear);
  vec3 acescc = vec3(acesToAcescc(aces.r), acesToAcescc(aces.g), acesToAcescc(aces.b));
  acescc = offsetPowerSlope(acescc, uLogOffset, uLogPower, uLogSlope);
  acescc = (acescc - 0.4135884) * ${PROFILE.colorGrading.contrast.toFixed(8)} + 0.4135884;
  aces = vec3(acesccToAces(acescc.r), acesccToAces(acescc.g), acesccToAces(acescc.b));
  vec3 acescg = mulAP02AP1(aces);
  acescg = whiteBalance(acescg, uWbBalance);
  acescg = vec3(dot(acescg, uMixerR), dot(acescg, uMixerG), dot(acescg, uMixerB));
  aces = mulAP12AP0(acescg);
  aces = neutralTonemap(aces, uNeutralP1, uNeutralP2);
  return mulAP02SRGB(aces);
}

void main() {
  // Chromatic aberration (Uber.shader), spectrum = 3x1 R,G,B bilinear LUT.
  vec2 coords = 2.0 * vUv - 1.0;
  vec2 end = vUv - coords * dot(coords, coords) * uCA;
  vec2 diff = end - vUv;
  int samples = int(clamp(length(uResolution * diff / 2.0), 3.0, 16.0));
  vec2 delta = diff / float(samples);
  vec2 pos = vUv;
  vec3 sum = vec3(0.0);
  vec3 filterSum = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= samples) break;
    float t = (float(i) + 0.5) / float(samples);
    vec3 s = texture(uMainTex, pos).rgb;
    vec3 filt = spectrum(t);
    sum += s * filt;
    filterSum += filt;
    pos += delta;
  }
  vec3 color = sum / filterSum;

  color = srgbToLinear(color);
  color += upsampleFilter(uBloomTex, vUv, uBloomTexel, uBloomSampleScale) * uBloomIntensity;

  // Classic procedural vignette (Uber.shader).
  vec2 d = abs(vUv - uVignetteCenter) * uVignetteSettings.x;
  d.x *= mix(1.0, uResolution.x / uResolution.y, uVignetteSettings.w);
  d = pow(d, vec2(uVignetteSettings.z));
  float vfactor = pow(clamp(1.0 - dot(d, d), 0.0, 1.0), uVignetteSettings.y);
  color *= mix(uVignetteColor, vec3(1.0), vfactor);

  color = colorGrade(color);
  color = clamp(color, 0.0, 1.0);
  color = linearToSrgb(color);

  // Grain (UberSecondPass.cginc).
  vec3 grain = texture(uGrainTex, vUv * uGrainScale + uGrainOffset).rgb;
  float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
  lum = 1.0 - sqrt(max(lum, 0.0));
  lum = mix(1.0, lum, uGrainLum);
  color += color * grain * uGrainIntensity * lum;

  outColor = vec4(color, 1.0);
}`;

function gammaToLinearFloat(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

interface ProgramInfo {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

// Named export is consumed by NativeShootPanel.vue.
// eslint-disable-next-line import/prefer-default-export
export class ShootPanelPostProcessRenderer {
  available = false;

  private readonly canvas: HTMLCanvasElement;

  private gl: WebGL2RenderingContext | null = null;

  private srcCanvas: HTMLCanvasElement;

  private srcCtx: CanvasRenderingContext2D | null;

  private programs = new Map<string, ProgramInfo>();

  private vao: WebGLVertexArrayObject | null = null;

  private srcTex: WebGLTexture | null = null;

  private framebuffers: Record<string, { fbo: WebGLFramebuffer; tex: WebGLTexture }> = {};

  private floatFormat: number = 0;

  private floatType: number = 0;

  private disposed = false;

  private readonly handleContextLost = (event: Event) => {
    event.preventDefault();
    this.available = false;
  };

  private readonly handleContextRestored = () => {
    if (this.disposed) return;
    const gl = this.canvas.getContext('webgl2');
    if (!gl || !this.srcCtx) {
      this.available = false;
      return;
    }
    this.gl = gl;
    this.programs.clear();
    this.vao = null;
    this.srcTex = null;
    this.framebuffers = {};
    this.available = this.setup(gl);
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.srcCanvas = document.createElement('canvas');
    this.srcCanvas.width = WIDTH;
    this.srcCanvas.height = HEIGHT;
    this.srcCtx = this.srcCanvas.getContext('2d', { alpha: false });
    // Sizing the caller-owned canvas is part of renderer setup.
    /* eslint-disable no-param-reassign */
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    /* eslint-enable no-param-reassign */
    // Conservative context attrs with a plain fallback on software/composited
    // GL (e.g. Chromium derivatives on Linux without hardware acceleration).
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    }) || canvas.getContext('webgl2');
    if (!gl || !this.srcCtx) {
      this.available = false;
      return;
    }
    this.gl = gl;
    this.available = this.setup(gl);
  }

  private setup(gl: WebGL2RenderingContext): boolean {
    try {
      gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('EXT_color_buffer_half_float');
      this.floatFormat = gl.RGBA16F;
      this.floatType = gl.HALF_FLOAT;
      if (!this.programs.size) {
        this.buildProgram(gl, 'prefilter', PREFILTER_FRAG);
        this.buildProgram(gl, 'downsample', DOWNSAMPLE_FRAG);
        this.buildProgram(gl, 'upsample', UPSAMPLE_FRAG);
        this.buildProgram(gl, 'grain', GRAIN_FRAG);
        this.buildProgram(gl, 'final', FINAL_FRAG);
      }
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.srcTex = this.createTexture(gl, WIDTH, HEIGHT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      this.framebuffers.prefilter = this.createTarget(gl, BLOOM_W, BLOOM_H);
      this.framebuffers.down1 = this.createTarget(gl, BLOOM_D1_W, BLOOM_D1_H);
      this.framebuffers.down2 = this.createTarget(gl, BLOOM_D2_W, BLOOM_D2_H);
      this.framebuffers.up = this.createTarget(gl, BLOOM_D1_W, BLOOM_D1_H);
      this.framebuffers.grain = this.createTarget(gl, 192, 192);
      return true;
    } catch (error) {
      console.error('[shootpanel-pp] setup failed', error);
      return false;
    }
  }

  private buildProgram(gl: WebGL2RenderingContext, name: string, fragSrc: string): void {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? 'shader compile');
      }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    const program = gl.createProgram();
    if (!program) throw new Error('program');
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, 'aPos');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    }
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i += 1) {
      const info = gl.getActiveUniform(program, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
    this.programs.set(name, { program, uniforms });
  }

  private createTexture(
    gl: WebGL2RenderingContext,
    width: number,
    height: number,
    filter: number,
    wrap: number,
    float = false,
  ): WebGLTexture {
    const tex = gl.createTexture();
    if (!tex) throw new Error('texture');
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (float) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        this.floatFormat,
        width,
        height,
        0,
        gl.RGBA,
        this.floatType,
        null,
      );
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    return tex;
  }

  private createTarget(
    gl: WebGL2RenderingContext,
    width: number,
    height: number,
  ): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
    const tex = this.createTexture(gl, width, height, gl.LINEAR, gl.CLAMP_TO_EDGE, true);
    const fbo = gl.createFramebuffer();
    if (!fbo) throw new Error('fbo');
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      // Fall back to RGBA8 targets when half-float render targets are unavailable.
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.floatFormat = gl.RGBA8;
      this.floatType = gl.UNSIGNED_BYTE;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex };
  }

  render(drawSource: (ctx: CanvasRenderingContext2D, width: number, height: number) => void): void {
    const { gl } = this;
    if (!gl || this.disposed || !this.available || !this.srcCtx || gl.isContextLost()) {
      this.available = false;
      return;
    }
    drawSource(this.srcCtx, WIDTH, HEIGHT);
    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    // Upload source.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.srcCanvas);
    } catch {
      this.available = false;
      return;
    }

    const { bloom } = PROFILE;
    const thresholdLinear = gammaToLinearFloat(bloom.threshold);
    const knee = thresholdLinear * bloom.softKnee + 1e-5;
    const curve: [number, number, number] = [thresholdLinear - knee, knee * 2, 0.25 / knee];
    // Native BloomComponent iterations/sampleScale at 1080p height.
    const logh = Math.log2(540) + bloom.radius - 8;
    const iterations = Math.min(16, Math.max(1, Math.trunc(logh)));
    const sampleScale = 0.5 + logh - iterations;
    // this profile resolves to two pyramid levels
    // eslint-disable-next-line no-void
    void iterations;

    // Prefilter -> half-res.
    this.pass(gl, 'prefilter', this.framebuffers.prefilter, BLOOM_W, BLOOM_H, {
      uThreshold: [thresholdLinear],
      uCurve: [curve, 'vec3'],
    }, [['uMainTex', this.srcTex]]);

    // Downsample pyramid (2 levels for 2024WinterAVG at 1080p).
    this.pass(gl, 'downsample', this.framebuffers.down1, BLOOM_D1_W, BLOOM_D1_H, {
      uTexel: [[1 / BLOOM_W, 1 / BLOOM_H], 'vec2'],
    }, [['uMainTex', this.framebuffers.prefilter.tex]]);
    this.pass(gl, 'downsample', this.framebuffers.down2, BLOOM_D2_W, BLOOM_D2_H, {
      uTexel: [[1 / BLOOM_D1_W, 1 / BLOOM_D1_H], 'vec2'],
    }, [['uMainTex', this.framebuffers.down1.tex]]);

    // Upsample D2 into D1 base.
    this.pass(gl, 'upsample', this.framebuffers.up, BLOOM_D1_W, BLOOM_D1_H, {
      uTexel: [[1 / BLOOM_D2_W, 1 / BLOOM_D2_H], 'vec2'],
      uSampleScale: [sampleScale],
    }, [
      ['uMainTex', this.framebuffers.down2.tex],
      ['uBaseTex', this.framebuffers.down1.tex],
    ]);

    // Grain lookup texture (generated per frame like GrainComponent.Prepare).
    const now = performance.now() / 1000;
    this.pass(gl, 'grain', this.framebuffers.grain, 192, 192, {
      uPhase: [(now / 20) % 1],
    }, []);
    // Grain texture repeat + linear.
    gl.bindTexture(gl.TEXTURE_2D, this.framebuffers.grain.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

    const cg = PROFILE.colorGrading;
    const wheels = shootPanelLogWheels();
    const neutral = shootPanelNeutralParams();
    const wb = shootPanelWhiteBalance();
    const vig = PROFILE.vignette;
    const ca = PROFILE.chromaticAberration;
    const { grain } = PROFILE;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, WIDTH, HEIGHT);
    const info = this.programs.get('final');
    if (!info) return;
    gl.useProgram(info.program);
    const u = info.uniforms;
    const bind = (unit: number, name: string, tex: WebGLTexture | null) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u[name], unit);
    };
    bind(0, 'uMainTex', this.srcTex);
    bind(1, 'uBloomTex', this.framebuffers.up.tex);
    bind(2, 'uGrainTex', this.framebuffers.grain.tex);
    gl.uniform2f(u.uResolution, WIDTH, HEIGHT);
    gl.uniform2f(u.uBloomTexel, 1 / BLOOM_D1_W, 1 / BLOOM_D1_H);
    gl.uniform1f(u.uBloomIntensity, bloom.enabled ? bloom.intensity : 0);
    gl.uniform1f(u.uBloomSampleScale, sampleScale);
    gl.uniform1f(u.uCA, ca.enabled ? ca.intensity * 0.03 : 0);
    gl.uniform2f(u.uGrainScale, WIDTH / 192 / grain.size, HEIGHT / 192 / grain.size);
    gl.uniform2f(u.uGrainOffset, Math.random(), Math.random());
    gl.uniform1f(u.uGrainLum, grain.luminanceContribution);
    gl.uniform1f(u.uGrainIntensity, grain.enabled ? grain.intensity * 20 : 0);
    gl.uniform3fv(u.uWbBalance, wb);
    gl.uniform3fv(u.uLogOffset, wheels.offset);
    gl.uniform3fv(u.uLogPower, wheels.power);
    gl.uniform3fv(u.uLogSlope, wheels.slope);
    gl.uniform3fv(u.uMixerR, cg.channelMixer.red);
    gl.uniform3fv(u.uMixerG, cg.channelMixer.green);
    gl.uniform3fv(u.uMixerB, cg.channelMixer.blue);
    gl.uniform4fv(u.uNeutralP1, neutral.p1);
    gl.uniform4fv(u.uNeutralP2, neutral.p2);
    gl.uniform3fv(u.uVignetteColor, vig.color);
    gl.uniform4f(
      u.uVignetteSettings,
      vig.intensity * 3,
      vig.smoothness * 5,
      (1 - vig.roundness) * 6 + vig.roundness,
      vig.rounded ? 1 : 0,
    );
    gl.uniform2fv(u.uVignetteCenter, vig.center);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private pass(
    gl: WebGL2RenderingContext,
    name: string,
    target: { fbo: WebGLFramebuffer; tex: WebGLTexture },
    width: number,
    height: number,
    scalars: Record<string, [number] | [number[], 'vec2' | 'vec3']>,
    textures: [string, WebGLTexture | null][],
  ): void {
    const info = this.programs.get(name);
    if (!info) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, width, height);
    gl.useProgram(info.program);
    textures.forEach(([uniform, tex], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const loc = info.uniforms[uniform];
      if (loc) gl.uniform1i(loc, unit);
    });
    Object.entries(scalars).forEach(([key, value]) => {
      const loc = info.uniforms[key];
      if (!loc) return;
      if (value.length === 1) gl.uniform1f(loc, value[0] as number);
      else if (value[1] === 'vec2') gl.uniform2fv(loc, value[0] as number[]);
      else gl.uniform3fv(loc, value[0] as number[]);
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose(): void {
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    const { gl } = this;
    if (!gl) return;
    this.programs.forEach(({ program }) => gl.deleteProgram(program));
    this.programs.clear();
    if (this.srcTex) gl.deleteTexture(this.srcTex);
    Object.values(this.framebuffers).forEach(({ fbo, tex }) => {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
    });
    this.framebuffers = {};
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.gl = null;
  }
}
