/**
 * Pure runtime descriptors for extracted common-effect visuals.
 *
 * UI cut-ins: original prefab PNG layers/solid-colour quads in native sibling
 * order, with baseline RectTransform geometry, default-state Animator clip
 * names and decoded native keyframes (RGBA tint, alpha, position, scale, size,
 * euler X/Y/Z). Particle systems: native PNG textures with atlas metadata and
 * recovered emitter settings. Canvas playback approximates the native modules;
 * it is not a Unity ParticleSystem port.
 * No DOM/timers/I/O here.
 */
import ASSETS_JSON from '../data/common-effect-assets.json';
import EMITTERS_JSON from '../data/native-common-fx-emitters.json';
import UI_JSON from '../data/native-common-fx-ui.json';
import ANIMATIONS_JSON from '../data/native-common-fx-animations.json';

type RGBA = readonly [number, number, number, number];
type Key = readonly [number, number];
/** [time, value, inSlope, outSlope] as decoded from the native AnimationClip. */
export type AnimKey = readonly [number, number, number, number];

/**
 * Native `TweenPlay` scale tween recovered from item-showcase prefabs.
 * `ease` is the serialized `DG.Tweening.Ease` value: 0 (Unset, DOTween's
 * default OutQuad) or 3 (OutSine). Only enabled scale tweens are recorded.
 */
export interface FxTweenSpec {
  readonly ease: number;
  readonly from: number;
  readonly to: number;
  readonly durationSeconds: number;
  readonly delaySeconds: number;
  readonly loop: boolean;
}

export interface FxLayerSpec {
  readonly node: string;
  /** Extracted native PNG, or null for a native solid-white quad. */
  readonly file: string | null;
  readonly solid: boolean;
  readonly rgb: readonly [number, number, number];
  readonly width: number;
  readonly height: number;
  /** Native RectTransform box in virtual stage pixels (2048x1152 reference). */
  readonly boxW: number;
  readonly boxH: number;
  readonly z: number;
  readonly x: number;
  readonly y: number;
  readonly sx: number;
  readonly sy: number;
  readonly sizeX: number;
  readonly sizeY: number;
  readonly clip: string | null;
  readonly durationSeconds: number | null;
  readonly loop: boolean;
  readonly color: RGBA;
  readonly tween?: FxTweenSpec;
}

export interface UiAnimationSample {
  readonly alpha: number | null;
  readonly colorR: number | null;
  readonly colorG: number | null;
  readonly colorB: number | null;
  readonly posX: number | null;
  readonly posY: number | null;
  readonly sizeX: number | null;
  readonly sizeY: number | null;
  readonly scaleX: number | null;
  readonly scaleY: number | null;
  readonly eulerX: number | null;
  readonly eulerY: number | null;
  readonly eulerZ: number | null;
}

interface UiAnimationClip {
  duration: number;
  alpha?: readonly AnimKey[];
  colorR?: readonly AnimKey[];
  colorG?: readonly AnimKey[];
  colorB?: readonly AnimKey[];
  posX?: readonly AnimKey[];
  posY?: readonly AnimKey[];
  sizeX?: readonly AnimKey[];
  sizeY?: readonly AnimKey[];
  scaleX?: readonly AnimKey[];
  scaleY?: readonly AnimKey[];
  eulerX?: readonly AnimKey[];
  eulerY?: readonly AnimKey[];
  eulerZ?: readonly AnimKey[];
}

export interface FxAtlas {
  readonly tilesX: number;
  readonly tilesY: number;
  readonly cycles: number;
  readonly randomRow: boolean;
  readonly rowIndex: number;
  readonly frameOverTime: number;
  /** Native AnimationCurve keys for normalized frame-over-lifetime progress. */
  readonly frameKeys: readonly AnimKey[] | null;
  /** Native random horizontal/vertical flip probabilities (0 or 0.5). */
  readonly flipU: number;
  readonly flipV: number;
}

/** Gradient colour key [time, r, g, b] (linear between native colour keys). */
export type ParticleColorKey = readonly [number, number, number, number];

export interface FxParticleSpec {
  readonly node: string;
  readonly texture: string;
  readonly file: string;
  readonly width: number;
  readonly height: number;
  /** 1 = additive canvas compositing, 0 = source-over. */
  readonly blend: number;
  /** Actual recovered Start Color random range, including RGB (not fixed tints). */
  readonly startColorMin: RGBA;
  readonly startColorMax: RGBA;
  /** Colour-over-lifetime multiplicative RGB multiplier keys; null = white. */
  readonly colorKeys: readonly ParticleColorKey[] | null;
  readonly alphaMin: number;
  readonly alphaMax: number;
  readonly alphaKeys: readonly Key[] | null;
  readonly sizeKeysMax: readonly AnimKey[] | null;
  readonly sizeKeysMin: readonly AnimKey[] | null;
  readonly lengthSeconds: number;
  readonly loop: boolean;
  readonly prewarm: boolean;
  readonly maxParticles: number;
  readonly life: readonly [number, number];
  readonly size: readonly [number, number];
  readonly speed: readonly [number, number];
  readonly rateMin: number;
  readonly rateMax: number;
  readonly gravity: number;
  /** Native RotationModule angular rates in radians/second. */
  readonly rotationVelocity: readonly [number, number];
  readonly forceX: readonly [number, number];
  readonly forceY: readonly [number, number];
  readonly bursts: readonly (readonly [number, number, number])[];
  readonly anchor: readonly [number, number];
  readonly renderScale: number;
  readonly spawnRadius: readonly [number, number];
  readonly shapeAngle: number;
  readonly startRotation: readonly [number, number];
  readonly atlas: FxAtlas | null;
  readonly renderMode: number;
  readonly seed: number;
  /** Vertical screen direction: -1 upward, +1 downward, 0 stationary. */
  readonly motion: number;
}

/**
 * Native MeshRenderer effect layer. Geometry is the recovered hierarchy
 * scale (root x node localScale) mapped onto the 2048x1152 stage; the texture
 * is stretched across that mesh quad (UV 0..1) rather than contained.
 *
 * CJX_avg_hb's Animator clip (CJ_hbdh, 0.4167 s loop) has no decoded scalar
 * or transform curves in the installed prefab extraction, so only the
 * channels present in recovered native data are applied here.
 */
export interface FxMeshSpec {
  readonly node: string;
  readonly file: string;
  readonly width: number;
  readonly height: number;
  /** Mesh quad size in native 2048x1152 stage units. */
  readonly boxW: number;
  readonly boxH: number;
  /** Material transfer opacity: 2 * _TintColor.a for Particles/Alpha Blended. */
  readonly opacity: number;
  /** 1 = additive canvas compositing, 0 = source-over. */
  readonly blend: number;
  readonly loop: boolean;
  readonly durationSeconds: number;
}

export interface NativeFxDescriptor {
  readonly code: string;
  readonly layers: readonly FxLayerSpec[];
  readonly particles: readonly FxParticleSpec[];
  readonly meshes: readonly FxMeshSpec[];
  /** Visible display window. Null = stays while code is active. */
  readonly windowSeconds: number | null;
  readonly canvasOrder: number;
}

interface RawEmitter {
  node: string; texture: string; anchor: [number, number];
  renderScale: number; sortOrder: number; renderMode: number;
  maxParticles: number; lengthSeconds: number; looping: boolean; prewarm: boolean;
  lifetime: [number, number]; startSize: [number, number]; startSpeed: [number, number];
  emissionRate: number; emissionRateMin?: number; emissionRateMax?: number;
  startColorMin: number[]; startColorMax: number[];
  colorKeys?: [number, number, number, number][] | null;
  startRotation: [number, number]; rotationVelocity?: [number, number];
  gravity?: number;
  forceX: [number, number]; forceY: [number, number];
  bursts: [number, number, number][];
  shape: { type: number; angle: number; radius: number } | null;
  alphaKeys: [number, number][] | null;
  sizeMax: AnimKey[] | null; sizeMin: AnimKey[] | null;
  atlas: RawAtlas | null;
}
interface RawAtlas {
  tilesX: number;
  tilesY: number;
  cycles: number;
  randomRow: boolean;
  rowIndex: number;
  frameOverTime?: number;
  frameKeys?: AnimKey[] | null;
  flipU?: number;
  flipV?: number;
}
interface RawFile { fps: number; emitters: Record<string, RawEmitter[]> }
interface RawUiLayer {
  node: string; file?: string; solid: boolean; rgb?: [number, number, number];
  width?: number; height?: number; x: number; y: number; sx: number; sy: number;
  sizeX: number; sizeY: number; boxW: number; boxH: number; clip?: string;
}
interface RawUiFile {
  codes: Record<string, { windowSeconds: number | null; order: number; layers: RawUiLayer[] }>;
}

const manifest = ASSETS_JSON as unknown as {
  readonly root: string;
  readonly files: Readonly<Record<string, { width: number; height: number }>>;
};
const emittersFile = EMITTERS_JSON as unknown as RawFile;
const uiFile = UI_JSON as unknown as RawUiFile;
const animationFile = ANIMATIONS_JSON as unknown as {
  clips: Record<string, UiAnimationClip>;
};
type UiClipMap = Readonly<Record<string, UiAnimationClip>>;
export const NATIVE_UI_ANIMATION_CLIPS: UiClipMap = animationFile.clips;
const FPS = 60;
const STAGE = [2048, 1152] as const;
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export interface NativeStageProjection {
  readonly scale: number;
  readonly width: number;
  readonly height: number;
}
/**
 * Uniform cover projection of the fixed 2048×1152 native stage into a
 * viewport. The stage is centred; the shorter axis is cropped, never stretched.
 */
export function nativeCoverStage(width: number, height: number): NativeStageProjection {
  const scale = Math.max(width / STAGE[0], height / STAGE[1]);
  return { scale, width: STAGE[0] * scale, height: STAGE[1] * scale };
}
/** Project a native-stage-normalised point (0..1) through the cover stage. */
export function projectNativePoint(
  x: number,
  y: number,
  width: number,
  height: number,
): readonly [number, number] {
  const projection = nativeCoverStage(width, height);
  return [
    width / 2 + (x - 0.5) * projection.width,
    height / 2 + (y - 0.5) * projection.height,
  ];
}

/** Existing CommonEffectsLayer one-shot caps, honoured by native texture playback. */
export const NATIVE_PARTICLE_ONESHOT_SECONDS: Readonly<Record<string, number>> = {
  AVG_chuxian_yan: 4,
  '202412_kx_yan': 4,
  CJ_zidan: 0.3,
};

function dim(file: string): readonly [number, number] | null {
  const rec = manifest.files[file];
  return rec ? [rec.width, rec.height] : null;
}

function motionFor(code: string, node: string): number {
  if (code === 'CJ_WC_piaofu') return node === 'weichen_piaofu01' ? 1 : -1;
  if (code === 'CJ_zidan' || code === 'AVG_zhayan') return 0;
  if (code === 'AVG_xiaxue' || code === 'AVG_yinghua' || code === 'AVG_yinghua_bai'
    || code === 'CJ_piaodai') return 1;
  return -1;
}
function blendFor(file: string): number {
  // Recovered material shaders: Legacy/Mobile additive families use additive
  // compositing. CJ_zidan's Particles/Alpha Blended material is source-over.
  return ['qms_lz.png', 'juyuan_huo01.png', 'juyuan_huo02.png', 'ddl_an_g.png',
    'cj_piaodai.png', 'avg_hudie.png'].includes(file) ? 1 : 0;
}

function particleSpecs(code: string, rawList: readonly RawEmitter[]): FxParticleSpec[] {
  return rawList.flatMap((raw, index) => {
    const file = raw.texture ?? '';
    const size = dim(file);
    if (!size) return [];
    const radius = raw.shape?.radius ?? 0;
    const renderScale = raw.renderScale || 1;
    const angle = raw.shape?.angle ?? 0;
    const colorMin: RGBA = [
      raw.startColorMin[0] ?? 1, raw.startColorMin[1] ?? 1,
      raw.startColorMin[2] ?? 1, raw.startColorMin[3] ?? 1,
    ];
    const colorMax: RGBA = [
      raw.startColorMax[0] ?? 1, raw.startColorMax[1] ?? 1,
      raw.startColorMax[2] ?? 1, raw.startColorMax[3] ?? 1,
    ];
    const colorKeys = raw.colorKeys?.map((key) => (
      [key[0], key[1], key[2], key[3]] as ParticleColorKey
    )) ?? null;
    const rotationVelocity = raw.rotationVelocity ?? [0, 0];
    return [{
      node: raw.node,
      texture: file.replace(/\.png$/, ''),
      file,
      width: size[0],
      height: size[1],
      blend: blendFor(file),
      startColorMin: colorMin,
      startColorMax: colorMax,
      colorKeys,
      alphaMin: Math.min(raw.startColorMin[3] ?? 1, raw.startColorMax[3] ?? 1),
      alphaMax: Math.max(raw.startColorMin[3] ?? 1, raw.startColorMax[3] ?? 1),
      alphaKeys: raw.alphaKeys,
      sizeKeysMax: raw.sizeMax,
      sizeKeysMin: raw.sizeMin,
      lengthSeconds: raw.lengthSeconds,
      loop: raw.looping,
      prewarm: raw.prewarm,
      maxParticles: raw.maxParticles,
      life: raw.lifetime,
      size: raw.startSize,
      speed: raw.startSpeed,
      rateMin: raw.emissionRateMin ?? raw.emissionRate,
      rateMax: raw.emissionRateMax ?? raw.emissionRate,
      gravity: raw.gravity ?? 0,
      rotationVelocity: [rotationVelocity[0], rotationVelocity[1]],
      forceX: raw.forceX ?? [0, 0],
      forceY: raw.forceY ?? [0, 0],
      bursts: raw.bursts ?? [],
      anchor: raw.anchor,
      renderScale,
      spawnRadius: [(radius * renderScale) / STAGE[0], (radius * renderScale) / STAGE[1]],
      shapeAngle: angle,
      startRotation: raw.startRotation,
      atlas: raw.atlas ? {
        tilesX: raw.atlas.tilesX,
        tilesY: raw.atlas.tilesY,
        cycles: raw.atlas.cycles,
        randomRow: raw.atlas.randomRow,
        rowIndex: raw.atlas.rowIndex,
        frameOverTime: raw.atlas.frameOverTime ?? 1,
        frameKeys: raw.atlas.frameKeys ?? null,
        flipU: raw.atlas.flipU ?? 0,
        flipV: raw.atlas.flipV ?? 0,
      } : null,
      renderMode: raw.renderMode,
      seed: 1103 + index * 97 + code.length * 13,
      motion: motionFor(code, raw.node),
    } satisfies FxParticleSpec];
  });
}

/**
 * Native MeshRenderer prefabs whose material/texture/transform were recovered
 * but which are neither UI ExImage layers nor ParticleSystems.
 *
 * CJX_avg_hb (2 occurrences: -48-2-4.txt, -48-2-15.txt): prefab root scale
 * 105, CJ_hbdh scale 1, CJ_avg_hb localScale (9, 5) -> 945x525 stage-unit quad.
 * Material CJ_avg_hb uses Particles/Alpha Blended with _TintColor (0.5, 0.5,
 * 0.5, 0.5): legacy shader output is 2 * _TintColor * tex, i.e. white tint and
 * full material opacity with the vertex alpha 1 and texture alpha carrying
 * the vignette. Texture 246x251 is the recovered original CJ_avg_hb PNG.
 */
const NATIVE_MESH_FX: Readonly<Record<string, readonly FxMeshSpec[]>> = Object.freeze({
  CJX_avg_hb: [{
    node: 'CJ_avg_hb',
    file: 'cj_avg_hb.png',
    width: 246,
    height: 251,
    boxW: 105 * 9,
    boxH: 105 * 5,
    opacity: 1,
    blend: 0,
    loop: true,
    durationSeconds: 0.4166666567325592,
  }],
});

const SAGA_ITEM_MESH: readonly FxMeshSpec[] = Object.freeze([{
  node: 'CJ_avg_hb',
  file: 'cj_avg_hb.png',
  width: 246,
  height: 251,
  // Saga_*_item: CJX_avg_hb root scale 105 × CJ_avg_hb localScale (8, 4.50194).
  boxW: 105 * 8,
  boxH: 105 * 4.5019402503967285,
  opacity: 1,
  blend: 0,
  loop: true,
  durationSeconds: 0.4166666567325592,
}]);

interface NativeItemFx {
  readonly node: string;
  readonly file: string;
  readonly boxW: number;
  readonly boxH: number;
  readonly sx: number;
  readonly sy: number;
  readonly tween: FxTweenSpec;
  readonly meshes: readonly FxMeshSpec[];
}

const SAGA_TWEEN: FxTweenSpec = Object.freeze({
  ease: 0,
  from: 0.30399999022483826,
  to: 1,
  durationSeconds: 0.5,
  delaySeconds: 0,
  loop: false,
});

function sagaItem(file: string, box: number): NativeItemFx {
  return Object.freeze({
    node: 'Img_icon',
    file,
    boxW: box,
    boxH: box,
    sx: 1,
    sy: 1,
    tween: SAGA_TWEEN,
    meshes: SAGA_ITEM_MESH,
  });
}

/**
 * Native item-showcase prefabs (10 occurrences). Each ExImage icon uses its
 * own prefab RectTransform box (Junko 1600, Saki 1800, Yuugiri 1024, others
 * 2048; Medal 1248×1460 at scale .75) and only the enabled TweenPlay
 * (scale .304→1 / 0→1 over 0.5 s) is recorded; the disabled -274→0 move
 * tweens (EnbleSetValue=0) stay inert as in the native prefab.
 */
const NATIVE_ITEM_FX: Readonly<Record<string, NativeItemFx>> = Object.freeze({
  Saga_Ai_item: sagaItem('saga_ai_item.png', 2048),
  Saga_Junko_item: sagaItem('saga_junko_item.png', 1600),
  Saga_Lily_item: sagaItem('saga_lily_item.png', 2048),
  Saga_Saki_item: sagaItem('saga_saki_item.png', 1800),
  Saga_Sakura_item: sagaItem('saga_sakura_item.png', 2048),
  Saga_Tae_item: sagaItem('saga_tae_item.png', 2048),
  Saga_Yugiri_item: sagaItem('saga_yuugiri_item.png', 1024),
  Medal_item: Object.freeze({
    node: 'Img_HZ',
    file: 'avg_medal.png',
    boxW: 1248,
    boxH: 1460,
    sx: 0.75,
    sy: 0.75,
    tween: Object.freeze({
      ease: 3,
      from: 0,
      to: 1,
      durationSeconds: 0.5,
      delaySeconds: 0,
      loop: false,
    }),
    meshes: Object.freeze([]),
  }),
});

/**
 * Serialized TweenPlay.easeType → DOTween progress. 1 is Linear; 3 is
 * OutSine; 0 is the serialized Unset default which DOTween evaluates as
 * OutQuad when no explicit ease is applied.
 */
export function easeTweenProgress(ease: number, progress: number): number {
  const x = Math.min(1, Math.max(0, progress));
  if (ease === 3) return Math.sin((x * Math.PI) / 2);
  // Ease 1 (Linear) and the Unset default (OutQuad).
  return ease === 1 ? x : x * (2 - x);
}

function buildNativeFx(): Record<string, NativeFxDescriptor> {
  const out: Record<string, NativeFxDescriptor> = {};
  Object.entries(uiFile.codes).forEach(([code, seed]) => {
    const layers: FxLayerSpec[] = [];
    seed.layers.forEach((layer) => {
      const clip = layer.clip ? NATIVE_UI_ANIMATION_CLIPS[layer.clip] : undefined;
      const size = layer.file ? dim(layer.file) : null;
      if (layer.file && !size) return;
      layers.push({
        node: layer.node,
        file: layer.file ?? null,
        solid: layer.solid,
        rgb: layer.rgb ?? [1, 1, 1],
        width: size?.[0] ?? 0,
        height: size?.[1] ?? 0,
        boxW: layer.boxW,
        boxH: layer.boxH,
        z: layers.length,
        x: layer.x,
        y: layer.y,
        sx: layer.sx,
        sy: layer.sy,
        sizeX: layer.sizeX,
        sizeY: layer.sizeY,
        clip: layer.clip ?? null,
        durationSeconds: clip ? clip.duration : null,
        loop: layer.clip === 'AVG_spiral' || layer.clip === 'AVG_Tarot'
          || layer.clip === '202412_UAM_MAP_a',
        color: [1, 1, 1, 1],
      });
    });
    if (layers.length > 0) {
      out[code] = {
        code,
        layers,
        particles: [],
        meshes: [],
        windowSeconds: seed.windowSeconds,
        canvasOrder: seed.order,
      };
    }
  });
  Object.entries(emittersFile.emitters).forEach(([code, rawList]) => {
    const particles = particleSpecs(code, rawList);
    if (particles.length === 0) return;
    out[code] = {
      code,
      layers: [],
      particles,
      meshes: [],
      windowSeconds: NATIVE_PARTICLE_ONESHOT_SECONDS[code] ?? null,
      canvasOrder: 0,
    };
  });
  Object.entries(NATIVE_MESH_FX).forEach(([code, meshes]) => {
    const valid = meshes.filter((mesh) => dim(mesh.file));
    if (valid.length === 0) return;
    out[code] = {
      code,
      layers: [],
      particles: [],
      meshes: valid,
      windowSeconds: null,
      canvasOrder: 0,
    };
  });
  Object.entries(NATIVE_ITEM_FX).forEach(([code, item]) => {
    const size = dim(item.file);
    if (!size) return;
    out[code] = {
      code,
      layers: [{
        node: item.node,
        file: item.file,
        solid: false,
        rgb: [1, 1, 1],
        width: size[0],
        height: size[1],
        boxW: item.boxW,
        boxH: item.boxH,
        z: 0,
        x: 0,
        y: 0,
        sx: item.sx,
        sy: item.sy,
        sizeX: item.boxW,
        sizeY: item.boxH,
        clip: null,
        durationSeconds: null,
        loop: false,
        color: [1, 1, 1, 1],
        tween: item.tween,
      }],
      particles: [],
      meshes: item.meshes,
      windowSeconds: null,
      canvasOrder: 0,
    };
  });
  return out;
}

export const NATIVE_FX = Object.freeze(buildNativeFx());
export function nativeFxDescriptor(code: string): NativeFxDescriptor | undefined {
  return NATIVE_FX[code];
}
export function nativeFxFileUrl(file: string): string {
  return `${manifest.root}${file}`;
}

/** Cubic Hermite sample for one native AnimationCurve channel. */
export function sampleUiCurve(
  keys: readonly AnimKey[] | undefined,
  seconds: number,
  fallback: number | null = 1,
): number | null {
  if (!keys || keys.length === 0) return fallback;
  if (seconds <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (seconds >= last[0]) return last[1];
  let index = 1;
  while (index < keys.length && seconds > keys[index][0]) index += 1;
  const a = keys[index - 1];
  const b = keys[index];
  const dt = b[0] - a[0];
  if (dt <= 0) return b[1];
  const u = (seconds - a[0]) / dt;
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  return h00 * a[1] + h10 * dt * a[3] + h01 * b[1] + h11 * dt * b[2];
}

/** Evaluate all native channels of a clip at elapsed seconds. Null = not animated. */
export function sampleUiAnimation(clipName: string, seconds: number): UiAnimationSample {
  const clip = NATIVE_UI_ANIMATION_CLIPS[clipName];
  if (!clip) {
    return {
      alpha: null,
      colorR: null,
      colorG: null,
      colorB: null,
      posX: null,
      posY: null,
      sizeX: null,
      sizeY: null,
      scaleX: null,
      scaleY: null,
      eulerX: null,
      eulerY: null,
      eulerZ: null,
    };
  }
  const t = Math.max(0, seconds);
  return {
    alpha: sampleUiCurve(clip.alpha, t, null),
    colorR: sampleUiCurve(clip.colorR, t, null),
    colorG: sampleUiCurve(clip.colorG, t, null),
    colorB: sampleUiCurve(clip.colorB, t, null),
    posX: sampleUiCurve(clip.posX, t, null),
    posY: sampleUiCurve(clip.posY, t, null),
    sizeX: sampleUiCurve(clip.sizeX, t, null),
    sizeY: sampleUiCurve(clip.sizeY, t, null),
    scaleX: sampleUiCurve(clip.scaleX, t, null),
    scaleY: sampleUiCurve(clip.scaleY, t, null),
    eulerX: sampleUiCurve(clip.eulerX, t, null),
    eulerY: sampleUiCurve(clip.eulerY, t, null),
    eulerZ: sampleUiCurve(clip.eulerZ, t, null),
  };
}

/** Piecewise-linear MinMaxCurve sampling (particle size/alpha over lifetime). */
export function sampleCurve(keys: readonly Key[] | null, t: number, fallback = 1): number {
  if (!keys || keys.length === 0) return fallback;
  const x = Math.max(0, Math.min(1, t));
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    const [x0, y0] = keys[i - 1];
    const [x1, y1] = keys[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / Math.max(1e-6, x1 - x0);
  }
  return keys[keys.length - 1][1];
}
/** Native gradient colour-over-lifetime RGB multiplier (linear between colour keys). */
export function sampleParticleRgb(
  keys: readonly ParticleColorKey[] | null,
  t: number,
): readonly [number, number, number] {
  if (!keys || keys.length === 0) return [1, 1, 1];
  const x = Math.max(0, Math.min(1, t));
  if (x <= keys[0][0]) return [keys[0][1], keys[0][2], keys[0][3]];
  for (let i = 1; i < keys.length; i += 1) {
    const a = keys[i - 1];
    const b = keys[i];
    if (x <= b[0]) {
      const u = (x - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)];
    }
  }
  const last = keys[keys.length - 1];
  return [last[1], last[2], last[3]];
}

/**
 * Native per-particle colour: random Start Color RGBA multiplied by the
 * colour-over-lifetime RGB gradient and separate alpha gradient. When alpha
 * keys are absent the start alpha is held for the full particle lifetime.
 */
export function sampleParticleColor(
  spec: Pick<FxParticleSpec, 'colorKeys' | 'alphaKeys'>,
  startColor: RGBA,
  lifeFraction: number,
): RGBA {
  const rgb = sampleParticleRgb(spec.colorKeys, lifeFraction);
  const lifeAlpha = spec.alphaKeys ? sampleCurve(spec.alphaKeys, lifeFraction, 1) : 1;
  return [
    Math.max(0, Math.min(1, startColor[0] * rgb[0])),
    Math.max(0, Math.min(1, startColor[1] * rgb[1])),
    Math.max(0, Math.min(1, startColor[2] * rgb[2])),
    Math.max(0, Math.min(1, startColor[3] * lifeAlpha)),
  ];
}

/** Native UVModule WholeSheet column for particle lifetime fraction. */
export function atlasColumn(atlas: FxAtlas, lifeFraction: number): number {
  const curve = atlas.frameKeys ?? undefined;
  const progress = sampleUiCurve(curve, lifeFraction, atlas.frameOverTime);
  const steps = Math.max(1, atlas.cycles) * Math.max(1, atlas.tilesX);
  const column = Math.floor((progress ?? 1) * steps) % atlas.tilesX;
  return Math.min(atlas.tilesX - 1, Math.max(0, column));
}
export { FPS as NATIVE_FX_FPS };
export function createSeededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
