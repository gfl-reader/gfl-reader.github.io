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

interface AlignableColumnGraph {
  nodes(): string[];
  node(id: string): { x: number; y?: number; width: number } | undefined;
}

/**
 * Align every node to the right of an anchor on one clean left edge. CT's
 * Black Doll endings have different label widths; centring them on one x left
 * three ragged left edges and uneven gaps. Left edges are what the incoming
 * arrows meet, so use the widest node's existing left edge as the column.
 */
export function alignColumnLeft(
  graph: AlignableColumnGraph,
  anchorId: string,
): Map<string, number> {
  const anchor = graph.node(anchorId);
  const adjusted = new Map<string, number>();
  if (!anchor) {
    return adjusted;
  }
  const targets = graph.nodes().filter((id) => {
    const node = graph.node(id);
    return id !== anchorId && node !== undefined && node.x > anchor.x;
  });
  if (targets.length < 2) {
    return adjusted;
  }
  const columnLeft = Math.min(...targets.map((id) => {
    const node = graph.node(id)!;
    return node.x - node.width / 2;
  }));
  targets.forEach((id) => {
    const node = graph.node(id)!;
    const nextX = columnLeft + node.width / 2;
    adjusted.set(id, nextX - node.x);
    node.x = nextX;
  });
  return adjusted;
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

export function distance(left: RoutePoint, right: RoutePoint): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}

export function round(value: number): number {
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

/**
 * Build a smooth SVG path from dagre's obstacle-free route.
 *
 * Every dagre route in the catalog has the same shape: one horizontal
 * corridor row (`waypoints` all share its y). Depending on the edge, the path
 * needs to ease from the source row onto that corridor, off it to the target
 * row, or both. Each row change is always the same cubic S-curve with
 * horizontal tangents at both ends (controls at the midpoint in x), joined by
 * straight horizontal runs. Thus branches, merges, and detours all have one
 * visual language instead of mixing diagonal lines, rounded corners, and
 * curves. Starts/ends sit at node centers, hidden beneath the boxes, and every
 * visible entry is horizontal through the target's LEFT edge.
 */
export function routedNodeEdgePath(
  source: RoutedNode,
  target: RoutedNode,
  waypoints: RoutePoint[],
): string {
  const start = { x: source.x, y: source.y };
  const end = { x: target.x, y: target.y };
  const leftEdge = { x: target.x - target.width / 2, y: target.y };
  let path = `M ${round(start.x)} ${round(start.y)}`;

  if (waypoints.length === 0) {
    if (Math.abs(start.y - end.y) < 0.05) {
      return `${path} L ${round(end.x)} ${round(end.y)}`;
    }
    const middle = (start.x + leftEdge.x) / 2;
    return `${path} C ${round(middle)} ${round(start.y)} ${round(middle)} ${round(leftEdge.y)}`
      + ` ${round(leftEdge.x)} ${round(leftEdge.y)} L ${round(end.x)} ${round(end.y)}`;
  }

  const corridorY = waypoints[0].y;
  const xs = waypoints.map((point) => point.x);
  const corridorStart = Math.min(...xs);
  const corridorEnd = Math.max(...xs);
  const directGap = leftEdge.x - start.x;
  const directRise = Math.abs(leftEdge.y - start.y);

  // Same-row edges with only dagre's few-pixel jitter are straight rails.
  if (Math.abs(start.y - end.y) < 0.05 && Math.abs(corridorY - start.y) <= 12) {
    return `${path} L ${round(end.x)} ${round(end.y)}`;
  }

  // Adjacent-row branches have no useful corridor run: use one smooth cubic
  // from the source centre (hidden beneath its box, exiting through the RIGHT
  // edge) to the target's LEFT edge. Splitting these into two tiny S-curves
  // produced the wiggly hooks around CT's endings. Start at the node centre,
  // not at layout width/2: rendered node boxes can be narrower than dagre's
  // reserved width, and starting outside the real box leaves a visible gap.
  if ((corridorEnd - corridorStart <= 0.5 && directRise <= 130)
    || (directGap <= 360 && directRise <= 120)) {
    const middle = (start.x + leftEdge.x) / 2;
    return `${path} C ${round(middle)} ${round(start.y)} ${round(middle)} ${round(leftEdge.y)}`
      + ` ${round(leftEdge.x)} ${round(leftEdge.y)} L ${round(end.x)} ${round(end.y)}`;
  }

  // Source row -> corridor row (unless the source already sits on it).
  let cursor = start;
  if (Math.abs(start.y - corridorY) > 0.05) {
    const destination = { x: corridorStart, y: corridorY };
    const middle = (start.x + destination.x) / 2;
    path += ` C ${round(middle)} ${round(start.y)} ${round(middle)} ${round(destination.y)}`
      + ` ${round(destination.x)} ${round(destination.y)}`;
    cursor = destination;
  }

  // Target sits on the corridor: continue straight into its left edge.
  if (Math.abs(target.y - corridorY) < 0.05) {
    return `${path} L ${round(end.x)} ${round(end.y)}`;
  }

  // Corridor row -> target row. Start the arrival curve far enough from the
  // target for a gentle bend, staying within the clear corridor run.
  const rise = Math.abs(leftEdge.y - corridorY);
  const preferredGap = Math.max(24, Math.min(140, rise * 1.1 + 16));
  const lowestStart = Math.min(cursor.x, corridorEnd);
  const highestStart = Math.max(cursor.x, corridorEnd);
  const arrivalX = Math.min(highestStart, Math.max(lowestStart, leftEdge.x - preferredGap));
  const arrival = { x: arrivalX, y: corridorY };
  if (arrival.x > cursor.x + 0.005) {
    path += ` L ${round(arrival.x)} ${round(arrival.y)}`;
  }
  const middle = (arrival.x + leftEdge.x) / 2;
  path += ` C ${round(middle)} ${round(arrival.y)} ${round(middle)} ${round(leftEdge.y)}`
    + ` ${round(leftEdge.x)} ${round(leftEdge.y)}`;
  path += ` L ${round(end.x)} ${round(end.y)}`;
  return path;
}
