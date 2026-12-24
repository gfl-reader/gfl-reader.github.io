/**
 * Storyline map organization, not gameplay transitions.
 *
 * A chapter has one reader-facing tree. Separate authored trees (perspective
 * tracks, a shared epilogue, stage groups) become sibling subtrees of one
 * virtual root. Their own nodes and edges are preserved. Two trees that are
 * already joined by one outgoing continuation stay one tree, so this never
 * creates an extra navigation stop.
 */
export interface TreeMap {
  groups: string[][];
  edges: { source: string; target: string }[];
  nested?: boolean;
}

export interface TreeOrganization {
  groups: string[][];
  edges: { source: string; target: string }[];
  nested: boolean;
  /** Independent reading trees before the prose-only virtual root is added. */
  trees: number;
}

/** Existing bridge a preceding tree already owns if its flow continues. */
function continuation(map: TreeMap, index: number): string | undefined {
  const current = new Set(map.groups[index]);
  const next = new Set(map.groups[index + 1]);
  if (current.size === 0 || next.size === 0) return undefined;
  const targets = map.edges
    .filter((edge) => current.has(edge.source) && next.has(edge.target))
    .map((edge) => edge.target);
  return new Set(targets).size === 1 ? targets[0] : undefined;
}

export function organizeStorylineTrees(map: TreeMap): TreeOrganization {
  const unchanged = {
    groups: map.groups, edges: map.edges, nested: false, trees: map.groups.length,
  };
  if (map.nested || map.groups.length < 2) return unchanged;
  // Make every authored bridge an ordinary edge in the combined tree. Each
  // group is an ordered branchless subtree. Its terminal is the one node with
  // no later authored destination within that subtree (falling back to its
  // listed last node); a branch split is not a terminal.
  const combined: TreeMap['edges'] = [...map.edges];
  const seen = new Set(combined.map(({ source, target }) => `${source}->${target}`));
  const groupOf = new Map<string, number>();
  const ordinal = new Map<string, number>();
  map.groups.forEach((group, index) => group.forEach((node, nodeIndex) => {
    groupOf.set(node, index);
    ordinal.set(node, nodeIndex);
  }));
  const successor = new Map<string, string[]>();
  map.edges.forEach(({ source, target }) => {
    const list = successor.get(source) ?? [];
    if (!list.includes(target)) list.push(target);
    successor.set(source, list);
  });
  const ends = map.groups.map((group) => {
    // A group is an authored lane root rather than its full component. Walk
    // the lane (nodes with a unique continuation and one incoming edge), and
    // stop at its true leaf; branches/wrap-arcs never become auto-choices.
    let node = group[0];
    const visited = new Set([node]);
    for (;;) {
      const next = successor.get(node) ?? [];
      if (next.length !== 1) break;
      const candidate = next[0];
      if (visited.has(candidate)) break;
      const incoming = map.edges.filter((edge) => edge.target === candidate).length;
      if (incoming > 1) break;
      visited.add(candidate);
      node = candidate;
    }
    return node;
  });
  for (let index = 0; index + 1 < map.groups.length; index += 1) {
    const next = map.groups[index + 1];
    const end = ends[index];
    if ((successor.get(end) ?? []).length === 0) {
      const destination = continuation(map, index) ?? next[0];
      const key = `${end}->${destination}`;
      if (!seen.has(key)) combined.push({ source: end, target: destination });
      seen.add(key);
    }
  }
  return {
    groups: [[...new Set(map.groups.flat())]],
    edges: combined,
    nested: true,
    trees: map.groups.length,
  };
}
