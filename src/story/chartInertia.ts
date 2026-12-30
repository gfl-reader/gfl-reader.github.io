/** Inertial panning for the stage-selection map, like native momentum scrolling. */
export interface PanVelocity {
  x: number;
  y: number;
}

/** Exponential velocity decay per second (~0.28 s time constant). */
export const CHART_INERTIA_FRICTION = 3.5;
/** Stop once coasting falls below 40 logical px/s. */
export const CHART_INERTIA_MIN_SPEED = 0.04;
/** Cap fling speed at 3200 logical px/s so short flicks stay predictable. */
export const CHART_INERTIA_MAX_SPEED = 3.2;

function clampVelocity(velocity: PanVelocity): PanVelocity {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed <= CHART_INERTIA_MAX_SPEED) {
    return velocity;
  }
  const scale = CHART_INERTIA_MAX_SPEED / speed;
  return { x: velocity.x * scale, y: velocity.y * scale };
}

/** Blend a new pan-frame delta (logical px, ms) into a smoothed velocity. */
export function smoothPanVelocity(
  previous: PanVelocity | null,
  dx: number,
  dy: number,
  dtMs: number,
): PanVelocity | null {
  if (dtMs <= 0 || dtMs > 100) {
    return null;
  }
  const instant = { x: dx / dtMs, y: dy / dtMs };
  const blend = 0.55;
  return clampVelocity(previous
    ? {
      x: previous.x * (1 - blend) + instant.x * blend,
      y: previous.y * (1 - blend) + instant.y * blend,
    }
    : instant);
}

/** One rAF step: pan delta for this frame plus the decayed velocity. */
export function chartInertiaStep(
  velocity: PanVelocity,
  dtMs: number,
): { delta: PanVelocity; next: PanVelocity; active: boolean } {
  const dt = Math.min(48, Math.max(0, dtMs));
  const decay = Math.exp(-CHART_INERTIA_FRICTION * (dt / 1000));
  const next = { x: velocity.x * decay, y: velocity.y * decay };
  return {
    delta: { x: velocity.x * dt, y: velocity.y * dt },
    next,
    active: Math.hypot(next.x, next.y) >= CHART_INERTIA_MIN_SPEED,
  };
}
