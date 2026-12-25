/**
 * Bake Storyline Connections layouts and edge routes so opening a stage map
 * does not rerun the layout optimiser and path search in the browser.
 *
 *   pnpm build-chart-cache
 *   pnpm exec vite-node test/build-chart-cache.ts --check
 *
 * The cache stores one entry per mapped chapter with the signature of the
 * exact stage graph it came from. If the catalog, media links, or routing
 * rules change, the client's signature check falls back to live computation
 * until this generator is run again. `--check` verifies the checked-in cache
 * still matches the live pipeline byte-for-byte.
 */
import fs from 'node:fs';
import path from 'node:path';

import {
  CHART_CACHE_VERSION, stageChartSignature,
} from '../src/components/simulator/chartBake';
import type {
  ChartEdgeInput, ChartNodeInput, GridBounds, GridNode,
} from '../src/components/simulator/chartLayout';
import {
  layoutStoryChart,
} from '../src/components/simulator/chartLayout';
import {
  buildDualRandomnessChart,
} from '../src/components/simulator/dualRandomnessChart';
import { CHAPTER_GROUPS } from '../src/components/simulator/edges';
import {
  gridEdgeKey, routeGridEdges,
} from '../src/components/simulator/gridRouting';
import {
  buildStageChartGraph, canonicalRouteForDeadEnds,
} from '../src/components/simulator/stageChartGraph';
import { chapters as chapterPresets } from '../src/story/chapterData';
import { isDualRandomnessChapterName } from '../src/story/dualRandomness';
import { navigation } from '../src/story/navigation';
import type { Chapter } from '../src/types/assets';

interface BakedChapter {
  signature: string;
  nodes: GridNode[];
  bounds: GridBounds;
  paths: string[];
}

const root = process.cwd();
const outputPath = path.join(root, 'src/data/story-chart-cache.json');
const checkOnly = process.argv.includes('--check');

function chapterForGraph(epName: string) {
  const separator = epName.indexOf('::');
  if (separator < 0) {
    return undefined;
  }
  const type = epName.slice(0, separator);
  const name = epName.slice(separator + 2);
  return (chapterPresets as Record<string, Chapter[]>)[type]?.find((chapter) => (
    chapter.name === name && navigation.epForChapter(chapter) === epName
  ));
}

const chapters: Record<string, BakedChapter> = {};
let totalNodes = 0;
let totalEdges = 0;

Object.keys(CHAPTER_GROUPS).sort().forEach((epName) => {
  const chapter = chapterForGraph(epName);
  if (!chapter || !chapter.stories?.length) {
    throw new Error(`missing stage chart chapter ${epName}`);
  }
  const dualChart = isDualRandomnessChapterName(chapter.name)
    ? buildDualRandomnessChart(chapter, () => 'unread')
    : undefined;
  const chapterEdges = navigation.edgesForChapter(chapter) as ChartEdgeInput[];
  const graph: {
    nodes: ChartNodeInput[];
    edges: ChartEdgeInput[];
  } = dualChart
    ? { nodes: dualChart.nodes, edges: dualChart.edges }
    : buildStageChartGraph(chapter, chapterEdges);
  const branchGraph = navigation.branchGraphForChapter(chapter);
  const canonicalRoute = canonicalRouteForDeadEnds(branchGraph);
  const result = dualChart
    ? { nodes: dualChart.nodes, bounds: dualChart.bounds }
    : layoutStoryChart(graph.nodes, graph.edges, { canonicalRoute });
  const routes = routeGridEdges(result.nodes, graph.edges);
  const paths = graph.edges.map((edge) => routes.get(gridEdgeKey(edge.source, edge.target)) ?? '');
  chapters[epName] = {
    signature: stageChartSignature(graph.nodes, graph.edges, canonicalRoute),
    nodes: result.nodes,
    bounds: result.bounds,
    paths,
  };
  totalNodes += result.nodes.length;
  totalEdges += paths.length;
});

const output = { version: CHART_CACHE_VERSION, chapters };
const serialized = `${JSON.stringify(output)}\n`;

if (checkOnly) {
  const existing = fs.existsSync(outputPath)
    ? fs.readFileSync(outputPath, 'utf8')
    : '';
  if (existing !== serialized) {
    // eslint-disable-next-line no-console
    console.error('Story chart cache is stale. Run pnpm build-chart-cache.');
    process.exitCode = 1;
  } else {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({
      upToDate: true,
      chapters: Object.keys(chapters).length,
      nodes: totalNodes,
      edges: totalEdges,
    }));
  }
} else {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, serialized);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({
    chapters: Object.keys(chapters).length,
    nodes: totalNodes,
    edges: totalEdges,
    bytes: Buffer.byteLength(serialized),
  }));
}
