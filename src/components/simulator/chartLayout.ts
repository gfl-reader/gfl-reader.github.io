import { COLUMN_GAP, NODE_HEIGHT, ROW_PITCH } from './gridMetrics';
import { routeSingleGridEdge } from './gridRouting';

export { COLUMN_GAP, NODE_HEIGHT, ROW_PITCH } from './gridMetrics';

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

/**
 * Compact lane assignment for branching (non-dead-end) chapters.
 *
 * The greedy column sweep above is a good initial guess but can push one
 * fork's children several lanes away when another fork occupies its preferred
 * lane. Here lanes are refined globally so every fork keeps the same small
 * centred split (odd counts may keep a middle child), while single-child
 * chains stay straight unless a small bend is needed to avoid a collision.
 * The search is deterministic (seeded local search) and runs only for the few
 * chapters that actually contain forks.
 */
function optimizeForkRows(
  nodes: ChartNodeInput[],
  columns: string[][],
  predecessors: Map<string, string[]>,
  successors: Map<string, string[]>,
  initialRows: Map<string, number>,
): Map<string, number> {
  const ids = nodes.map((node) => node.id);
  const indexById = new Map(ids.map((id, index) => [id, index]));
  const count = ids.length;
  const nodeColumn = ids.map((id) => {
    const column = columns.findIndex((list) => list.includes(id));
    return column >= 0 ? column : 0;
  });
  const nodeInitialRow = ids.map((id) => initialRows.get(id) ?? 0);
  const pred: number[][] = ids.map(() => []);
  const succ: number[][] = ids.map(() => []);
  ids.forEach((id, index) => {
    predecessors.get(id)?.forEach((predId) => {
      const predIndex = indexById.get(predId);
      if (predIndex !== undefined) pred[index].push(predIndex);
    });
    successors.get(id)?.forEach((succId) => {
      const succIndex = indexById.get(succId);
      if (succIndex !== undefined) succ[index].push(succIndex);
    });
    pred[index].sort((left, right) => left - right);
    succ[index].sort((left, right) => left - right);
  });

  // A lane family is one straight chain. It ends at a fork, starts again at
  // each fork child, and starts again at a merge. Every node in a family
  // shares one row, so moving a branch never bends it in the middle.
  const lanes = ids.map((_, index) => index);
  const findLane = (index: number): number => {
    let root = index;
    while (lanes[root] !== root) root = lanes[root];
    let current = index;
    while (lanes[current] !== current) {
      const next = lanes[current];
      lanes[current] = root;
      current = next;
    }
    return root;
  };
  const joinLane = (left: number, right: number) => {
    const leftRoot = findLane(left);
    const rightRoot = findLane(right);
    if (leftRoot !== rightRoot) lanes[rightRoot] = leftRoot;
  };
  for (let node = 0; node < count; node += 1) {
    if (succ[node].length === 1) {
      const next = succ[node][0];
      if (pred[next].length === 1) joinLane(node, next);
    }
  }
  const familyByRoot = new Map<number, number>();
  const familyOf = new Array<number>(count).fill(0);
  const families: number[][] = [];
  for (let index = 0; index < count; index += 1) {
    const root = findLane(index);
    let familyId = familyByRoot.get(root);
    if (familyId === undefined) {
      familyId = families.length;
      familyByRoot.set(root, familyId);
      families.push([]);
    }
    familyOf[index] = familyId;
    families[familyId].push(index);
  }

  const initialBases = families.map((members) => {
    const candidates = members.map((index) => nodeInitialRow[index])
      .sort((left, right) => left - right);
    return candidates[Math.floor(candidates.length / 2)];
  });
  const bases = [...initialBases];
  const rows = new Array<number>(count).fill(0);
  const occ: Map<number, number>[] = columns.map(() => new Map<number, number>());
  const applyDelta = (familyId: number, delta: number) => {
    bases[familyId] += delta;
    families[familyId].forEach((index) => {
      const columnRows = occ[nodeColumn[index]];
      const oldRow = rows[index];
      const oldCount = columnRows.get(oldRow) ?? 0;
      if (oldCount <= 1) columnRows.delete(oldRow);
      else columnRows.set(oldRow, oldCount - 1);
      const nextRow = oldRow + delta;
      rows[index] = nextRow;
      columnRows.set(nextRow, (columnRows.get(nextRow) ?? 0) + 1);
    });
  };
  const reset = (source: readonly number[]) => {
    occ.forEach((map) => map.clear());
    bases.splice(0, bases.length, ...source);
    for (let index = 0; index < count; index += 1) {
      const row = bases[familyOf[index]];
      rows[index] = row;
      const columnRows = occ[nodeColumn[index]];
      columnRows.set(row, (columnRows.get(row) ?? 0) + 1);
    }
  };

  const forks = ids.map((_, index) => index)
    .filter((index) => succ[index].length >= 2)
    .map((index) => ({
      parent: index,
      children: succ[index],
      desired: succ[index].map((_, order) => centeredOffset(succ[index].length, order)),
    }));
  const merges: number[] = ids.map((_, index) => index)
    .filter((index) => pred[index].length > 1);
  const branchSubtrees = forks.map((fork) => fork.children.map((child) => {
    const nodesInBranch: number[] = [];
    const seen = new Set<number>();
    const stack = [child];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (!seen.has(node) && pred[node].length <= 1) {
        seen.add(node);
        nodesInBranch.push(node);
        stack.push(...succ[node]);
      }
    }
    return nodesInBranch;
  }));
  const forkWeight = 800;
  const mergeWeight = 800;
  const collisionWeight = 5000000;
  const orderingPenalty = 5000000;
  const signPenalty = 5000000;
  const crossingPenalty = 5000000;
  const branchCrossingCost = () => {
    let crossings = 0;
    branchSubtrees.forEach((subtree) => {
      for (let upper = 0; upper < subtree.length; upper += 1) {
        const upperByColumn = new Map<number, number>();
        subtree[upper].forEach((node) => {
          const column = nodeColumn[node];
          const previous = upperByColumn.get(column);
          const row = previous === undefined ? rows[node] : Math.max(previous, rows[node]);
          upperByColumn.set(column, row);
        });
        for (let lower = upper + 1; lower < subtree.length; lower += 1) {
          const lowerByColumn = new Map<number, number>();
          subtree[lower].forEach((node) => {
            const column = nodeColumn[node];
            const previous = lowerByColumn.get(column);
            const row = previous === undefined ? rows[node] : Math.min(previous, rows[node]);
            lowerByColumn.set(column, row);
          });
          const crossingsHere = Array.from(upperByColumn.entries()).filter(([column, upperRow]) => {
            const lowerRow = lowerByColumn.get(column);
            return lowerRow !== undefined && upperRow >= lowerRow;
          }).length;
          crossings += crossingsHere;
        }
      }
    });
    return crossings * crossingPenalty;
  };
  const energy = () => {
    let total = 0;
    forks.forEach((fork) => {
      let previousRow = Number.NEGATIVE_INFINITY;
      fork.children.forEach((child, order) => {
        const actual = rows[child] - rows[fork.parent];
        const desired = fork.desired[order];
        total += Math.abs(actual - desired) * forkWeight;
        if (desired !== 0 && Math.sign(actual) !== Math.sign(desired)) total += signPenalty;
        if (rows[child] <= previousRow) total += orderingPenalty;
        previousRow = rows[child];
      });
    });
    merges.forEach((merge) => {
      const predRows = pred[merge].map((index) => rows[index]);
      const target = (Math.min(...predRows) + Math.max(...predRows)) / 2;
      total += Math.abs(rows[merge] - target) * mergeWeight;
    });
    total += branchCrossingCost();
    rows.forEach((row, index) => {
      if (pred[index].length === 0) total += Math.abs(row - nodeInitialRow[index]) * 2;
      total += 0.01 * row * row;
    });
    occ.forEach((columnRows) => {
      columnRows.forEach((occupancy) => {
        if (occupancy > 1) total += (occupancy - 1) * collisionWeight;
      });
    });
    return total;
  };

  let globalBest = Number.POSITIVE_INFINITY;
  let globalBestBases = [...initialBases];
  const restarts = 6;
  const steps = 50000;
  for (let restart = 0; restart < restarts; restart += 1) {
    reset(initialBases);
    let current = energy();
    let best = current;
    let bestBases = [...bases];
    let seed = 12345 + count * 97 + restart * 7919;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const startTemperature = 900;
    const endTemperature = 0.1;
    for (let step = 0; step < steps; step += 1) {
      const temperature = startTemperature
        * (endTemperature / startTemperature) ** (step / steps);
      const familyId = Math.floor(random() * families.length);
      const direction = random() < 0.5 ? -1 : 1;
      const move = random() < 0.08 ? direction * 2 : direction;
      const nextBase = bases[familyId] + move;
      if (nextBase >= -Math.max(25, count) && nextBase <= Math.max(25, count)) {
        applyDelta(familyId, move);
        const next = energy();
        if (next <= current || random() < Math.exp((current - next) / temperature)) {
          current = next;
          if (next < best - 1e-9) {
            best = next;
            bestBases = [...bases];
          }
        } else {
          applyDelta(familyId, -move);
        }
      }
    }
    if (best < globalBest) {
      globalBest = best;
      globalBestBases = [...bestBases];
    }
  }
  reset(globalBestBases);
  let current = energy();
  let improved = true;
  while (improved) {
    improved = false;
    for (let familyId = 0; familyId < families.length; familyId += 1) {
      let bestDelta = 0;
      let bestEnergy = current;
      for (let delta = -4; delta <= 4; delta += 1) {
        if (delta !== 0) {
          applyDelta(familyId, delta);
          const candidate = energy();
          applyDelta(familyId, -delta);
          if (candidate < bestEnergy - 1e-9) {
            bestEnergy = candidate;
            bestDelta = delta;
          }
        }
      }
      if (bestDelta !== 0) {
        applyDelta(familyId, bestDelta);
        current = bestEnergy;
        improved = true;
      }
    }
  }
  return new Map(ids.map((id, index) => [id, rows[index]]));
}
function layoutGraph(
  nodes: ChartNodeInput[],
  edges: ChartEdgeInput[],
  canonicalRoute?: readonly string[],
): GridLayout {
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
  const canonicalNodes = (canonicalRoute ?? []).filter((id) => byId.has(id));
  const canonicalSet = new Set(canonicalNodes);
  if (canonicalSet.size >= 2) {
    // Dead-end chapters: keep the canonical route on one straight lane and
    // stack every split-off (side branch or dead end) on lanes above it.
    canonicalSet.forEach((id) => rowOf.set(id, 0));
    columns.forEach((columnNodes) => {
      const sideNodes = columnNodes.filter((id) => !canonicalSet.has(id));
      if (sideNodes.length === 0) return;
      const desired = new Map<string, number>();
      sideNodes.forEach((id) => {
        const sidePredRows = predecessors.get(id)!
          .filter((pred) => !canonicalSet.has(pred) && rowOf.has(pred))
          .flatMap((pred) => {
            const parentRow = rowOf.get(pred)!;
            const siblings = successors.get(pred)!;
            // A side fork keeps the normal centred even-fan symmetry: when
            // a non-canonical parent has an even number of children, its
            // off-lane child splits one lane further out rather than sitting
            // on the parent's own row. This keeps nested dead ends (e.g.
            // Continuum Turbulence's Red Zone/Vengeance -> Final Order)
            // visually distinguishable from a straight continuation.
            if (siblings.length >= 2 && siblings.length % 2 === 0) {
              // Dead-end chapters only allow split-offs above their straight
              // canonical lane, so count this node among the off-lane
              // siblings (catalog order may place the canonical child first).
              const sideSiblings = siblings.filter((child) => !canonicalSet.has(child));
              return [parentRow - sideSiblings.indexOf(id) - 1];
            }
            return [parentRow];
          });
        let lane = -1;
        if (sidePredRows.length > 0) {
          lane = Math.round(
            (Math.min(...sidePredRows) + Math.max(...sidePredRows)) / 2,
          );
        }
        desired.set(id, Math.min(-1, lane));
      });
      const used = new Set<number>();
      [...sideNodes].sort((left, right) => (
        (desired.get(left)! - desired.get(right)!)
          || ((indexById.get(left) ?? 0) - (indexById.get(right) ?? 0))
      )).forEach((id) => {
        const target = desired.get(id)!;
        let bestLane = target;
        let bestDistance = Number.POSITIVE_INFINITY;
        const lowest = -sideNodes.length - Math.abs(target) - 2;
        for (let lane = -1; lane >= lowest; lane -= 1) {
          if (!used.has(lane)) {
            const distance = Math.abs(lane - target);
            if (distance < bestDistance) {
              bestDistance = distance;
              bestLane = lane;
            }
          }
        }
        used.add(bestLane);
        rowOf.set(id, bestLane);
      });
    });
  } else {
    columns.forEach((columnNodes) => {
      const forkParentRow = new Map<string, number>();
      columnNodes.forEach((id) => {
        const preds = predecessors.get(id)!;
        if (preds.length !== 1) return;
        const parent = preds[0];
        if (successors.get(parent)!.length >= 2
        && successors.get(parent)!.length % 2 === 0 && rowOf.has(parent)) {
          forkParentRow.set(id, rowOf.get(parent)!);
        }
      });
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
          let lastStart = Math.max(target + group.length + 2, firstStart);
          const forkViolations = (start: number) => group.reduce((count, id, offset) => {
            const forbidden = forkParentRow.get(id);
            return count + (forbidden !== undefined && start + offset === forbidden ? 1 : 0);
          }, 0);
          const hasFreeStart = () => {
            for (let start = firstStart; start <= lastStart; start += 1) {
              if (forkViolations(start) === 0) return true;
            }
            return false;
          };
          while (!hasFreeStart() && lastStart - firstStart < 1000) {
            lastStart += group.length + 2;
          }
          let bestStart = firstStart;
          let bestViolations = Number.POSITIVE_INFINITY;
          let bestPrimary = Number.POSITIVE_INFINITY;
          let bestSecondary = Number.POSITIVE_INFINITY;
          let bestCentre = Number.POSITIVE_INFINITY;
          for (let start = firstStart; start <= lastStart; start += 1) {
            const violations = forkViolations(start);
            let primary = 0;
            let secondary = 0;
            group.forEach((id, offset) => {
              const lane = start + offset;
              primary += Math.abs(lane - desired.get(id)!);
              secondary += Math.abs(lane - anchor.get(id)!);
            });
            const centre = Math.abs(start + (group.length - 1) / 2 - target);
            const better = violations < bestViolations
            || (violations === bestViolations && primary < bestPrimary - 1e-9)
            || (violations === bestViolations && Math.abs(primary - bestPrimary) <= 1e-9
              && secondary < bestSecondary - 1e-9)
            || (violations === bestViolations && Math.abs(primary - bestPrimary) <= 1e-9
              && Math.abs(secondary - bestSecondary) <= 1e-9 && centre < bestCentre - 1e-9);
            if (better) {
              bestViolations = violations;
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
  }
  // Refine fork lanes once after the whole greedy sweep has finished. Running
  // the annealer inside the per-column loop repeated the same expensive
  // search once per column; one pass gives the same settled layout without
  // blocking the stage map for seconds.
  const forkNeedsRepair = canonicalSet.size < 2
    && [...successors.entries()].some(([parent, list]) => (
      list.length >= 2 && list.some((child, index) => (
        (rowOf.get(child) ?? 0) - (rowOf.get(parent) ?? 0)
          !== centeredOffset(list.length, index)
      ))
    ));
  if (forkNeedsRepair) {
    const optimized = optimizeForkRows(nodes, columns, predecessors, successors, rowOf);
    optimized.forEach((row, id) => rowOf.set(id, row));
  }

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
const LAYOUT_CACHE_LIMIT = 96;
const LAYOUT_CACHE = new Map<string, GridLayout>();

export function layoutStoryChart(
  nodes: ChartNodeInput[],
  edges: ChartEdgeInput[],
  options?: { canonicalRoute?: readonly string[] },
): GridLayout {
  let cacheKey = '';
  nodes.forEach((node) => {
    cacheKey += `${node.id}|${node.label}|${node.width ?? ''}|${node.height ?? ''};`;
  });
  cacheKey += '#';
  edges.forEach((edge) => {
    cacheKey += `${edge.source}>${edge.target};`;
  });
  cacheKey += `#${(options?.canonicalRoute ?? []).join(',')}`;
  const cached = LAYOUT_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }
  const result = layoutGraph(nodes, edges, options?.canonicalRoute);
  if (LAYOUT_CACHE.size >= LAYOUT_CACHE_LIMIT) {
    const oldest = LAYOUT_CACHE.keys().next().value;
    if (oldest !== undefined) {
      LAYOUT_CACHE.delete(oldest);
    }
  }
  LAYOUT_CACHE.set(cacheKey, result);
  return result;
}

/**
 * Route one grid edge in isolation. StoryChart routes the whole chapter at
 * once through `routeGridEdges` so neighbouring lines can negotiate lanes
 * together; this single-edge entry point shares the same geometry rules.
 */
export function gridEdgePath(source: GridNode, target: GridNode, nodes: GridNode[]): string {
  return routeSingleGridEdge(source, target, nodes);
}
