import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import {
  bakedRouteMap, CHART_CACHE_VERSION, lookupBakedStageChart,
  stageChartSignature,
} from '../src/components/simulator/chartBake';
import {
  layoutStoryChart, type ChartEdgeInput, type ChartNodeInput,
} from '../src/components/simulator/chartLayout';
import {
  buildDualRandomnessChart,
} from '../src/components/simulator/dualRandomnessChart';
import { CHAPTER_GROUPS } from '../src/components/simulator/edges';
import { gridEdgeKey, routeGridEdges } from '../src/components/simulator/gridRouting';
import {
  buildStageChartGraph, canonicalRouteForDeadEnds,
} from '../src/components/simulator/stageChartGraph';
import { chapters as chapterPresets } from '../src/story/chapterData';
import { isDualRandomnessChapterName } from '../src/story/dualRandomness';
import { navigation } from '../src/story/navigation';
import type { Chapter } from '../src/types/assets';

const cache = JSON.parse(
  fs.readFileSync('src/data/story-chart-cache.json', 'utf8'),
) as {
  version: number;
  chapters: Record<string, { nodes: unknown[]; bounds: unknown; paths: string[] }>;
};

function chapterForGraph(epName: string) {
  const separator = epName.indexOf('::');
  const type = epName.slice(0, separator);
  const name = epName.slice(separator + 2);
  return (chapterPresets as Record<string, Chapter[]>)[type]?.find((chapter) => (
    chapter.name === name && navigation.epForChapter(chapter) === epName
  ));
}

describe('baked Storyline Connections layouts and routes', () => {
  test('cache covers every mapped chapter with a routed path for every edge', () => {
    assert.equal(cache.version, CHART_CACHE_VERSION);
    assert.deepEqual(Object.keys(cache.chapters).sort(), Object.keys(CHAPTER_GROUPS).sort());
    let nodes = 0;
    let edges = 0;
    Object.entries(cache.chapters).forEach(([epName, entry]) => {
      assert.ok(epName.length > 0);
      assert.ok(entry.nodes.length > 0, `${epName}: has nodes`);
      if (entry.nodes.length > 1) {
        assert.ok(entry.paths.length > 0, `${epName}: branching stage has routed edges`);
      }
      entry.paths.forEach((path, index) => {
        assert.ok(path.length > 0, `${epName}: edge ${index} has a baked path`);
        assert.equal(/NaN|undefined/.test(path), false, `${epName}: edge ${index} is valid`);
      });
      nodes += entry.nodes.length;
      edges += entry.paths.length;
    });
    assert.ok(nodes > 3700, 'baked cache covers the mapped stage boxes');
    assert.ok(edges > 3500, 'baked cache covers the mapped stage edges');
  });

  test('every baked layout and route matches the live pipeline exactly', () => {
    Object.keys(CHAPTER_GROUPS).forEach((epName) => {
      const chapter = chapterForGraph(epName);
      assert.ok(chapter, `${epName}: chapter exists`);
      const dualChart = isDualRandomnessChapterName(chapter!.name)
        ? buildDualRandomnessChart(chapter!, () => 'unread')
        : undefined;
      const chapterEdges = navigation.edgesForChapter(chapter!);
      const graph: { nodes: ChartNodeInput[]; edges: ChartEdgeInput[] } = dualChart
        ? { nodes: dualChart.nodes, edges: dualChart.edges }
        : buildStageChartGraph(chapter!, chapterEdges);
      const canonicalRoute = canonicalRouteForDeadEnds(
        navigation.branchGraphForChapter(chapter!),
      );
      const baked = lookupBakedStageChart(epName, graph.nodes, graph.edges, canonicalRoute);
      assert.ok(baked, `${epName}: baked layout matches current graph signature`);
      const live = dualChart
        ? { nodes: dualChart.nodes, bounds: dualChart.bounds }
        : layoutStoryChart(graph.nodes, graph.edges, { canonicalRoute });
      assert.deepEqual(baked!.nodes, live.nodes, `${epName}: baked node geometry`);
      assert.deepEqual(baked!.bounds, live.bounds, `${epName}: baked bounds`);
      const liveRoutes = routeGridEdges(live.nodes, graph.edges);
      const bakedRoutes = bakedRouteMap(graph.edges, baked!.paths);
      const expected = new Map<string, string>();
      graph.edges.forEach((edge) => {
        const path = liveRoutes.get(gridEdgeKey(edge.source, edge.target));
        if (path !== undefined) expected.set(gridEdgeKey(edge.source, edge.target), path);
      });
      assert.deepEqual(bakedRoutes, expected, `${epName}: baked routes equal live routing`);
    });
  });

  test('an adjusted graph misses the baked entry and the editable chart bypasses it', () => {
    const epName = 'main::EP. 10.5 Singularity';
    const chapter = chapterForGraph(epName)!;
    const chapterEdges = navigation.edgesForChapter(chapter);
    const graph = buildStageChartGraph(chapter, chapterEdges);
    const canonicalRoute = canonicalRouteForDeadEnds(navigation.branchGraphForChapter(chapter));
    const baked = lookupBakedStageChart(epName, graph.nodes, graph.edges, canonicalRoute);
    assert.ok(baked, 'matching graph uses the baked cache');
    const adjustedNodes = graph.nodes.map((node, index) => (
      index === 0 ? { ...node, label: `${node.label} (adjusted)` } : node
    ));
    assert.equal(
      lookupBakedStageChart(epName, adjustedNodes, graph.edges, canonicalRoute),
      undefined,
      'changed node label falls back to live computation',
    );
    assert.equal(
      lookupBakedStageChart(epName, graph.nodes, graph.edges, ['adjusted-lane']),
      undefined,
      'changed canonical route falls back to live computation',
    );
    assert.notEqual(
      stageChartSignature(graph.nodes, graph.edges, canonicalRoute),
      stageChartSignature(adjustedNodes, graph.edges, canonicalRoute),
    );
    const chartSource = fs.readFileSync('src/components/simulator/StoryChart.vue', 'utf8');
    assert.ok(chartSource.includes('const baked = props.editable'), 'editable chart bypasses baking');
    assert.ok(chartSource.includes('lookupBakedStageChart('), 'reader chart looks up baked layouts');
    assert.ok(chartSource.includes('bakedRouteMap('), 'reader chart consumes baked routes');
  });
});
