import type { StoryEntry } from './navigation';
import { storyNodeTitle } from './display';

export interface BranchOption {
  /** First file key of the target story (its "section 1"). */
  key: string;
  /** Hierarchical label within this chapter: Branch A, Branch A1, Branch A1a... */
  label: string;
  /** Number of story nodes along the longest path from this branch. */
  length: number;
  /** User facing story name. */
  title: string;
  /** The branch stops before the section's canonical ending. */
  deadEnd: boolean;
  /** The branch eventually rejoins the canonical storyline. */
  reconverges: boolean;
  /** This is the default successor on the main storyline. */
  canonical: boolean;
}

export interface RouteStep {
  nodeKey: string;
  title: string;
  /** All parts/files of this story in reading order. */
  partKeys: string[];
  /** Whether this story is part of the section's canonical route. */
  canonical: boolean;
}

export interface RouteInfo {
  nodeKey: string;
  sectionIndex: number;
  sectionCount: number;
  steps: RouteStep[];
  currentStepIndex: number;
  canonicalNodeKeys: string[];
  /** Active route ends at a branch that does not reach the section's main ending. */
  deadEnd: boolean;
  /** Branch point where the active route left the canonical route. */
  splitNodeKey?: string;
  /** Target node picked at the split (first node after the split). */
  splitTargetKey?: string;
  /** Active route reaches the canonical ending of the whole section. */
  sectionEnd: boolean;
  /** Active route's last node has no further graph connection. */
  terminal: boolean;
  nextSectionIndex?: number;
  nextSectionRootKey?: string;
  nextSectionTitle?: string;
}

export interface BranchChoices {
  nodeKey: string;
  options: BranchOption[];
  canonicalKey?: string;
}

export interface UnreadBranchOption {
  targetKey: string;
  /** Contextual branch label such as Branch B or Branch A1a. */
  label?: string;
}

/**
 * Reader-facing order at a split: unread branches first; among unread branches
 * dead ends are still favored ahead of live routes. Live routes keep the
 * map's top-to-bottom order, so the topmost unread branch comes first.
 */
export function prioritizeBranchOptions<T extends { unread: boolean; deadEnd: boolean }>(
  options: readonly T[],
): T[] {
  return [...options].sort((left, right) => {
    if (left.unread !== right.unread) {
      return left.unread ? -1 : 1;
    }
    if (left.unread && left.deadEnd !== right.deadEnd) {
      return left.deadEnd ? -1 : 1;
    }
    return 0;
  });
}

interface SectionGraph {
  index: number;
  roots: string[];
  nodes: Set<string>;
  terminal?: string;
  canonicalRoute: string[];
  canonicalNext: Map<string, string | undefined>;
  reachesTerminal: Set<string>;
}

export interface ChapterBranchGraph {
  ep: string;
  nodeKeys: string[];
  order: Map<string, number>;
  parts: Map<string, StoryEntry[]>;
  successors: Map<string, string[]>;
  predecessors: Map<string, string[]>;
  sections: SectionGraph[];
  sectionByNode: Map<string, number>;
  canonicalNext: Map<string, string | undefined>;
  branchChoices(nodeKey: string): BranchChoices | undefined;
  convergingUnreadBranches(
    nodeKey: string,
    isNodeRead: (nodeKey: string) => boolean,
  ): { mergeKey: string; branches: UnreadBranchOption[] } | undefined;
  branchLabel(nodeKey: string): string | undefined;
  routeForNode(nodeKey: string, viaNodeKey?: string): RouteInfo | undefined;
  canonicalRouteForSection(sectionIndex: number): string[];
}

export interface BuildGraphInput {
  ep: string;
  entries: StoryEntry[];
  edges: { source: string; target: string }[];
  groups: string[][];
  /** Optional human branch label for a specific split child. */
  branchLabel?: (parentKey: string, childKey: string) => string | undefined;
  /** Empty selector/convergence nodes that are not readable stories. */
  virtualNodes?: { key: string; label: string }[];
}

function firstFileKey(entry: StoryEntry): string {
  const file = entry.story.files[0];
  return typeof file === 'string' ? file : file[0];
}

export function buildChapterBranchGraph(input: BuildGraphInput): ChapterBranchGraph {
  const {
    ep, entries, edges, groups, branchLabel: namedBranchLabel,
    virtualNodes,
  } = input;

  const parts = new Map<string, StoryEntry[]>();
  const order = new Map<string, number>();
  entries.forEach((entry, index) => {
    const nodeKey = firstFileKey(entry);
    if (!parts.has(nodeKey)) {
      parts.set(nodeKey, []);
      order.set(nodeKey, index);
    }
    parts.get(nodeKey)!.push(entry);
  });
  const template = entries[0];
  if (template) {
    (virtualNodes ?? []).forEach((node, index) => {
      if (parts.has(node.key)) return;
      parts.set(node.key, [{
        key: node.key,
        chapterType: template.chapterType,
        chapter: template.chapter,
        story: { name: node.label, description: '', files: [] },
        storyIndex: -1,
        fileIndex: index,
        title: node.label,
      }]);
      order.set(node.key, entries.length + index);
    });
  }
  const nodeKeys = [...parts.keys()];
  const successors = new Map<string, string[]>();
  const predecessors = new Map<string, string[]>();
  nodeKeys.forEach((key) => {
    successors.set(key, []);
    predecessors.set(key, []);
  });
  edges.forEach((edge) => {
    if (!parts.has(edge.source) || !parts.has(edge.target)) {
      return;
    }
    const list = successors.get(edge.source)!;
    if (!list.includes(edge.target)) {
      list.push(edge.target);
      predecessors.get(edge.target)!.push(edge.source);
    }
  });
  successors.forEach((list) => {
    list.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  });

  const assigned = new Set<string>();
  const rawSections: { roots: string[]; nodes: Set<string> }[] = [];
  const addSection = (roots: string[]) => {
    const validRoots = roots.filter((root) => parts.has(root) && !assigned.has(root));
    if (validRoots.length === 0) {
      return;
    }
    const nodes = new Set<string>();
    const stack = [...validRoots];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (!nodes.has(node) && !assigned.has(node)) {
        nodes.add(node);
        (successors.get(node) ?? []).forEach((next) => {
          if (!nodes.has(next) && !assigned.has(next)) {
            stack.push(next);
          }
        });
      }
    }
    nodes.forEach((node) => assigned.add(node));
    rawSections.push({ roots: validRoots, nodes });
  };
  groups.forEach(addSection);
  // Any graph nodes not covered by CHAPTER_GROUPS still need a route.
  nodeKeys.forEach((node) => {
    if (!assigned.has(node)) {
      addSection([node]);
    }
  });

  const sections: SectionGraph[] = rawSections.map((raw, index) => {
    const { nodes } = raw;
    const terminals = [...nodes].filter((node) => (
      (successors.get(node) ?? []).filter((next) => nodes.has(next)).length === 0
    ));
    const terminal = terminals.length > 0
      ? terminals.reduce((best, node) => (
        (order.get(node) ?? 0) > (order.get(best) ?? 0) ? node : best
      ))
      : [...nodes].sort((a, b) => (order.get(b) ?? 0) - (order.get(a) ?? 0))[0];

    // Nodes from which the canonical terminal is reachable.
    const reachesTerminal = new Set<string>();
    if (terminal) {
      const stack = [terminal];
      reachesTerminal.add(terminal);
      while (stack.length > 0) {
        const node = stack.pop()!;
        (predecessors.get(node) ?? []).forEach((prev) => {
          if (nodes.has(prev) && !reachesTerminal.has(prev)) {
            reachesTerminal.add(prev);
            stack.push(prev);
          }
        });
      }
    }

    // For nodes outside the canonical ending, pick the successor that still
    // reaches the furthest ending available from there.
    const bestDownstream = new Map<string, number>();
    const visitDownstream = (node: string, trail: Set<string>): number => {
      if (bestDownstream.has(node)) {
        return bestDownstream.get(node)!;
      }
      if (trail.has(node)) {
        return order.get(node) ?? 0;
      }
      trail.add(node);
      const nextList = (successors.get(node) ?? []).filter((next) => nodes.has(next));
      let best = order.get(node) ?? 0;
      nextList.forEach((next) => {
        best = Math.max(best, visitDownstream(next, trail));
      });
      trail.delete(node);
      bestDownstream.set(node, best);
      return best;
    };
    nodes.forEach((node) => visitDownstream(node, new Set()));

    const canonicalNext = new Map<string, string | undefined>();
    nodes.forEach((node) => {
      const nextList = (successors.get(node) ?? []).filter((next) => nodes.has(next));
      if (node === terminal || nextList.length === 0) {
        canonicalNext.set(node, undefined);
        return;
      }
      const good = nextList.filter((next) => reachesTerminal.has(next));
      const pool = good.length > 0 ? good : nextList;
      const chosen = pool.reduce((best, next) => {
        const bestScore = good.length > 0
          ? (order.get(best) ?? 0)
          : (bestDownstream.get(best) ?? 0) * 100000 + (order.get(best) ?? 0);
        const nextScore = good.length > 0
          ? (order.get(next) ?? 0)
          : (bestDownstream.get(next) ?? 0) * 100000 + (order.get(next) ?? 0);
        return nextScore > bestScore ? next : best;
      });
      canonicalNext.set(node, chosen);
    });

    const primaryRoot = raw.roots.find((root) => reachesTerminal.has(root))
      ?? raw.roots[0];
    const canonicalRoute: string[] = [];
    if (primaryRoot) {
      const seen = new Set<string>();
      let current: string | undefined = primaryRoot;
      while (current && !seen.has(current)) {
        seen.add(current);
        canonicalRoute.push(current);
        current = canonicalNext.get(current);
      }
    }

    return {
      index,
      roots: raw.roots,
      nodes,
      terminal,
      canonicalRoute,
      canonicalNext,
      reachesTerminal,
    };
  });

  const sectionByNode = new Map<string, number>();
  const globalCanonicalNext = new Map<string, string | undefined>();
  sections.forEach((section) => {
    section.nodes.forEach((node) => {
      sectionByNode.set(node, section.index);
      globalCanonicalNext.set(node, section.canonicalNext.get(node));
    });
  });

  // Label every split contextually and alternate numbering depth so a long
  // chain does not pile up 1s ("A1111"): root children are A/B/C..., their
  // children A1/A2..., grandchildren A1a/A1b..., then A1a1/A1a2... and so on.
  // Labels reset for each section root and never depend on file numbering.
  const branchLabels = new Map<string, Map<string, string>>();
  const traversed = new Set<string>();
  const labelBranches = (section: SectionGraph, nodeKey: string, prefix: string) => {
    const visitKey = `${nodeKey}|${prefix}`;
    if (traversed.has(visitKey)) {
      return;
    }
    traversed.add(visitKey);
    const nextList = (successors.get(nodeKey) ?? [])
      .filter((next) => section.nodes.has(next));
    if (nextList.length === 0) {
      return;
    }
    if (nextList.length === 1) {
      labelBranches(section, nextList[0], prefix);
      return;
    }
    let labels = branchLabels.get(nodeKey);
    if (!labels) {
      labels = new Map<string, string>();
      nextList.forEach((child, index) => {
        let suffix = String.fromCharCode(65 + index);
        if (prefix !== '') {
          suffix = prefix.length % 2 === 1
            ? `${index + 1}`
            : String.fromCharCode(97 + index);
        }
        labels!.set(child, `${prefix}${suffix}`);
      });
      branchLabels.set(nodeKey, labels);
    }
    nextList.forEach((child) => {
      labelBranches(section, child, labels!.get(child) ?? prefix);
    });
  };
  sections.forEach((section) => {
    section.roots.forEach((root) => labelBranches(section, root, ''));
  });
  const branchLabelByNode = new Map<string, string>();
  branchLabels.forEach((labels) => {
    labels.forEach((label, child) => {
      if (!branchLabelByNode.has(child)) {
        branchLabelByNode.set(child, `Branch ${label}`);
      }
    });
  });

  const branchLengths = new Map<string, number>();
  sections.forEach((section) => {
    const visiting = new Set<string>();
    const measure = (nodeKey: string): number => {
      const cached = branchLengths.get(nodeKey);
      if (cached !== undefined) {
        return cached;
      }
      if (visiting.has(nodeKey)) {
        return 0;
      }
      visiting.add(nodeKey);
      const nextList = (successors.get(nodeKey) ?? [])
        .filter((next) => section.nodes.has(next));
      const length = nextList.length === 0
        ? 1
        : 1 + Math.max(...nextList.map(measure));
      visiting.delete(nodeKey);
      branchLengths.set(nodeKey, length);
      return length;
    };
    section.nodes.forEach((nodeKey) => { measure(nodeKey); });
  });

  function pathWithin(
    section: SectionGraph,
    start: string,
    target: string,
    blocked: Set<string>,
  ): string[] {
    const prev = new Map<string, string | undefined>();
    const queue = [start];
    prev.set(start, undefined);
    while (queue.length > 0) {
      const node = queue.shift()!;
      if (node === target) {
        break;
      }
      (successors.get(node) ?? []).forEach((next) => {
        if (!section.nodes.has(next) || prev.has(next) || blocked.has(next)) {
          return;
        }
        prev.set(next, node);
        queue.push(next);
      });
    }
    if (!prev.has(target)) {
      return [];
    }
    const path: string[] = [];
    let current: string | undefined = target;
    while (current) {
      path.unshift(current);
      current = prev.get(current);
    }
    return path;
  }

  function appendContinuation(
    activeNodes: string[],
    section: SectionGraph,
  ) {
    const seen = new Set(activeNodes);
    let current = section.canonicalNext.get(activeNodes[activeNodes.length - 1]);
    while (current && !seen.has(current)) {
      seen.add(current);
      activeNodes.push(current);
      // Rejoined the canonical route: continue along its remaining suffix.
      const rejoined = section.canonicalRoute.indexOf(current);
      if (rejoined >= 0) {
        const suffix = section.canonicalRoute.slice(rejoined + 1);
        for (let i = 0; i < suffix.length; i += 1) {
          const next = suffix[i];
          if (!seen.has(next)) {
            seen.add(next);
            activeNodes.push(next);
          }
        }
        break;
      }
      current = section.canonicalNext.get(current);
    }
  }

  function routeForNode(nodeKey: string, viaNodeKey?: string): RouteInfo | undefined {
    const sectionIndex = sectionByNode.get(nodeKey);
    if (sectionIndex === undefined) {
      return undefined;
    }
    const section = sections[sectionIndex];
    const canonicalIndex = section.canonicalRoute.indexOf(nodeKey);
    let activeNodes: string[];
    const viaRoute = viaNodeKey && viaNodeKey !== nodeKey
      ? routeForNode(viaNodeKey)
      : undefined;
    if (viaRoute && (successors.get(viaNodeKey!) ?? []).includes(nodeKey)) {
      // The reader picked this branch at viaNodeKey; keep the actual path that
      // reached the split (the same node can be reached from different splits)
      // and continue from the chosen target.
      activeNodes = [
        ...viaRoute.steps.slice(0, viaRoute.currentStepIndex + 1).map((step) => step.nodeKey),
        nodeKey,
      ];
      appendContinuation(activeNodes, section);
    } else if (canonicalIndex >= 0) {
      activeNodes = [...section.canonicalRoute];
    } else {
      // Follow the canonical storyline as long as possible, then leave it
      // through the first branch whose subtree contains the target. Paths
      // that merely shorten a later canonical stretch (e.g. a shortcut that
      // rejoins at Black Doll) must not move the split earlier.
      activeNodes = [];
      for (let i = 0; i < section.canonicalRoute.length && activeNodes.length === 0; i += 1) {
        const base = section.canonicalRoute[i];
        const canonicalNext = section.canonicalNext.get(base);
        const blocked = new Set(section.canonicalRoute.slice(i + 1));
        blocked.delete(nodeKey);
        const alternatives = (successors.get(base) ?? []).filter((next) => (
          section.nodes.has(next) && next !== canonicalNext
        ));
        for (let j = 0; j < alternatives.length; j += 1) {
          const tail = pathWithin(section, alternatives[j], nodeKey, blocked);
          if (tail.length > 0) {
            activeNodes = [...section.canonicalRoute.slice(0, i + 1), ...tail];
            break;
          }
        }
      }
      if (activeNodes.length === 0) {
        // A disconnected alternate root: walk from any root to the target.
        for (let i = 0; i < section.roots.length && activeNodes.length === 0; i += 1) {
          const root = section.roots[i];
          if (root === nodeKey) {
            activeNodes = [nodeKey];
          } else {
            const path = pathWithin(section, root, nodeKey, new Set());
            if (path.length > 0) {
              activeNodes = path;
            }
          }
        }
      }
      if (activeNodes.length === 0) {
        activeNodes = [nodeKey];
      }
      appendContinuation(activeNodes, section);
    }
    if (activeNodes.length === 0) {
      activeNodes = [nodeKey];
    }

    // Find the first node where the active route leaves the canonical route.
    let splitNodeKey: string | undefined;
    let splitTargetKey: string | undefined;
    for (let i = 0; i < activeNodes.length; i += 1) {
      if (activeNodes[i] !== section.canonicalRoute[i]) {
        splitTargetKey = activeNodes[i];
        splitNodeKey = i > 0
          ? activeNodes[i - 1]
          : (predecessors.get(activeNodes[i]) ?? [])
            .filter((prev) => section.nodes.has(prev))[0];
        break;
      }
    }
    const lastNode = activeNodes[activeNodes.length - 1];
    const terminal = (successors.get(lastNode) ?? [])
      .filter((next) => section.nodes.has(next)).length === 0;
    const sectionEnd = lastNode === section.terminal;
    if (terminal && !sectionEnd) {
      // The dead end may have been picked at a branch that is itself already
      // off the canonical route; return to that most recent split.
      for (let i = activeNodes.length - 2; i >= 0; i -= 1) {
        const node = activeNodes[i];
        const chosen = activeNodes[i + 1];
        if ((successors.get(node) ?? []).includes(chosen)
          && chosen !== section.canonicalNext.get(node)) {
          splitNodeKey = node;
          splitTargetKey = chosen;
          break;
        }
      }
    }
    const deadEnd = terminal && !sectionEnd && splitNodeKey !== undefined;

    let nextSectionIndex: number | undefined;
    let nextSectionRootKey: string | undefined;
    let nextSectionTitle: string | undefined;
    if (sectionEnd && sectionIndex + 1 < sections.length) {
      const next = sections[sectionIndex + 1];
      const root = next.roots[0];
      if (root) {
        nextSectionIndex = next.index;
        nextSectionRootKey = root;
        const firstPart = parts.get(root)?.[0];
        nextSectionTitle = firstPart
          ? storyNodeTitle(firstPart.chapter.name, firstPart.story)
          : root;
      }
    }

    const steps: RouteStep[] = activeNodes.flatMap((key) => {
      const nodeParts = parts.get(key);
      if (!nodeParts || nodeParts.length === 0
        || nodeParts.every((part) => part.storyIndex < 0)) {
        return [];
      }
      return [{
        nodeKey: key,
        title: storyNodeTitle(nodeParts[0].chapter.name, nodeParts[0].story),
        partKeys: nodeParts.map((part) => part.key),
        canonical: section.canonicalRoute.includes(key),
      }];
    });

    return {
      nodeKey,
      sectionIndex,
      sectionCount: sections.length,
      steps,
      currentStepIndex: steps.findIndex((step) => step.nodeKey === nodeKey),
      canonicalNodeKeys: [...section.canonicalRoute],
      deadEnd,
      splitNodeKey,
      splitTargetKey,
      sectionEnd,
      terminal,
      nextSectionIndex,
      nextSectionRootKey,
      nextSectionTitle,
    };
  }

  function branchChoices(nodeKey: string): BranchChoices | undefined {
    const sectionIndex = sectionByNode.get(nodeKey);
    if (sectionIndex === undefined) {
      return undefined;
    }
    const section = sections[sectionIndex];
    const nextList = (successors.get(nodeKey) ?? [])
      .filter((next) => section.nodes.has(next));
    if (nextList.length < 2) {
      return undefined;
    }
    const canonicalKey = section.canonicalNext.get(nodeKey);
    const labels = branchLabels.get(nodeKey);
    const options: BranchOption[] = nextList.map((key, index) => ({
      key,
      label: namedBranchLabel?.(nodeKey, key)
        ?? `Branch ${labels?.get(key) ?? String.fromCharCode(65 + index)}`,
      length: branchLengths.get(key) ?? 1,
      title: (() => {
        const part = parts.get(key)?.[0];
        return part ? storyNodeTitle(part.chapter.name, part.story) : key;
      })(),
      deadEnd: !section.reachesTerminal.has(key),
      reconverges: section.reachesTerminal.has(key) && key !== canonicalKey,
      canonical: key === canonicalKey,
    }));
    return { nodeKey, options, canonicalKey };
  }

  /**
   * When this node flows straight into a merge and feeders of that merge are
   * still unread, return every unread branch frontier (ordered top-to-bottom on
   * the map) so the reader can choose which one to read next. A frontier is the
   * first unread node of a branch whose earlier nodes are already read. This
   * includes branches that rejoined earlier along the current route.
   */
  function convergingUnreadBranches(
    nodeKey: string,
    isNodeRead: (candidateKey: string) => boolean,
  ): { mergeKey: string; branches: UnreadBranchOption[] } | undefined {
    const sectionIndex = sectionByNode.get(nodeKey);
    if (sectionIndex === undefined) {
      return undefined;
    }
    const section = sections[sectionIndex];
    const nextList = (successors.get(nodeKey) ?? [])
      .filter((next) => section.nodes.has(next));
    if (nextList.length !== 1) {
      return undefined;
    }
    const mergeKey = nextList[0];
    const incoming = (predecessors.get(mergeKey) ?? [])
      .filter((previous) => section.nodes.has(previous) && previous !== mergeKey);
    if (incoming.length < 2) {
      return undefined;
    }
    // Every branch feeding this merge, including ones that converged into the
    // middle of the route that just finished.
    const alternateAncestors = new Set<string>([mergeKey]);
    const queue = [mergeKey];
    while (queue.length > 0) {
      const node = queue.shift()!;
      (predecessors.get(node) ?? []).forEach((previous) => {
        if (alternateAncestors.has(previous) || !section.nodes.has(previous)) {
          return;
        }
        alternateAncestors.add(previous);
        queue.push(previous);
      });
    }
    const unread = new Set<string>();
    alternateAncestors.forEach((candidate) => {
      if (candidate === mergeKey || candidate === nodeKey || isNodeRead(candidate)) {
        return;
      }
      unread.add(candidate);
    });
    const branches: UnreadBranchOption[] = [];
    unread.forEach((candidate) => {
      const hasUnreadPredecessor = (predecessors.get(candidate) ?? [])
        .some((previous) => previous !== candidate && unread.has(previous));
      if (!hasUnreadPredecessor) {
        const parentKey = (predecessors.get(candidate) ?? [])
          .find((previous) => section.nodes.has(previous));
        branches.push({
          targetKey: candidate,
          label: (parentKey ? namedBranchLabel?.(parentKey, candidate) : undefined)
            ?? branchLabelByNode.get(candidate),
        });
      }
    });
    branches.sort((left, right) => (
      (order.get(left.targetKey) ?? Number.POSITIVE_INFINITY)
      - (order.get(right.targetKey) ?? Number.POSITIVE_INFINITY)
    ));
    return branches.length > 0 ? { mergeKey, branches } : undefined;
  }

  function branchLabel(nodeKey: string): string | undefined {
    return branchLabelByNode.get(nodeKey);
  }

  return {
    ep,
    nodeKeys,
    order,
    parts,
    successors,
    predecessors,
    sections,
    sectionByNode,
    canonicalNext: globalCanonicalNext,
    branchChoices,
    convergingUnreadBranches,
    branchLabel,
    routeForNode,
    canonicalRouteForSection: (sectionIndex: number) => (
      sections[sectionIndex]?.canonicalRoute ?? []
    ),
  };
}
