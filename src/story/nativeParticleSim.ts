/**
 * Native Unity 2018.4 ParticleSystem simulation subset used by the AVG common
 * effects layer. Every parameter comes from the extracted prefab descriptors in
 * src/data/native-common-fx-emitters.json (InitialModule, ShapeModule,
 * EmissionModule, SizeModule, RotationModule, ColorModule, UVModule,
 * ForceModule, VelocityModule, NoiseModule, ClampVelocityModule and
 * ParticleSystemRenderer).
 *
 * Coordinates here are native stage pixels relative to the stage centre
 * (x right, y up), matching prefab Transform world units. 2048x1152 maps 1:1.
 * No DOM, timers or I/O: the overlay owns texture painting and requestAnimationFrame.
 */
import {
  createSeededRandom,
  sampleParticleColor,
  sampleUiCurve,
  type AnimKey,
  type FxBurstSpec,
  type FxParticleSpec,
} from './nativeCommonFx';

export const STAGE_WIDTH = 2048;
export const STAGE_HEIGHT = 1152;
const TWO_PI = Math.PI * 2;
const IDENTITY_QUAT: Quat = [0, 0, 0, 1];

type Vec3 = readonly [number, number, number];
type Quat = readonly [number, number, number, number];
type RGBA = readonly [number, number, number, number];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function qMul(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function qRot(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q;
  const [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + (y * tz - z * ty),
    vy + w * ty + (z * tx - x * tz),
    vz + w * tz + (x * ty - y * tx),
  ];
}

/** Unity Quaternion.Euler degrees (Z, X, Y application order). */
function eulerQuat(degrees: Vec3): Quat {
  const [dx, dy, dz] = degrees;
  const hx = (dx * Math.PI) / 360;
  const hy = (dy * Math.PI) / 360;
  const hz = (dz * Math.PI) / 360;
  const qx: Quat = [Math.sin(hx), 0, 0, Math.cos(hx)];
  const qy: Quat = [0, Math.sin(hy), 0, Math.cos(hy)];
  const qz: Quat = [0, 0, Math.sin(hz), Math.cos(hz)];
  return qMul(qMul(qy, qx), qz);
}

export interface SpawnSample {
  /** Particle birth position in native stage pixels (centre origin, Y up). */
  readonly px: number;
  readonly py: number;
  readonly pz: number;
  /** Initial velocity in native stage pixels per second. */
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
}

function sampleRange(min: number, max: number, random: number | (() => number)): number {
  return lerp(min, max, typeof random === 'function' ? random() : random);
}

/** Sample a native MinMaxCurve pair of keys at a normalized time. */
function sampleKeysPair(
  maxKeys: readonly AnimKey[] | null,
  minKeys: readonly AnimKey[] | null,
  fallbackMin: number,
  fallbackMax: number,
  fraction: number,
  bias: number,
): number {
  if (!maxKeys || maxKeys.length === 0) return lerp(fallbackMin, fallbackMax, bias);
  const maxVal = sampleUiCurve(maxKeys, fraction, fallbackMax) ?? fallbackMax;
  const minVal = minKeys && minKeys.length > 0
    ? sampleUiCurve(minKeys, fraction, fallbackMin) ?? fallbackMin
    : fallbackMin;
  return lerp(minVal, maxVal, bias);
}

function coneDirection(angleDeg: number, random: () => number): Vec3 {
  const halfAngle = (Math.max(0, angleDeg) * Math.PI) / 360;
  if (halfAngle <= 1e-7) return [0, 0, 1];
  // Unity samples uniformly inside the cone solid angle; sqrt(theta) does that.
  const theta = halfAngle * Math.sqrt(random());
  const phi = random() * TWO_PI;
  return [
    Math.sin(theta) * Math.cos(phi),
    Math.sin(theta) * Math.sin(phi),
    Math.cos(theta),
  ];
}

function randomUnitVector(random: () => number): Vec3 {
  const z = random() * 2 - 1;
  const a = random() * TWO_PI;
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  return [r * Math.cos(a), r * Math.sin(a), z];
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Sample one particle birth and initial velocity from the serialized
 * ShapeModule (type, angle, radius, thickness, length, arc, TRS), emitter world
 * quaternion and native Start Speed.  `emissionAge` selects the native
 * curve-mode startSpeed sample.
 */
export function sampleNativeSpawn(
  spec: FxParticleSpec,
  random: () => number,
  emissionAge = 0,
): SpawnSample {
  const { shape } = spec;
  const shapeRot = eulerQuat(shape.rotation);
  const emitterRot = spec.emitterRotation ?? IDENTITY_QUAT;
  const shapeScale = shape.scale;
  const { radius } = shape;
  const thickness = clamp(shape.radiusThickness, 0, 1);
  let geo: Vec3;
  let localDir: Vec3;
  const { type } = shape;
  if (type === 4) {
    // Cone: base disk in shape local XY plane; diverging from local +Z.
    const rr = Math.sqrt(Math.max(0, lerp((1 - thickness) * (1 - thickness), 1, random())));
    const theta = random() * TWO_PI;
    geo = [radius * rr * Math.cos(theta), radius * rr * Math.sin(theta), 0];
    localDir = coneDirection(shape.angle, random);
  } else if (type === 8) {
    // ConeVolume: volume along local +Z. With angle 0 it is the native
    // cylinder (constant radius); larger angles taper to the cone tip.
    const length = Math.max(0, shape.length);
    const z = random() * length;
    const frac = length > 0 ? z / length : 0;
    const shrink = shape.angle > 1e-4 ? Math.max(0, 1 - frac) : 1;
    const rr = Math.sqrt(Math.max(0, lerp((1 - thickness) * (1 - thickness), 1, random())));
    const theta = random() * TWO_PI;
    geo = [radius * shrink * rr * Math.cos(theta), radius * shrink * rr * Math.sin(theta), z];
    localDir = coneDirection(shape.angle, random);
  } else if (type === 5) {
    // Box volume; ShapeModule.scale is the full box extent (matching the
    // recovered CJ_fire sheet and puff box dimensions).
    geo = [random() - 0.5, random() - 0.5, random() - 0.5];
    localDir = [0, 0, 1];
  } else if (type === 10) {
    // Circle: emit over the disk in local XY; particles move in its plane
    // radially outwards (negative Start Speed reverses them inward).
    const inner = 1 - thickness;
    const rr = Math.sqrt(Math.max(0, lerp(inner * inner, 1, random())));
    const arc = clamp(shape.arc, 0, 360);
    const theta = arc >= 360
      ? random() * TWO_PI
      : ((random() - 0.5) * arc * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    geo = [radius * rr * cos, radius * rr * sin, 0];
    localDir = [cos, sin, 0];
  } else if (type === 12) {
    // SingleSidedEdge: line segment along local X, emitted along local +Y.
    geo = [radius * (random() * 2 - 1), 0, 0];
    localDir = [0, 1, 0];
  } else {
    geo = [0, 0, 0];
    localDir = coneDirection(shape.angle, random);
  }
  if (shape.randomPositionAmount > 0) {
    const a = shape.randomPositionAmount;
    geo = [geo[0] + (random() * 2 - 1) * a,
      geo[1] + (random() * 2 - 1) * a,
      geo[2] + (random() * 2 - 1) * a];
  }
  let dir = normalize(localDir);
  if (shape.randomDirectionAmount > 0) {
    const r = randomUnitVector(random);
    const u = clamp(shape.randomDirectionAmount, 0, 1);
    dir = normalize([lerp(dir[0], r[0], u), lerp(dir[1], r[1], u), lerp(dir[2], r[2], u)]);
  }
  if (shape.sphericalDirectionAmount > 0) {
    const radial = normalize(geo);
    const u = clamp(shape.sphericalDirectionAmount, 0, 1);
    dir = normalize([
      lerp(dir[0], radial[0], u),
      lerp(dir[1], radial[1], u),
      lerp(dir[2], radial[2], u),
    ]);
  }
  const scaledGeo: Vec3 = [geo[0] * shapeScale[0], geo[1] * shapeScale[1], geo[2] * shapeScale[2]];
  const rotatedGeo = qRot(shapeRot, scaledGeo);
  const localPoint: Vec3 = [
    shape.position[0] + rotatedGeo[0],
    shape.position[1] + rotatedGeo[1],
    shape.position[2] + rotatedGeo[2],
  ];
  const worldOffset = qRot(emitterRot, localPoint);
  const { renderScale } = spec;
  const px = (spec.anchor[0] - 0.5) * STAGE_WIDTH + worldOffset[0] * renderScale;
  const py = (0.5 - spec.anchor[1]) * STAGE_HEIGHT + worldOffset[1] * renderScale;
  const pz = worldOffset[2] * renderScale;
  const fraction = spec.lengthSeconds > 0 && emissionAge > 0
    ? clamp(emissionAge / spec.lengthSeconds, 0, 1) : 0;
  const rawSpeed = sampleKeysPair(
    spec.speedKeysMax,
    spec.speedKeysMin,
    spec.speed[0],
    spec.speed[1],
    fraction,
    random(),
  );
  const worldDir = qRot(emitterRot, qRot(shapeRot, dir));
  const speedPx = rawSpeed * renderScale;
  return {
    px,
    py,
    pz,
    vx: worldDir[0] * speedPx,
    vy: worldDir[1] * speedPx,
    vz: worldDir[2] * speedPx,
  };
}

export interface SimParticle {
  age: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
  size: number;
  sizeY: number;
  sizeZ: number;
  startColor: RGBA;
  curveBias: number;
  noiseBias: number;
  rotation: number;
  spin: number;
  phase: number;
  tileRow: number;
  flipU: boolean;
  flipV: boolean;
  clampMagnitude: number;
  clampDrag: number;
}

export interface SimPool {
  code: string;
  spec: FxParticleSpec;
  particles: SimParticle[];
  carry: number;
  /** Per-burst number of cycle occurrences already fired. */
  burstFired: number[];
  random: () => number;
  /** Simulation time relative to the native StartDelay (negative before it). */
  age: number;
  start: number;
  /** Index of the descriptor particle layer when presentation tuning replaced `spec`. */
  specIndex?: number;
}

export interface WarmResult {
  particles: SimParticle[];
  carry: number;
  burstFired: number[];
}

/** Create a runtime pool with the native startDelay sampled once. */
export function createSimPool(
  code: string,
  spec: FxParticleSpec,
  seed: number,
  start = 0,
  specIndex?: number,
): SimPool {
  const random = createSeededRandom(seed);
  const delay = spec.startDelay[0] === spec.startDelay[1]
    ? spec.startDelay[0]
    : sampleRange(spec.startDelay[0], spec.startDelay[1], random);
  return {
    code,
    spec,
    particles: [],
    carry: 0,
    burstFired: [],
    random,
    age: -delay,
    start,
    ...(specIndex === undefined ? {} : { specIndex }),
  };
}

export interface SpawnOrigin {
  readonly px: number;
  readonly py: number;
  readonly pz: number;
}

export function spawnParticle(
  code: string,
  spec: FxParticleSpec,
  random: () => number,
  emissionAge = 0,
  origin?: SpawnOrigin,
): SimParticle {
  const sample = sampleNativeSpawn(spec, random, emissionAge);
  const maxLife = sampleKeysPair(
    spec.lifeKeysMax,
    spec.lifeKeysMin,
    spec.life[0],
    spec.life[1],
    spec.lifeKeysMax ? random() : 0,
    random(),
  );
  const size = lerp(spec.size[0], spec.size[1], random());
  const sizeY = spec.size3D ? lerp(spec.sizeY[0], spec.sizeY[1], random()) : size;
  let sizeZ = size;
  if (spec.size3D) {
    const { startSizeZ } = spec;
    const minSizeZ = startSizeZ ? startSizeZ[0] : size;
    const maxSizeZ = startSizeZ ? startSizeZ[1] : size;
    sizeZ = lerp(minSizeZ, maxSizeZ, random());
  }
  const colorMix = random();
  const startColor: RGBA = [
    lerp(spec.startColorMin[0], spec.startColorMax[0], colorMix),
    lerp(spec.startColorMin[1], spec.startColorMax[1], colorMix),
    lerp(spec.startColorMin[2], spec.startColorMax[2], colorMix),
    lerp(spec.startColorMin[3], spec.startColorMax[3], colorMix),
  ];
  const emitterRot = spec.emitterRotation ?? IDENTITY_QUAT;
  let ax = 0;
  let ay = -spec.gravity * 9.81 * spec.renderScale;
  let az = 0;
  if (spec.forceEnabled) {
    const fx = sampleRange(spec.forceX[0], spec.forceX[1], random) * spec.renderScale;
    const fy = sampleRange(spec.forceY[0], spec.forceY[1], random) * spec.renderScale;
    const fz = sampleRange(spec.forceZ[0], spec.forceZ[1], random) * spec.renderScale;
    const force = spec.forceWorldSpace ? [fx, fy, fz] as Vec3 : qRot(emitterRot, [fx, fy, fz]);
    ax += force[0];
    ay += force[1];
    az += force[2];
  }
  let spin = 0;
  if (spec.rotationEnabled) {
    if (spec.rotationSeparateAxes) {
      spin = sampleRange(spec.rotationZ[0], spec.rotationZ[1], random);
    } else if (spec.rotationKeys && spec.rotationKeys.length > 0) {
      const maxVelocity = spec.rotationVelocity[1];
      const val = sampleUiCurve(spec.rotationKeys, 0, maxVelocity) ?? maxVelocity;
      const minVelocity = spec.rotationVelocity[0];
      const minVal = spec.rotationKeysMin && spec.rotationKeysMin.length > 0
        ? sampleUiCurve(spec.rotationKeysMin, 0, minVelocity) ?? minVelocity
        : minVelocity;
      spin = lerp(minVal, val, random());
    } else {
      spin = sampleRange(spec.rotationVelocity[0], spec.rotationVelocity[1], random);
    }
  }
  if (spec.randomizeRotationDirection > 0 && random() < 0.5) spin = -spin;
  const rotation = lerp(spec.startRotation[0], spec.startRotation[1], random());
  let tileRow = spec.atlas ? Math.min(Math.max(1, spec.atlas.tilesY) - 1, spec.atlas.rowIndex) : 0;
  if (spec.atlas && spec.atlas.animationType === 1 && spec.atlas.randomRow) {
    tileRow = Math.floor(random() * Math.max(1, spec.atlas.tilesY));
  }
  const flipU = spec.atlas ? random() < spec.atlas.flipU : false;
  const flipV = spec.atlas ? random() < spec.atlas.flipV : false;
  const { clampVelocity } = spec;
  const clampMagnitude = clampVelocity.enabled
    ? lerp(clampVelocity.magnitudeMin, clampVelocity.magnitudeMax, random()) * spec.renderScale : 0;
  const clampDrag = clampVelocity.enabled
    ? lerp(clampVelocity.dragMin, clampVelocity.dragMax, random()) : 0;
  return {
    age: 0,
    maxLife: Math.max(1e-4, maxLife),
    px: origin ? origin.px : sample.px,
    py: origin ? origin.py : sample.py,
    pz: origin ? origin.pz : sample.pz,
    vx: sample.vx,
    vy: sample.vy,
    vz: sample.vz,
    ax,
    ay,
    az,
    size,
    sizeY,
    sizeZ,
    startColor,
    curveBias: random(),
    noiseBias: random(),
    rotation,
    spin,
    phase: random() * TWO_PI,
    tileRow,
    flipU,
    flipV,
    clampMagnitude,
    clampDrag,
  };
}

function sampleRate(spec: FxParticleSpec, simAge: number, random: () => number): number {
  if (!spec.emissionEnabled) return 0;
  if (spec.rateKeys && spec.rateKeys.length > 0) {
    const fraction = spec.lengthSeconds > 0 ? clamp(simAge / spec.lengthSeconds, 0, 1) : 1;
    if (spec.rateMode === 2 && spec.rateKeysMin && spec.rateKeysMin.length > 0) {
      const maxRate = sampleUiCurve(spec.rateKeys, fraction, spec.rateMax) ?? spec.rateMax;
      const minRate = sampleUiCurve(spec.rateKeysMin, fraction, spec.rateMin) ?? spec.rateMin;
      return Math.max(0, lerp(minRate, maxRate, random()));
    }
    return Math.max(0, sampleUiCurve(spec.rateKeys, fraction, spec.rateMax) ?? spec.rateMax);
  }
  return spec.rateMax > spec.rateMin
    ? Math.max(0, lerp(spec.rateMin, spec.rateMax, random()))
    : Math.max(0, spec.rateMax);
}

function burstCount(burst: FxBurstSpec, random: () => number, fraction: number): number {
  if (burst.countKeysMax && burst.countKeysMax.length > 1) {
    const maxCount = sampleUiCurve(
      burst.countKeysMax,
      fraction,
      burst.countMax,
    ) ?? burst.countMax;
    return Math.max(0, maxCount);
  }
  return lerp(burst.countMin, burst.countMax, random());
}

function fireBurst(
  pool: SimPool,
  burst: FxBurstSpec,
  emissionAge: number,
  onSpawn?: (particle: SimParticle) => void,
): void {
  const scale = 1;
  let count = Math.floor(burstCount(burst, pool.random, 0) * scale);
  if (burst.probability < 1) {
    let hits = 0;
    for (let i = 0; i < count; i += 1) if (pool.random() < burst.probability) hits += 1;
    count = hits;
  }
  for (let i = 0; i < count && pool.particles.length < pool.spec.maxParticles; i += 1) {
    const particle = spawnParticle(pool.code, pool.spec, pool.random, emissionAge);
    pool.particles.push(particle);
    onSpawn?.(particle);
  }
}

function burstOccurrences(burst: FxBurstSpec): number[] {
  const cycles = Math.max(1, Math.floor(burst.cycleCount || 1));
  const interval = burst.repeatInterval > 0 ? burst.repeatInterval : 0;
  const times: number[] = [];
  for (let i = 0; i < cycles; i += 1) {
    times.push(burst.time + (interval > 0 ? i * interval : 0));
    if (interval <= 0) break;
  }
  return times;
}

function applyVelocityOverLifetime(
  spec: FxParticleSpec,
  particle: SimParticle,
  step: number,
): SimParticle {
  const p = { ...particle };
  if (!spec.velocityEnabled) return p;
  const t = clamp(p.age / p.maxLife, 0, 1);
  const emitterRot = spec.emitterRotation ?? IDENTITY_QUAT;
  if (spec.velocitySeparateAxes) {
    const vx = sampleRange(spec.velocityX[0], spec.velocityX[1], p.noiseBias);
    const vy = sampleRange(spec.velocityY[0], spec.velocityY[1], p.noiseBias);
    const vz = sampleRange(spec.velocityZ[0], spec.velocityZ[1], p.noiseBias);
    const local = spec.velocityWorldSpace
      ? [vx, vy, vz] as Vec3
      : qRot(emitterRot, [vx, vy, vz]);
    p.px += local[0] * spec.renderScale * step;
    p.py += local[1] * spec.renderScale * step;
  } else if (spec.velocitySpeedModifierKeys && spec.velocitySpeedModifierKeys.length > 0) {
    const maxMod = sampleUiCurve(
      spec.velocitySpeedModifierKeys,
      t,
      spec.velocitySpeedModifier[1],
    ) ?? 1;
    const minMod = sampleUiCurve(
      spec.velocitySpeedModifierKeys,
      t,
      spec.velocitySpeedModifier[0],
    ) ?? maxMod;
    const mod = lerp(minMod, maxMod, p.noiseBias);
    p.vx *= mod;
    p.vy *= mod;
    p.vz *= mod;
  }
  if (spec.velocityRadial[0] !== 0 || spec.velocityRadial[1] !== 0) {
    const radial = sampleRange(spec.velocityRadial[0], spec.velocityRadial[1], p.noiseBias);
    const len = Math.hypot(
      p.px - (spec.anchor[0] - 0.5) * STAGE_WIDTH,
      p.py - (0.5 - spec.anchor[1]) * STAGE_HEIGHT,
    ) || 1;
    p.px += ((p.px - (spec.anchor[0] - 0.5) * STAGE_WIDTH) / len) * radial * step;
    p.py += ((p.py - (0.5 - spec.anchor[1]) * STAGE_HEIGHT) / len) * radial * step;
  }
  return p;
}

function advanceParticles(
  spec: FxParticleSpec,
  particles: SimParticle[],
  step: number,
): SimParticle[] {
  const kept: SimParticle[] = [];
  const clampSpec = spec.clampVelocity;
  particles.forEach((particle) => {
    const nextAge = particle.age + step;
    if (nextAge >= particle.maxLife) return;
    const p = applyVelocityOverLifetime(spec, particle, step);
    p.vx += p.ax * step;
    p.vy += p.ay * step;
    p.vz += p.az * step;
    if (clampSpec.enabled) {
      if (p.clampDrag > 0) {
        const dragFactor = Math.exp(-p.clampDrag * step * (clampSpec.multiplyDragByParticleVelocity
          ? Math.hypot(p.vx, p.vy) : 1));
        p.vx *= dragFactor;
        p.vy *= dragFactor;
      }
      if (clampSpec.separateAxis) {
        const limits = [p.clampMagnitude, p.clampMagnitude, p.clampMagnitude];
        const velocities = [p.vx, p.vy, p.vz];
        for (let i = 0; i < 3; i += 1) {
          if (Math.abs(velocities[i]) > limits[i] && limits[i] > 0) {
            velocities[i] = Math.sign(velocities[i]) * limits[i];
            if (clampSpec.dampen > 0) velocities[i] *= (1 - clampSpec.dampen) ** (step * 60);
          }
        }
        [p.vx, p.vy, p.vz] = velocities;
      } else if (p.clampMagnitude > 0) {
        const speed = Math.hypot(p.vx, p.vy, p.vz);
        if (speed > p.clampMagnitude) {
          const factor = p.clampMagnitude / speed;
          p.vx *= factor;
          p.vy *= factor;
          p.vz *= factor;
          if (clampSpec.dampen > 0) {
            const damp = Math.max(0, 1 - clampSpec.dampen) ** (step * 60);
            p.vx *= damp;
            p.vy *= damp;
            p.vz *= damp;
          }
        }
      }
    }
    p.px += p.vx * step;
    p.py += p.vy * step;
    p.pz += p.vz * step;
    p.age = nextAge;
    p.rotation += p.spin * step;
    kept.push(p);
  });
  return kept;
}

function advancePoolTick(
  source: SimPool,
  step: number,
  onSpawn?: (particle: SimParticle) => void,
): SimPool {
  const { spec } = source;
  const simAge = source.age + step;
  const pool: SimPool = {
    ...source,
    age: simAge,
    particles: [...source.particles],
    burstFired: [...source.burstFired],
  };
  if (simAge < 0) return pool;
  const emitting = spec.loop || simAge <= spec.lengthSeconds + 1e-6;
  if (emitting) {
    spec.burstDetails.forEach((burst, i) => {
      const times = burstOccurrences(burst);
      let fired = pool.burstFired[i] ?? 0;
      while (fired < times.length && times[fired] <= simAge + 1e-9) {
        fireBurst(pool, burst, simAge, onSpawn);
        fired += 1;
      }
      pool.burstFired[i] = fired;
    });
    const rate = sampleRate(spec, simAge, pool.random);
    if (rate > 0) {
      pool.carry += rate * step;
      let count = Math.floor(pool.carry);
      pool.carry -= count;
      while (count > 0 && pool.particles.length < spec.maxParticles) {
        const particle = spawnParticle(pool.code, spec, pool.random, simAge);
        pool.particles.push(particle);
        onSpawn?.(particle);
        count -= 1;
      }
    }
  }
  pool.particles = advanceParticles(spec, pool.particles, step);
  return pool;
}

/**
 * Simulate native prewarm on an existing pool: advance through its full
 * system duration at 60 Hz before the first rendered frame. Bursts, curves,
 * forces, clamp, rotation and ageing all use the pool's seeded stream.
 */
export function prewarmSimPool(pool: SimPool): SimPool {
  const step = 1 / 60;
  const total = Math.max(0, Math.round(pool.spec.lengthSeconds / step));
  let warmed = pool;
  for (let tick = 0; tick < total; tick += 1) {
    warmed = advancePoolTick(warmed, step);
  }
  return warmed;
}

/** Advance a pool by dt seconds using native 60 Hz fixed simulation sub-steps. */
export function advancePool(
  pool: SimPool,
  dt: number,
  onSpawn?: (particle: SimParticle) => void,
): SimPool {
  if (dt <= 0) return pool;
  const simRate = Math.max(0.01, Math.min(4, pool.spec.simulationSpeed || 1));
  const total = dt * simRate;
  const maxStep = 1 / 60;
  const steps = Math.max(1, Math.ceil(total / maxStep - 1e-9));
  const step = total / steps;
  let advanced = pool;
  for (let i = 0; i < steps; i += 1) {
    advanced = advancePoolTick(advanced, step, onSpawn);
  }
  return advanced;
}

/**
 * Unity prewarm: simulate the full native system duration at 60 Hz before the
 * first painted frame, including bursts, emission curves, start delay, forces,
 * clamp and lifetime.
 */
export function warmPool(code: string, spec: FxParticleSpec, random: () => number): WarmResult {
  const delay = spec.startDelay[0] === spec.startDelay[1]
    ? spec.startDelay[0]
    : lerp(spec.startDelay[0], spec.startDelay[1], random());
  const pool: SimPool = {
    code, spec, particles: [], carry: 0, burstFired: [], random, age: -delay, start: 0,
  };
  const warmed = prewarmSimPool(pool);
  return {
    particles: warmed.particles,
    carry: warmed.carry,
    burstFired: warmed.burstFired,
  };
}

/**
 * Native NoiseModule turbulence displacement (stage pixels) for one particle.
 * Uses serialized strength/frequency/octave/damping/positionAmount values and
 * a deterministic smooth value-noise field seeded by the particle phase.
 * Unity's built-in Perlin field is proprietary engine code; the parameters
 * and coherent multi-particle field follow the recovered native module.
 */
// 32-bit integer mixing for the value-noise hash needs bitwise operators.
/* eslint-disable no-bitwise */
function hash2(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1274126177) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return (h & 0xffff) / 32767.5 - 1;
}
/* eslint-enable no-bitwise */

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const ux = smooth(x - ix);
  const uy = smooth(y - iy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

export function noiseDisplacement(
  spec: FxParticleSpec,
  p: SimParticle,
): readonly [number, number, number] {
  const { noise } = spec;
  if (!noise.enabled) return [0, 0, 0];
  const posX = sampleRange(noise.positionAmount[0], noise.positionAmount[1], p.curveBias);
  if (Math.abs(posX) < 1e-7) return [0, 0, 0];
  const lifeFraction = clamp(p.age / p.maxLife, 0, 1);
  const damping = noise.damping ? (1 - 0.35 * lifeFraction) : 1;
  const baseFreq = Math.max(0.0001, noise.frequency);
  const octaves = Math.max(1, Math.min(4, Math.floor(noise.octaves)));
  const strengthScale = spec.renderScale * posX;
  const strengthX = sampleRange(
    noise.strengthMin,
    noise.strengthMax,
    p.noiseBias,
  ) * strengthScale;
  const strengthY = noise.separateAxes
    ? sampleRange(noise.strengthYMin, noise.strengthYMax, p.noiseBias) * spec.renderScale * posX
    : strengthX;
  const strengthZ = noise.separateAxes
    ? sampleRange(noise.strengthZMin, noise.strengthZMax, p.noiseBias) * spec.renderScale * posX
    : strengthX;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let freq = baseFreq;
  let amp = 1;
  const { age } = p;
  const scroll = sampleRange(noise.scrollSpeed[0], noise.scrollSpeed[1], p.noiseBias) * age;
  for (let o = 0; o < octaves; o += 1) {
    const ox = p.phase * 1.73 + age * freq * 1.7 + scroll;
    const oy = p.phase * 2.31 + age * freq * 1.3 - scroll * 0.7;
    nx += valueNoise(ox + p.px * 0.0007, oy + p.py * 0.0007, spec.seed + o * 19) * amp;
    const nyNoise = valueNoise(
      oy + 13.1 + p.px * 0.0005,
      ox - 7.3 + p.py * 0.0005,
      spec.seed + 41 + o * 19,
    );
    ny += nyNoise * amp;
    nz += valueNoise(ox * 0.8 - 5.7, oy * 0.8 + 8.1, spec.seed + 83 + o * 19) * amp;
    freq *= noise.octaveScale || 2;
    amp *= noise.octaveMultiplier || 0.5;
  }
  // Native NoiseModule strength is expressed in world units; cumulative
  // displacement grows over particle age like the previous fire turbulence.
  const scaleAge = age * damping;
  return [nx * strengthX * scaleAge, ny * strengthY * scaleAge, nz * strengthZ * scaleAge];
}

/** Final colour for a live simulated particle at its current age. */
export function particleColorAt(spec: FxParticleSpec, p: SimParticle): RGBA {
  return sampleParticleColor(spec, p.startColor, clamp(p.age / p.maxLife, 0, 1));
}
