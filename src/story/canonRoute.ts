import type { ChapterBranchGraph } from './branches';
import { getCanonTrail, setCanonTrail } from './progress';

/**
 * Remembered canon route for stage selection maps with dead ends.
 *
 * The bright line in a dead-end chapter is no longer a fixed "developer
 * canonical" spine: it follows the order of nodes the reader actually chose.
 * The chosen order is a trail of node keys stored with reading progress, so it
 * survives reloads and resets only when the reader goes back to an earlier
 * split and picks another branch, or restarts the chapter wholesale.
 */

/** Shortest directed path between two nodes in the chapter branch graph. */
function shortestPath(
  successors: Map<string, string[]>,
  from: string,
  to: string,
): string[] | undefined {
  if (from === to) return [from];
  const previous = new Map<string, string | undefined>([[from, undefined]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const hit = (successors.get(current) ?? []).find((next) => next === to);
    if (hit) {
      const path = [to];
      let step = current;
      while (step !== from) {
        path.unshift(step);
        step = previous.get(step)!;
      }
      path.unshift(from);
      return path;
    }
    (successors.get(current) ?? []).forEach((next) => {
      if (previous.has(next)) return;
      previous.set(next, current);
      queue.push(next);
    });
  }
  return undefined;
}

/** Validate a stored trail against the graph, truncating at the first stale step. */
function validTrail(
  trail: readonly string[],
  graph: ChapterBranchGraph,
): string[] {
  const section = graph.sections[0];
  const route: string[] = [];
  for (let index = 0; index < trail.length; index += 1) {
    const key = trail[index];
    const previous = route[route.length - 1];
    if (!section.nodes.has(key)
      || (previous !== undefined && !(graph.successors.get(previous) ?? []).includes(key))) {
      break;
    }
    route.push(key);
  }
  return route;
}

/** Extend the stored trail along the canonical continuation to an ending. */
function extendTrail(
  trail: readonly string[],
  graph: ChapterBranchGraph,
): string[] {
  const section = graph.sections[0];
  const route = validTrail(trail, graph);
  if (route.length === 0) {
    return [...section.canonicalRoute];
  }
  const seen = new Set(route);
  let current = route[route.length - 1];
  let next = graph.canonicalNext.get(current);
  while (next && section.nodes.has(next) && !seen.has(next)) {
    seen.add(next);
    route.push(next);
    current = next;
    next = graph.canonicalNext.get(current);
  }
  return route;
}

/** Only dead-end chapters use the remembered canon line on the stage map. */
function hasDeadEnds(graph: ChapterBranchGraph): boolean {
  return graph.nodeKeys.some((key) => (
    graph.branchChoices(key)?.options.some((option) => option.deadEnd) ?? false
  ));
}

/**
 * Ordered node keys of the remembered canon line for a dead-end chapter.
 * Without a stored trail this is the chapter's default canonical route.
 */
export function rememberedCanonRoute(
  ep: string | undefined,
  graph: ChapterBranchGraph | undefined,
): string[] | undefined {
  if (!ep || !graph || graph.sections.length !== 1) {
    return undefined;
  }
  const stored = getCanonTrail(ep);
  return stored ? extendTrail(stored, graph) : [...graph.sections[0].canonicalRoute];
}

/**
 * Record the node the reader just visited or chose. A revisit of a node on the
 * stored trail drops every later choice; a divergent node splices the shortest
 * path from the most recent *visited* ancestor, never inventing a detour through
 * canonical nodes the reader never actually read.
 */
export function rememberCanonVisit(
  ep: string | undefined,
  graph: ChapterBranchGraph | undefined,
  nodeKey: string,
) {
  if (!ep || !graph || graph.sections.length !== 1 || !hasDeadEnds(graph)) {
    return;
  }
  const section = graph.sections[0];
  if (!section.nodes.has(nodeKey)) {
    return;
  }
  const stored = getCanonTrail(ep);
  const anchor = stored && stored.length > 0
    ? validTrail(stored, graph)
    : [...section.canonicalRoute];
  const existingIndex = anchor.indexOf(nodeKey);
  let trail: string[];
  if (existingIndex >= 0) {
    trail = anchor.slice(0, existingIndex + 1);
  } else {
    let ancestorIndex = -1;
    let branchPath: string[] | undefined;
    for (let i = anchor.length - 1; i >= 0 && !branchPath; i -= 1) {
      const path = shortestPath(graph.successors, anchor[i], nodeKey);
      if (path) {
        ancestorIndex = i;
        branchPath = path;
      }
    }
    if (branchPath && ancestorIndex >= 0) {
      trail = [...anchor.slice(0, ancestorIndex + 1), ...branchPath.slice(1)];
    } else {
      trail = graph.routeForNode(nodeKey)?.steps.map((step) => step.nodeKey) ?? [nodeKey];
    }
  }
  setCanonTrail(ep, trail);
}
