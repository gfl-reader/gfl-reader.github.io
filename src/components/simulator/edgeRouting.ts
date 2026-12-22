export interface RoutePoint {
  x: number;
  y: number;
}

export interface RoutedNode {
  x: number;
  y: number;
  width: number;
}

interface AlignableEdge {
  points?: RoutePoint[];
}

interface AlignableGraph {
  nodes(): string[];
  node(id: string): { y: number } | undefined;
  edges(): { v: string; w: string }[];
  edge(source: string, target: string): AlignableEdge | undefined;
}

/**
 * Dagre's coordinate assignment can leave two stretches of the same visual row
 * a few pixels apart (for example Isomer's Shark row at y177 and the merged
 * Above the Hubbub / Reign of Chaos row at y183.5). Align such near-identical
 * node rows to the upper row and move the dagre edge points on those rows by
 * the same amount, so routing keeps using the corrected coordinates. Real
 * branch lanes are spaced further apart than the default 8px tolerance.
 *
 * Returns the row adjustments as old y -> new y for callers/tests.
 */
export function alignNearbyRows(graph: AlignableGraph, tolerance = 8): Map<number, number> {
  const rows = new Map<number, string[]>();
  const nodeById = new Map<string, { y: number }>();
  graph.nodes().forEach((id) => {
    const node = graph.node(id);
    if (!node) {
      return;
    }
    nodeById.set(id, node);
    const existing = rows.get(node.y);
    if (existing) {
      existing.push(id);
    } else {
      rows.set(node.y, [id]);
    }
  });
  const sortedY = [...rows.keys()].sort((left, right) => left - right);
  const moved = new Map<number, number>();
  let index = 0;
  while (index < sortedY.length) {
    const targetY = sortedY[index];
    let next = index + 1;
    while (next < sortedY.length && sortedY[next] - targetY <= tolerance) {
      const oldY = sortedY[next];
      moved.set(oldY, targetY);
      rows.get(oldY)?.forEach((id) => {
        const node = nodeById.get(id);
        if (node) {
          node.y = targetY;
        }
      });
      next += 1;
    }
    index = next;
  }
  if (moved.size > 0) {
    graph.edges().forEach(({ v, w }) => {
      const points = graph.edge(v, w)?.points;
      if (!points) {
        return;
      }
      for (let pointIndex = 0; pointIndex < points.length; pointIndex += 1) {
        const point = points[pointIndex];
        let nextY = point.y;
        moved.forEach((targetY, oldY) => {
          if (Math.abs(point.y - oldY) < 0.01) {
            nextY = targetY;
          }
        });
        if (nextY !== point.y) {
          points[pointIndex] = { ...point, y: nextY };
        }
      }
    });
  }
  return moved;
}

function distance(left: RoutePoint, right: RoutePoint): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Drop duplicate and collinear points so dagre's dummy-node waypoints become one straight run. */
export function simplifyRoute(points: RoutePoint[]): RoutePoint[] {
  const unique: RoutePoint[] = [];
  points.forEach((point) => {
    const previous = unique[unique.length - 1];
    if (!previous || distance(previous, point) > 0.01) {
      unique.push(point);
    }
  });
  const result: RoutePoint[] = [];
  unique.forEach((point) => {
    while (result.length >= 2) {
      const first = result[result.length - 2];
      const second = result[result.length - 1];
      const cross = (second.x - first.x) * (point.y - second.y)
        - (second.y - first.y) * (point.x - second.x);
      const dot = (second.x - first.x) * (point.x - second.x)
        + (second.y - first.y) * (point.y - second.y);
      if (Math.abs(cross) < 0.01 && dot > 0) {
        result.pop();
      } else {
        break;
      }
    }
    result.push(point);
  });
  return result;
}

/** Draw a polyline with gently rounded bends. */
function roundedPolyline(input: RoutePoint[], radius: number): string {
  const points = simplifyRoute(input);
  if (points.length === 0) {
    return '';
  }
  if (points.length === 1) {
    return `M ${round(points[0].x)} ${round(points[0].y)}`;
  }
  let path = `M ${round(points[0].x)} ${round(points[0].y)}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];
    const incoming = distance(previous, corner);
    const outgoing = distance(corner, next);
    const trim = Math.min(radius, incoming / 2, outgoing / 2);
    if (trim < 0.01) {
      path += ` L ${round(corner.x)} ${round(corner.y)}`;
    } else {
      const before = {
        x: corner.x + ((previous.x - corner.x) / incoming) * trim,
        y: corner.y + ((previous.y - corner.y) / incoming) * trim,
      };
      const after = {
        x: corner.x + ((next.x - corner.x) / outgoing) * trim,
        y: corner.y + ((next.y - corner.y) / outgoing) * trim,
      };
      path += ` L ${round(before.x)} ${round(before.y)}`;
      path += ` Q ${round(corner.x)} ${round(corner.y)} ${round(after.x)} ${round(after.y)}`;
    }
  }
  const last = points[points.length - 1];
  path += ` L ${round(last.x)} ${round(last.y)}`;
  return path;
}

/**
 * Build a smooth SVG path from dagre's obstacle-free route.
 *
 * Starts and hidden ends sit at node centers (so lines disappear beneath the
 * node boxes). If dagre's last segment is already a horizontal approach to the
 * target's left edge, the rounded polyline is used as-is. Otherwise its final
 * diagonal/top/bottom-entry tail is replaced with a cubic curve that leaves any
 * earlier corridor horizontally and arrives at the target's LEFT edge
 * horizontally. The curve stays left of the target box, so it never crosses
 * the node it is entering. Anchors are chosen only on horizontal corridor
 * runs with enough width for a gentle bend, preventing a sharp hook near the
 * target when another edge's corridor extends to the same column.
 */
export function routedNodeEdgePath(
  source: RoutedNode,
  target: RoutedNode,
  waypoints: RoutePoint[],
  radius = 18,
): string {
  const start = { x: source.x, y: source.y };
  const end = { x: target.x, y: target.y };
  const leftEdge = { x: target.x - target.width / 2, y: target.y };
  const main = simplifyRoute([start, ...waypoints]);
  const last = main[main.length - 1];

  // Already running horizontally into the target's left side.
  if (Math.abs(last.y - target.y) < 0.5 && last.x <= leftEdge.x + 0.5) {
    return roundedPolyline([...main, end], radius);
  }

  // Start the final curve on the latest horizontal corridor run, far enough
  // from the target for a generous bend. Very short corridors are skipped in
  // favour of an earlier run; the source center is the fallback (exit right).
  let prefix: RoutePoint[] = [start];
  let anchor = start;
  let found = false;
  for (let index = main.length - 1; index >= 1; index -= 1) {
    const from = main[index - 1];
    const to = main[index];
    if (Math.abs(from.y - to.y) <= 0.05) {
      const verticalRise = Math.abs(leftEdge.y - from.y);
      const roomNeeded = Math.max(18, Math.min(64, verticalRise * 0.55));
      const preferredGap = Math.max(24, Math.min(140, verticalRise * 1.1 + 16));
      const minimumX = Math.min(from.x, to.x);
      const maximumX = Math.max(from.x, to.x);
      const anchorX = Math.min(maximumX, Math.max(minimumX, leftEdge.x - preferredGap));
      if (leftEdge.x - anchorX >= roomNeeded) {
        const progress = Math.abs(to.x - from.x) > 1e-6
          ? (anchorX - from.x) / (to.x - from.x)
          : 0;
        anchor = { x: anchorX, y: from.y + (to.y - from.y) * progress };
        prefix = [...main.slice(0, index), anchor];
        found = true;
        break;
      }
    }
  }
  if (!found) {
    prefix = [start];
    anchor = start;
  }
  const horizontalGap = Math.max(0, leftEdge.x - anchor.x);
  // Both handles share one x coordinate (< target left edge), making the
  // curve leave rightwards and arrive rightwards without crossing the target.
  const bendX = leftEdge.x - Math.min(24, horizontalGap / 2);
  let path = roundedPolyline(prefix, radius);
  path += ` C ${round(bendX)} ${round(anchor.y)}`
    + ` ${round(bendX)} ${round(leftEdge.y)}`
    + ` ${round(leftEdge.x)} ${round(leftEdge.y)}`;
  path += ` L ${round(end.x)} ${round(end.y)}`;
  return path;
}
