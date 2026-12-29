import { routedNodeEdgePath } from './edgeRouting';
import { COLUMN_GAP, NODE_HEIGHT, ROW_PITCH } from './gridMetrics';
import type { ChartEdgeInput, GridNode } from './chartLayout';

interface Point {
  x: number;
  y: number;
}

interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface Segment {
  a: Point;
  b: Point;
  box: Box;
}

interface PathGeometry {
  path: string;
  /** Dense samples along the whole path, including the parts hidden by boxes. */
  points: Point[];
  /** Samples outside every stage box, split into contiguous runs. */
  visible: Point[][];
  segments: Segment[];
  box: Box;
  length: number;
}

type RouteKind = 'direct' | 'corridor' | 'orthogonal' | 'fallback';

interface RouteRecord extends PathGeometry {
  source: GridNode;
  target: GridNode;
  kind: RouteKind;
}

interface RoutingContext {
  nodes: GridNode[];
  byId: Map<string, GridNode>;
  minRow: number;
  maxRow: number;
  columnRight: Map<number, number>;
  columnPitch: number;
  nodeCells: Map<string, GridNode[]>;
}

interface CorridorLane {
  y: number;
  kind: 'row' | 'half' | 'outer';
}

interface RouteEvaluation {
  crossings: number;
  overlap: number;
}

const EDGE_KEY_SEPARATOR = '\u0000';
/** Keep routed strokes this far from unrelated stage boxes. */
const NODE_CLEARANCE = 1.5;
/** Two unrelated strokes closer than this read as one line. */
const MERGE_DISTANCE = 1.35;
/** A parallel run this long counts as a shared rail. */
const OVERLAP_TOLERANCE = 3.5;
/** Incoming/outgoing fans may meet at their shared port. */
const SHARED_TARGET_RADIUS = 64;
const SHARED_SOURCE_RADIUS = 10;
const TURN_PENALTY = 24;
const INTERNAL_LANE_PENALTY = 96;
const CORNER_DEPARTURE_PENALTY = 160;
const OUTER_LANES_PER_SIDE = 4;
const OUTER_LANE_SPACING = 16;
const NODE_CELL_SIZE = 80;
const MAX_PREFERRED_GAP = 180;
const MIN_DEPARTURE_SPAN_RATIO = 0.45;
const MIN_DEPARTURE_RUN = 32;
const MIN_ARRIVAL_SPAN_RATIO = 0.38;
const ROUTE_CACHE_LIMIT = 96;
const ROUTE_CACHE = new Map<string, Map<string, string>>();

export function gridEdgeKey(source: string, target: string): string {
  return `${source}${EDGE_KEY_SEPARATOR}${target}`;
}

function center(node: GridNode) {
  return { x: node.x + node.width / 2, y: node.y + node.height / 2, width: node.width };
}

function distance(left: Point, right: Point): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function cubicAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const inverse = 1 - t;
  return {
    x: inverse ** 3 * p0.x + 3 * inverse ** 2 * t * p1.x
      + 3 * inverse * t ** 2 * p2.x + t ** 3 * p3.x,
    y: inverse ** 3 * p0.y + 3 * inverse ** 2 * t * p1.y
      + 3 * inverse * t ** 2 * p2.y + t ** 3 * p3.y,
  };
}

interface CubicCurve {
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
}

function cubicYAtX(curve: CubicCurve, x: number): number {
  let low = 0;
  let high = 1;
  for (let step = 0; step < 44; step += 1) {
    const middle = (low + high) / 2;
    const point = cubicAt(curve.p0, curve.p1, curve.p2, curve.p3, middle);
    if (point.x < x) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return cubicAt(curve.p0, curve.p1, curve.p2, curve.p3, (low + high) / 2).y;
}

function cubicCommand(curve: CubicCurve): string {
  return ` C ${round(curve.p1.x)} ${round(curve.p1.y)}`
    + ` ${round(curve.p2.x)} ${round(curve.p2.y)}`
    + ` ${round(curve.p3.x)} ${round(curve.p3.y)}`;
}

/**
 * Build the smooth departure from a source centre (hidden beneath its box) to
 * a point `end` to the right, arriving there horizontally. The preferred
 * single S-curve is used whenever it stays inside the source box until its
 * right border, so the visible line always emerges from the right side.
 * Steeper branches bend first inside the hidden half of the box to the
 * right-hand corner, then continue as one continuous, convex sweep. Both
 * pieces share the same tangent at the border, so there is no kink or abrupt
 * hook at the box edge.
 */
function exitCurves(source: GridNode, end: Point, assignedExitY?: number): CubicCurve[] {
  const start = center(source);
  const startPoint = { x: start.x, y: start.y };
  const right = source.x + source.width;
  const middle = (start.x + end.x) / 2;
  const legacy: CubicCurve = {
    p0: startPoint,
    p1: { x: middle, y: start.y },
    p2: { x: middle, y: end.y },
    p3: end,
  };
  const yAtRight = cubicYAtX(legacy, right);
  const inside = yAtRight >= source.y + 0.25
    && yAtRight <= source.y + source.height - 0.25;
  // A standard symmetric S-curve is already the cleanest branch start when
  // it leaves the box through the right border. Fan-out branches still have
  // to honour their assigned border exit, though: a legacy curve that ignores
  // it can collide with a sibling's exit and push that sibling onto a detour
  // through the neighbour's row. Solve one horizontal-tangent cubic through
  // the assigned exit instead; only tolerate a legacy curve already at it.
  if (inside && assignedExitY !== undefined
    && Math.abs(yAtRight - assignedExitY) > 1.5) {
    let low = 0;
    let high = 1;
    for (let step = 0; step < 44; step += 1) {
      const probe = (low + high) / 2;
      const inverse = 1 - probe;
      const y = start.y * (inverse ** 3 + 3 * inverse ** 2 * probe)
        + end.y * (3 * inverse * probe ** 2 + probe ** 3);
      if ((end.y > start.y && y < assignedExitY)
        || (end.y < start.y && y > assignedExitY)) {
        low = probe;
      } else {
        high = probe;
      }
    }
    const t = (low + high) / 2;
    const inverse = 1 - t;
    const controlX = (
      right - start.x * inverse ** 3 - end.x * t ** 3
    ) / (3 * t * inverse);
    if (controlX > start.x && controlX < end.x) {
      return [{
        p0: startPoint,
        p1: { x: controlX, y: start.y },
        p2: { x: controlX, y: end.y },
        p3: end,
      }];
    }
  }
  if (inside || end.x <= right + 0.01) {
    return [legacy];
  }
  const upward = end.y < start.y;
  const exitY = assignedExitY ?? (upward ? source.y : source.y + source.height);
  const exitPoint = { x: right, y: exitY };
  const horizontalSpan = right - start.x;
  const deltaX = end.x - right;
  const deltaY = end.y - exitY;
  const slope = deltaY / deltaX;
  const length = Math.hypot(1, slope);
  const unitX = 1 / length;
  const unitY = slope / length;
  const boundaryRoom = unitY < 0
    ? source.y + source.height - exitY
    : exitY - source.y;
  const centerDistance = Math.abs(exitY - start.y);
  const room = centerDistance > 0.5
    ? Math.min(boundaryRoom, centerDistance)
    : boundaryRoom;
  const hiddenTangent = Math.max(2, Math.min(
    horizontalSpan * 0.22,
    (room * 0.9) / Math.max(0.01, Math.abs(unitY)),
  ));
  const hidden: CubicCurve = {
    p0: startPoint,
    p1: { x: start.x + horizontalSpan * 0.55, y: start.y },
    p2: { x: right - unitX * hiddenTangent, y: exitY - unitY * hiddenTangent },
    p3: exitPoint,
  };
  const visibleTangent = Math.min(
    (deltaX * 0.42) / unitX,
    (Math.abs(deltaY) / Math.max(0.0001, Math.abs(unitY))) * 0.8,
  );
  const visible: CubicCurve = {
    p0: exitPoint,
    p1: { x: right + unitX * visibleTangent, y: exitY + unitY * visibleTangent },
    p2: { x: end.x - deltaX * 0.34, y: end.y },
    p3: end,
  };
  return [hidden, visible];
}

/**
 * A fan-out exit point only applies when the branch actually heads toward
 * that side of the source. Corridor detours that turn the other way use the
 * matching corner so the hidden and visible pieces share one tangent.
 */
function corridorExitY(
  source: GridNode,
  laneY: number,
  assignedExitY?: number,
): number | undefined {
  if (assignedExitY === undefined) {
    return undefined;
  }
  const startY = source.y + source.height / 2;
  if (laneY < startY && assignedExitY > startY) {
    return undefined;
  }
  if (laneY > startY && assignedExitY < startY) {
    return undefined;
  }
  return assignedExitY;
}

/** Sample the router's own M/L/C output at roughly one pixel per step. */
function samplePath(path: string): Point[] {
  const tokens = path.trim().split(/\s+/);
  const points: Point[] = [];
  let index = 0;
  let cursor: Point = { x: 0, y: 0 };
  const push = (point: Point) => {
    const previous = points[points.length - 1];
    if (!previous || distance(previous, point) > 0.001) {
      points.push(point);
    }
  };
  while (index < tokens.length) {
    const command = tokens[index];
    index += 1;
    const x = Number(tokens[index]);
    const y = Number(tokens[index + 1]);
    index += 2;
    if (command === 'M') {
      cursor = { x, y };
      push(cursor);
    } else if (command === 'L') {
      const next = { x, y };
      const steps = Math.max(1, Math.ceil(distance(cursor, next)));
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        push({ x: cursor.x + (next.x - cursor.x) * t, y: cursor.y + (next.y - cursor.y) * t });
      }
      cursor = next;
    } else if (command === 'C') {
      const p1 = { x, y };
      const p2 = { x: Number(tokens[index]), y: Number(tokens[index + 1]) };
      const p3 = { x: Number(tokens[index + 2]), y: Number(tokens[index + 3]) };
      index += 4;
      const p0 = cursor;
      const estimate = distance(p0, p1) + distance(p1, p2) + distance(p2, p3);
      const steps = Math.max(28, Math.min(420, Math.ceil(estimate / 1.1)));
      for (let step = 1; step <= steps; step += 1) {
        push(cubicAt(p0, p1, p2, p3, step / steps));
      }
      cursor = p3;
    } else {
      throw new Error(`Unsupported SVG path command: ${command}`);
    }
  }
  return points;
}

function insideBox(point: Point, box: Box): boolean {
  return point.x >= box.minX && point.x <= box.maxX
    && point.y >= box.minY && point.y <= box.maxY;
}

function nodeBox(node: GridNode): Box {
  return {
    minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height,
  };
}

function geometryOf(path: string, boxes: Box[]): PathGeometry {
  const points = samplePath(path);
  const box: Box = {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  };
  let length = 0;
  points.forEach((point, index) => {
    box.minX = Math.min(box.minX, point.x);
    box.minY = Math.min(box.minY, point.y);
    box.maxX = Math.max(box.maxX, point.x);
    box.maxY = Math.max(box.maxY, point.y);
    if (index > 0) {
      length += distance(points[index - 1], point);
    }
  });
  const visible: Point[][] = [];
  let run: Point[] = [];
  points.forEach((point) => {
    if (boxes.some((stage) => insideBox(point, stage))) {
      if (run.length > 1) {
        visible.push(run);
      }
      run = [];
    } else {
      run.push(point);
    }
  });
  if (run.length > 1) {
    visible.push(run);
  }
  const segments: Segment[] = [];
  visible.forEach((visibleRun) => {
    for (let index = 0; index + 1 < visibleRun.length; index += 1) {
      const a = visibleRun[index];
      const b = visibleRun[index + 1];
      segments.push({
        a,
        b,
        box: {
          minX: Math.min(a.x, b.x),
          minY: Math.min(a.y, b.y),
          maxX: Math.max(a.x, b.x),
          maxY: Math.max(a.y, b.y),
        },
      });
    }
  });
  return {
    path, points, visible, segments, box, length,
  };
}

function contextFor(nodes: GridNode[]): RoutingContext {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const columnRight = new Map<number, number>();
  nodes.forEach((node) => {
    columnRight.set(node.column, Math.max(columnRight.get(node.column) ?? 0, node.x + node.width));
  });
  const rows = nodes.map((node) => node.row);
  const pitch = nodes[0]?.columnPitch ?? 0;
  const nodeCells = new Map<string, GridNode[]>();
  nodes.forEach((node) => {
    const minX = Math.floor((node.x - NODE_CLEARANCE) / NODE_CELL_SIZE);
    const maxX = Math.floor((node.x + node.width + NODE_CLEARANCE) / NODE_CELL_SIZE);
    const minY = Math.floor((node.y - NODE_CLEARANCE) / NODE_CELL_SIZE);
    const maxY = Math.floor((node.y + node.height + NODE_CLEARANCE) / NODE_CELL_SIZE);
    for (let cellX = minX; cellX <= maxX; cellX += 1) {
      for (let cellY = minY; cellY <= maxY; cellY += 1) {
        const key = `${cellX},${cellY}`;
        let bucket = nodeCells.get(key);
        if (!bucket) {
          bucket = [];
          nodeCells.set(key, bucket);
        }
        bucket.push(node);
      }
    }
  });
  return {
    nodes,
    byId,
    minRow: rows.length > 0 ? Math.min(...rows) : 0,
    maxRow: rows.length > 0 ? Math.max(...rows) : 0,
    columnRight,
    columnPitch: pitch,
    nodeCells,
  };
}

function hitsStageBox(
  points: Point[],
  context: RoutingContext,
  source: GridNode,
  target: GridNode,
): boolean {
  const others = context.nodes.filter((node) => node.id !== source.id && node.id !== target.id);
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    for (let other = 0; other < others.length; other += 1) {
      const node = others[other];
      if (point.x > node.x - NODE_CLEARANCE
        && point.x < node.x + node.width + NODE_CLEARANCE
        && point.y > node.y - NODE_CLEARANCE
        && point.y < node.y + node.height + NODE_CLEARANCE) {
        return true;
      }
    }
  }
  return false;
}

function distanceToSegment(point: Point, segment: Segment): number {
  const dx = segment.b.x - segment.a.x;
  const dy = segment.b.y - segment.a.y;
  const squared = dx * dx + dy * dy;
  const projected = ((point.x - segment.a.x) * dx + (point.y - segment.a.y) * dy) / squared;
  let t = squared === 0 ? 0 : projected;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(point.x - (segment.a.x + t * dx), point.y - (segment.a.y + t * dy));
}

function tangentAt(run: Point[], index: number): Point {
  const before = run[Math.max(0, index - 1)];
  const after = run[Math.min(run.length - 1, index + 1)];
  return { x: after.x - before.x, y: after.y - before.y };
}

function isEndpointConvergence(
  point: Point,
  candidate: RouteRecord,
  reserved: RouteRecord,
): boolean {
  if (candidate.target.id === reserved.target.id) {
    const port = center(reserved.target);
    if (distance(point, { x: reserved.target.x, y: port.y }) <= SHARED_TARGET_RADIUS) {
      return true;
    }
  }
  if (candidate.source.id === reserved.source.id) {
    const port = {
      x: reserved.source.x + reserved.source.width,
      y: reserved.source.y + reserved.source.height / 2,
    };
    if (distance(point, port) <= SHARED_SOURCE_RADIUS) {
      return true;
    }
  }
  return false;
}

interface IndexedSegment extends Segment {
  routeIndex: number;
}

interface SegmentIndex {
  cells: Map<string, IndexedSegment[]>;
  size: number;
}

function cellKey(x: number, y: number, size: number): string {
  return `${Math.floor(x / size)},${Math.floor(y / size)}`;
}

function indexRoute(index: SegmentIndex, route: RouteRecord, routeIndex: number) {
  route.segments.forEach((segment) => {
    const minX = Math.floor((segment.box.minX - MERGE_DISTANCE) / index.size);
    const maxX = Math.floor((segment.box.maxX + MERGE_DISTANCE) / index.size);
    const minY = Math.floor((segment.box.minY - MERGE_DISTANCE) / index.size);
    const maxY = Math.floor((segment.box.maxY + MERGE_DISTANCE) / index.size);
    for (let cellX = minX; cellX <= maxX; cellX += 1) {
      for (let cellY = minY; cellY <= maxY; cellY += 1) {
        const key = `${cellX},${cellY}`;
        let bucket = index.cells.get(key);
        if (!bucket) {
          bucket = [];
          index.cells.set(key, bucket);
        }
        bucket.push({ ...segment, routeIndex });
      }
    }
  });
}

interface EncounterState {
  crossing: boolean;
  parallelRun: number;
  lastPoint: number;
}

/**
 * Compare a candidate with the routes already placed. The result counts
 * transverse crossings and the length of near-parallel shared rails; both are
 * zero for a clean route. Fans into one target (or out of one source) are
 * allowed to converge at their shared port.
 */
function evaluateRoute(
  candidate: RouteRecord,
  reserved: RouteRecord[],
  index: SegmentIndex,
): RouteEvaluation {
  let crossings = 0;
  let overlap = 0;
  const states = new Map<number, EncounterState>();
  let pointOrdinal = 0;
  candidate.visible.forEach((run) => {
    for (let pointIndex = 0; pointIndex < run.length; pointIndex += 1) {
      pointOrdinal += 1;
      const point = run[pointIndex];
      const bucket = index.cells.get(cellKey(point.x, point.y, index.size));
      if (bucket) {
        let nearest = MERGE_DISTANCE;
        let nearestSegment: IndexedSegment | null = null;
        for (let entry = 0; entry < bucket.length; entry += 1) {
          const segment = bucket[entry];
          const outside = point.x < segment.box.minX - nearest
            || point.x > segment.box.maxX + nearest
            || point.y < segment.box.minY - nearest
            || point.y > segment.box.maxY + nearest;
          if (!outside) {
            const gap = distanceToSegment(point, segment);
            if (gap < nearest) {
              nearest = gap;
              nearestSegment = segment;
            }
          }
        }
        if (nearestSegment) {
          const existing = reserved[nearestSegment.routeIndex];
          if (!isEndpointConvergence(point, candidate, existing)) {
            let state = states.get(nearestSegment.routeIndex);
            if (!state) {
              state = { crossing: false, parallelRun: 0, lastPoint: 0 };
              states.set(nearestSegment.routeIndex, state);
            }
            if (state.lastPoint !== pointOrdinal - 1) {
              state.crossing = false;
              state.parallelRun = 0;
            }
            state.lastPoint = pointOrdinal;
            const candidateDirection = tangentAt(run, pointIndex);
            const reservedDirection = {
              x: nearestSegment.b.x - nearestSegment.a.x,
              y: nearestSegment.b.y - nearestSegment.a.y,
            };
            const cross = Math.abs(
              candidateDirection.x * reservedDirection.y
                - candidateDirection.y * reservedDirection.x,
            );
            const dot = candidateDirection.x * reservedDirection.x
              + candidateDirection.y * reservedDirection.y;
            const angle = Math.atan2(cross, dot) * (180 / Math.PI);
            const acute = Math.min(angle, 180 - angle);
            if (acute > 10) {
              if (!state.crossing) {
                crossings += 1;
                state.crossing = true;
              }
              state.parallelRun = 0;
            } else {
              state.crossing = false;
              state.parallelRun += 1;
              overlap += 1;
            }
          }
        }
      }
    }
  });
  return { crossings, overlap: overlap > OVERLAP_TOLERANCE ? overlap : 0 };
}

function corridorLanes(context: RoutingContext): CorridorLane[] {
  const lanes: CorridorLane[] = [];
  const seen = new Set<number>();
  const add = (y: number, kind: CorridorLane['kind']) => {
    const key = Math.round(y * 100);
    if (!seen.has(key)) {
      seen.add(key);
      lanes.push({ y, kind });
    }
  };
  for (let row = context.minRow; row <= context.maxRow; row += 1) {
    add(row * ROW_PITCH + NODE_HEIGHT / 2, 'row');
  }
  for (let row = context.minRow; row < context.maxRow; row += 1) {
    add(row * ROW_PITCH + ROW_PITCH / 2 + NODE_HEIGHT / 2, 'half');
  }
  const top = context.minRow * ROW_PITCH - ROW_PITCH / 2 + NODE_HEIGHT / 2;
  const bottom = context.maxRow * ROW_PITCH + ROW_PITCH / 2 + NODE_HEIGHT / 2;
  for (let step = 0; step < OUTER_LANES_PER_SIDE; step += 1) {
    add(top - step * OUTER_LANE_SPACING, 'outer');
    add(bottom + step * OUTER_LANE_SPACING, 'outer');
  }
  return lanes;
}

function departureOptions(
  source: GridNode,
  target: GridNode,
  context: RoutingContext,
): number[] {
  const start = center(source);
  const values = new Set<number>();
  const add = (x: number) => {
    if (x > start.x + 1 && x < target.x - 1) {
      values.add(round(x));
    }
  };
  add(source.x + source.width + COLUMN_GAP / 2);
  const right = context.columnRight.get(source.column) ?? source.x + source.width;
  [8, 16, 24, 32, 48].forEach((offset) => add(right + offset));
  for (let { column } = source; column < target.column; column += 1) {
    const columnRight = context.columnRight.get(column);
    if (columnRight !== undefined) {
      const nextLeft = (column + 1) * context.columnPitch;
      add((columnRight + nextLeft) / 2);
      add(columnRight + 12);
      add(nextLeft - 12);
    }
  }
  return [...values].sort((left, rightValue) => {
    const leftDistance = Math.abs(left - (source.x + source.width + COLUMN_GAP / 2));
    const rightDistance = Math.abs(rightValue - (source.x + source.width + COLUMN_GAP / 2));
    return leftDistance - rightDistance || left - rightValue;
  });
}

/**
 * Standard horizontal-tangent S-curve into the target's left port, mirroring
 * the smooth branch curves that leave a source. Fan-ins share one arrival
 * span per target, so their curves stay nested and only meet at the port.
 */
function arrivalCurveFor(
  target: GridNode,
  laneY: number,
  arrivalX: number,
): CubicCurve | null {
  const end = center(target);
  if (Math.abs(end.y - laneY) <= 0.05) {
    return null;
  }
  const middle = (arrivalX + target.x) / 2;
  return {
    p0: { x: arrivalX, y: laneY },
    p1: { x: middle, y: laneY },
    p2: { x: middle, y: end.y },
    p3: { x: target.x, y: end.y },
  };
}

function corridorRoute(
  source: GridNode,
  target: GridNode,
  laneY: number,
  departureX: number,
  arrivalX: number,
  exitY?: number,
): string {
  const start = center(source);
  const end = center(target);
  const lane = round(laneY);
  let path = `M ${round(start.x)} ${round(start.y)}`;
  let cursorX = start.x;
  if (Math.abs(start.y - laneY) > 0.05) {
    const alignedExitY = corridorExitY(source, laneY, exitY);
    exitCurves(source, { x: departureX, y: laneY }, alignedExitY).forEach((curve) => {
      path += cubicCommand(curve);
    });
    cursorX = departureX;
  }
  if (Math.abs(end.y - laneY) <= 0.05) {
    return `${path} L ${round(end.x)} ${round(end.y)}`;
  }
  if (arrivalX > cursorX + 0.005) {
    path += ` L ${round(arrivalX)} ${lane}`;
  }
  const arrival = arrivalCurveFor(target, laneY, arrivalX);
  if (arrival) {
    path += cubicCommand(arrival);
  }
  path += ` L ${round(end.x)} ${round(end.y)}`;
  return path;
}

/**
 * Direct rail or S-curve. The visible part leaves the source's right border
 * horizontally and arrives through the target's left border horizontally.
 */
function directGridPath(source: GridNode, target: GridNode, exitY?: number): string {
  const start = center(source);
  const end = center(target);
  let path = `M ${round(start.x)} ${round(start.y)}`;
  if (Math.abs(start.y - end.y) <= 0.05) {
    return `${path} L ${round(end.x)} ${round(end.y)}`;
  }
  exitCurves(
    source,
    { x: target.x, y: end.y },
    corridorExitY(source, end.y, exitY),
  ).forEach((curve) => {
    path += cubicCommand(curve);
  });
  path += ` L ${round(end.x)} ${round(end.y)}`;
  return path;
}

function arrivalStartOptions(
  target: GridNode,
  laneY: number,
  forcedArrivalX?: number,
): number[] {
  const targetCenter = center(target);
  const rise = Math.abs(targetCenter.y - laneY);
  if (rise <= 0.05) {
    return [target.x];
  }
  if (forcedArrivalX !== undefined) {
    return [round(forcedArrivalX)];
  }
  const preferredGap = Math.max(24, Math.min(MAX_PREFERRED_GAP, rise * 1.1 + 16));
  const preferred = target.x - preferredGap;
  const minimumSpan = Math.max(20, rise * MIN_ARRIVAL_SPAN_RATIO);
  const values = new Set<number>();
  const add = (x: number) => {
    if (x > 0) {
      values.add(round(x));
    }
  };
  add(preferred);
  // Earlier starts give a wider, gentler bend. Later starts keep the line on
  // its lane longer when a neighbour or box needs the clearance, but never so
  // late that the arrival becomes a sudden near-vertical hook.
  [24, 48, 80, 120, 160, 220].forEach((extra) => add(preferred - extra));
  [24, 48, 72, 96, 120, 144, 168].forEach((extra) => {
    if (preferredGap - extra >= minimumSpan - 0.01) {
      add(preferred + extra);
    }
  });
  return [...values]
    .filter((x) => x <= target.x - minimumSpan + 0.01)
    .sort((left, rightValue) => (
      Math.abs(left - preferred) - Math.abs(rightValue - preferred) || rightValue - left
    ));
}

function internalLanePenalty(source: GridNode, target: GridNode, laneY: number): number {
  const start = center(source);
  const end = center(target);
  const low = Math.min(start.y, end.y);
  const high = Math.max(start.y, end.y);
  return laneY > low + 0.05 && laneY < high - 0.05 ? INTERNAL_LANE_PENALTY : 0;
}

function pointHitsStage(
  point: Point,
  context: RoutingContext,
  source: GridNode,
  target: GridNode,
): boolean {
  const bucket = context.nodeCells.get(cellKey(point.x, point.y, NODE_CELL_SIZE));
  if (!bucket) {
    return false;
  }
  for (let index = 0; index < bucket.length; index += 1) {
    const node = bucket[index];
    const isEndpoint = node.id === source.id || node.id === target.id;
    if (!isEndpoint && point.x > node.x - NODE_CLEARANCE
      && point.x < node.x + node.width + NODE_CLEARANCE
      && point.y > node.y - NODE_CLEARANCE
      && point.y < node.y + node.height + NODE_CLEARANCE) {
      return true;
    }
  }
  return false;
}

function cubicHitsStage(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  context: RoutingContext,
  source: GridNode,
  target: GridNode,
): boolean {
  const estimate = distance(p0, p1) + distance(p1, p2) + distance(p2, p3);
  const steps = Math.max(16, Math.min(96, Math.ceil(estimate / 8)));
  for (let step = 1; step <= steps; step += 1) {
    if (pointHitsStage(cubicAt(p0, p1, p2, p3, step / steps), context, source, target)) {
      return true;
    }
  }
  return false;
}

/** Cheap coarse clearance test used while enumerating corridor candidates. */
function corridorClears(
  source: GridNode,
  target: GridNode,
  context: RoutingContext,
  laneY: number,
  departureX: number,
  arrivalX: number,
  exitY?: number,
): boolean {
  const start = center(source);
  const end = center(target);
  let cursorX = start.x;
  if (Math.abs(start.y - laneY) > 0.05) {
    const alignedExitY = corridorExitY(source, laneY, exitY);
    const curves = exitCurves(source, { x: departureX, y: laneY }, alignedExitY);
    for (let index = 0; index < curves.length; index += 1) {
      const curve = curves[index];
      if (cubicHitsStage(curve.p0, curve.p1, curve.p2, curve.p3, context, source, target)) {
        return true;
      }
    }
    cursorX = departureX;
  }
  const railStart = cursorX;
  const railEnd = Math.abs(end.y - laneY) <= 0.05 ? end.x : arrivalX;
  for (let index = 0; index < context.nodes.length; index += 1) {
    const node = context.nodes[index];
    const isEndpoint = node.id === source.id || node.id === target.id;
    if (!isEndpoint && laneY > node.y - NODE_CLEARANCE
      && laneY < node.y + node.height + NODE_CLEARANCE
      && node.x + node.width + NODE_CLEARANCE > railStart
      && node.x - NODE_CLEARANCE < railEnd) {
      return true;
    }
  }
  if (Math.abs(end.y - laneY) > 0.05) {
    const arrival = arrivalCurveFor(target, laneY, arrivalX);
    const arrivalHits = arrival ? cubicHitsStage(
      arrival.p0,
      arrival.p1,
      arrival.p2,
      arrival.p3,
      context,
      source,
      target,
    ) : false;
    if (arrivalHits) {
      return true;
    }
  }
  return false;
}

function cubicLength(p0: Point, p1: Point, p2: Point, p3: Point): number {
  let total = 0;
  let previous = p0;
  for (let step = 1; step <= 12; step += 1) {
    const point = cubicAt(p0, p1, p2, p3, step / 12);
    total += distance(previous, point);
    previous = point;
  }
  return total;
}

/** Fast length estimate used only to rank candidates before building them. */
function corridorLength(
  source: GridNode,
  target: GridNode,
  laneY: number,
  departureX: number,
  arrivalX: number,
  exitY?: number,
): number {
  const start = center(source);
  const end = center(target);
  let total = 0;
  let cursorX = start.x;
  if (Math.abs(start.y - laneY) > 0.05) {
    const alignedExitY = corridorExitY(source, laneY, exitY);
    exitCurves(source, { x: departureX, y: laneY }, alignedExitY).forEach((curve) => {
      total += cubicLength(curve.p0, curve.p1, curve.p2, curve.p3);
    });
    cursorX = departureX;
  }
  if (Math.abs(end.y - laneY) <= 0.05) {
    return total + distance({ x: cursorX, y: laneY }, end);
  }
  if (arrivalX > cursorX) {
    total += arrivalX - cursorX;
  }
  const arrival = arrivalCurveFor(target, laneY, arrivalX);
  if (arrival) {
    total += cubicLength(arrival.p0, arrival.p1, arrival.p2, arrival.p3);
  }
  return total + distance({ x: target.x, y: end.y }, end);
}

interface Candidate {
  path: string;
  geometry?: PathGeometry;
  score: number;
  evaluation: RouteEvaluation;
  kind: RouteKind;
  /** True when the branch leaves on a natural S-curve, without a corner bend. */
  standard?: boolean;
}

interface LaneStream {
  first: Candidate;
  peek(): Candidate | null;
  take(): Candidate | null;
}

/**
 * Lazily enumerate the feasible routes on one horizontal lane. Each lane
 * yields its candidates cheapest-first; the caller merges the streams so it
 * only builds and collision-checks the handful of routes near the front.
 */
function createLaneStream(
  source: GridNode,
  target: GridNode,
  context: RoutingContext,
  boxes: Box[],
  lane: CorridorLane,
  exitY?: number,
  forcedArrivalX?: number,
  avoidTargetRow = false,
): LaneStream | null {
  const departures = departureOptions(source, target, context);
  const arrivals = arrivalStartOptions(target, lane.y, forcedArrivalX);
  const start = center(source);
  const end = center(target);
  if (avoidTargetRow && Math.abs(end.y - lane.y) <= 0.05) {
    return null;
  }
  const baseDeparture = source.x + source.width + COLUMN_GAP / 2;
  const lanePenalty = source.row !== target.row
    ? internalLanePenalty(source, target, lane.y)
    : 0;
  const rise = Math.abs(end.y - lane.y);
  const preferredGap = Math.max(24, Math.min(MAX_PREFERRED_GAP, rise * 1.1 + 16));
  const preferredArrival = forcedArrivalX ?? target.x - preferredGap;
  const departureCurve = Math.abs(start.y - lane.y) > 0.05;
  const arrivalCurve = rise > 0.05;
  const turns = (departureCurve ? 1 : 0) + (arrivalCurve ? 1 : 0);
  let first: Candidate | null = null;
  let pool: Candidate[] | null = null;
  let poolPosition = 0;

  const build = (departureX: number, arrivalX: number): Candidate | null => {
    const minimumArrival = departureCurve ? departureX : source.x + source.width;
    if (arrivalX < minimumArrival - 0.5) {
      return null;
    }
    if (departureCurve) {
      const boundaryY = lane.y < start.y ? source.y : source.y + source.height;
      const verticalDrop = Math.abs(lane.y - boundaryY);
      const horizontalRun = departureX - (source.x + source.width);
      if (horizontalRun < Math.max(MIN_DEPARTURE_RUN, verticalDrop * MIN_DEPARTURE_SPAN_RATIO)) {
        return null;
      }
    }
    if (corridorClears(source, target, context, lane.y, departureX, arrivalX, exitY)) {
      return null;
    }
    const path = corridorRoute(source, target, lane.y, departureX, arrivalX, exitY);
    // Keep bends close to their endpoints like the original S-curves.
    // Pure arc length would instead stretch every bend into a long
    // diagonal, because a gentle slope is marginally shorter than a
    // straight rail plus two tight turns.
    const departureDeviation = departureCurve
      ? Math.abs(departureX - baseDeparture)
      : 0;
    const arrivalDeviation = arrivalCurve
      ? Math.abs(arrivalX - preferredArrival)
      : 0;
    // A classic horizontal-tangent S-curve is always preferred when a longer
    // run-up lets it leave through the right border on its own. Only charge
    // for the corner-guided fallback once no such standard curve fits.
    const needsCornerBend = departureCurve && exitCurves(
      source,
      { x: departureX, y: lane.y },
      corridorExitY(source, lane.y, exitY),
    ).length > 1;
    const score = corridorLength(source, target, lane.y, departureX, arrivalX, exitY)
      + turns * TURN_PENALTY + lanePenalty
      + (departureDeviation + arrivalDeviation) * 0.6
      + (needsCornerBend ? CORNER_DEPARTURE_PENALTY : 0);
    return {
      path,
      score,
      standard: !needsCornerBend,
      evaluation: { crossings: 0, overlap: 0 },
      kind: 'corridor',
    };
  };

  // Pick the best-scoring first bend across every departure run-up. Trying
  // farther run-ups matters: a longer lead-in can turn a corner-forced start
  // into one clean symmetric S-curve, which reads much better than the tight
  // version close to the box.
  for (let departure = 0; departure < departures.length; departure += 1) {
    const departureX = departures[departure];
    for (let arrival = 0; arrival < arrivals.length; arrival += 1) {
      const candidate = build(departureX, arrivals[arrival]);
      if (candidate) {
        if (!first || candidate.score < first.score) {
          first = candidate;
        }
        break;
      }
    }
  }
  if (!first) {
    return null;
  }
  const firstCandidate = first;
  const finishPool = () => {
    if (!pool) {
      pool = [];
      const seen = new Set<string>([firstCandidate.path]);
      for (let departure = 0; departure < departures.length; departure += 1) {
        for (let arrival = 0; arrival < arrivals.length; arrival += 1) {
          const candidate = build(departures[departure], arrivals[arrival]);
          if (candidate && !seen.has(candidate.path)) {
            seen.add(candidate.path);
            pool.push(candidate);
          }
        }
      }
      pool.sort((left, right) => left.score - right.score);
    }
    return pool;
  };
  let firstPending = true;
  return {
    first: firstCandidate,
    peek: () => {
      if (firstPending) {
        return firstCandidate;
      }
      const candidates = finishPool();
      return candidates[poolPosition] ?? null;
    },
    take: () => {
      if (firstPending) {
        firstPending = false;
        poolPosition = 0;
        return firstCandidate;
      }
      const candidates = finishPool();
      const candidate = candidates[poolPosition] ?? null;
      poolPosition += 1;
      return candidate;
    },
  };
}

function isDirectCandidate(
  source: GridNode,
  target: GridNode,
  context: RoutingContext,
  boxes: Box[],
  exitY?: number,
): PathGeometry | null {
  const span = target.column - source.column;
  if (span <= 0) {
    return null;
  }
  const path = directGridPath(source, target, exitY);
  const geometry = geometryOf(path, boxes);
  if (hitsStageBox(geometry.points, context, source, target)) {
    return null;
  }
  return geometry;
}

function legacyPath(source: GridNode, target: GridNode, nodes: GridNode[]): string {
  const span = target.column - source.column;
  let corridorRow: number | null = null;
  const start = center(source);
  const end = center(target);
  if (span >= 2) {
    if (source.row === target.row) {
      const blocked = nodes.some((node) => (
        node.id !== source.id && node.id !== target.id
        && node.row === source.row
        && node.column > source.column && node.column < target.column
      ));
      if (blocked) {
        corridorRow = source.row - 0.5;
      }
    } else {
      const middle = (start.x + target.x) / 2;
      const p1 = { x: middle, y: start.y };
      const p2 = { x: middle, y: end.y };
      const p3 = { x: target.x, y: end.y };
      let blocked = false;
      for (let step = 1; step < 48 && !blocked; step += 1) {
        const point = cubicAt(start, p1, p2, p3, step / 48);
        blocked = nodes.some((node) => (
          node.id !== source.id && node.id !== target.id
          && point.x > node.x - 2 && point.x < node.x + node.width + 2
          && point.y > node.y - 2 && point.y < node.y + node.height + 2
        ));
      }
      if (blocked) {
        corridorRow = target.row > source.row ? target.row - 0.5 : target.row + 0.5;
      }
    }
  }
  if (corridorRow === null) {
    return routedNodeEdgePath(start, end, []);
  }
  return routedNodeEdgePath(start, end, [
    { x: source.x + source.width + COLUMN_GAP / 2, y: corridorRow * ROW_PITCH + NODE_HEIGHT / 2 },
    { x: target.x - COLUMN_GAP / 2, y: corridorRow * ROW_PITCH + NODE_HEIGHT / 2 },
  ]);
}

/**
 * Route every edge of a laid-out chapter together. Simple edges keep the
 * original straight rail / S-curve. Edges that would cross a box, sweep
 * through unrelated lanes, or share another edge's rail are given an
 * alternative corridor (between rows, or above/below the chart) that is
 * checked against the boxes and every route already placed. All arrivals
 * still finish horizontally through the target's left edge.
 */
export function routeGridEdges(
  nodes: GridNode[],
  edges: ChartEdgeInput[],
): Map<string, string> {
  const result = new Map<string, string>();
  if (nodes.length === 0 || edges.length === 0) {
    return result;
  }
  let cacheKey = '';
  nodes.forEach((node) => {
    cacheKey += `${node.id}@${node.x},${node.y},${node.width},${node.height},${node.column},${node.row},${node.columnPitch};`;
  });
  cacheKey += '|';
  edges.forEach((edge) => {
    cacheKey += `${edge.source}>${edge.target};`;
  });
  const cached = ROUTE_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }
  const context = contextFor(nodes);
  const boxes = nodes.map(nodeBox);
  const valid: { source: GridNode; target: GridNode; index: number }[] = [];
  edges.forEach((edge, index) => {
    const source = context.byId.get(edge.source);
    const target = context.byId.get(edge.target);
    if (source && target && source.id !== target.id && target.column > source.column) {
      valid.push({ source, target, index });
    }
  });
  const reserved: RouteRecord[] = [];
  const segmentIndex: SegmentIndex = { cells: new Map(), size: 16 };
  const reserve = (record: RouteRecord) => {
    indexRoute(segmentIndex, record, reserved.length);
    reserved.push(record);
  };
  const assigned = new Map<number, string>();
  const hard: { source: GridNode; target: GridNode; index: number }[] = [];
  // A fan-in (parallel stories converging on one stage) reads as a clean set
  // of tributaries only when every incoming line follows the same
  // lane-then-bend grammar. Mixing straight S-curves into that bundle makes
  // their tails overlap at the shared port, so route the whole incoming set
  // consistently.
  const incoming = new Map<string, number>();
  valid.forEach(({ target }) => {
    incoming.set(target.id, (incoming.get(target.id) ?? 0) + 1);
  });
  const bundledTargets = new Set(
    [...incoming.entries()].filter(([, count]) => count >= 2).map(([id]) => id),
  );
  // All incoming lines of a fan-in share one arrival span. With the same
  // horizontal control points their curves are strictly nested by lane, so
  // they fan into the left port without crossing or sharing a tangent tail.
  const arrivalStartByTarget = new Map<string, number>();
  const rightmostSourceByTarget = new Map<string, number>();
  valid.forEach(({ source, target }) => {
    if (!bundledTargets.has(target.id)) {
      return;
    }
    const sourceRight = source.x + source.width;
    rightmostSourceByTarget.set(
      target.id,
      Math.max(rightmostSourceByTarget.get(target.id) ?? 0, sourceRight),
    );
  });
  rightmostSourceByTarget.forEach((rightmost, targetId) => {
    const target = context.byId.get(targetId)!;
    const gap = Math.max(24, Math.min(MAX_PREFERRED_GAP, target.x - rightmost - 4));
    arrivalStartByTarget.set(targetId, round(target.x - gap));
  });
  // Fan-outs get their own evenly spaced exit points on the source's right
  // border so branches leave as distinct smooth curves instead of sharing
  // one tangent tail.
  const outgoing = new Map<string, typeof valid>();
  valid.forEach((item) => {
    const list = outgoing.get(item.source.id);
    if (list) {
      list.push(item);
    } else {
      outgoing.set(item.source.id, [item]);
    }
  });
  const exitYByIndex = new Map<number, number>();
  outgoing.forEach((list, sourceId) => {
    if (list.length < 2) {
      return;
    }
    const source = context.byId.get(sourceId)!;
    const ordered = [...list].sort((left, right) => (
      center(left.target).y - center(right.target).y || left.index - right.index
    ));
    const middleY = source.y + source.height / 2;
    const top = source.y + 2;
    const bottom = source.y + source.height - 2;
    const upward = ordered.filter((item) => center(item.target).y < middleY - 0.05);
    const downward = ordered.filter((item) => center(item.target).y > middleY + 0.05);
    // Upward branches split along the top half of the right border, downward
    // branches along the bottom half. A branch never leaves against its
    // direction just to claim an evenly spaced port.
    upward.forEach((item, rank) => {
      const y = upward.length === 1
        ? top
        : top + ((middleY - 2 - top) * rank) / (upward.length - 1);
      exitYByIndex.set(item.index, round(y));
    });
    downward.forEach((item, rank) => {
      const y = downward.length === 1
        ? bottom
        : (middleY + 2) + ((bottom - (middleY + 2)) * rank) / (downward.length - 1);
      exitYByIndex.set(item.index, round(y));
    });
  });

  // Straight rails and clean local curves claim their natural geometry first.
  const directOrder = [...valid].sort((left, right) => {
    const leftSpan = left.target.column - left.source.column;
    const rightSpan = right.target.column - right.source.column;
    const leftStraight = left.source.row === left.target.row ? 0 : 1;
    const rightStraight = right.source.row === right.target.row ? 0 : 1;
    return leftStraight - rightStraight || leftSpan - rightSpan || left.index - right.index;
  });
  directOrder.forEach(({ source, target, index }) => {
    if (bundledTargets.has(target.id) && source.row !== target.row) {
      hard.push({ source, target, index });
      return;
    }
    const geometry = isDirectCandidate(source, target, context, boxes, exitYByIndex.get(index));
    if (!geometry) {
      hard.push({ source, target, index });
      return;
    }
    const record: RouteRecord = {
      ...geometry,
      path: geometry.path,
      source,
      target,
      kind: 'direct',
    };
    const evaluation = evaluateRoute(record, reserved, segmentIndex);
    if (evaluation.crossings > 0 || evaluation.overlap > 0) {
      hard.push({ source, target, index });
      return;
    }
    reserve(record);
    assigned.set(index, record.path);
  });

  // Harder edges: prefer shorter, less vertical detours first so a near
  // neighbour can claim its natural row before a long jump looks for an
  // outer lane.
  hard.sort((left, right) => (
    Math.abs(left.source.row - left.target.row) - Math.abs(right.source.row - right.target.row)
    || (left.target.column - left.source.column) - (right.target.column - right.source.column)
    || left.index - right.index
  ));

  hard.forEach(({ source, target, index }) => {
    const streams = corridorLanes(context)
      .map((lane) => createLaneStream(
        source,
        target,
        context,
        boxes,
        lane,
        exitYByIndex.get(index),
        arrivalStartByTarget.get(target.id),
        bundledTargets.has(target.id),
      ))
      .filter((stream): stream is LaneStream => stream !== null);
    let chosen: Candidate | null = null;
    let fallback: Candidate | null = null;
    for (;;) {
      let active: LaneStream | null = null;
      let next: Candidate | null = null;
      streams.forEach((stream) => {
        const candidate = stream.peek();
        if (candidate && (!next || candidate.score < next.score)) {
          active = stream;
          next = candidate;
        }
      });
      if (!active || !next) {
        break;
      }
      const candidate: Candidate = next;
      (active as LaneStream).take();
      const geometry = candidate.geometry ?? geometryOf(candidate.path, boxes);
      candidate.geometry = geometry;
      if (!hitsStageBox(geometry.points, context, source, target)) {
        const record: RouteRecord = {
          ...geometry, path: candidate.path, source, target, kind: 'corridor',
        };
        const evaluation = evaluateRoute(record, reserved, segmentIndex);
        const penalty = evaluation.crossings * 100000 + evaluation.overlap * 1000;
        const total = candidate.score + penalty;
        if (!fallback || total < fallback.score) {
          fallback = {
            ...candidate, geometry, score: total, evaluation,
          };
        }
        if (evaluation.crossings === 0 && evaluation.overlap === 0) {
          chosen = {
            ...candidate, geometry, evaluation,
          };
          break;
        }
      }
    }
    if (!chosen && fallback) {
      chosen = fallback;
    }
    if (chosen) {
      const selected: Candidate = chosen;
      const chosenGeometry = selected.geometry ?? geometryOf(selected.path, boxes);
      const record: RouteRecord = {
        ...chosenGeometry,
        path: selected.path,
        source,
        target,
        kind: 'corridor',
      };
      reserve(record);
      assigned.set(index, selected.path);
      return;
    }
    const path = source.row === target.row
      ? legacyPath(source, target, nodes)
      : directGridPath(source, target, exitYByIndex.get(index));
    const record: RouteRecord = {
      ...geometryOf(path, boxes),
      path,
      source,
      target,
      kind: 'fallback',
    };
    reserve(record);
    assigned.set(index, path);
  });

  valid.forEach(({ source, target, index }) => {
    const path = assigned.get(index);
    if (path !== undefined) {
      result.set(gridEdgeKey(source.id, target.id), path);
    }
  });
  if (ROUTE_CACHE.size >= ROUTE_CACHE_LIMIT) {
    const oldest = ROUTE_CACHE.keys().next().value;
    if (oldest !== undefined) {
      ROUTE_CACHE.delete(oldest);
    }
  }
  ROUTE_CACHE.set(cacheKey, result);
  return result;
}

/** Route one grid edge on its own (no siblings to coordinate with). */
export function routeSingleGridEdge(
  source: GridNode,
  target: GridNode,
  nodes: GridNode[],
): string {
  const key = gridEdgeKey(source.id, target.id);
  const routes = routeGridEdges(nodes, [{ source: source.id, target: target.id }]);
  const routed = routes.get(key);
  if (routed !== undefined) {
    return routed;
  }
  return routedNodeEdgePath(center(source), center(target), []);
}
