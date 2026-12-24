import { routedNodeEdgePath } from './edgeRouting';

/**
 * Deterministic grid layout for Storyline Connections.
 *
 * The graph is a DAG of story stages. Columns are assigned by longest-path
 * depth from a root, so every stage advances exactly one grid column per step
 * (independent of label widths or dagre's rank packing). Rows are integer
 * lanes: a branch's children fan out symmetrically around their parent, a
 * merge centres between its incoming lanes, and a chain with a single
 * predecessor/successor keeps its lane. Coordinates are top-left of the box.
 */
/** Rendered .story-node box height: 20px content + 8px padding + 2px borders. */
export const NODE_HEIGHT = 30;
/** Tight but non-touching row rhythm: 30px box + 28px gap. */
export const ROW_PITCH = 58;
/** Clear horizontal gap between the widest boxes of adjacent columns. */
export const COLUMN_GAP = 32;

export interface ChartNodeInput {
  id: string;
  label: string;
  width?: number;
  height?: number;
}

export interface ChartEdgeInput {
  source: string;
  target: string;
}

export interface GridNode {
  id: string;
  label: string;
  width: number;
  height: number;
  /** Zero-based depth column. */
  column: number;
  /** Integer lane (may be negative for branches drawn above row 0). */
  row: number;
  /** Uniform column pitch for this chapter (widest label + gap). */
  columnPitch: number;
  /** Top-left position in the Vue Flow coordinate space. */
  x: number;
  y: number;
}

export interface GridBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface GridLayout {
  nodes: GridNode[];
  bounds: GridBounds;
  columnCount: number;
  rowCount: number;
  columnPitch: number;
  rowPitch: number;
}

/** Conservative reservation for the rendered label box (live max 218px at 21 chars). */
export function storyNodeWidth(label: string): number {
  return Math.max(176, Math.round(112 + label.length * 6.5));
}

/**
 * Spread k ordered siblings around their parent lane. Odd counts keep the
 * middle child on the parent lane; even counts straddle it symmetrically with
 * a one-lane gap so the parent stays centred between its children.
 */
export function centeredOffset(count: number, index: number): number {
  if (count <= 1) {
    return 0;
  }
  if (count % 2 === 1) {
    return index - (count - 1) / 2;
  }
  return index < count / 2 ? index - count / 2 : index - count / 2 + 1;
}

function layoutGraph(nodes: ChartNodeInput[], edges: ChartEdgeInput[]): GridLayout {
  const indexById = new Map(nodes.map((node, index) => [node.id, index]));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const successors = new Map<string, string[]>();
  const predecessors = new Map<string, string[]>();
  nodes.forEach((node) => {
    successors.set(node.id, []);
    predecessors.set(node.id, []);
  });
  const seenEdges = new Set<string>();
  edges.forEach(({ source, target }) => {
    if (!byId.has(source) || !byId.has(target) || source === target) {
      return;
    }
    const key = `${source}\u0000${target}`;
    if (seenEdges.has(key)) {
      return;
    }
    seenEdges.add(key);
    successors.get(source)!.push(target);
    predecessors.get(target)!.push(source);
  });
  // Branch order is catalog order, matching branches.ts (topmost child first).
  const byCatalog = (left: string, right: string) => (
    (indexById.get(left) ?? 0) - (indexById.get(right) ?? 0)
  );
  successors.forEach((list) => list.sort(byCatalog));
  predecessors.forEach((list) => list.sort(byCatalog));

  // Kahn topological order (catalog tie-break) + longest-path ranks.
  const indegree = new Map(nodes.map((node) => [
    node.id, predecessors.get(node.id)!.length,
  ]));
  const ready = nodes.filter((node) => indegree.get(node.id) === 0)
    .map((node) => node.id).sort(byCatalog);
  const topological: string[] = [];
  while (ready.length > 0) {
    ready.sort(byCatalog);
    const current = ready.shift()!;
    topological.push(current);
    successors.get(current)!.forEach((next) => {
      const remaining = indegree.get(next)! - 1;
      indegree.set(next, remaining);
      if (remaining === 0) {
        ready.push(next);
      }
    });
  }
  // The mapped catalog is acyclic; keep any malformed leftover deterministic.
  if (topological.length !== nodes.length) {
    nodes.forEach((node) => {
      if (!topological.includes(node.id)) {
        topological.push(node.id);
      }
    });
  }
  const columnOf = new Map<string, number>();
  topological.forEach((id) => {
    const preds = predecessors.get(id)!;
    if (preds.length === 0) {
      columnOf.set(id, 0);
      return;
    }
    let longest = 0;
    preds.forEach((pred) => {
      longest = Math.max(longest, (columnOf.get(pred) ?? 0) + 1);
    });
    columnOf.set(id, longest);
  });
  // Independent roots that feed a convergence node are parallel fan-in lanes:
  // park them directly before their convergence instead of stranding them at
  // column 0 with an edge spanning the whole chapter.
  nodes.forEach((node) => {
    const outgoing = successors.get(node.id)!;
    if (predecessors.get(node.id)!.length === 0 && outgoing.length > 0) {
      const earliestSuccessor = Math.min(...outgoing.map((id) => columnOf.get(id)!));
      const target = Math.max(0, earliestSuccessor - 1);
      if (target > (columnOf.get(node.id) ?? 0)) {
        columnOf.set(node.id, target);
      }
    }
  });

  const columnCount = Math.max(0, ...[...columnOf.values()].map((column) => column + 1));
  const columns: string[][] = Array.from({ length: columnCount }, () => []);
  nodes.forEach((node) => {
    columns[columnOf.get(node.id) ?? 0].push(node.id);
  });

  const rowOf = new Map<string, number>();
  const isRoot = (id: string) => predecessors.get(id)!.length === 0;
  columns.forEach((columnNodes) => {
    const anchored = columnNodes.filter((id) => !isRoot(id));
    const roots = columnNodes.filter(isRoot);
    if (anchored.length > 0) {
      const desired = new Map<string, number>();
      const anchor = new Map<string, number>();
      anchored.forEach((id) => {
        const preds = predecessors.get(id)!;
        if (preds.length === 1) {
          const parent = preds[0];
          const parentRow = rowOf.get(parent)!;
          const siblings = successors.get(parent)!;
          const offset = centeredOffset(siblings.length, siblings.indexOf(id));
          desired.set(id, parentRow + offset);
          anchor.set(id, parentRow);
          return;
        }
        // A merge stays centred between its incoming story lanes. Independent
        // excerpt roots fanning into a convergence do not drag the main route
        // off its lane, so prefer the anchored predecessors' lanes.
        const anchoredRows = preds.filter((pred) => !isRoot(pred))
          .map((pred) => rowOf.get(pred)!);
        const rows = anchoredRows.length > 0
          ? anchoredRows
          : preds.map((pred) => rowOf.get(pred)!);
        const middle = (Math.min(...rows) + Math.max(...rows)) / 2;
        desired.set(id, middle);
        anchor.set(id, middle);
      });
      // Nodes wanting the same lane form a collision group. Place the group in
      // the contiguous block of lanes closest to its desired row, breaking ties
      // toward the lanes its parents already occupy. This keeps single-child
      // side tracks on their own lane instead of pushing a whole column down.
      const groups = new Map<number, string[]>();
      anchored.forEach((id) => {
        const target = Math.floor(desired.get(id)! + 0.5);
        if (!groups.has(target)) {
          groups.set(target, []);
        }
        groups.get(target)!.push(id);
      });
      let previous = Number.NEGATIVE_INFINITY;
      [...groups.keys()].sort((left, right) => left - right).forEach((target) => {
        const group = groups.get(target)!.sort((left, right) => (
          (desired.get(left)! - desired.get(right)!)
            || (anchor.get(left)! - anchor.get(right)!)
            || ((indexById.get(left) ?? 0) - (indexById.get(right) ?? 0))
        ));
        const firstStart = Number.isFinite(previous)
          ? previous + 1
          : target - group.length - 2;
        const lastStart = Math.max(target + group.length + 2, firstStart);
        let bestStart = firstStart;
        let bestPrimary = Number.POSITIVE_INFINITY;
        let bestSecondary = Number.POSITIVE_INFINITY;
        let bestCentre = Number.POSITIVE_INFINITY;
        for (let start = firstStart; start <= lastStart; start += 1) {
          let primary = 0;
          let secondary = 0;
          group.forEach((id, offset) => {
            const lane = start + offset;
            primary += Math.abs(lane - desired.get(id)!);
            secondary += Math.abs(lane - anchor.get(id)!);
          });
          const centre = Math.abs(start + (group.length - 1) / 2 - target);
          if (primary < bestPrimary - 1e-9
            || (Math.abs(primary - bestPrimary) <= 1e-9 && secondary < bestSecondary - 1e-9)
            || (Math.abs(primary - bestPrimary) <= 1e-9
              && Math.abs(secondary - bestSecondary) <= 1e-9 && centre < bestCentre - 1e-9)) {
            bestPrimary = primary;
            bestSecondary = secondary;
            bestCentre = centre;
            bestStart = start;
          }
        }
        group.forEach((id, offset) => {
          const row = bestStart + offset;
          rowOf.set(id, row === 0 ? 0 : row);
        });
        previous = bestStart + group.length - 1;
      });
    }
    if (roots.length > 0) {
      // Roots with no incoming story sit in the free lanes around the lane
      // their convergence (or first downstream anchored story) occupies.
      const occupied = new Set(anchored.map((id) => rowOf.get(id)!));
      const rootGroups = new Map<number, string[]>();
      roots.forEach((id) => {
        let anchorRow = 0;
        for (let index = 0; index < successors.get(id)!.length; index += 1) {
          const successor = successors.get(id)![index];
          const known = predecessors.get(successor)!
            .filter((pred) => !isRoot(pred) && rowOf.has(pred))
            .map((pred) => rowOf.get(pred)!);
          if (known.length > 0) {
            anchorRow = (Math.min(...known) + Math.max(...known)) / 2;
            break;
          }
        }
        const target = Math.floor(anchorRow + 0.5);
        if (!rootGroups.has(target)) {
          rootGroups.set(target, []);
        }
        rootGroups.get(target)!.push(id);
      });
      [...rootGroups.keys()].sort((left, right) => left - right).forEach((target) => {
        const group = rootGroups.get(target)!.sort(byCatalog);
        const chosen: number[] = [];
        for (let offset = 0; chosen.length < group.length; offset += 1) {
          const candidates = offset === 0 ? [target] : [target - offset, target + offset];
          candidates.forEach((lane) => {
            if (chosen.length < group.length && !occupied.has(lane) && !chosen.includes(lane)) {
              chosen.push(lane);
            }
          });
        }
        chosen.sort((left, right) => left - right);
        group.forEach((id, index) => {
          const row = chosen[index];
          rowOf.set(id, row === 0 ? 0 : row);
        });
        chosen.forEach((lane) => occupied.add(lane));
      });
    }
  });

  // One uniform column pitch per chapter: only as wide as its widest label
  // needs, so short-label chapters pack tightly while every column stays aligned.
  const columnPitch = nodes.reduce((widest, node) => (
    Math.max(widest, node.width ?? storyNodeWidth(node.label))
  ), 0) + COLUMN_GAP;
  const gridNodes: GridNode[] = nodes.map((node) => {
    const width = node.width ?? storyNodeWidth(node.label);
    const height = node.height ?? NODE_HEIGHT;
    const column = columnOf.get(node.id) ?? 0;
    const row = rowOf.get(node.id) ?? 0;
    return {
      id: node.id,
      label: node.label,
      width,
      height,
      column,
      row,
      columnPitch,
      x: column * columnPitch,
      y: row * ROW_PITCH,
    };
  });
  const bounds = gridNodes.reduce<GridBounds>((result, node) => ({
    minX: Math.min(result.minX, node.x),
    minY: Math.min(result.minY, node.y),
    maxX: Math.max(result.maxX, node.x + node.width),
    maxY: Math.max(result.maxY, node.y + node.height),
  }), {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  });
  if (gridNodes.length === 0) {
    return {
      nodes: [],
      bounds: {
        minX: 0, minY: 0, maxX: 0, maxY: 0,
      },
      columnCount: 0,
      rowCount: 0,
      columnPitch: 0,
      rowPitch: ROW_PITCH,
    };
  }
  const rows = gridNodes.map((node) => node.row);
  return {
    nodes: gridNodes,
    bounds,
    columnCount,
    rowCount: Math.max(...rows) - Math.min(...rows) + 1,
    columnPitch,
    rowPitch: ROW_PITCH,
  };
}

/**
 * Lay out a chapter's stage graph on the fixed grid. Returns nodes in the
 * catalog order they were supplied.
 */
export function layoutStoryChart(
  nodes: ChartNodeInput[],
  edges: ChartEdgeInput[],
): GridLayout {
  return layoutGraph(nodes, edges);
}

function center(node: GridNode) {
  return {
    x: node.x + node.width / 2,
    y: node.y + node.height / 2,
    width: node.width,
  };
}

function cubicAt(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number,
) {
  const inverse = 1 - t;
  return {
    x: inverse ** 3 * p0.x + 3 * inverse ** 2 * t * p1.x
      + 3 * inverse * t ** 2 * p2.x + t ** 3 * p3.x,
    y: inverse ** 3 * p0.y + 3 * inverse ** 2 * t * p1.y
      + 3 * inverse * t ** 2 * p2.y + t ** 3 * p3.y,
  };
}

function hitsAnotherBox(
  point: { x: number; y: number },
  nodes: GridNode[],
  source: GridNode,
  target: GridNode,
) {
  return nodes.some((node) => (
    node.id !== source.id && node.id !== target.id
    && point.x > node.x - 2 && point.x < node.x + node.width + 2
    && point.y > node.y - 2 && point.y < node.y + node.height + 2
  ));
}

/** Whether the direct centre-to-left-edge S-curve would cut through another box. */
function directCurveIsBlocked(source: GridNode, target: GridNode, nodes: GridNode[]): boolean {
  const start = center(source);
  const targetLeft = target.x;
  const targetCenter = center(target);
  const middle = (start.x + targetLeft) / 2;
  const p1 = { x: middle, y: start.y };
  const p2 = { x: middle, y: targetCenter.y };
  const p3 = { x: targetLeft, y: targetCenter.y };
  for (let step = 1; step < 48; step += 1) {
    if (hitsAnotherBox(cubicAt(start, p1, p2, p3, step / 48), nodes, source, target)) {
      return true;
    }
  }
  return false;
}

/**
 * Route one grid edge. Adjacent columns and clear rails are a single straight
 * line or smooth S-curve. Only an edge whose direct curve would cut through an
 * intervening stage box detours through the free half-lane between rows.
 */
export function gridEdgePath(source: GridNode, target: GridNode, nodes: GridNode[]): string {
  const span = target.column - source.column;
  let corridorRow: number | null = null;
  if (span >= 2) {
    if (source.row === target.row) {
      const blocked = nodes.some((node) => (
        node.id !== source.id && node.id !== target.id
        && node.row === source.row
        && node.column > source.column && node.column < target.column
      ));
      if (blocked) {
        // Hop the free half-lane above the row: a below-row detour crossed
        // Yellow Zone -> Vengeance / A New Hope curves in Continuum Turbulence.
        corridorRow = source.row - 0.5;
      }
    } else if (directCurveIsBlocked(source, target, nodes)) {
      // Stay on the half-lane between the endpoint rows: never overshoot past
      // the target row (the old detour dipped below and hooked back up).
      corridorRow = target.row > source.row ? target.row - 0.5 : target.row + 0.5;
    }
  }
  if (corridorRow === null) {
    return routedNodeEdgePath(center(source), center(target), []);
  }
  const corridorY = corridorRow * ROW_PITCH + NODE_HEIGHT / 2;
  const corridorStart = source.x + source.width + COLUMN_GAP / 2;
  const corridorEnd = target.x - COLUMN_GAP / 2;
  return routedNodeEdgePath(center(source), center(target), [
    { x: corridorStart, y: corridorY },
    { x: corridorEnd, y: corridorY },
  ]);
}
