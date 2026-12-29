/**
 * Recovered BlazarBackscatter_SpecialAVG TweenPlay data (AVGShootPanelController
 * prefab, bundle avgpicprefabs_gunbl) and DOTween ease sampling.
 * Values are the serialized prefab rows (see assets\work\prefab-mbs.json).
 */
/* eslint-disable no-bitwise, no-underscore-dangle */

export type ShootPanelEase = 0 | 5 | 6 | 9 | 25;
export type ShootPanelTweenTarget = 'background' | 'picture' | 'whiteMask' | 'shootEffect';
export type ShootPanelTweenProperty = 'scale' | 'rotation' | 'alpha';

export interface ShootPanelTweenRow {
  readonly target: ShootPanelTweenTarget;
  readonly property: ShootPanelTweenProperty;
  readonly ease: ShootPanelEase;
  readonly duration: number;
  readonly delay: number;
  /** DOTween LoopType: 0 Restart, 1 Yoyo. */
  readonly loopType: 0 | 1;
  /** Total loop count; 1 = single play. */
  readonly loopTime: number;
  readonly from: number;
  readonly to: number;
}

/** Serialized TweenPlay rows grouped by TweenPlayGroup.groupOrder. */
export const SHOOT_PANEL_TWEEN_GROUPS: Readonly<Record<number, readonly ShootPanelTweenRow[]>> = {
  // Recoil shake: background scale 1.2<->1.25 and picture scale 1<->1.05
  // with 0.02 s rotation kicks (Ease Unset=OutQuad, InOutElastic).
  11: [
    {
      target: 'background', property: 'rotation', ease: 25, duration: 0.02, delay: 0.02, loopType: 0, loopTime: 1, from: 1, to: -2,
    },
    {
      target: 'background', property: 'scale', ease: 0, duration: 0.04, delay: 0, loopType: 0, loopTime: 1, from: 1.2, to: 1.25,
    },
    {
      target: 'background', property: 'rotation', ease: 25, duration: 0.02, delay: 0, loopType: 0, loopTime: 1, from: 0, to: 1,
    },
    {
      target: 'background', property: 'scale', ease: 0, duration: 0.04, delay: 0.04, loopType: 0, loopTime: 1, from: 1.25, to: 1.2,
    },
    {
      target: 'background', property: 'rotation', ease: 25, duration: 0.02, delay: 0.04, loopType: 0, loopTime: 1, from: -1, to: 1,
    },
    {
      target: 'picture', property: 'rotation', ease: 25, duration: 0.02, delay: 0, loopType: 0, loopTime: 1, from: 0, to: 1,
    },
    {
      target: 'picture', property: 'scale', ease: 0, duration: 0.04, delay: 0, loopType: 0, loopTime: 1, from: 1, to: 1.05,
    },
    {
      target: 'picture', property: 'rotation', ease: 25, duration: 0.02, delay: 0.02, loopType: 0, loopTime: 1, from: 1, to: -2,
    },
    {
      target: 'picture', property: 'scale', ease: 0, duration: 0.04, delay: 0.04, loopType: 0, loopTime: 1, from: 1.05, to: 1,
    },
    {
      target: 'picture', property: 'rotation', ease: 25, duration: 0.02, delay: 0.04, loopType: 0, loopTime: 1, from: -1, to: 1,
    },
  ],
  // Black mask fade to black: 0 -> 1 over 2.3 s, Yoyo x2.
  12: [
    {
      target: 'whiteMask', property: 'alpha', ease: 5, duration: 2.3, delay: 0, loopType: 1, loopTime: 2, from: 0, to: 1,
    },
  ],
  // Black mask fade from dark: 0.8 -> 0 over 1.0 s.
  13: [
    {
      target: 'whiteMask', property: 'alpha', ease: 6, duration: 1.0, delay: 0, loopType: 0, loopTime: 1, from: 0.8, to: 0,
    },
  ],
  // Longer black mask fade: 0 -> 1 over 4.0 s, Yoyo x2.
  14: [
    {
      target: 'whiteMask', property: 'alpha', ease: 5, duration: 4.0, delay: 0, loopType: 1, loopTime: 2, from: 0, to: 1,
    },
  ],
  // Img_ShootEffect auto tween when SetActive(true) ("203" gun shot).
  0: [
    {
      target: 'shootEffect', property: 'scale', ease: 0, duration: 0.6, delay: 0, loopType: 0, loopTime: 1, from: 1, to: 1.2,
    },
    {
      target: 'shootEffect', property: 'alpha', ease: 9, duration: 0.6, delay: 0, loopType: 0, loopTime: 1, from: 1, to: 0,
    },
  ],
};

export const SHOOT_PANEL_BASE_TRANSFORM = Object.freeze({
  backgroundScale: 1.2,
  pictureScale: 1,
});

const TWO_PI = Math.PI * 2;

function clamp01(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u;
}

/**
 * DOTween EaseManager.Evaluate formulas for the ease types serialized on the
 * ShootPanel prefab. Ease 0 is DOTween Ease.Unset, which DOTween resolves to
 * the same OutQuad branch as default (recovered in the BIN_SlowIn round).
 */
export function sampleShootPanelEase(ease: ShootPanelEase, u: number): number {
  if (ease === 0 || ease === 6) {
    const t = clamp01(u);
    return 1 - (1 - t) * (1 - t);
  }
  if (ease === 5) {
    const t = clamp01(u);
    return t * t;
  }
  if (ease === 9) {
    const t = clamp01(u);
    return 1 - (1 - t) * (1 - t) * (1 - t);
  }
  // Ease.InOutElastic (DG.Tweening 2: 25).
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const t = u;
  const p = 0.3 * 1.5;
  if (t < 0.5) {
    const k = t * 2;
    return -0.5 * (2 ** (10 * (k - 1))) * Math.sin(((k - 1 - p / 4) * TWO_PI) / p);
  }
  const k = t * 2;
  return (2 ** (-10 * (k - 1))) * Math.sin(((k - 1 - p / 4) * TWO_PI) / p) * 0.5 + 1;
}

/**
 * Sample one TweenPlay row at elapsed milliseconds since its group played.
 * Returns null before the row delay starts or after it completes.
 */
export function sampleShootPanelTweenRow(
  row: ShootPanelTweenRow,
  elapsedMs: number,
): number | null {
  const delayMs = row.delay * 1000;
  const durationMs = Math.max(1e-3, row.duration * 1000);
  const local = elapsedMs - delayMs;
  if (local < 0) return null;
  const loops = Math.max(1, row.loopTime);
  const totalMs = durationMs * loops;
  if (local >= totalMs - 1e-6) return row.loopType === 1 && loops % 2 === 0 ? row.from : row.to;
  const loopIndex = Math.floor(local / durationMs);
  const raw = (local - loopIndex * durationMs) / durationMs;
  const reverse = row.loopType === 1 && loopIndex % 2 === 1;
  const eased = sampleShootPanelEase(row.ease, raw);
  const value = reverse
    ? row.to + (row.from - row.to) * eased
    : row.from + (row.to - row.from) * eased;
  return value;
}

/** Whether a tween group has finished at elapsed ms (all rows). */
export function shootPanelGroupDurationMs(order: number): number {
  const rows = SHOOT_PANEL_TWEEN_GROUPS[order] ?? [];
  let max = 0;
  rows.forEach((row) => {
    const total = (row.delay + row.duration * Math.max(1, row.loopTime)) * 1000;
    if (total > max) max = total;
  });
  return max;
}

/* --------------------------------------------------------------------------
 * Native XDZY_TY2 shot FX descriptor
 *
 * Values below are the recovered Unity ParticleSystem settings emitted by
 * `.scratch/shootpanel-research/runtime-assets/work/build_fx.py` from
 * `xdzy_ty2_typetrees.json` / `xdzy_materials_raw.json` / `xdzy_textures.json`
 * (`fx/fx-descriptor.json` is the full source report). All 23 prefab children
 * are non-looping, playOnAwake systems in local space with scalingMode Shape;
 * native controllers destroy the spawned prefab after 3800 ms.
 *
 * Renderer geometry follows the native ParticleSystemRenderer settings:
 * Stretch aligns the quad's Y axis to view-space velocity and scales that axis
 * by lengthScale + velocityScale * speed (all 5 native Stretch emitters have
 * velocityScale/cameraVelocityScale = 0; `xulie_17_add` uses lengthScale -1,
 * mirroring V along the velocity axis). Mesh uses the flat 2.5x2.5 `plane_1`
 * quad (AABB +/-1.25 in XY, Local alignment); Billboard stays square.
 * `Particles/Priority Additive (Soft)` uses its exact `One OneMinusSrcColor`
 * blend state and `_InvFade`=1 soft-depth factor recovered from
 * `asset_shader.ab`; the depth-fade multiplier itself needs a scene depth
 * texture, so it cannot be applied exactly in the 2D web canvas. The plane
 * shader `LD/daoguang_rongjie` (shader pid 8795761292877886163 in
 * `asset_shader.ab`) is extractable with DXBC bytecode and its exact fragment
 * math is ported below (`sampleShootPanelFxPlaneFragment`), but its GrabPass
 * samples a scene texture that the 2D web stage does not expose, so the Vue
 * renderer keeps an explicit alpha-fade approximation. Material `_TintColor`
 * 0.5 is the legacy convention where the shader multiplies by 2 -> factor 1;
 * AE_Effect/Alpha_Blend gradients carry their own RGB/alpha, so no separate
 * tint multiply is applied here. Shader names use the parsed Unity shader
 * name (`Particles/Alpha Blended`), not the asset display name
 * (`Particle Alpha Blend`).
 * -------------------------------------------------------------------------- */

export type ShootPanelFxBlend = 'additive' | 'alpha';

export interface ShootPanelFxCurveKey {
  readonly t: number;
  readonly v: number;
}

export interface ShootPanelFxMinMax {
  readonly state: number;
  readonly mode?: string;
  readonly scalar?: number;
  readonly minScalar?: number;
  readonly maxCurve?: readonly ShootPanelFxCurveKey[];
  readonly minCurve?: readonly ShootPanelFxCurveKey[];
}

export interface ShootPanelFxColorKey {
  readonly time: number;
  readonly color: readonly number[];
}

export interface ShootPanelFxAlphaKey {
  readonly time: number;
  readonly alpha: number;
}

export interface ShootPanelFxGradient {
  readonly state: number;
  readonly mode?: string;
  readonly minColor?: readonly number[];
  readonly maxColor?: readonly number[];
  readonly colorKeys?: readonly ShootPanelFxColorKey[];
  readonly alphaKeys?: readonly ShootPanelFxAlphaKey[];
}

export interface ShootPanelFxBurst {
  readonly time: number;
  readonly count: ShootPanelFxMinMax;
  readonly cycleCount: number;
  readonly repeatInterval: number;
  readonly probability: number;
}

export interface ShootPanelFxUVModule {
  readonly tilesX: number;
  readonly tilesY: number;
  readonly fps: number;
  readonly frameOverTime: ShootPanelFxMinMax;
  readonly startFrame: ShootPanelFxMinMax;
  readonly cycles: number;
  readonly randomRow: boolean;
  readonly animationType: number;
}

export interface ShootPanelFxModuleMap {
  readonly SizeModule?: {
    readonly curve: ShootPanelFxMinMax;
    readonly separateAxes: boolean;
  };
  readonly ColorModule?: { readonly gradient: ShootPanelFxGradient };
  readonly UVModule?: ShootPanelFxUVModule;
  readonly ClampVelocityModule?: {
    readonly enabled: boolean;
    readonly x: ShootPanelFxMinMax;
    readonly y: ShootPanelFxMinMax;
    readonly z: ShootPanelFxMinMax;
    readonly magnitude: ShootPanelFxMinMax;
    readonly separateAxis: boolean;
    readonly inWorldSpace: boolean;
    readonly dampen: number;
    readonly drag: ShootPanelFxMinMax;
  };
}

export interface ShootPanelFxEmitter {
  readonly id: string;
  readonly texture: string;
  readonly textureFile: string;
  readonly textureWidth: number;
  readonly textureHeight: number;
  readonly material: string;
  readonly shader: string;
  readonly blend: ShootPanelFxBlend;
  readonly tintColor: readonly number[];
  readonly render: {
    readonly mode: 'Billboard' | 'Stretch' | 'Mesh';
    readonly sortingOrder: number;
    readonly alignment: 'View' | 'Local';
    readonly lengthScale: number;
    readonly maxParticleSize: number;
    readonly minParticleSize: number;
    readonly cameraVelocityScale: number;
    readonly velocityScale: number;
  };
  readonly system: {
    readonly lengthInSec: number;
    readonly simulationSpeed: number;
    readonly scalingMode: number;
    readonly moveWithTransform: number;
  };
  readonly transform: {
    readonly pos: readonly number[];
    readonly rotDeg: readonly number[];
    readonly scale: readonly number[];
  };
  readonly startDelay: ShootPanelFxMinMax;
  readonly initial: {
    readonly lifetime: ShootPanelFxMinMax;
    readonly speed: ShootPanelFxMinMax;
    readonly size: ShootPanelFxMinMax;
    readonly rotation: ShootPanelFxMinMax;
    readonly gravity: ShootPanelFxMinMax;
    readonly maxNumParticles: number;
    readonly startColor: ShootPanelFxGradient;
  };
  readonly emission: {
    readonly rateOverTime: ShootPanelFxMinMax;
    readonly bursts: readonly ShootPanelFxBurst[];
  };
  readonly shape: {
    readonly enabled: boolean;
    readonly type: string;
    readonly angle: number;
    readonly radius: number;
    readonly radiusThickness: number;
    readonly position: readonly number[];
    readonly rotation: readonly number[];
    readonly scale: readonly number[];
    readonly boxThickness: readonly number[];
  };
  readonly modules: ShootPanelFxModuleMap;
}

/* eslint-disable max-len */
const SHOOT_PANEL_FX_EMITTER_DATA: readonly ShootPanelFxEmitter[] = [
  {
    id: 'quan_7_12_add',
    texture: 'quan_7_12',
    textureFile: 'quan_7_12.png',
    textureWidth: 256,
    textureHeight: 256,
    material: 'quan_7_12_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.501960813999176],
    render: {
      mode: 'Billboard', sortingOrder: 1, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.20000000298023224, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.7608489990234375, 0, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 2, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 4.71238899230957, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.9647058844566344, 0.3803921639919281, 0, 0.4156862795352936], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {},
  },
  {
    id: 'xulie_17_add (1)',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 2, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.30000001192092896, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.3425750732421875, -0.42478179931640625, 0], rotDeg: [0, 90, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.05000000074505806, minScalar: 5,
      },
      size: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 3, minScalar: 2,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0.7853981256484985, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.7960784435272217, 0.4431372582912445, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 3, minScalar: 3,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 40, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'xulie_17_add (4)',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 2, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.30000001192092896, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [-0.6324920654296875, 0.4901657104492187, 0], rotDeg: [0, 90, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.05000000074505806, minScalar: 5,
      },
      size: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 3, minScalar: 2,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 3.4906585216522217, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.7960784435272217, 0.4431372582912445, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 3, minScalar: 3,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 40, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'quan_7_1_ab (3)',
    texture: 'quan_7_1',
    textureFile: 'quan_7_1.png',
    textureWidth: 128,
    textureHeight: 128,
    material: 'quan_7_1_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Mesh', sortingOrder: 2, alignment: 'Local', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.20000000298023224, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, 0, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 5, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.5803921818733215, 0.27843138575553894, 0.1411764770746231, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      SizeModule: {
        curve: {
          state: 1, mode: 'Curve', scalar: 1, minScalar: 1, maxCurve: [{ t: 0, v: 0.5844222903251648 }, { t: 0.05198778212070465, v: 0.8877550959587097 }, { t: 0.2734079658985138, v: 0.9489796161651612 }, { t: 1, v: 1 }],
        },
        separateAxes: false,
      },
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 0.573526, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
    },
  },
  {
    id: 'qi_7_2_ab',
    texture: 'qi_7_2',
    textureFile: 'qi_7_2.png',
    textureWidth: 128,
    textureHeight: 128,
    material: 'qi_7_2_ab',
    shader: 'Particles/Alpha Blended',
    blend: 'alpha',
    tintColor: [0, 0, 0, 0],
    render: {
      mode: 'Billboard', sortingOrder: 1, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 1, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, 0, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 10,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: true, type: 'Circle', angle: 1, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      SizeModule: {
        curve: {
          state: 1, mode: 'Curve', scalar: 1, minScalar: 1, maxCurve: [{ t: 0, v: 0.8129496574401855 }, { t: 1, v: 1 }],
        },
        separateAxes: false,
      },
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 0.4352941215038299, 0] }, { time: 0.447059, color: [0.07058823853731155, 0, 0] }, { time: 1, color: [0.07450980693101883, 0, 0] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
    },
  },
  {
    id: 'xulie_17_add (2)',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 2, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.30000001192092896, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.49554443359375, 0.5908660888671875, 0], rotDeg: [0, 90, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.05000000074505806, minScalar: 5,
      },
      size: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 3, minScalar: 2,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 5.585053443908691, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.7960784435272217, 0.4431372582912445, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 3, minScalar: 3,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 40, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'fire_7_2_1_add',
    texture: 'fire_7_2_1',
    textureFile: 'fire_7_2_1.png',
    textureWidth: 384,
    textureHeight: 256,
    material: 'fire_7_2_1',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Stretch', sortingOrder: 3, alignment: 'View', lengthScale: 3, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.4000000059604645, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [-0.07436752319335938, -0.2044677734375, 0], rotDeg: [90, 0, -24], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.009999999776482582, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 7, minScalar: 7,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Circle', angle: 25, radius: 0.5, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'xulie_17_add',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_ab',
    shader: 'Particles/Alpha Blended',
    blend: 'alpha',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Stretch', sortingOrder: 2, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.30000001192092896, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.176513671875, 0, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 5,
      },
      size: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 1.2999999523162842, minScalar: 0.699999988079071,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 5,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.1764705926179886, 0, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 5, minScalar: 5,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: true, type: 'Cone', angle: 25, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'fire_7_2_1_add (4)',
    texture: 'fire_7_2',
    textureFile: 'fire_7_2.png',
    textureWidth: 384,
    textureHeight: 256,
    material: 'fire_7_2_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 4, alignment: 'View', lengthScale: 3, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.6000000238418579, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.1857147216796875, -0.8803863525390625, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.009999999776482582, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 4,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 4, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: true, type: 'Box', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [3, 1.5, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'xulie_28ab',
    texture: 'xulie_28',
    textureFile: 'xulie_28.png',
    textureWidth: 256,
    textureHeight: 256,
    material: 'xulie_28ab',
    shader: 'Particles/Alpha Blended',
    blend: 'alpha',
    tintColor: [0, 0, 0, 0],
    render: {
      mode: 'Billboard', sortingOrder: 0, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.699999988079071, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, 0.1152496337890625, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.6000000238418579, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 2,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: true, type: 'Box', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 3,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'xulie_17_add (2)',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 4, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.4000000059604645, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [-1.1704864501953125, -0.01326751708984375, 0], rotDeg: [0, 90, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.05000000074505806, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 3.5999999046325684, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 4.188790321350098, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.7960784435272217, 0.29019609093666077, 0.0235294122248888, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 3, minScalar: 3,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 40, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'qi_7_1_1ab',
    texture: 'qi_7_1_1',
    textureFile: 'qi_7_1_1.png',
    textureWidth: 384,
    textureHeight: 384,
    material: 'qi_7_1_1ab',
    shader: 'AE_Effect/Alpha_Blend',
    blend: 'alpha',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: -1, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.800000011920929, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, 0, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.800000011920929, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 3, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 3,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [0.5137255191802979, 0.18039216101169583, 0] }, { time: 1, color: [0.20392157137393951, 0.07058823853731155, 0] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 0.626474, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
    },
  },
  {
    id: 'quan_7_1_ab (1)',
    texture: 'quan_7_1',
    textureFile: 'quan_7_1.png',
    textureWidth: 128,
    textureHeight: 128,
    material: 'quan_7_1_ab',
    shader: 'Particles/Alpha Blended',
    blend: 'alpha',
    tintColor: [0, 0, 0, 0],
    render: {
      mode: 'Mesh', sortingOrder: -2, alignment: 'Local', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 1.600000023841858, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, -1.1168365478515625, 0], rotDeg: [90, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 1.600000023841858, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 3.5, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 1.570796251296997, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.729411780834198, 0.21960784494876864, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      SizeModule: {
        curve: {
          state: 1, mode: 'Curve', scalar: 1, minScalar: 1, maxCurve: [{ t: 0, v: 1 }, { t: 1, v: 0.9208632707595824 }],
        },
        separateAxes: false,
      },
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
    },
  },
  {
    id: 'fire_7_2_1_add (3)',
    texture: 'fire_7_2_1',
    textureFile: 'fire_7_2_1.png',
    textureWidth: 384,
    textureHeight: 256,
    material: 'fire_7_2_1',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Stretch', sortingOrder: 3, alignment: 'View', lengthScale: 3, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.4000000059604645, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.35324859619140625, 0.2974853515625, 0], rotDeg: [90, 0, 122.002], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.009999999776482582, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 7, minScalar: 7,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Circle', angle: 25, radius: 0.5, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'fire_7_2_1_add (1)',
    texture: 'fire_7_2_1',
    textureFile: 'fire_7_2_1.png',
    textureWidth: 384,
    textureHeight: 256,
    material: 'fire_7_2_1',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Stretch', sortingOrder: 3, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.4000000059604645, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, -0.0185699462890625, 0], rotDeg: [90, 0, 33], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.009999999776482582, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 7, minScalar: 7,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Circle', angle: 25, radius: 0.5, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'white_smoke',
    texture: 'white_smoke',
    textureFile: '白色烟雾.png',
    textureWidth: 91,
    textureHeight: 83,
    material: 'white_smoke',
    shader: 'Particles/Alpha Blended',
    blend: 'alpha',
    tintColor: [0, 0, 0, 0],
    render: {
      mode: 'Billboard', sortingOrder: 5, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.800000011920929, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, -0.673492431640625, 0], rotDeg: [-90, 20, 180], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 0.800000011920929, minScalar: 0.4000000059604645,
      },
      speed: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 5, minScalar: 0,
      },
      size: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 0.800000011920929, minScalar: 0.4000000059604645,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1000,
      startColor: {
        state: 2, mode: 'TwoColors', minColor: [0.16862745583057404, 0.05882352963089943, 0, 1], maxColor: [0.7803921699523926, 0.2823529541492462, 0.13333334028720856, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: true, type: 'Circle', angle: 25, radius: 1, radiusThickness: 0, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 0.514702, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
      ClampVelocityModule: {
        enabled: true, x: { state: 0, scalar: 1, minScalar: 1 }, y: { state: 0, scalar: 1, minScalar: 1 }, z: { state: 0, scalar: 1, minScalar: 1 }, magnitude: { state: 0, scalar: 1, minScalar: 1 }, separateAxis: false, inWorldSpace: false, dampen: 0.10000000149011612, drag: { state: 0, scalar: 0, minScalar: 0 },
      },
    },
  },
  {
    id: 'xulie_17_add (3)',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 2, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.30000001192092896, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [-0.6324920654296875, -0.4565963745117187, 0], rotDeg: [0, 90, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.20000000298023224, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.05000000074505806, minScalar: 5,
      },
      size: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 3, minScalar: 2,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 2.7925267219543457, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.7960784435272217, 0.4431372582912445, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 3, minScalar: 3,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 40, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'qi_7_2_ab',
    texture: 'qi_7_2',
    textureFile: 'qi_7_2.png',
    textureWidth: 128,
    textureHeight: 128,
    material: 'qi_7_2_ab',
    shader: 'Particles/Alpha Blended',
    blend: 'alpha',
    tintColor: [0, 0, 0, 0],
    render: {
      mode: 'Billboard', sortingOrder: 5, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.800000011920929, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, -0.673492431640625, 0], rotDeg: [-90, 20, 180], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 0.800000011920929, minScalar: 0.4000000059604645,
      },
      speed: {
        state: 3, mode: 'RandomBetweenTwoConstants', scalar: 5, minScalar: 0,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1000,
      startColor: {
        state: 2, mode: 'TwoColors', minColor: [0.16862745583057404, 0.05882352963089943, 0, 1], maxColor: [0.7803921699523926, 0.2823529541492462, 0.13333334028720856, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 30, minScalar: 30,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: true, type: 'Circle', angle: 25, radius: 1, radiusThickness: 0, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 0.514702, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
      ClampVelocityModule: {
        enabled: true, x: { state: 0, scalar: 1, minScalar: 1 }, y: { state: 0, scalar: 1, minScalar: 1 }, z: { state: 0, scalar: 1, minScalar: 1 }, magnitude: { state: 0, scalar: 1, minScalar: 1 }, separateAxis: false, inWorldSpace: false, dampen: 0.10000000149011612, drag: { state: 0, scalar: 0, minScalar: 0 },
      },
    },
  },
  {
    id: 'quan_7_1_ab (2)',
    texture: 'quan_7_11',
    textureFile: 'quan_7_11.png',
    textureWidth: 256,
    textureHeight: 256,
    material: 'quan_7_11_add',
    shader: 'Particles/Priority Additive (Soft)',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Mesh', sortingOrder: -1, alignment: 'Local', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.5, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, -1.1168365478515625, 0], rotDeg: [90, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.5, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 2, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 1.570796251296997, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.9411764740943908, 0.4941176474094391, 0.01568627543747425, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      SizeModule: {
        curve: {
          state: 1, mode: 'Curve', scalar: 1, minScalar: 1, maxCurve: [{ t: 0, v: 0.3884892165660858 }, { t: 0.3128700256347656, v: 0.9233518242836 }, { t: 1, v: 1 }],
        },
        separateAxes: false,
      },
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
      ClampVelocityModule: {
        enabled: true, x: { state: 0, scalar: 1, minScalar: 1 }, y: { state: 0, scalar: 1, minScalar: 1 }, z: { state: 0, scalar: 1, minScalar: 1 }, magnitude: { state: 0, scalar: 1, minScalar: 1 }, separateAxis: false, inWorldSpace: false, dampen: 0.10000000149011612, drag: { state: 0, scalar: 0, minScalar: 0 },
      },
    },
  },
  {
    id: 'quan_7_1_ab',
    texture: 'quan_7_1',
    textureFile: 'quan_7_1.png',
    textureWidth: 128,
    textureHeight: 128,
    material: 'quan_7_1_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Mesh', sortingOrder: 4, alignment: 'Local', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.800000011920929, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, 0, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.800000011920929, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 2.5, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 1.570796251296997, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.729411780834198, 0.21960784494876864, 0, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      SizeModule: {
        curve: {
          state: 1, mode: 'Curve', scalar: 1, minScalar: 1, maxCurve: [{ t: 0, v: 1 }, { t: 1, v: 0.9208632707595824 }],
        },
        separateAxes: false,
      },
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 0 }],
        },
      },
    },
  },
  {
    id: 'quan_7_1_ab (3)',
    texture: 'quan_7_1',
    textureFile: 'quan_7_1.png',
    textureWidth: 128,
    textureHeight: 128,
    material: 'quan_7_1_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Mesh', sortingOrder: -1, alignment: 'Local', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 1, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0, -1.1168365478515625, 0], rotDeg: [90, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 1.570796251296997, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 10, minScalar: 10,
      },
      bursts: [],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 25, radius: 1, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      ColorModule: {
        gradient: {
          state: 1, mode: 'Gradient', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 0.8901960849761963, 0] }, { time: 1, color: [0.9921568632125854, 0.2666666805744171, 0] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 0.655879, alpha: 0.9372549057006836 }, { time: 1, alpha: 0 }],
        },
      },
      ClampVelocityModule: {
        enabled: true, x: { state: 0, scalar: 1, minScalar: 1 }, y: { state: 0, scalar: 1, minScalar: 1 }, z: { state: 0, scalar: 1, minScalar: 1 }, magnitude: { state: 0, scalar: 1, minScalar: 1 }, separateAxis: false, inWorldSpace: false, dampen: 0.10000000149011612, drag: { state: 0, scalar: 0, minScalar: 0 },
      },
    },
  },
  {
    id: 'xulie_17_add (1)',
    texture: 'xulie_17',
    textureFile: 'xulie_17.png',
    textureWidth: 512,
    textureHeight: 512,
    material: 'xulie_17_add',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Billboard', sortingOrder: 4, alignment: 'View', lengthScale: -1, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.4000000059604645, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [1.28717041015625, -0.12364959716796876, 0], rotDeg: [0, 0, 0], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.05000000074505806, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 3.5, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 5.235987663269043, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [0.7960784435272217, 0.29019609093666077, 0.0235294122248888, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 3, minScalar: 3,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Cone', angle: 40, radius: 0.10000000149011612, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 2,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
  {
    id: 'fire_7_2_1_add (2)',
    texture: 'fire_7_2_1',
    textureFile: 'fire_7_2_1.png',
    textureWidth: 384,
    textureHeight: 256,
    material: 'fire_7_2_1',
    shader: 'Legacy Shaders/Particles/Additive',
    blend: 'additive',
    tintColor: [0.5, 0.5, 0.5, 0.5],
    render: {
      mode: 'Stretch', sortingOrder: 3, alignment: 'View', lengthScale: 2, maxParticleSize: 0.5, minParticleSize: 0, cameraVelocityScale: 0, velocityScale: 0,
    },
    system: {
      lengthInSec: 0.4000000059604645, simulationSpeed: 1, scalingMode: 2, moveWithTransform: 0,
    },
    transform: { pos: [0.055774688720703125, 0.260284423828125, 0], rotDeg: [90, 0, -127], scale: [1, 1, 1] },
    startDelay: {
      state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
    },
    initial: {
      lifetime: {
        state: 0, mode: 'Constant', scalar: 0.4000000059604645, minScalar: 5,
      },
      speed: {
        state: 0, mode: 'Constant', scalar: 0.009999999776482582, minScalar: 5,
      },
      size: {
        state: 0, mode: 'Constant', scalar: 1, minScalar: 1,
      },
      rotation: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      gravity: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
      },
      maxNumParticles: 1,
      startColor: {
        state: 0, mode: 'Color', minColor: [1, 1, 1, 1], maxColor: [1, 1, 1, 1], colorKeys: [{ time: 0, color: [1, 1, 1] }, { time: 1, color: [1, 1, 1] }], alphaKeys: [{ time: 0, alpha: 1 }, { time: 1, alpha: 1 }],
      },
    },
    emission: {
      rateOverTime: {
        state: 0, mode: 'Constant', scalar: 0, minScalar: 10,
      },
      bursts: [{
        time: 0,
        count: {
          state: 0, mode: 'Constant', scalar: 7, minScalar: 7,
        },
        cycleCount: 1,
        repeatInterval: 0.009999999776482582,
        probability: 1,
      }],
    },
    shape: {
      enabled: false, type: 'Circle', angle: 25, radius: 0.5, radiusThickness: 1, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxThickness: [0, 0, 0],
    },
    modules: {
      UVModule: {
        tilesX: 3,
        tilesY: 2,
        fps: 30,
        frameOverTime: {
          state: 1, mode: 'Curve', scalar: 0.9998999834060668, minScalar: 0.9998999834060668, maxCurve: [{ t: 0, v: 0 }, { t: 1, v: 1 }],
        },
        startFrame: {
          state: 0, mode: 'Constant', scalar: 0, minScalar: 0,
        },
        cycles: 1,
        randomRow: true,
        animationType: 0,
      },
    },
  },
];
/* eslint-enable max-len */

export const SHOOT_PANEL_FX_EMITTERS: readonly ShootPanelFxEmitter[] = SHOOT_PANEL_FX_EMITTER_DATA;
export const SHOOT_PANEL_MUZZLE_FX_EMITTERS = SHOOT_PANEL_FX_EMITTERS;

/** Native Canvas/pixel units per prefab local unit (100 px/unit at 2048 wide). */
export const SHOOT_PANEL_FX_UNIT_PX = 100;
/** Prefab wrapper GameObject local Y offset (root child transform). */
export const SHOOT_PANEL_FX_ROOT_OFFSET_Y = 1.12738037109375;
/** Longest native system/lifetime in the descriptor (1.6 s). */
export const SHOOT_PANEL_FX_VISUAL_DURATION_MS = 1600;
export const SHOOT_PANEL_FX_DEFAULT_SEED = 0x5eed1234;
/** Native `plane_1` MeshRenderer AABB extent +/-1.25 in X and Y (2.5 units square). */
export const SHOOT_PANEL_FX_MESH_SIZE = 2.5;
/**
 * Custom Pixi blend-mode slot registered on the WebGL renderer state for the
 * `Particles/Priority Additive (Soft)` pass: Blend One OneMinusSrcColor
 * (srcBlend 1, destBlend 6 in `asset_shader.ab` m_ParsedForm).
 */
export const SHOOT_PANEL_FX_SOFT_BLEND_MODE = 100;
/** Recovered `PriorityParticleAddSoft` shader state (only `quan_7_1_ab (2)`). */
export const SHOOT_PANEL_FX_SOFT_PARTICLE = Object.freeze({
  shader: 'Particles/Priority Additive (Soft)',
  invFade: 1,
  blend: 'One OneMinusSrcColor',
  softParticlesKeyword: 'SOFTPARTICLES_ON',
});

export interface ShootPanelFxGeometrySample {
  readonly widthUnits: number;
  readonly heightUnits: number;
  readonly rotation: number;
}

/**
 * Exact Unity ParticleSystemRenderer quad geometry for the three native modes.
 * Stretch uses the effective (post-ClampVelocity) velocity direction as its Y
 * axis; a negative lengthScale mirrors the quad along that axis (V flip), and
 * lengthScale 0 collapses it to zero length. Mesh uses the Local-aligned
 * `plane_1` quad (size * 2.5 units per side); Billboard stays size x size.
 */
export function sampleShootPanelFxGeometry(
  render: ShootPanelFxEmitter['render'],
  size: number,
  velocityX: number,
  velocityY: number,
  baseRotation: number,
): ShootPanelFxGeometrySample {
  if (render.mode === 'Stretch') {
    const speed = Math.hypot(velocityX, velocityY);
    // cameraVelocityScale is 0 on all 5 native Stretch emitters.
    const lengthScale = render.lengthScale + render.velocityScale * speed;
    const rotation = speed > 1e-9 ? Math.atan2(velocityX, velocityY) : baseRotation;
    return { widthUnits: size, heightUnits: size * lengthScale, rotation };
  }
  if (render.mode === 'Mesh') {
    const side = size * SHOOT_PANEL_FX_MESH_SIZE;
    return { widthUnits: side, heightUnits: side, rotation: baseRotation };
  }
  return { widthUnits: size, heightUnits: size, rotation: baseRotation };
}

const TWO_PI_FX = Math.PI * 2;
const DEG_TO_RAD = Math.PI / 180;

/** Exact `Legacy Shaders/Particles/Additive` + SOFTPARTICLES_ON depth factor. */
export function sampleShootPanelFxSoftDepthFade(
  invFade: number,
  sceneZ: number,
  partZ: number,
): number {
  return clamp01(invFade * (sceneZ - partZ));
}

/** Deterministic stateless PRNG used for the recovered particle systems. */
export function createShootPanelFxRandom(seed: number): () => number {
  let state = seed >>> 0 || 2654435769;
  return () => {
    state = (state + 1831565813) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleShootPanelFxCurve(
  keys: readonly ShootPanelFxCurveKey[] | undefined,
  time: number,
  fallback = 0,
): number {
  if (!keys || keys.length === 0) return fallback;
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (time <= first.t) return first.v;
  if (time >= last.t) return last.v;
  for (let i = 1; i < keys.length; i += 1) {
    const right = keys[i];
    if (time <= right.t) {
      const left = keys[i - 1];
      const dt = Math.max(1e-9, right.t - left.t);
      const t = (time - left.t) / dt;
      return left.v + (right.v - left.v) * t;
    }
  }
  return last.v;
}

export function sampleShootPanelFxMinMax(
  value: ShootPanelFxMinMax | undefined,
  age01: number,
  random01: number,
  fallback = 0,
): number {
  if (!value) return fallback;
  const scalar = value.scalar ?? fallback;
  if (value.state === 1) return sampleShootPanelFxCurve(value.maxCurve, age01, scalar);
  if (value.state === 2) {
    const min = sampleShootPanelFxCurve(value.minCurve, age01, scalar);
    const max = sampleShootPanelFxCurve(value.maxCurve, age01, scalar);
    return min + (max - min) * random01;
  }
  if (value.state === 3) {
    const min = value.minScalar ?? 0;
    return min + (scalar - min) * random01;
  }
  return scalar;
}

function sampleColorKeys(
  keys: readonly ShootPanelFxColorKey[] | undefined,
  time: number,
): readonly number[] {
  if (!keys || keys.length === 0) return [1, 1, 1];
  const first = keys[0];
  if (time <= first.time) return [first.color[0] ?? 1, first.color[1] ?? 1, first.color[2] ?? 1];
  const last = keys[keys.length - 1];
  if (time >= last.time) return [last.color[0] ?? 1, last.color[1] ?? 1, last.color[2] ?? 1];
  for (let i = 1; i < keys.length; i += 1) {
    const right = keys[i];
    if (time <= right.time) {
      const left = keys[i - 1];
      const dt = Math.max(1e-9, right.time - left.time);
      const t = (time - left.time) / dt;
      return [0, 1, 2].map((c) => (
        (left.color[c] ?? 1) + ((right.color[c] ?? 1) - (left.color[c] ?? 1)) * t
      ));
    }
  }
  return [last.color[0] ?? 1, last.color[1] ?? 1, last.color[2] ?? 1];
}

function sampleAlphaKeys(
  keys: readonly ShootPanelFxAlphaKey[] | undefined,
  time: number,
): number {
  if (!keys || keys.length === 0) return 1;
  const first = keys[0];
  if (time <= first.time) return first.alpha;
  const last = keys[keys.length - 1];
  if (time >= last.time) return last.alpha;
  for (let i = 1; i < keys.length; i += 1) {
    const right = keys[i];
    if (time <= right.time) {
      const left = keys[i - 1];
      const dt = Math.max(1e-9, right.time - left.time);
      const t = (time - left.time) / dt;
      return left.alpha + (right.alpha - left.alpha) * t;
    }
  }
  return last.alpha;
}

export function sampleShootPanelFxGradient(
  gradient: ShootPanelFxGradient | undefined,
  time: number,
  random01: number,
): readonly number[] {
  if (!gradient) return [1, 1, 1, 1];
  const min = gradient.minColor ?? [1, 1, 1, 1];
  const max = gradient.maxColor ?? min;
  if (gradient.state === 2) {
    return [0, 1, 2, 3].map((c) => (
      (min[c] ?? 1) + ((max[c] ?? 1) - (min[c] ?? 1)) * random01
    ));
  }
  if (gradient.state === 1) {
    const rgb = sampleColorKeys(gradient.colorKeys, time);
    return [rgb[0], rgb[1], rgb[2], sampleAlphaKeys(gradient.alphaKeys, time)];
  }
  return [max[0] ?? 1, max[1] ?? 1, max[2] ?? 1, max[3] ?? 1];
}

export interface ShootPanelFxParticleSpec {
  readonly particleIndex: number;
  readonly emitterIndex: number;
  readonly emitterId: string;
  readonly spawnTime: number;
  readonly life: number;
  readonly startX: number;
  readonly startY: number;
  readonly velocityX: number;
  readonly velocityY: number;
  readonly gravity: number;
  readonly size: number;
  readonly rotation: number;
  readonly startColor: readonly number[];
  readonly uvRow: number;
}

export interface ShootPanelFxParticleSample {
  readonly particleIndex: number;
  readonly emitterIndex: number;
  readonly emitterId: string;
  readonly texture: string;
  readonly textureFile: string;
  readonly textureWidth: number;
  readonly textureHeight: number;
  readonly material: string;
  readonly shader: string;
  readonly blend: ShootPanelFxBlend;
  readonly renderMode: ShootPanelFxEmitter['render']['mode'];
  readonly renderAlignment: ShootPanelFxEmitter['render']['alignment'];
  readonly sortingOrder: number;
  readonly spawnTime: number;
  readonly age: number;
  readonly life: number;
  readonly age01: number;
  readonly x: number;
  readonly y: number;
  readonly velocityX: number;
  readonly velocityY: number;
  readonly rotation: number;
  readonly size: number;
  readonly widthUnits: number;
  readonly heightUnits: number;
  readonly color: readonly number[];
  readonly alpha: number;
  readonly uvFrame: number;
  readonly uvColumn: number;
  readonly uvRow: number;
  readonly tilesX: number;
  readonly tilesY: number;
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
}

function createParticleSpec(
  emitter: ShootPanelFxEmitter,
  emitterIndex: number,
  spawnTime: number,
  random: () => number,
): ShootPanelFxParticleSpec {
  const life = Math.max(0.001, sampleShootPanelFxMinMax(emitter.initial.lifetime, 0, random(), 1));
  const speed = sampleShootPanelFxMinMax(emitter.initial.speed, 0, random(), 0);
  const size = Math.max(0, sampleShootPanelFxMinMax(emitter.initial.size, 0, random(), 1));
  const gravity = sampleShootPanelFxMinMax(emitter.initial.gravity, 0, random(), 0);
  const rotation = (emitter.transform.rotDeg[2] ?? 0) * DEG_TO_RAD
    + sampleShootPanelFxMinMax(emitter.initial.rotation, 0, random(), 0);
  let x = emitter.transform.pos[0] ?? 0;
  let y = emitter.transform.pos[1] ?? 0;
  let shapeRotation = (emitter.transform.rotDeg[2] ?? 0) * DEG_TO_RAD;
  const { shape } = emitter;
  if (shape.enabled) {
    const u = random();
    const v = random();
    if (shape.type === 'Circle' || shape.type === 'CircleEdge') {
      const angle = u * TWO_PI_FX;
      const radius = shape.type === 'CircleEdge' ? shape.radius : shape.radius * Math.sqrt(v);
      x += Math.cos(angle) * radius;
      y += Math.sin(angle) * radius;
      shapeRotation = angle;
    } else if (shape.type === 'Box') {
      const halfX = (shape.scale[0] ?? 1) * 0.5;
      const halfY = (shape.scale[1] ?? 1) * 0.5;
      x += (u * 2 - 1) * halfX;
      y += (v * 2 - 1) * halfY;
      shapeRotation = u * TWO_PI_FX;
    } else if (shape.type === 'Cone') {
      const angle = u * TWO_PI_FX;
      const radius = shape.radius * Math.sqrt(v);
      x += Math.cos(angle) * radius;
      y += Math.sin(angle) * radius;
      shapeRotation += (v * 2 - 1) * shape.angle * DEG_TO_RAD * 0.5;
    }
  }
  const velocityX = Math.sin(shapeRotation) * speed;
  const velocityY = Math.cos(shapeRotation) * speed;
  const startColor = sampleShootPanelFxGradient(emitter.initial.startColor, 0, random());
  const uv = emitter.modules.UVModule;
  let uvRow = 0;
  if (uv && uv.randomRow && uv.tilesY > 1) {
    uvRow = Math.min(uv.tilesY - 1, Math.max(0, Math.floor(random() * uv.tilesY)));
  }
  return {
    particleIndex: 0,
    emitterIndex,
    emitterId: emitter.id,
    spawnTime,
    life,
    startX: x,
    startY: y,
    velocityX,
    velocityY,
    gravity,
    size,
    rotation,
    startColor: [startColor[0], startColor[1], startColor[2], startColor[3]],
    uvRow,
  };
}

export function createShootPanelFxParticles(
  seed = SHOOT_PANEL_FX_DEFAULT_SEED,
  emitters: readonly ShootPanelFxEmitter[] = SHOOT_PANEL_FX_EMITTERS,
): readonly ShootPanelFxParticleSpec[] {
  const particles: ShootPanelFxParticleSpec[] = [];
  emitters.forEach((emitter, emitterIndex) => {
    const streamSeed = (seed + Math.imul(emitterIndex + 1, 2654435761)) >>> 0;
    const random = createShootPanelFxRandom(streamSeed);
    const delay = Math.max(0, sampleShootPanelFxMinMax(emitter.startDelay, 0, random(), 0));
    const spawns: number[] = [];
    emitter.emission.bursts.forEach((burst) => {
      if (burst.probability < 1 && random() >= burst.probability) return;
      const cycleCount = Math.max(1, burst.cycleCount);
      const count = Math.max(0, Math.round(sampleShootPanelFxMinMax(burst.count, 0, random(), 0)));
      for (let cycle = 0; cycle < cycleCount; cycle += 1) {
        const at = delay + burst.time + (cycleCount > 1 ? cycle * burst.repeatInterval : 0);
        for (let i = 0; i < count; i += 1) spawns.push(at);
      }
    });
    const rate = sampleShootPanelFxMinMax(emitter.emission.rateOverTime, 0, random(), 0);
    if (rate > 0) {
      const total = Math.max(0, Math.floor(emitter.system.lengthInSec * rate + 1e-6));
      for (let i = 0; i < total; i += 1) spawns.push(delay + i / rate);
    }
    spawns.sort((a, b) => a - b);
    const maxParticles = Math.max(1, emitter.initial.maxNumParticles);
    const alive: ShootPanelFxParticleSpec[] = [];
    spawns.forEach((spawnTime) => {
      let active = 0;
      alive.forEach((other) => {
        if (other.spawnTime + other.life > spawnTime + 1e-9) active += 1;
      });
      if (active < maxParticles) {
        alive.push(createParticleSpec(emitter, emitterIndex, spawnTime, random));
      }
    });
    alive.forEach((spec) => {
      particles.push({ ...spec, particleIndex: particles.length });
    });
  });
  return particles;
}

export function sampleShootPanelFxParticles(
  particles: readonly ShootPanelFxParticleSpec[],
  elapsedMs: number,
  emitters: readonly ShootPanelFxEmitter[] = SHOOT_PANEL_FX_EMITTERS,
): readonly ShootPanelFxParticleSample[] {
  const elapsed = elapsedMs / 1000;
  const samples: ShootPanelFxParticleSample[] = [];
  particles.forEach((spec) => {
    const age = elapsed - spec.spawnTime;
    if (age < -1e-9 || age >= spec.life - 1e-9) return;
    const emitter = emitters[spec.emitterIndex];
    if (!emitter) return;
    const age01 = clamp01(age / spec.life);
    let { size } = spec;
    const sizeModule = emitter.modules.SizeModule;
    if (sizeModule) size *= sampleShootPanelFxMinMax(sizeModule.curve, age01, 0.5, 1);
    let color = spec.startColor;
    const colorModule = emitter.modules.ColorModule;
    if (colorModule) {
      const gradient = sampleShootPanelFxGradient(colorModule.gradient, age01, 0.5);
      color = [
        color[0] * gradient[0],
        color[1] * gradient[1],
        color[2] * gradient[2],
        color[3] * gradient[3],
      ];
    }
    let tilesX = 1;
    let tilesY = 1;
    let uvFrame = 0;
    let uvColumn = 0;
    let uvRow = 0;
    const uv = emitter.modules.UVModule;
    if (uv) {
      tilesX = Math.max(1, uv.tilesX);
      tilesY = Math.max(1, uv.tilesY);
      const frame = sampleShootPanelFxCurve(uv.frameOverTime.maxCurve, age01, age01);
      uvColumn = Math.min(tilesX - 1, Math.max(0, Math.floor(clamp01(frame) * tilesX)));
      uvRow = Math.min(tilesY - 1, Math.max(0, spec.uvRow));
      uvFrame = uvRow * tilesX + uvColumn;
    }
    const { render } = emitter;
    let { velocityX, velocityY } = spec;
    let motionTime = age;
    const clamp = emitter.modules.ClampVelocityModule;
    if (clamp && clamp.enabled) {
      if (clamp.separateAxis) {
        const limitX = Math.max(0, sampleShootPanelFxMinMax(clamp.x, age01, 0.5, 0));
        const limitY = Math.max(0, sampleShootPanelFxMinMax(clamp.y, age01, 0.5, 0));
        velocityX = Math.max(-limitX, Math.min(limitX, velocityX));
        velocityY = Math.max(-limitY, Math.min(limitY, velocityY));
      } else {
        const limit = Math.max(0, sampleShootPanelFxMinMax(clamp.magnitude, age01, 0.5, 0));
        const speed = Math.hypot(velocityX, velocityY);
        if (limit <= 0) {
          velocityX = 0;
          velocityY = 0;
        } else if (speed > limit) {
          const scale = limit / speed;
          velocityX *= scale;
          velocityY *= scale;
        }
      }
      const dampen = Math.max(0, clamp.dampen ?? 0);
      if (dampen > 0) motionTime = (1 - Math.exp(-dampen * age)) / dampen;
    }
    const x = spec.startX + velocityX * motionTime;
    const y = spec.startY + velocityY * motionTime - 0.5 * spec.gravity * age * age;
    const geometry = sampleShootPanelFxGeometry(render, size, velocityX, velocityY, spec.rotation);
    samples.push({
      particleIndex: spec.particleIndex,
      emitterIndex: spec.emitterIndex,
      emitterId: emitter.id,
      texture: emitter.texture,
      textureFile: emitter.textureFile,
      textureWidth: emitter.textureWidth,
      textureHeight: emitter.textureHeight,
      material: emitter.material,
      shader: emitter.shader,
      blend: emitter.blend,
      renderMode: render.mode,
      renderAlignment: render.alignment,
      sortingOrder: render.sortingOrder,
      spawnTime: spec.spawnTime,
      age,
      life: spec.life,
      age01,
      x,
      y,
      velocityX,
      velocityY,
      rotation: geometry.rotation,
      size,
      widthUnits: geometry.widthUnits,
      heightUnits: geometry.heightUnits,
      color: [color[0], color[1], color[2]],
      alpha: clamp01(color[3]),
      uvFrame,
      uvColumn,
      uvRow,
      tilesX,
      tilesY,
      u0: uvColumn / tilesX,
      v0: uvRow / tilesY,
      u1: (uvColumn + 1) / tilesX,
      v1: (uvRow + 1) / tilesY,
    });
  });
  return samples;
}

export function sampleShootPanelFx(
  elapsedMs: number,
  options?: {
    readonly seed?: number;
    readonly emitters?: readonly ShootPanelFxEmitter[];
  },
): readonly ShootPanelFxParticleSample[] {
  const emitters = options?.emitters ?? SHOOT_PANEL_FX_EMITTERS;
  const particles = createShootPanelFxParticles(
    options?.seed ?? SHOOT_PANEL_FX_DEFAULT_SEED,
    emitters,
  );
  return sampleShootPanelFxParticles(particles, elapsedMs, emitters);
}

/* --------------------------------------------------------------------------
 * Native XDZY_TY2 extra MeshRenderer child: niuqu_yuanhuan (plane_1 quad)
 *
 * Not one of the 23 ParticleSystems above. Native evidence: fx-descriptor
 * mesh block + MonoBehaviour path -8105881746010435159 (NcCurveAnimation):
 * flat 2.5 x 2.5 unit quad, material niuqu_yuanhuan, shader
 * LD/daoguang_rongjie, texture quan_7_11 (256x256), duration 0.6 s, delay 0,
 * autoDestruct. Curve 3 (SCALE, valueScale 2) drives scale 0 -> 2; curve 6
 * (MESH_COLOR, applyOption [0,0,0,1], valueScale 1, FromColor white a=1 to
 * ToColor white a=0) drives alpha 1 -> 0. Both serialized curves have key
 * (0,0) outSlope 2 -> (1,1) inSlope 0, evaluated with cubic Hermite.
 *
 * Recovered `LD/daoguang_rongjie` shader (pid 8795761292877886163 in
 * `asset_shader.ab`, DX11/DXBC vs_4_0 + ps_4_0, CustomEditor
 * ShaderForgeMaterialInspector): GrabPass (pass 0, One Zero) followed by
 * ForwardBase (pass 1, SrcAlpha OneMinusSrcAlpha, ZWrite Off, Cull Off,
 * Queue Overlay, keyword DIRECTIONAL). Parsed material properties for
 * niuqu_yuanhuan: `_Diffuse` = quan_7_11 (ST 1,1,0,0), `_Noise` = null
 * (default white, ST 1,1,0,0), `_0_` = -1, `_1_` = 0, `_2_diffuse` = 0,
 * `_3_color` = (0.8,0.3,0.1,1), `_4_` = 0.2, `_Cutoff` = 0.5,
 * `_InvFade` = 1.91. `_Cutoff` appears in the property block only; no fragment
 * instruction reads it. Exact ps_4_0 math (from the SHDR disassembly):
 *   screenUV = float2(0.5 + 0.5 * clip.x / clip.w,
 *                     0.5 + 0.5 * (-_ProjectionParams.x * _ProjectionParams.x)
 *                           * clip.y / clip.w)
 *   baseUV = v1.xy * _Diffuse_ST.xy + _Diffuse_ST.zw
 *   grabUV = screenUV + baseUV * _Diffuse.a * v7.a * (_4_ * 0.1)
 *   grabbed = tex2D(_GrabTexture, grabUV)
 *   noise = tex2D(_Noise, v1.xy * _Noise_ST.xy + _Noise_ST.zw).r
 *   alpha = ((step(noise, v7.r + _0_) - step(noise, v7.r)) * _1_
 *            + step(noise, v7.r + _0_)) * _Diffuse.a * v7.a
 *   diffuseTerm = _Diffuse.rgb * _3_color.rgb * _2_diffuse * _Diffuse.r
 *   o.rgb = grabbed + alpha * (diffuseTerm - grabbed); o.a = 1
 * With this material (_1_ = _2_diffuse = 0, _Noise = white, v7.r = 1,
 * _0_ = -1) alpha is 0 and o.rgb is exactly the distorted GrabPass color
 * with amplitude `_4_ * 0.1` = 0.02. The GrabPass reads the scene behind the
 * quad, which a DOM + 2D Pixi stage cannot supply, so the Vue path keeps an
 * honest alpha-fade approximation of the textured quad.
 * -------------------------------------------------------------------------- */

/** Exact parsed shader/material state of `LD/daoguang_rongjie` (pid 8795761292877886163). */
export const SHOOT_PANEL_FX_PLANE_SHADER = Object.freeze({
  name: 'LD/daoguang_rongjie',
  pathId: '8795761292877886163',
  bundle: 'asset_shader.ab',
  platform: 'DX11 (platform 4)',
  shaderModel: 'vs_4_0 / ps_4_0 DXBC',
  grabPassBlend: 'One Zero',
  blend: 'SrcAlpha OneMinusSrcAlpha',
  blendState: Object.freeze({
    srcBlend: 5, destBlend: 10, srcBlendAlpha: 5, destBlendAlpha: 10,
  }),
  zWrite: false,
  cull: 'Off',
  renderQueue: 'Overlay',
  keywords: Object.freeze(['DIRECTIONAL']),
  properties: Object.freeze({
    _0_: -1,
    _1_: 0,
    _2_diffuse: 0,
    _3_color: Object.freeze([0.8, 0.3, 0.1, 1]),
    _4_: 0.2,
    _Cutoff: 0.5,
    _InvFade: 1.91,
    /** Distortion UV multiplier on _Diffuse.a * vertexColor.a * baseUV. */
    distortionScale: 0.02,
  }),
});

export interface ShootPanelFxPlaneFragmentInput {
  /** Screen-space UV before distortion (DS_GrabTexture / screenUV). */
  readonly screenUv: readonly number[];
  /** Quad UV (v1.xy after _Diffuse_ST transform; identity for niuqu_yuanhuan). */
  readonly baseUv: readonly number[];
  readonly diffuse: readonly number[];
  /** `_Noise` sample; null defaults to the shader's white texture. */
  readonly noise?: readonly number[];
  /** Vertex color (v7: NcCurveAnimation MESH_COLOR). */
  readonly vertexColor: readonly number[];
  readonly grabbedRgb: readonly number[];
}

export interface ShootPanelFxPlaneFragmentSample {
  readonly grabUv: readonly number[];
  readonly alpha: number;
  readonly rgb: readonly number[];
}

function planeStep(edge: number, value: number): number {
  return value >= edge ? 1 : 0;
}

/** Exact GrabPass UV distortion recovered from the ps_4_0 SHDR (MAD at 0x01b8). */
export function sampleShootPanelFxPlaneGrabUv(
  screenUv: readonly number[],
  baseUv: readonly number[],
  diffuseAlpha: number,
  vertexAlpha: number,
): readonly number[] {
  const scale = SHOOT_PANEL_FX_PLANE_SHADER.properties._4_ * 0.1;
  const offset = scale * diffuseAlpha * vertexAlpha;
  return [screenUv[0] + baseUv[0] * offset, screenUv[1] + baseUv[1] * offset];
}

/** Exact `LD/daoguang_rongjie` ForwardBase ps_4_0 fragment math for niuqu_yuanhuan. */
export function sampleShootPanelFxPlaneFragment(
  input: ShootPanelFxPlaneFragmentInput,
): ShootPanelFxPlaneFragmentSample {
  const p = SHOOT_PANEL_FX_PLANE_SHADER.properties;
  const { diffuse, vertexColor: vertex, grabbedRgb } = input;
  const noise = input.noise ?? [1, 1, 1, 1];
  const grabUv = sampleShootPanelFxPlaneGrabUv(
    input.screenUv,
    input.baseUv,
    diffuse[3] ?? 1,
    vertex[3] ?? 1,
  );
  const s0 = planeStep(noise[0] ?? 1, vertex[0] ?? 1);
  const s1 = planeStep(noise[0] ?? 1, (vertex[0] ?? 1) + p._0_);
  const alpha = (((s1 - s0) * p._1_) + s1) * (diffuse[3] ?? 1) * (vertex[3] ?? 1);
  const diffuseTerm = [
    (diffuse[0] ?? 1) * p._3_color[0] * p._2_diffuse * (diffuse[0] ?? 1),
    (diffuse[1] ?? 1) * p._3_color[1] * p._2_diffuse * (diffuse[0] ?? 1),
    (diffuse[2] ?? 1) * p._3_color[2] * p._2_diffuse * (diffuse[0] ?? 1),
  ];
  return {
    grabUv,
    alpha,
    rgb: [0, 1, 2].map((c) => (
      (grabbedRgb[c] ?? 0) + alpha * (diffuseTerm[c] - (grabbedRgb[c] ?? 0))
    )),
  };
}

export interface ShootPanelFxPlaneCurveKey {
  readonly time: number;
  readonly value: number;
  readonly inSlope: number;
  readonly outSlope: number;
}

export interface ShootPanelFxPlaneCurve {
  readonly applyType: number;
  readonly applyTypeName: string;
  readonly applyOption: readonly number[];
  readonly valueScale: number;
  readonly fromColor: readonly number[];
  readonly toColor: readonly number[];
  readonly keyframes: readonly ShootPanelFxPlaneCurveKey[];
}

export interface ShootPanelFxPlaneFlashDescriptor {
  readonly gameObject: string;
  readonly meshName: string;
  readonly meshSize: number;
  readonly material: string;
  readonly shader: string;
  readonly texture: string;
  readonly textureFile: string;
  readonly textureWidth: number;
  readonly textureHeight: number;
  readonly position: readonly number[];
  readonly rotationDeg: readonly number[];
  readonly scale: readonly number[];
  readonly durationMs: number;
  readonly delayMs: number;
  readonly autoDestruct: boolean;
  readonly curves: readonly ShootPanelFxPlaneCurve[];
}

export interface ShootPanelFxPlaneFlashSample {
  readonly active: boolean;
  readonly normalizedTime: number;
  readonly curveValue: number;
  readonly scale: number;
  readonly alpha: number;
  /** Exact `_4_ * 0.1 * vertexColor.a` GrabPass UV displacement amplitude. */
  readonly grabDistortionScale: number;
}

export const SHOOT_PANEL_FX_PLANE_FLASH: ShootPanelFxPlaneFlashDescriptor = Object.freeze({
  gameObject: 'niuqu_yuanhuan',
  meshName: 'plane_1',
  meshSize: SHOOT_PANEL_FX_MESH_SIZE,
  material: 'niuqu_yuanhuan',
  shader: 'LD/daoguang_rongjie',
  texture: 'quan_7_11',
  textureFile: 'quan_7_11.png',
  textureWidth: 256,
  textureHeight: 256,
  position: Object.freeze([0, 0, 0]),
  rotationDeg: Object.freeze([0, 0, 0]),
  scale: Object.freeze([1, 1, 1]),
  durationMs: 600,
  delayMs: 0,
  autoDestruct: true,
  curves: Object.freeze([
    Object.freeze({
      applyType: 3,
      applyTypeName: 'SCALE',
      applyOption: Object.freeze([1, 1, 1, 1]),
      valueScale: 2,
      fromColor: Object.freeze([1, 1, 1, 1]),
      toColor: Object.freeze([1, 1, 1, 0]),
      keyframes: Object.freeze([
        Object.freeze({
          time: 0, value: 0, inSlope: 2, outSlope: 2,
        }),
        Object.freeze({
          time: 1, value: 1, inSlope: 0, outSlope: 0,
        }),
      ]),
    }),
    Object.freeze({
      applyType: 6,
      applyTypeName: 'MESH_COLOR',
      applyOption: Object.freeze([0, 0, 0, 1]),
      valueScale: 1,
      fromColor: Object.freeze([1, 1, 1, 1]),
      toColor: Object.freeze([1, 1, 1, 0]),
      keyframes: Object.freeze([
        Object.freeze({
          time: 0, value: 0, inSlope: 2, outSlope: 2,
        }),
        Object.freeze({
          time: 1, value: 1, inSlope: 0, outSlope: 0,
        }),
      ]),
    }),
  ]),
});

function evaluatePlaneCurve(
  keys: readonly ShootPanelFxPlaneCurveKey[],
  time: number,
): number {
  if (keys.length === 0) return 0;
  if (time <= keys[0].time) return keys[0].value;
  const last = keys[keys.length - 1];
  if (time >= last.time) return last.value;
  for (let i = 1; i < keys.length; i += 1) {
    const right = keys[i];
    if (time <= right.time) {
      const left = keys[i - 1];
      const dt = Math.max(1e-9, right.time - left.time);
      const t = (time - left.time) / dt;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = (2 * t3) - (3 * t2) + 1;
      const h10 = t3 - (2 * t2) + t;
      const h01 = (-2 * t3) + (3 * t2);
      const h11 = t3 - t2;
      return (h00 * left.value) + (h10 * dt * left.outSlope)
        + (h01 * right.value) + (h11 * dt * right.inSlope);
    }
  }
  return last.value;
}

/** Sample the niuqu_yuanhuan plane flash scale/alpha over its 600 ms life. */
export function sampleShootPanelFxPlaneFlash(elapsedMs: number): ShootPanelFxPlaneFlashSample {
  const local = elapsedMs - SHOOT_PANEL_FX_PLANE_FLASH.delayMs;
  const duration = SHOOT_PANEL_FX_PLANE_FLASH.durationMs;
  if (local < 0 || local >= duration) {
    const finished = local >= duration;
    return {
      active: false,
      normalizedTime: finished ? 1 : 0,
      curveValue: finished ? 1 : 0,
      scale: finished ? 2 : 0,
      alpha: finished ? 0 : 1,
      grabDistortionScale: 0,
    };
  }
  const normalizedTime = local / duration;
  const scaleCurve = SHOOT_PANEL_FX_PLANE_FLASH.curves.find((c) => c.applyType === 3);
  const colorCurve = SHOOT_PANEL_FX_PLANE_FLASH.curves.find((c) => c.applyType === 6);
  const curveValue = scaleCurve
    ? evaluatePlaneCurve(scaleCurve.keyframes, normalizedTime)
    : normalizedTime;
  const scale = curveValue * (scaleCurve?.valueScale ?? 1);
  let alpha = 1 - curveValue;
  if (colorCurve) {
    const t = Math.min(1, Math.max(0, curveValue * colorCurve.valueScale));
    const fromAlpha = colorCurve.fromColor[3] ?? 1;
    const toAlpha = colorCurve.toColor[3] ?? 0;
    alpha = fromAlpha + (toAlpha - fromAlpha) * t;
  }
  const clampedAlpha = Math.min(1, Math.max(0, alpha));
  return {
    active: true,
    normalizedTime,
    curveValue,
    scale,
    alpha: clampedAlpha,
    grabDistortionScale: SHOOT_PANEL_FX_PLANE_SHADER.properties.distortionScale * clampedAlpha,
  };
}

/** Convert prefab-local FX units to 2048x1152 stage pixel coordinates. */
export function shootPanelFxStagePosition(
  x: number,
  y: number,
): { readonly x: number; readonly y: number } {
  return {
    x: 1024 + x * SHOOT_PANEL_FX_UNIT_PX,
    y: 576 - (y + SHOOT_PANEL_FX_ROOT_OFFSET_Y) * SHOOT_PANEL_FX_UNIT_PX,
  };
}
