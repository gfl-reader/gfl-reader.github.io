import rawChartCache from '../../data/story-chart-cache.json';

import type {
  ChartEdgeInput, ChartNodeInput, GridBounds, GridNode,
} from './chartLayout';
import { gridEdgeKey } from './gridRouting';

/**
 * Bump when the baked chart format or the layout/routing output contract
 * changes. The generator writes the same version; a mismatch disables the
 * cache and the client falls back to live computation.
 */
export const CHART_CACHE_VERSION = 1;

interface BakedStageChart {
  signature: string;
  nodes: GridNode[];
  bounds: GridBounds;
  /** Routed path for each edge in graph.edges order; empty for a skipped edge. */
  paths: string[];
}

interface BakedChartCache {
  version: number;
  chapters: Record<string, BakedStageChart>;
}

const CHART_CACHE = rawChartCache as unknown as BakedChartCache;

type SignatureNode = Pick<ChartNodeInput, 'id' | 'label'> & {
  width?: number;
  height?: number;
  x?: number;
  y?: number;
};

/**
 * Identify the exact stage graph a baked layout was produced for. Any change
 * to nodes, labels, sizes, positions, edges, or canonical lanes changes the
 * signature, so adjustable graphs fall back to live layout+routing until the
 * cache is regenerated.
 */
export function stageChartSignature(
  nodes: readonly SignatureNode[],
  edges: readonly ChartEdgeInput[],
  canonicalRoute?: readonly string[],
): string {
  let hash = 2166136261;
  let length = 0;
  const add = (text: string) => {
    length += text.length;
    for (let index = 0; index < text.length; index += 1) {
      // FNV-1a keeps the signature cheap on both the generator and client.
      // eslint-disable-next-line no-bitwise
      hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    }
  };
  add(`v${CHART_CACHE_VERSION}|`);
  nodes.forEach((node) => {
    add(`n|${node.id}|${node.label}|${node.width ?? ''}|${node.height ?? ''}|${node.x ?? ''}|${node.y ?? ''};`);
  });
  edges.forEach((edge) => {
    add(`e|${edge.source}|${edge.target};`);
  });
  add(`c|${(canonicalRoute ?? []).join('|')}`);
  // eslint-disable-next-line no-bitwise
  return `${(hash >>> 0).toString(36)}:${length.toString(36)}`;
}

export interface BakedStageChartScene {
  nodes: GridNode[];
  bounds: GridBounds;
  paths: readonly string[];
}

/**
 * Return the baked chart when the cache is current and the live graph still
 * has the same signature. Undefined means "compute live".
 */
export function lookupBakedStageChart(
  epName: string,
  nodes: readonly SignatureNode[],
  edges: readonly ChartEdgeInput[],
  canonicalRoute?: readonly string[],
): BakedStageChartScene | undefined {
  if (CHART_CACHE.version !== CHART_CACHE_VERSION) {
    return undefined;
  }
  const entry = Object.prototype.hasOwnProperty.call(CHART_CACHE.chapters, epName)
    ? CHART_CACHE.chapters[epName]
    : undefined;
  if (!entry || entry.paths.length !== edges.length) {
    return undefined;
  }
  if (entry.signature !== stageChartSignature(nodes, edges, canonicalRoute)) {
    return undefined;
  }
  return entry;
}

/** Expand baked paths indexed by edge into the router's source/target map. */
export function bakedRouteMap(
  edges: readonly ChartEdgeInput[],
  paths: readonly string[],
): Map<string, string> {
  const routes = new Map<string, string>();
  edges.forEach((edge, index) => {
    const path = paths[index];
    if (path) {
      routes.set(gridEdgeKey(edge.source, edge.target), path);
    }
  });
  return routes;
}
