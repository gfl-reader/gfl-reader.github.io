import type { ChapterBranchGraph } from './branches';
import { getCanonTrail, getStoryProgress, setCanonTrail } from './progress';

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
  graph: ChapterBranchGraph,
  from: string,
  to: string,
): string[] | undefined {
  if (from === to) return [from];
  // Prefer the straight canonical spine when both endpoints are on it (e.g.
  // skimming from Ground Zero / Waste to the chapter end): do not detour
  // through an equal-length shortcut branch.
  const canonical = graph.sections[0]?.canonicalRoute ?? [];
  const fromCanonical = canonical.indexOf(from);
  const toCanonical = canonical.indexOf(to);
  if (fromCanonical >= 0 && toCanonical > fromCanonical) {
    return canonical.slice(fromCanonical, toCanonical + 1);
  }
  const previous = new Map<string, string | undefined>([[from, undefined]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const successors = graph.successors.get(current) ?? [];
    for (let index = 0; index < successors.length; index += 1) {
      const next = successors[index];
      if (!previous.has(next)) {
        previous.set(next, current);
        if (next === to) {
          const path = [to];
          let step = current;
          while (step !== from) {
            path.unshift(step);
            step = previous.get(step)!;
          }
          path.unshift(from);
          return path;
        }
        queue.push(next);
      }
    }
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

/** Only dead-end chapters use the remembered canon line on the stage map. */
function hasDeadEnds(graph: ChapterBranchGraph): boolean {
  return graph.nodeKeys.some((key) => (
    graph.branchChoices(key)?.options.some((option) => option.deadEnd) ?? false
  ));
}

/** Path between two trail anchors using only nodes that have reading progress. */
function visitedPath(
  graph: ChapterBranchGraph,
  from: string,
  to: string,
): string[] | undefined {
  if (from === to) return [from];
  const previous = new Map<string, string | undefined>([[from, undefined]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const successors = graph.successors.get(current) ?? [];
    for (let index = 0; index < successors.length; index += 1) {
      const next = successors[index];
      const usable = !previous.has(next)
        && (next === to || Boolean(getStoryProgress(next)));
      if (usable) {
        previous.set(next, current);
        if (next === to) {
          const path = [to];
          let step = current;
          while (step !== from) {
            path.unshift(step);
            step = previous.get(step)!;
          }
          path.unshift(from);
          return path;
        }
        queue.push(next);
      }
    }
  }
  return undefined;
}

/**
 * Heal trails written by an older splice bug where an unread shortcut node sat
 * between two visited anchors. Only gaps between progress-backed anchors are
 * rewritten, using progress-backed nodes only.
 */
function repairTrail(trail: readonly string[], graph: ChapterBranchGraph): string[] {
  if (!trail.some((key) => getStoryProgress(key))) {
    return [...trail];
  }
  const repaired: string[] = [];
  let index = 0;
  while (index < trail.length) {
    const key = trail[index];
    if (getStoryProgress(key)) {
      repaired.push(key);
      index += 1;
    } else {
      const start = index;
      while (index < trail.length && !getStoryProgress(trail[index])) index += 1;
      const previous = repaired[repaired.length - 1];
      const next = trail[index];
      const gap = previous && next && getStoryProgress(next)
        ? visitedPath(graph, previous, next)
        : undefined;
      if (gap && gap.length > 1) {
        // Keep the next visited anchor for the following loop iteration.
        repaired.push(...gap.slice(1, -1));
      } else {
        repaired.push(...trail.slice(start, index));
      }
    }
  }
  return repaired;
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
  return stored
    ? repairTrail(validTrail(stored, graph), graph)
    : [...graph.sections[0].canonicalRoute];
}

function trailAfterVisit(
  anchor: readonly string[],
  graph: ChapterBranchGraph,
  nodeKey: string,
): string[] {
  const existingIndex = anchor.indexOf(nodeKey);
  if (existingIndex >= 0) {
    return anchor.slice(0, existingIndex + 1);
  }
  // Revisit of an earlier node truncates the path; a jump/branch target
  // splices from the latest visited ancestor that can reach it, preserving
  // the user's actual prefix (e.g. Defense Outpost 4 -> Just Kidding ->
  // General Offensive when skimming ahead).
  let ancestorIndex = -1;
  let path: string[] | undefined;
  for (let i = anchor.length - 1; i >= 0 && !path; i -= 1) {
    path = shortestPath(graph, anchor[i], nodeKey);
    if (path) ancestorIndex = i;
  }
  if (path && ancestorIndex >= 0) {
    return [...anchor.slice(0, ancestorIndex + 1), ...path.slice(1)];
  }
  return graph.routeForNode(nodeKey)?.steps.map((step) => step.nodeKey) ?? [nodeKey];
}

/** Trail that visiting `nodeKey` from the current remembered path would produce. */
export function canonTrailForVisit(
  ep: string | undefined,
  graph: ChapterBranchGraph | undefined,
  nodeKey: string,
): string[] | undefined {
  if (!ep || !graph || graph.sections.length !== 1 || !hasDeadEnds(graph)) {
    return undefined;
  }
  const section = graph.sections[0];
  if (!section.nodes.has(nodeKey)) {
    return undefined;
  }
  const stored = getCanonTrail(ep);
  const anchor = stored && stored.length > 0
    ? repairTrail(validTrail(stored, graph), graph)
    : [...section.canonicalRoute];
  return trailAfterVisit(anchor, graph, nodeKey);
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
  const trail = canonTrailForVisit(ep, graph, nodeKey);
  if (!trail || !ep) {
    return;
  }
  setCanonTrail(ep, trail);
}
