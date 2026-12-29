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
import ORDERS_JSON from '../data/native-common-fx-orders.json';

type RGBA = readonly [number, number, number, number];
type Key = readonly [number, number];
type Vec3Tuple = readonly [number, number, number];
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
  /** Static native euler-Z rotation in degrees, added to any clip eulerZ. */
  readonly rotationZ?: number;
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
  readonly animationType: number;
  readonly timeMode: number;
  readonly randomRow: boolean;
  readonly rowIndex: number;
  readonly frameOverTime: number;
  /** Native AnimationCurve keys for normalized frame-over-lifetime progress. */
  readonly frameKeys: readonly AnimKey[] | null;
  readonly frameKeysMin: readonly AnimKey[] | null;
  readonly startFrame: number;
  /** Native random horizontal/vertical flip probabilities (0 or 0.5). */
  readonly flipU: number;
  readonly flipV: number;
}

/** Gradient colour key [time, r, g, b] (linear between native colour keys). */
export type ParticleColorKey = readonly [number, number, number, number];

/** One serialized Unity EmissionModule burst (counts are native particle counts). */
export interface FxBurstSpec {
  readonly time: number;
  readonly countMin: number;
  readonly countMax: number;
  readonly countKeysMax: readonly AnimKey[] | null;
  readonly cycleCount: number;
  readonly repeatInterval: number;
  readonly probability: number;
}

export interface FxNoiseSpec {
  readonly enabled: boolean;
  readonly strengthMin: number;
  readonly strengthMax: number;
  readonly strengthYMin: number;
  readonly strengthYMax: number;
  readonly strengthZMin: number;
  readonly strengthZMax: number;
  readonly separateAxes: boolean;
  readonly frequency: number;
  readonly damping: boolean;
  readonly octaves: number;
  readonly octaveMultiplier: number;
  readonly octaveScale: number;
  readonly quality: number;
  readonly remapEnabled: boolean;
  readonly scrollSpeed: readonly [number, number];
  readonly positionAmount: readonly [number, number];
  readonly rotationAmount: readonly [number, number];
  readonly sizeAmount: readonly [number, number];
}

export interface FxClampVelocitySpec {
  readonly enabled: boolean;
  readonly magnitudeMin: number;
  readonly magnitudeMax: number;
  readonly dragMin: number;
  readonly dragMax: number;
  readonly dampen: number;
  readonly separateAxis: boolean;
  readonly inWorldSpace: boolean;
  readonly multiplyDragByParticleSize: boolean;
  readonly multiplyDragByParticleVelocity: boolean;
}

export interface FxShapeSpec {
  readonly enabled: boolean;
  readonly type: number;
  readonly angle: number;
  readonly radius: number;
  readonly length: number;
  readonly radiusThickness: number;
  readonly arc: number;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly scale: readonly [number, number, number];
  readonly placementMode: number;
  readonly randomDirectionAmount: number;
  readonly sphericalDirectionAmount: number;
  readonly randomPositionAmount: number;
  readonly alignToDirection: boolean;
  readonly donutRadius: number;
}

export interface FxSubEmitterSpec {
  readonly targetIndex: number;
  readonly targetNode: string;
  /** Unity SubEmittersModule type; 0 = Birth (the only native CJX type). */
  readonly type: number;
  /** Unity inherited-property bitmask; 0 = no inherited properties. */
  readonly properties: number;
  readonly probability: number;
}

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
  readonly lifeKeysMax: readonly AnimKey[] | null;
  readonly lifeKeysMin: readonly AnimKey[] | null;
  readonly size: readonly [number, number];
  /** Native MainModule Start Size Y when `size3D` is enabled (else equal to size). */
  readonly sizeY: readonly [number, number];
  readonly startSizeZ: readonly [number, number];
  readonly size3D: boolean;
  readonly speed: readonly [number, number];
  /** Native curve-mode startSpeed (particles/s) at normalized system age. */
  readonly speedKeysMax: readonly AnimKey[] | null;
  readonly speedKeysMin: readonly AnimKey[] | null;
  readonly rateMin: number;
  readonly rateMax: number;
  /** Native curve-mode emission rate: [normalized system time, particles/s]. */
  readonly rateKeys: readonly AnimKey[] | null;
  readonly rateKeysMin: readonly AnimKey[] | null;
  readonly rateMode: number;
  readonly emissionEnabled: boolean;
  readonly startDelay: readonly [number, number];
  readonly gravity: number;
  /** Native RotationModule angular rates in radians/second. */
  readonly rotationVelocity: readonly [number, number];
  readonly rotationEnabled: boolean;
  readonly rotationSeparateAxes: boolean;
  readonly rotationKeys: readonly AnimKey[] | null;
  readonly rotationKeysMin: readonly AnimKey[] | null;
  readonly rotationX: readonly [number, number];
  readonly rotationY: readonly [number, number];
  readonly rotationZ: readonly [number, number];
  readonly forceX: readonly [number, number];
  readonly forceY: readonly [number, number];
  readonly forceZ: readonly [number, number];
  readonly forceEnabled: boolean;
  readonly forceWorldSpace: boolean;
  readonly velocityEnabled: boolean;
  readonly velocityWorldSpace: boolean;
  readonly velocitySeparateAxes: boolean;
  readonly velocityX: readonly [number, number];
  readonly velocityY: readonly [number, number];
  readonly velocityZ: readonly [number, number];
  readonly velocitySpeedModifier: readonly [number, number];
  readonly velocitySpeedModifierKeys: readonly AnimKey[] | null;
  readonly velocityRadial: readonly [number, number];
  readonly velocityOrbitalX: readonly [number, number];
  readonly velocityOrbitalY: readonly [number, number];
  readonly velocityOrbitalZ: readonly [number, number];
  readonly bursts: readonly (readonly [number, number, number])[];
  readonly burstDetails: readonly FxBurstSpec[];
  readonly anchor: readonly [number, number];
  readonly renderScale: number;
  readonly simulationSpeed: number;
  readonly hierarchyScale: readonly [number, number, number];
  readonly shapeRenderScale: readonly [number, number, number];
  readonly speedRenderScale: readonly [number, number, number];
  readonly spawnRadius: readonly [number, number];
  readonly shapeAngle: number;
  readonly shape: FxShapeSpec;
  /** Serialized ShapeModule transform and NoiseModule turbulence strength. */
  readonly shapePosition: readonly [number, number, number] | null;
  readonly shapeRotation: readonly [number, number, number] | null;
  readonly shapeScale: readonly [number, number, number] | null;
  /**
   * World rotation of the emitter transform relative to the 2048x1152 stage
   * (prefab hierarchy quaternion [x,y,z,w]). Non-identity rotations such as
   * CJ_fire/juyuan_hy02's -90° X rotation change where the ShapeModule and
   * start velocity project on screen.
   */
  readonly emitterRotation: readonly [number, number, number, number] | null;
  readonly noiseStrengthMin: number;
  readonly noiseStrengthMax: number;
  readonly noiseFrequency: number;
  readonly noise: FxNoiseSpec;
  readonly clampVelocity: FxClampVelocitySpec;
  readonly startRotation: readonly [number, number];
  readonly randomizeRotationDirection: number;
  readonly atlas: FxAtlas | null;
  readonly uvEnabled: boolean;
  readonly renderMode: number;
  /** Native stretched-billboard renderer parameters (renderMode 1). */
  readonly lengthScale: number;
  readonly velocityScale: number;
  readonly maxParticleSize: number;
  readonly minParticleSize: number;
  /** Unity ParticleSystemShapeType serialized on the prefab. */
  readonly shapeType: number;
  readonly sizeSeparateAxes: boolean;
  readonly sizeYKeysMax: readonly AnimKey[] | null;
  readonly sizeYKeysMin: readonly AnimKey[] | null;
  readonly sizeZKeysMax: readonly AnimKey[] | null;
  readonly sizeZKeysMin: readonly AnimKey[] | null;
  readonly colorOverLifetimeEnabled: boolean;
  readonly startColorMode: number;
  /** Recovered ParticleSystemRenderer.sortingOrder; drives paint ordering. */
  readonly sortingOrder: number;
  readonly seed: number;
  /** Vertical screen direction: -1 upward, +1 downward, 0 stationary. */
  readonly motion: number;
  readonly subEmitters: readonly FxSubEmitterSpec[];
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
  /** Recovered serialized Canvas order for ExImage layers; 60 = AVG root Canvas. */
  readonly layerOrder: number | null;
  /** Recovered ParticleSystemRenderer.sortingOrder for each native emitter. */
  readonly particleOrders: readonly number[];
  /** Recovered MeshRenderer order(s) when serialized; empty when not decoded. */
  readonly meshOrders: readonly number[];
  /** Additional native textures needed by a custom material shader. */
  readonly extraFiles?: readonly string[];
}

interface RawEmitter {
  node: string; texture: string; anchor: [number, number];
  renderScale: number; sortOrder: number; renderMode: number;
  lengthScale?: number; velocityScale?: number;
  maxParticleSize?: number; minParticleSize?: number;
  maxParticles: number; lengthSeconds: number; looping: boolean; prewarm: boolean;
  lifetime: [number, number]; startSize: [number, number]; startSpeed: [number, number];
  startSizeY?: [number, number] | null; startSizeZ?: [number, number] | null; size3D?: boolean;
  emitterRotation?: [number, number, number, number] | null;
  emissionRate: number; emissionRateMin?: number; emissionRateMax?: number;
  rateKeys?: AnimKey[] | null;
  speedKeysMax?: AnimKey[] | null; speedKeysMin?: AnimKey[] | null;
  startColorMin: number[]; startColorMax: number[];
  colorKeys?: [number, number, number, number][] | null;
  startRotation: [number, number]; rotationVelocity?: [number, number];
  gravity?: number;
  forceX: [number, number]; forceY: [number, number];
  bursts: [number, number, number][];
  burstDetails?: {
    time: number; countMin: number; countMax: number;
    countKeysMax?: AnimKey[] | null;
    cycleCount: number; repeatInterval: number; probability: number;
  }[];
  shape: { type: number; angle: number; radius: number } | null;
  subEmitters?: {
    targetIndex: number;
    targetNode: string;
    type: number;
    properties: number;
    probability: number;
  }[];
  shapeType?: number; shapeAngle?: number;
  shapeEnabled?: boolean; shapeRadius?: number; shapeLength?: number;
  shapeRadiusThickness?: number; shapeArc?: number; shapePlacementMode?: number;
  shapeRandomDirectionAmount?: number; shapeSphericalDirectionAmount?: number;
  shapeRandomPositionAmount?: number; shapeAlignToDirection?: boolean;
  shapeDonutRadius?: number;
  shapePosition?: [number, number, number] | null;
  shapeRotation?: [number, number, number] | null;
  shapeScale?: [number, number, number] | null;
  noiseStrengthMin?: number; noiseStrengthMax?: number; noiseFrequency?: number;
  noiseStrengthYMin?: number; noiseStrengthYMax?: number;
  noiseStrengthZMin?: number; noiseStrengthZMax?: number;
  noiseSeparateAxes?: boolean; noiseDamping?: boolean; noiseOctaves?: number;
  noiseOctaveMultiplier?: number; noiseOctaveScale?: number;
  noiseQuality?: number; noiseRemapEnabled?: boolean;
  noiseScrollSpeed?: [number, number]; noisePositionAmount?: [number, number];
  noiseRotationAmount?: [number, number]; noiseSizeAmount?: [number, number];
  noiseEnabled?: boolean;
  clampVelocityEnabled?: boolean; clampMagnitudeMin?: number; clampMagnitudeMax?: number;
  clampDragMin?: number; clampDragMax?: number; clampDampen?: number;
  clampSeparateAxis?: boolean; clampInWorldSpace?: boolean;
  clampMultiplyDragByParticleSize?: boolean; clampMultiplyDragByParticleVelocity?: boolean;
  forceZ?: [number, number]; forceEnabled?: boolean; forceWorldSpace?: boolean;
  velocityEnabled?: boolean; velocityWorldSpace?: boolean; velocitySeparateAxes?: boolean;
  velocityX?: [number, number]; velocityY?: [number, number]; velocityZ?: [number, number];
  velocitySpeedModifier?: [number, number]; velocitySpeedModifierKeys?: AnimKey[] | null;
  velocityRadial?: [number, number]; velocityOrbitalX?: [number, number];
  velocityOrbitalY?: [number, number]; velocityOrbitalZ?: [number, number];
  startDelay?: [number, number]; rateKeysMin?: AnimKey[] | null; rateMode?: number;
  emissionEnabled?: boolean; lifeKeysMax?: AnimKey[] | null; lifeKeysMin?: AnimKey[] | null;
  rotationEnabled?: boolean; rotationSeparateAxes?: boolean;
  rotationX?: [number, number]; rotationY?: [number, number]; rotationZ?: [number, number];
  rotationKeys?: AnimKey[] | null; rotationKeysMin?: AnimKey[] | null;
  sizeSeparateAxes?: boolean; sizeYKeysMax?: AnimKey[] | null; sizeYKeysMin?: AnimKey[] | null;
  sizeZKeysMax?: AnimKey[] | null; sizeZKeysMin?: AnimKey[] | null;
  colorOverLifetimeEnabled?: boolean; startColorMode?: number;
  randomizeRotationDirection?: number; initialEnabled?: boolean;
  simulationSpeed?: number;
  hierarchyScale?: [number, number, number]; speedRenderScale?: [number, number, number];
  shapeRenderScale?: [number, number, number]; uvEnabled?: boolean; blend?: number;
  alphaKeys: [number, number][] | null;
  sizeMax: AnimKey[] | null; sizeMin: AnimKey[] | null;
  atlas: RawAtlas | null;
}
interface RawAtlas {
  tilesX: number;
  tilesY: number;
  cycles: number;
  animationType?: number;
  timeMode?: number;
  randomRow: boolean;
  rowIndex: number;
  frameOverTime?: number;
  frameKeys?: AnimKey[] | null;
  frameKeysMin?: AnimKey[] | null;
  startFrame?: number;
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
const orderFile = ORDERS_JSON as unknown as {
  readonly rootCanvasOrder: number;
  readonly codes: Readonly<Record<string, {
    readonly layerOrder: number | null;
    readonly particleOrders: readonly number[];
    readonly meshOrders: readonly number[];
  }>>;
};
function recoveredOrders(code: string) {
  const entry = orderFile.codes[code];
  return {
    layerOrder: entry?.layerOrder ?? null,
    particleOrders: entry?.particleOrders ?? [],
    meshOrders: entry?.meshOrders ?? [],
  };
}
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
    || code === 'CJ_piaodai' || code === 'CJ_snow') return 1;
  return -1;
}
function blendFor(file: string): number {
  // Recovered material shaders: Legacy/Mobile additive families use additive
  // compositing. CJ_zidan's Particles/Alpha Blended material is source-over.
  return ['qms_lz.png', 'juyuan_huo01.png', 'juyuan_huo02.png', 'ddl_an_g.png',
    'cj_piaodai.png', 'avg_hudie.png', 'penqi_xx.png', 'dhsd_lz.png',
    'wsj_dlz.png', 'sgd_bzgq.png', 'hz_zz.png'].includes(file) ? 1 : 0;
}

/**
 * Recovered native material AVG_hui / shader `Particles/BlendDissolve`
 * (assetparticlesother.ab, D3D11 SM4.0 bytecode). The main 3x4 atlas uses
 * kxz_yan and the same cell-local UV samples the `_DissolveTex`
 * dapai_kpsctx_rj; `_Value=0.28`/`_DissolveWidth=0.337` are static (the
 * prefab MaterialTweenPlay tween is a 0-duration start=end no-op).
 */
export interface AvgHuiDissolveConfig {
  readonly mainTexture: string;
  readonly dissolveTexture: string;
  readonly value: number;
  readonly width: number;
  readonly tint: readonly [number, number, number];
  readonly dissolveColor: readonly [number, number, number, number];
}

export const AVG_HUI_BLEND_DISSOLVE: AvgHuiDissolveConfig = Object.freeze({
  mainTexture: 'kxz_yan.png',
  dissolveTexture: 'dapai_kpsctx_rj.png',
  value: 0.28,
  width: 0.337,
  tint: [0.5220588, 0.5220588, 0.5220588] as const,
  dissolveColor: [1.0, 0.2689655, 0.0, 1.0] as const,
});

/**
 * One fragment of AVG_hui's Particles/BlendDissolve shader in 0..1 RGBA.
 * Native math:
 *   v = dissolve.r * dissolve.a; discard if v < _Value - 0.01
 *   t = saturate((v - _Value + 0.1) / _DissolveWidth); s = smoothstep(0,1,t)
 *   out.rgb = main.rgb * _TintColor * (s + 2*_DissolveColor.rgb*(1-s))
 *   out.a   = main.a * (s + 2*_DissolveColor.a*(1-s))
 * The source-over blend uses out.a as SrcAlpha (fixed-point blend clamps the
 * factor to 1), so the returned alpha is clamped.
 */
export function avgHuiBlendDissolvePixel(
  main: readonly [number, number, number, number],
  dissolve: readonly [number, number, number, number],
  config: AvgHuiDissolveConfig = AVG_HUI_BLEND_DISSOLVE,
): readonly [number, number, number, number] {
  const v = dissolve[0] * dissolve[3];
  if (v < config.value - 0.01) return [0, 0, 0, 0];
  const t = Math.max(0, Math.min(1, (v - config.value + 0.1) / config.width));
  const s = t * t * (3 - 2 * t);
  const edge = 1 - s;
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  const factorR = s + 2 * config.dissolveColor[0] * edge;
  const factorG = s + 2 * config.dissolveColor[1] * edge;
  const factorB = s + 2 * config.dissolveColor[2] * edge;
  const factorA = s + 2 * config.dissolveColor[3] * edge;
  return [
    clamp(main[0] * config.tint[0] * factorR),
    clamp(main[1] * config.tint[1] * factorG),
    clamp(main[2] * config.tint[2] * factorB),
    clamp(main[3] * factorA),
  ];
}

/** Native Medal_item HZ_zz animation/material constants (round 97). */
export interface HzZzMaskMoveConfig {
  readonly moveTexture: string;
  readonly maskTexture: string;
  readonly durationSeconds: number;
  readonly colorRgb: readonly [number, number, number];
  readonly colorAlphaKeys: readonly (readonly [number, number])[];
  readonly uvXOffsetKeys: readonly (readonly [number, number])[];
}

export const HZ_ZZ_MASK_MOVE: HzZzMaskMoveConfig = Object.freeze({
  moveTexture: 'move.png',
  maskTexture: 'hz_zz.png',
  durationSeconds: 2.5,
  colorRgb: [0.5019608, 0.5019608, 0.5019608] as const,
  colorAlphaKeys: [
    [0, 0], [0.5, 0], [1.05, 0.4401513], [1.70, 0.5], [2.1666667, 0.1], [2.5, 0],
  ] as const,
  uvXOffsetKeys: [
    [0, -0.35], [0.5, -0.35], [1.05, -0.0490741], [2.5, 0.45],
  ] as const,
});

/**
 * Zero-tangent cubic Hermite key sampling (Unity AnimationCurve keys all have
 * zero in/out slopes in HZ_zz_dh, so each segment is a smoothstep between the
 * two key values).
 */
export function sampleZeroTangentKeys(
  keys: readonly (readonly [number, number])[],
  seconds: number,
): number {
  if (keys.length === 0) return 0;
  if (seconds <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (seconds >= last[0]) return last[1];
  for (let i = 1; i < keys.length; i += 1) {
    const [x0, y0] = keys[i - 1];
    const [x1, y1] = keys[i];
    if (seconds <= x1) {
      const u = Math.max(0, Math.min(1, (seconds - x0) / Math.max(1e-9, x1 - x0)));
      const s = u * u * (3 - 2 * u);
      return y0 + (y1 - y0) * s;
    }
  }
  return last[1];
}

/** HZ_zz_dh Animator/material state at effect elapsed seconds. */
export function hzZzMaskMoveAt(seconds: number): {
  readonly uvXOffset: number;
  readonly colorAlpha: number;
  readonly colorRgb: readonly [number, number, number];
  readonly durationSeconds: number;
} {
  const t = Math.max(0, seconds);
  return {
    uvXOffset: sampleZeroTangentKeys(HZ_ZZ_MASK_MOVE.uvXOffsetKeys, t),
    colorAlpha: sampleZeroTangentKeys(HZ_ZZ_MASK_MOVE.colorAlphaKeys, t),
    colorRgb: HZ_ZZ_MASK_MOVE.colorRgb,
    durationSeconds: HZ_ZZ_MASK_MOVE.durationSeconds,
  };
}

const arranged = (
  v: readonly number[] | undefined,
  fallback: readonly number[],
): readonly number[] => (
  Array.isArray(v) && v.length >= 3 ? v : fallback
);

function particleSpecs(code: string, rawList: readonly RawEmitter[]): FxParticleSpec[] {
  const nativeOrders = recoveredOrders(code).particleOrders;
  return rawList.flatMap((raw, index) => {
    const file = raw.texture ?? '';
    const size = dim(file);
    if (!size) return [];
    const radius = raw.shape?.radius ?? 0;
    const renderScale = raw.renderScale || 1;
    const renderScaleTriple: Vec3Tuple = [renderScale, renderScale, renderScale];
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
    const shape = raw.shape ?? { type: 0, angle: 0, radius: 0 };
    const shapePos = raw.shapePosition ?? null;
    const shapeRot = raw.shapeRotation ?? null;
    const shapeScale = raw.shapeScale ?? null;
    const burstDetails: FxBurstSpec[] = Array.isArray(raw.burstDetails)
      ? raw.burstDetails.map((b) => ({
        time: b.time,
        countMin: b.countMin,
        countMax: b.countMax,
        countKeysMax: b.countKeysMax ?? null,
        cycleCount: b.cycleCount ?? 1,
        repeatInterval: b.repeatInterval ?? 0,
        probability: b.probability ?? 1,
      }))
      : (raw.bursts ?? []).map(([time, count, probability]) => ({
        time,
        countMin: count,
        countMax: count,
        countKeysMax: null,
        cycleCount: 1,
        repeatInterval: 0,
        probability,
      }));
    return [{
      node: raw.node,
      texture: file.replace(/\.png$/, ''),
      file,
      width: size[0],
      height: size[1],
      blend: typeof raw.blend === 'number' ? raw.blend : blendFor(file),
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
      lifeKeysMax: raw.lifeKeysMax ?? null,
      lifeKeysMin: raw.lifeKeysMin ?? null,
      size: raw.startSize,
      sizeY: raw.startSizeY ?? raw.startSize,
      startSizeZ: raw.startSizeZ ?? raw.startSize,
      size3D: raw.size3D === true,
      speed: raw.startSpeed,
      speedKeysMax: raw.speedKeysMax ?? null,
      speedKeysMin: raw.speedKeysMin ?? null,
      rateMin: raw.emissionRateMin ?? raw.emissionRate,
      rateMax: raw.emissionRateMax ?? raw.emissionRate,
      rateKeys: raw.rateKeys ?? null,
      rateKeysMin: raw.rateKeysMin ?? null,
      rateMode: raw.rateMode ?? (raw.rateKeys ? 1 : 0),
      emissionEnabled: raw.emissionEnabled !== false,
      startDelay: raw.startDelay ?? [0, 0],
      gravity: raw.gravity ?? 0,
      rotationVelocity: [rotationVelocity[0], rotationVelocity[1]],
      rotationEnabled: raw.rotationEnabled !== false && (raw.rotationVelocity !== undefined),
      rotationSeparateAxes: raw.rotationSeparateAxes === true,
      rotationKeys: raw.rotationKeys ?? null,
      rotationKeysMin: raw.rotationKeysMin ?? null,
      rotationX: raw.rotationX ?? [0, 0],
      rotationY: raw.rotationY ?? [0, 0],
      rotationZ: raw.rotationZ ?? [0, 0],
      forceX: raw.forceX ?? [0, 0],
      forceY: raw.forceY ?? [0, 0],
      forceZ: raw.forceZ ?? [0, 0],
      forceEnabled: raw.forceEnabled !== false && ((raw.forceX ?? [0, 0]).some((v) => v !== 0)
        || (raw.forceY ?? [0, 0]).some((v) => v !== 0)
        || (raw.forceZ ?? [0, 0]).some((v) => v !== 0)),
      forceWorldSpace: raw.forceWorldSpace === true,
      velocityEnabled: raw.velocityEnabled === true,
      velocityWorldSpace: raw.velocityWorldSpace === true,
      velocitySeparateAxes: raw.velocitySeparateAxes === true,
      velocityX: raw.velocityX ?? [0, 0],
      velocityY: raw.velocityY ?? [0, 0],
      velocityZ: raw.velocityZ ?? [0, 0],
      velocitySpeedModifier: raw.velocitySpeedModifier ?? [1, 1],
      velocitySpeedModifierKeys: raw.velocitySpeedModifierKeys ?? null,
      velocityRadial: raw.velocityRadial ?? [0, 0],
      velocityOrbitalX: raw.velocityOrbitalX ?? [0, 0],
      velocityOrbitalY: raw.velocityOrbitalY ?? [0, 0],
      velocityOrbitalZ: raw.velocityOrbitalZ ?? [0, 0],
      bursts: raw.bursts ?? [],
      burstDetails,
      anchor: raw.anchor,
      renderScale,
      simulationSpeed: raw.simulationSpeed ?? 1,
      hierarchyScale: arranged(raw.hierarchyScale, renderScaleTriple) as Vec3Tuple,
      shapeRenderScale: arranged(raw.shapeRenderScale, renderScaleTriple) as Vec3Tuple,
      speedRenderScale: arranged(raw.speedRenderScale, renderScaleTriple) as Vec3Tuple,
      spawnRadius: [(radius * renderScale) / STAGE[0], (radius * renderScale) / STAGE[1]],
      shapeAngle: angle,
      shape: {
        enabled: raw.shapeEnabled !== false,
        type: raw.shapeType ?? shape.type,
        angle: raw.shapeAngle ?? shape.angle,
        radius: raw.shapeRadius ?? shape.radius,
        length: raw.shapeLength ?? 5,
        radiusThickness: raw.shapeRadiusThickness ?? 1,
        arc: raw.shapeArc ?? 360,
        position: shapePos ?? [0, 0, 0],
        rotation: shapeRot ?? [0, 0, 0],
        scale: shapeScale ?? [1, 1, 1],
        placementMode: raw.shapePlacementMode ?? 0,
        randomDirectionAmount: raw.shapeRandomDirectionAmount ?? 0,
        sphericalDirectionAmount: raw.shapeSphericalDirectionAmount ?? 0,
        randomPositionAmount: raw.shapeRandomPositionAmount ?? 0,
        alignToDirection: raw.shapeAlignToDirection === true,
        donutRadius: raw.shapeDonutRadius ?? 0,
      },
      shapePosition: shapePos,
      shapeRotation: shapeRot,
      shapeScale,
      emitterRotation: raw.emitterRotation ?? null,
      noiseStrengthMin: raw.noiseStrengthMin ?? 0,
      noiseStrengthMax: raw.noiseStrengthMax ?? 0,
      noiseFrequency: raw.noiseFrequency ?? 1,
      noise: {
        enabled: raw.noiseEnabled === true || Math.abs(raw.noiseStrengthMax ?? 0) > 0
          || Math.abs(raw.noiseStrengthMin ?? 0) > 0,
        strengthMin: raw.noiseStrengthMin ?? 0,
        strengthMax: raw.noiseStrengthMax ?? 0,
        strengthYMin: raw.noiseStrengthYMin ?? (raw.noiseStrengthMin ?? 0),
        strengthYMax: raw.noiseStrengthYMax ?? (raw.noiseStrengthMax ?? 0),
        strengthZMin: raw.noiseStrengthZMin ?? (raw.noiseStrengthMin ?? 0),
        strengthZMax: raw.noiseStrengthZMax ?? (raw.noiseStrengthMax ?? 0),
        separateAxes: raw.noiseSeparateAxes === true,
        frequency: raw.noiseFrequency ?? 0.5,
        damping: raw.noiseDamping !== false,
        octaves: raw.noiseOctaves ?? 1,
        octaveMultiplier: raw.noiseOctaveMultiplier ?? 0.5,
        octaveScale: raw.noiseOctaveScale ?? 2,
        quality: raw.noiseQuality ?? 0,
        remapEnabled: raw.noiseRemapEnabled === true,
        scrollSpeed: raw.noiseScrollSpeed ?? [0, 0],
        positionAmount: raw.noisePositionAmount ?? [1, 1],
        rotationAmount: raw.noiseRotationAmount ?? [0, 0],
        sizeAmount: raw.noiseSizeAmount ?? [0, 0],
      },
      clampVelocity: {
        enabled: raw.clampVelocityEnabled === true,
        magnitudeMin: raw.clampMagnitudeMin ?? 0,
        magnitudeMax: raw.clampMagnitudeMax ?? 0,
        dragMin: raw.clampDragMin ?? 0,
        dragMax: raw.clampDragMax ?? 0,
        dampen: raw.clampDampen ?? 0,
        separateAxis: raw.clampSeparateAxis === true,
        inWorldSpace: raw.clampInWorldSpace === true,
        multiplyDragByParticleSize: raw.clampMultiplyDragByParticleSize === true,
        multiplyDragByParticleVelocity: raw.clampMultiplyDragByParticleVelocity === true,
      },
      startRotation: raw.startRotation,
      randomizeRotationDirection: raw.randomizeRotationDirection ?? 0,
      atlas: raw.atlas ? {
        tilesX: raw.atlas.tilesX,
        tilesY: raw.atlas.tilesY,
        cycles: raw.atlas.cycles,
        animationType: raw.atlas.animationType ?? 0,
        timeMode: raw.atlas.timeMode ?? 0,
        randomRow: raw.atlas.randomRow,
        rowIndex: raw.atlas.rowIndex,
        frameOverTime: raw.atlas.frameOverTime ?? 1,
        frameKeys: raw.atlas.frameKeys ?? null,
        frameKeysMin: raw.atlas.frameKeysMin ?? null,
        startFrame: raw.atlas.startFrame ?? 0,
        flipU: raw.atlas.flipU ?? 0,
        flipV: raw.atlas.flipV ?? 0,
      } : null,
      uvEnabled: raw.uvEnabled !== false && raw.atlas !== null,
      renderMode: raw.renderMode,
      lengthScale: raw.lengthScale ?? 2,
      velocityScale: raw.velocityScale ?? 0,
      maxParticleSize: raw.maxParticleSize ?? 0.5,
      minParticleSize: raw.minParticleSize ?? 0,
      shapeType: raw.shapeType ?? shape.type,
      sizeSeparateAxes: raw.sizeSeparateAxes === true,
      sizeYKeysMax: raw.sizeYKeysMax ?? null,
      sizeYKeysMin: raw.sizeYKeysMin ?? null,
      sizeZKeysMax: raw.sizeZKeysMax ?? null,
      sizeZKeysMin: raw.sizeZKeysMin ?? null,
      colorOverLifetimeEnabled: raw.colorOverLifetimeEnabled !== false && raw.alphaKeys !== null,
      startColorMode: raw.startColorMode ?? 0,
      sortingOrder: nativeOrders[index] ?? 0,
      seed: 1103 + index * 97 + code.length * 13,
      motion: motionFor(code, raw.node),
      subEmitters: raw.subEmitters ?? [],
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
  readonly particles?: readonly RawEmitter[];
}

/**
 * 202412_Jet_a (-74-a-8.txt): three native ExImage children share the
 * 512x512 `202412_jet_a` sprite inside a preserve-aspect square. Each child
 * stretches horizontally (anchorMin.x 0, anchorMax.x 1, sizeDelta.x
 * -898.0857 on the 2048 stage => 1149.9143 square) and is rotated +29.718 deg.
 * Their anchored positions are relative to the centered stage. The extracted
 * Animator clips carry no float/pptr curves, so the layers render at their
 * serialized transforms.
 */
const NATIVE_JET_FX: Readonly<Record<string, {
  readonly file: string;
  readonly boxSize: number;
  readonly rotationZ: number;
  readonly layers: readonly { readonly node: string; readonly x: number; readonly y: number }[];
}>> = Object.freeze({
  '202412_Jet_a': Object.freeze({
    file: '202412_jet_a.png',
    boxSize: 2048 - 898.085693359375,
    // Native Unity euler-Z is +29.718 deg (CCW in Y-up); CSS rotateZ is Y-down.
    rotationZ: -29.718,
    layers: Object.freeze([
      Object.freeze({ node: '202412_Jet_a_anim_1', x: -1773, y: -855 }),
      Object.freeze({ node: '202412_Jet_a_anim_2', x: -2254, y: -779 }),
      Object.freeze({ node: '202412_Jet_a_anim_3', x: -2142, y: -1294 }),
    ]),
  }),
});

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
 * Medal_item children recovered from resources.assets prefab hierarchy:
 *   HZ_zz (localPosition 141.1,-140.4 under the centered root, scale75)
 *     ├─ HZ_zz_dh → HZ_zz [ParticleSystem]
 *     └─ HZ_zz_xx (localPosition -1.67,0.93, parent scale75) [ParticleSystem]
 * Anchors are the node world positions normalized onto the 2048x1152 stage
 * (x from left, y from top). Both systems use the hierarchy scale (75).
 *
 * HZ_zz: looping 5 s, emission 100/s capped to one particle, 5 s lifetime,
 * start size 5.12, stationary, warm start color (#E2D397, max alpha .5725).
 * Native material combines `move` with `_MaskTex` `HZ_zz`; the extracted mask
 * artwork `hz_zz.png` is drawn until renderer support exists for that custom
 * masked/UV-scrolling shader.
 *
 * HZ_zz_xx: non-looping, native startDelay 2.5 s, burst 30 at t=0 capped to
 * one particle, lifetime .8 s, start size 4, additive `penqi_xx` material.
 * Size curve [0,.461282,20.7077,20.7077], [.0549,1,1.3932,1.3932],
 * [.4081,.835733,0,0], [1,1,0,0]; alpha 1 through lifetime .4 then ->0 at 1.
 * The startDelay is folded into the burst timestamp (2.5 s); emission stays
 * active through 3.3 s so the single burst particle can live its full .8 s.
 */
const MEDAL_ITEM_PARTICLES: readonly RawEmitter[] = Object.freeze([
  {
    node: 'HZ_zz',
    texture: 'hz_zz.png',
    anchor: [(1024 + 141.1000061) / 2048, 1 - (576 - 140.3999939) / 1152],
    renderScale: 75,
    sortOrder: 63,
    renderMode: 0,
    maxParticles: 1,
    lengthSeconds: 5,
    looping: true,
    prewarm: false,
    lifetime: [5, 5],
    startSize: [5.119999885559082, 5.119999885559082],
    startSpeed: [0, 0],
    emissionRate: 100,
    emissionRateMin: 100,
    emissionRateMax: 100,
    startColorMin: [1, 1, 1, 1],
    startColorMax: [0.886274576, 0.82745105, 0.592156887, 0.572549045],
    startRotation: [0, 0],
    rotationVelocity: [0, 0],
    gravity: 0,
    forceX: [0, 0],
    forceY: [0, 0],
    bursts: [],
    shape: null,
    alphaKeys: null,
    sizeMax: null,
    sizeMin: null,
    atlas: null,
  },
  {
    node: 'HZ_zz_xx',
    texture: 'penqi_xx.png',
    anchor: [
      (1024 + 141.1000061 - 1.6699999570846558 * 75) / 2048,
      1 - (576 - 140.3999939 + 0.9300000071525574 * 75) / 1152,
    ],
    renderScale: 75,
    sortOrder: 64,
    renderMode: 0,
    maxParticles: 1,
    lengthSeconds: 3.3,
    looping: false,
    prewarm: false,
    lifetime: [0.800000011920929, 0.800000011920929],
    startSize: [4, 4],
    startSpeed: [0, 0],
    emissionRate: 0,
    emissionRateMin: 0,
    emissionRateMax: 0,
    startColorMin: [1, 1, 1, 1],
    startColorMax: [1, 0.927358508, 0.636792421, 1],
    startRotation: [0, 0],
    rotationVelocity: [0, 0],
    gravity: 0,
    forceX: [0, 0],
    forceY: [0, 0],
    bursts: [[2.5, 30, 1]],
    shape: null,
    alphaKeys: [[0, 1], [0.4, 1], [1, 0]],
    sizeMax: [
      [0, 0.461282, 20.7077, 20.7077],
      [0.0549, 1, 1.3932, 1.3932],
      [0.4081, 0.835733, 0, 0],
      [1, 1, 0, 0],
    ],
    sizeMin: null,
    atlas: null,
  },
]);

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
    particles: MEDAL_ITEM_PARTICLES,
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
        ...recoveredOrders(code),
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
      ...(code === 'AVG_hui'
        ? { extraFiles: [AVG_HUI_BLEND_DISSOLVE.dissolveTexture] }
        : {}),
      ...recoveredOrders(code),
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
      ...recoveredOrders(code),
    };
  });
  Object.entries(NATIVE_JET_FX).forEach(([code, jet]) => {
    const size = dim(jet.file);
    if (!size) return;
    out[code] = {
      code,
      layers: jet.layers.map((layer, index) => ({
        node: layer.node,
        file: jet.file,
        solid: false,
        rgb: [1, 1, 1],
        width: size[0],
        height: size[1],
        boxW: jet.boxSize,
        boxH: jet.boxSize,
        z: index,
        x: layer.x,
        y: layer.y,
        sx: 1,
        sy: 1,
        sizeX: size[0],
        sizeY: size[1],
        clip: null,
        durationSeconds: null,
        loop: false,
        color: [1, 1, 1, 1],
        rotationZ: jet.rotationZ,
      } satisfies FxLayerSpec)),
      particles: [],
      meshes: [],
      windowSeconds: null,
      canvasOrder: 0,
      ...recoveredOrders(code),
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
      particles: item.particles ? particleSpecs(code, item.particles) : [],
      meshes: item.meshes,
      windowSeconds: null,
      canvasOrder: 0,
      ...(code === 'Medal_item' ? { extraFiles: [HZ_ZZ_MASK_MOVE.moveTexture] } : {}),
      ...recoveredOrders(code),
    };
  });
  return out;
}

export const NATIVE_FX = Object.freeze(buildNativeFx());
export function nativeFxDescriptor(code: string): NativeFxDescriptor | undefined {
  return NATIVE_FX[code];
}
/**
 * Native tier placement from recovered renderer orders: portraits use Canvas50.
 * Layers/particles/meshes at order >=50 draw above portraits (and still below
 * the dialogue/UI tier in this reader); orders below 50 sit between background
 * Canvas40 and portraits. A layer without its own Canvas inherits root order60.
 */
export function nativeFxAbovePortraits(code: string): boolean {
  const descriptor = NATIVE_FX[code];
  if (!descriptor) return false;
  if (descriptor.layers.length > 0
    && (descriptor.layerOrder ?? orderFile.rootCanvasOrder) >= 50) {
    return true;
  }
  return descriptor.particleOrders.some((order) => order >= 50)
    || descriptor.meshOrders.some((order) => order >= 50);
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

/**
 * Native TextureSheetAnimation frame coordinates (column, row). WholeSheet
 * advances left-to-right then top-to-bottom across every tile using the
 * serialized frameOverTime curve × cycles; SingleRow keeps a per-particle row
 * (random when randomRow is set) and only advances columns.
 */
export function atlasFrame(
  atlas: FxAtlas,
  lifeFraction: number,
  particleRow = atlas.rowIndex,
): { readonly column: number; readonly row: number } {
  const curve = atlas.frameKeys ?? undefined;
  const progress = sampleUiCurve(curve, lifeFraction, atlas.frameOverTime) ?? 1;
  const cols = Math.max(1, atlas.tilesX);
  const rows = Math.max(1, atlas.tilesY);
  const start = Math.max(0, Math.min(cols * rows - 1, Math.floor(atlas.startFrame)));
  if (atlas.animationType === 1) {
    const steps = Math.max(1, atlas.cycles) * cols;
    const column = Math.floor(progress * steps) % cols;
    return {
      column: Math.min(cols - 1, Math.max(0, column)),
      row: Math.max(0, Math.min(rows - 1, particleRow)),
    };
  }
  const total = cols * rows;
  const raw = Math.floor(progress * Math.max(1, atlas.cycles) * total);
  const wrapped = ((raw % total) + total) % total;
  const index = (wrapped + start) % total;
  return { column: index % cols, row: Math.floor(index / cols) };
}
export { FPS as NATIVE_FX_FPS };
export function createSeededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
