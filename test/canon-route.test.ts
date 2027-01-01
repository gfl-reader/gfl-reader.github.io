import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { CHAPTER_VIRTUAL_NODES } from '../src/components/simulator/edges';
import {
  activeStageEdgeIds, buildStageChartGraph, canonicalRouteForDeadEnds,
  progressedStageEdgeIds,
} from '../src/components/simulator/stageChartGraph';
import {
  canonTrailForVisit, rememberCanonVisit, rememberedCanonRoute,
} from '../src/story/canonRoute';
import { navigation } from '../src/story/navigation';
import {
  exportProgress, getCanonTrail, importProgress, loadProgress, progress,
  setCanonTrail, setStoriesRead,
} from '../src/story/progress';

const EP = 'main::EP. 10.75 Continuum Turbulence';
const SIGNAL = '-26-2-1.txt'; // Signal Flare
const RED = '-26-3-1.txt'; // Red Zone
const YELLOW = '-26-4-1.txt'; // Yellow Zone
const MARK = '-26-6-1.txt'; // Mark
const VENGEANCE = '-26-5-1.txt'; // Vengeance
const FINAL_ORDER = '-26-15-2first.txt'; // Final Order
const EXILE = '-28-1-1.txt';

const ctChapter = navigation.chapters.main.find((chapter) => (
  chapter.name.startsWith('EP. 10.75 Continuum Turbulence')
));
if (!ctChapter) throw new Error('missing Continuum Turbulence chapter');
const branchGraph = navigation.branchGraphForChapter(ctChapter);
if (!branchGraph) throw new Error('missing Continuum Turbulence branch graph');
const chartGraph = buildStageChartGraph(
  ctChapter,
  navigation.edgesForChapter(ctChapter),
  CHAPTER_VIRTUAL_NODES[EP] ?? [],
);
const defaultRoute = canonicalRouteForDeadEnds(branchGraph);
if (!defaultRoute) throw new Error('missing dead-end canonical route');
const signalIndex = defaultRoute.indexOf(SIGNAL);
if (signalIndex < 0) throw new Error('Signal Flare is not on the canonical route');
const chapterKeys = navigation.chapterKeys(ctChapter);

function resetCanonProgress() {
  delete progress.canonTrails?.[EP];
  setStoriesRead(chapterKeys, false);
  progress.lastStory = undefined;
}

function routeEdgeIds(route: readonly string[]): Set<string> {
  return activeStageEdgeIds(
    chartGraph.edges,
    chartGraph.media,
    route.map((nodeKey) => ({ nodeKey })),
  );
}

function recordExampleSequence() {
  [SIGNAL, RED, YELLOW, VENGEANCE, FINAL_ORDER].forEach((key) => {
    rememberCanonVisit(EP, branchGraph, key);
  });
}

describe('remembered canon route for dead-end chapters', () => {
  test('with no stored trail it equals the full dead-end canonical route', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      assert.equal(defaultRoute.length, 34);
      assert.equal(defaultRoute.at(-1), EXILE);
      assert.equal(getCanonTrail(EP), undefined);
      assert.deepEqual(rememberedCanonRoute(EP, branchGraph), defaultRoute);
    } finally {
      resetCanonProgress();
    }
  });

  test('records the example branch sequence and lights its active chart edges', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      recordExampleSequence();
      const expected = [
        ...defaultRoute.slice(0, signalIndex + 1), RED, YELLOW, VENGEANCE, FINAL_ORDER,
      ];
      const route = rememberedCanonRoute(EP, branchGraph);
      assert.deepEqual(route, expected);
      assert.deepEqual(getCanonTrail(EP), expected);

      const active = routeEdgeIds(expected);
      [
        '-26-2-1.txt_-26-3-1.txt',
        '-26-3-1.txt_-26-4-1.txt',
        '-26-4-1.txt_-26-5-1.txt',
        '-26-5-1.txt_-26-15-2first.txt',
      ].forEach((edgeId) => {
        assert.ok(active.has(edgeId), `expected active edge ${edgeId}`);
      });
      [
        '-26-2-1.txt_-26-4-1.txt',
        '-26-4-1.txt_-26-6-1.txt',
        '-26-5-1.txt_-26-7-1.txt',
      ].forEach((edgeId) => {
        assert.equal(active.has(edgeId), false, `unexpected active edge ${edgeId}`);
      });
    } finally {
      resetCanonProgress();
    }
  });

  test('revisiting Signal Flare and taking Yellow Zone directly drops stale choices', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      recordExampleSequence();

      rememberCanonVisit(EP, branchGraph, SIGNAL);
      assert.deepEqual(
        getCanonTrail(EP),
        defaultRoute.slice(0, signalIndex + 1),
        'revisiting a route node truncates every later choice',
      );
      rememberCanonVisit(EP, branchGraph, YELLOW);
      const yellowTrail = [...defaultRoute.slice(0, signalIndex + 1), YELLOW];
      assert.deepEqual(getCanonTrail(EP), yellowTrail);
      assert.deepEqual(
        rememberedCanonRoute(EP, branchGraph),
        yellowTrail,
        'the remembered line stays on the chosen trail instead of extending ahead',
      );
      const stale = [RED, VENGEANCE, FINAL_ORDER, '-26-7-1.txt'];
      const active = routeEdgeIds(rememberedCanonRoute(EP, branchGraph) ?? []);
      stale.forEach((key) => {
        assert.equal(active.has(`${SIGNAL}_${key}`), false, `stale edge to ${key} stayed active`);
      });

      // Continuing forward along the chosen path must not resurrect old decisions.
      rememberCanonVisit(EP, branchGraph, MARK);
      assert.deepEqual(
        rememberedCanonRoute(EP, branchGraph),
        [...yellowTrail, MARK],
      );
      assert.equal(getCanonTrail(EP)?.includes(RED), false);
      assert.equal(getCanonTrail(EP)?.includes(VENGEANCE), false);
      assert.equal(getCanonTrail(EP)?.includes(FINAL_ORDER), false);
    } finally {
      resetCanonProgress();
    }
  });

  test('wholesale chapter reset clears the trail, while export/import preserves it', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      recordExampleSequence();
      const customRoute = rememberedCanonRoute(EP, branchGraph);
      if (!customRoute) throw new Error('missing custom route');
      assert.notDeepEqual(customRoute, defaultRoute);
      assert.equal(customRoute.at(-1), FINAL_ORDER);
      const customTrail = getCanonTrail(EP);
      if (!customTrail) throw new Error('missing custom trail');

      const backup = exportProgress();
      assert.deepEqual(JSON.parse(backup).canonTrails?.[EP], customTrail);

      setStoriesRead(chapterKeys, false);
      assert.equal(getCanonTrail(EP), undefined);
      assert.deepEqual(rememberedCanonRoute(EP, branchGraph), defaultRoute);

      assert.equal(await importProgress(backup), true);
      assert.deepEqual(getCanonTrail(EP), customTrail);
      assert.deepEqual(rememberedCanonRoute(EP, branchGraph), customRoute);
    } finally {
      resetCanonProgress();
    }
  });

  test('divergences splice from the last visited node without inventing canonical detours', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      // Defense Outpost 3 -> Just Kidding: a shortcut that rejoins later.
      const do3 = '-25-5-1.txt';
      const justKidding = '-25-6-1.txt';
      [do3].forEach((key) => rememberCanonVisit(EP, branchGraph, key));
      rememberCanonVisit(EP, branchGraph, justKidding);
      const shortcut = routeEdgeIds(rememberedCanonRoute(EP, branchGraph) ?? []);
      assert.ok(shortcut.has(`${do3}_${justKidding}`), 'direct shortcut edge is lit');
      assert.equal(shortcut.has(`${do3}_-25-7-1.txt`), false, 'no invented Do4 detour');

      resetCanonProgress();
      // Red Zone -> Final Order: fatal push directly from Red Zone.
      [SIGNAL, RED].forEach((key) => rememberCanonVisit(EP, branchGraph, key));
      rememberCanonVisit(EP, branchGraph, FINAL_ORDER);
      const fatal = routeEdgeIds(rememberedCanonRoute(EP, branchGraph) ?? []);
      assert.ok(fatal.has(`${RED}_${FINAL_ORDER}`), 'direct Red Zone -> Final Order edge is lit');
      assert.equal(fatal.has(`${RED}_${YELLOW}`), false, 'no invented Yellow Zone detour');
      assert.equal(fatal.has(`${YELLOW}_${VENGEANCE}`), false, 'no invented Vengeance detour');
    } finally {
      resetCanonProgress();
    }
  });

  test('progress line lights read/reading edges and leaves forward nodes gray', () => {
    const edges = [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'c' },
      { source: 'b', target: 'd' },
      { source: 'c', target: 'e' },
    ];
    const active = progressedStageEdgeIds(edges, {
      progressed: new Set(['a', 'b', 'c', 'd']),
    });
    assert.ok(active.has('a_b'));
    assert.ok(active.has('b_c'), 'read branch one stays highlighted');
    assert.ok(active.has('b_d'), 'read branch two also stays highlighted');
    assert.equal(active.has('c_e'), false, 'edge into unread e stays gray');
    const partial = progressedStageEdgeIds(edges, {
      progressed: new Set(['a', 'b']),
      connectors: new Set(),
      hubs: new Set(),
    });
    assert.ok(partial.has('a_b'));
    assert.equal(partial.has('b_c'), false, 'unread next node stays gray');
  });

  test('media connectors and selector hubs only light along read paths', () => {
    const edges = [
      { source: 'a', target: 'credits' },
      { source: 'credits', target: 'b' },
      { source: 'hub', target: 'lane1' },
      { source: 'hub', target: 'lane2' },
    ];
    const connectors = new Set(['credits']);
    const hubs = new Set(['hub']);
    const bothRead = progressedStageEdgeIds(edges, {
      progressed: new Set(['a', 'b', 'lane1']),
      connectors,
      hubs,
    });
    assert.ok(bothRead.has('a_credits'));
    assert.ok(bothRead.has('credits_b'));
    assert.ok(bothRead.has('hub_lane1'), 'hub lights into started lane');
    assert.equal(bothRead.has('hub_lane2'), false, 'unstarted lane edge stays gray');
    const forwardUnread = progressedStageEdgeIds(edges, {
      progressed: new Set(['a']),
      connectors,
      hubs,
    });
    assert.equal(forwardUnread.has('a_credits'), false, 'media node leading to unread stays gray');
    assert.equal(forwardUnread.has('credits_b'), false);
  });

  test('skimming from Ground Zero/Waste to the end prefers the canonical spine', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      rememberCanonVisit(EP, branchGraph, '-24-1-1.txt');
      rememberCanonVisit(EP, branchGraph, '-24-2-1.txt');
      rememberCanonVisit(EP, branchGraph, EXILE);
      assert.deepEqual(getCanonTrail(EP), defaultRoute);
      resetCanonProgress();
      rememberCanonVisit(EP, branchGraph, '-24-2-1.txt');
      rememberCanonVisit(EP, branchGraph, EXILE);
      assert.deepEqual(getCanonTrail(EP), defaultRoute);
    } finally {
      resetCanonProgress();
    }
  });

  test('skimming ahead preserves the current path prefix', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      ['-25-4-1.txt', '-25-5-1.txt', '-25-7-1.txt'].forEach((key) => {
        rememberCanonVisit(EP, branchGraph, key);
      });
      assert.deepEqual(
        canonTrailForVisit(EP, branchGraph, '-25-9-1.txt')?.slice(-5),
        ['-25-4-1.txt', '-25-5-1.txt', '-25-7-1.txt', '-25-6-1.txt', '-25-9-1.txt'],
      );
      rememberCanonVisit(EP, branchGraph, '-25-9-1.txt');
      const trail = getCanonTrail(EP) ?? [];
      assert.deepEqual(
        trail.slice(-5),
        ['-25-4-1.txt', '-25-5-1.txt', '-25-7-1.txt', '-25-6-1.txt', '-25-9-1.txt'],
        'jump from Defense Outpost 4 keeps it and connects through Just Kidding',
      );
    } finally {
      resetCanonProgress();
    }
  });

  test('repairs a legacy unread shortcut between visited trail anchors', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      const visited = [
        '-25-4-1.txt', '-25-5-1.txt', '-25-7-1.txt', '-25-8-1.txt',
        '-25-10-1.txt', '-25-11-1.txt', '-25-15-2first.txt',
      ];
      setStoriesRead(visited, true);
      // Old splice route: Defense Outpost 3 -> Just Kidding -> General
      // Offensive -> Black Doll, skipping the actually read intermediate nodes.
      setCanonTrail(EP, [
        '-25-4-1.txt', '-25-5-1.txt', '-25-6-1.txt', '-25-9-1.txt',
        '-25-11-1.txt', '-25-15-2first.txt',
      ]);
      const repaired = rememberedCanonRoute(EP, branchGraph);
      assert.deepEqual(repaired, visited);
    } finally {
      resetCanonProgress();
    }
  });

  test('partial forward clears keep the trail while chapter-root clears drop it', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      [SIGNAL, RED, YELLOW].forEach((key) => rememberCanonVisit(EP, branchGraph, key));
      const trail = getCanonTrail(EP);
      assert.ok(trail?.includes(RED));
      // Choosing Yellow Zone records the target before the checkpoint clears
      // that target's forward progress: the trail must survive.
      rememberCanonVisit(EP, branchGraph, YELLOW);
      setStoriesRead([YELLOW], false);
      assert.deepEqual(getCanonTrail(EP), trail);
      assert.equal(getCanonTrail(EP)?.includes(RED), true, 'taken Red Zone branch stays remembered');
      // Clearing the chapter root is a wholesale reset.
      setStoriesRead([trail![0]], false);
      assert.equal(getCanonTrail(EP), undefined);
    } finally {
      resetCanonProgress();
    }
  });

  test('remembered dead-end trail only lights taken progressed edges', async () => {
    await loadProgress();
    try {
      resetCanonProgress();
      recordExampleSequence();
      const active = progressedStageEdgeIds(chartGraph.edges, {
        progressed: new Set([SIGNAL, RED, YELLOW]),
        allowed: routeEdgeIds(rememberedCanonRoute(EP, branchGraph) ?? []),
      });
      assert.ok(active.has(`${SIGNAL}_${RED}`));
      assert.ok(active.has(`${RED}_${YELLOW}`));
      assert.equal(active.has(`${YELLOW}_${VENGEANCE}`), false, 'unread forward edge stays gray');
      assert.equal(active.has(`${SIGNAL}_${YELLOW}`), false, 'untaken shortcut stays gray');
    } finally {
      resetCanonProgress();
    }
  });

  test('StoryChart and StorySimulator are wired to remembered canon routes', () => {
    const chartSource = fs.readFileSync('src/components/simulator/StoryChart.vue', 'utf8');
    assert.ok(chartSource.includes("from '../../story/canonRoute'"), 'chart imports canonRoute');
    assert.ok(
      /const activeRoute =[\s\S]*?rememberedCanonRoute\(/.test(chartSource),
      'active route comes from rememberedCanonRoute',
    );
    assert.ok(chartSource.includes('progressedStageEdgeIds('), 'chart lights read progress edges');
    assert.ok(chartSource.includes('currentChartNodeId('), 'chart resolves the current node');
    assert.ok(chartSource.includes('data.current = node.id === currentNodeId'), 'current node is marked');
    assert.ok(
      /const allowedRouteEdges = activeRoute[\s\S]*?activeStageEdgeIds\(/.test(chartSource),
      'dead-end chapters restrict the progress line to the remembered route',
    );
    assert.ok(chartSource.includes('canonicalRouteForDeadEnds('), 'layout still uses default canon');
    assert.ok(
      chartSource.includes('lookupBakedStageChart(chapter, chartGraph.nodes, chartGraph.edges, canonicalRoute)'),
      'baked layout cache still uses the default canon',
    );
    assert.ok(
      chartSource.includes('layoutStoryChart(chartGraph.nodes, chartGraph.edges, { canonicalRoute })'),
      'live layout still uses the default canon',
    );

    const simulatorSource = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    assert.ok(simulatorSource.includes("from '../../story/canonRoute'"), 'simulator imports canonRoute');
    const calls = simulatorSource.match(/rememberCanonVisit\(/g) ?? [];
    assert.ok(calls.length >= 2, 'simulator remembers visits when reading and when choosing');
  });
});
