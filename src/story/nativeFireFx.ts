/**
 * Native CJ_fire emission geometry recovered from the installed
 * `avgpicprefabseffects.ab` ParticleSystem typetrees.
 *
 * Unity simulates particles in the emitter's local space, applies the shape's
 * Position/Rotation/Scale transform, then the emitter Transform hierarchy and
 * finally `scalingMode: Hierarchy` (the prefab root scale, 100 for CJ_fire).
 * The stage is the orthographic XY projection: world +X is right and world +Y
 * is up, so normalized stage Y (top-down) is `anchorY - worldY / stageH`.
 *
 *   juyuan_hy01 (Cone, type 4): radius .898658, angle .100212°, shape scale
 *     (13,1,4) and shape rotation -90° X turn the base disk into a wide
 *     horizontal ellipse across the bottom of the stage. Its 3D start size is
 *     X 6..10 by Y 4..12 native units (hierarchy ×100).
 *   juyuan_hy02 (Box, type 5): emitter Transform is translated +1.22 Y and
 *     rotated -90° X; shape position (0,0,-6) and scale (25,0,2) become a
 *     2500×200-unit box sheet along the bottom edge, emitting along the
 *     emitter's +Z (world +Y, upward).
 *   juyuan_hx (SingleSidedEdge, type 12): radius 1 is the half-length; shape
 *     scale X 12 gives a ±12-unit (2400-unit wide) line at y=-6.03 below the
 *     stage. Unity's Edge emits along its local +Y (world up).
 *
 * No DOM/timers/I/O here. `random` is the particle pool's seeded stream.
 */
import type { FxParticleSpec } from './nativeCommonFx';

export interface FireEmissionSample {
  /** Normalized stage position (0..1, Y down) at birth. */
  readonly birthX: number;
  readonly birthY: number;
  /** Normalized stage velocity (stage widths/heights per second, Y down). */
  readonly vx: number;
  readonly vy: number;
}

type Vec3 = readonly [number, number, number];
type Quat = readonly [number, number, number, number];

const STAGE_W = 2048;
const STAGE_H = 1152;
const IDENTITY_QUAT: Quat = [0, 0, 0, 1];

function rotate(q: Quat, v: Vec3): Vec3 {
  const [qx, qy, qz, qw] = q;
  const tx = 2 * (qy * v[2] - qz * v[1]);
  const ty = 2 * (qz * v[0] - qx * v[2]);
  const tz = 2 * (qx * v[1] - qy * v[0]);
  return [
    v[0] + qw * tx + (qy * tz - qz * ty),
    v[1] + qw * ty + (qz * tx - qx * tz),
    v[2] + qw * tz + (qx * ty - qy * tx),
  ];
}

function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/** Unity Quaternion.Euler degrees (applied Z, then X, then Y). */
function eulerQuaternion(degrees: Vec3): Quat {
  const [dx, dy, dz] = degrees;
  const hx = (dx * Math.PI) / 360;
  const hy = (dy * Math.PI) / 360;
  const hz = (dz * Math.PI) / 360;
  const qx: Quat = [Math.sin(hx), 0, 0, Math.cos(hx)];
  const qy: Quat = [0, Math.sin(hy), 0, Math.cos(hy)];
  const qz: Quat = [0, 0, Math.sin(hz), Math.cos(hz)];
  return multiply(multiply(qy, qx), qz);
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/**
 * Sample one CJ_fire particle spawn in normalized stage coordinates.
 * `normalizedSpeed` is native start speed × hierarchy scale expressed in stage
 * heights per second (the runtime's normalizedSpeed convention).
 */
export function sampleFireEmission(
  spec: FxParticleSpec,
  random: () => number,
  normalizedSpeed: number,
): FireEmissionSample | null {
  const scale = spec.shapeScale ?? [1, 1, 1];
  const shapePosition = spec.shapePosition ?? [0, 0, 0];
  const shapeRotation = spec.shapeRotation
    ? eulerQuaternion(spec.shapeRotation) : IDENTITY_QUAT;
  const emitterRotation = spec.emitterRotation ?? IDENTITY_QUAT;
  const renderScale = spec.renderScale;
  const radiusNative = (spec.spawnRadius[0] * STAGE_W) / renderScale;
  const toStage = (localNative: Vec3): readonly [number, number, number] => {
    const world = rotate(emitterRotation, localNative);
    return [
      (world[0] * renderScale) / STAGE_W,
      -(world[1] * renderScale) / STAGE_H,
      (world[2] * renderScale) / STAGE_H,
    ];
  };
  const stageVelocity = (localDir: Vec3): readonly [number, number] => {
    const world = rotate(emitterRotation, rotate(shapeRotation, localDir));
    return [
      world[0] * normalizedSpeed * (STAGE_H / STAGE_W),
      -world[1] * normalizedSpeed,
    ];
  };
  let localPoint: Vec3;
  let localDirection: Vec3;
  if (spec.node === 'juyuan_hy01') {
    // Cone base disk: area-uniform sample of the radius, then shape scale and rotation.
    const rr = Math.sqrt(random());
    const od = random() * Math.PI * 2;
    const disk: Vec3 = [
      radiusNative * Math.cos(od) * rr * Math.abs(scale[0]),
      radiusNative * Math.sin(od) * rr * Math.abs(scale[1]),
      0,
    ];
    localPoint = add(shapePosition, rotate(shapeRotation, disk));
    const halfAngle = (spec.shapeAngle * Math.PI) / 360;
    const theta = halfAngle * Math.sqrt(random());
    const phi = random() * Math.PI * 2;
    // Default Cone axis is shape-local +Z; no spread uses the center line.
    localDirection = [
      Math.sin(theta) * Math.cos(phi),
      Math.sin(theta) * Math.sin(phi),
      Math.cos(theta),
    ];
  } else if (spec.node === 'juyuan_hy02') {
    // Box volume uses ShapeModule.scale as its full native extents.
    const box: Vec3 = [
      (random() * 2 - 1) * 0.5 * Math.abs(scale[0]),
      (random() * 2 - 1) * 0.5 * Math.abs(scale[1]),
      (random() * 2 - 1) * 0.5 * Math.abs(scale[2]),
    ];
    localPoint = add(shapePosition, rotate(shapeRotation, box));
    // Box emits along emitter-local +Z.
    localDirection = [0, 0, 1];
  } else if (spec.node === 'juyuan_hx') {
    // SingleSidedEdge radius is the half-length of the line segment.
    const line: Vec3 = [
      radiusNative * (random() * 2 - 1) * Math.abs(scale[0]),
      0,
      0,
    ];
    localPoint = add(shapePosition, rotate(shapeRotation, line));
    // Unity's Edge emits along the emitter's upward (+Y) direction.
    localDirection = [0, 1, 0];
  } else {
    return null;
  }
  const offset = toStage(localPoint);
  const velocity = stageVelocity(localDirection);
  return {
    birthX: spec.anchor[0] + offset[0],
    birthY: spec.anchor[1] + offset[1],
    vx: velocity[0],
    vy: velocity[1],
  };
}
