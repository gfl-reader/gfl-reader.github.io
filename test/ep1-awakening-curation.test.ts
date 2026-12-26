import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const AWAKENING = 'main::EP. 1 Awakening';
const NIGHT_STAGE = 'main::EP. 1 Night Stage';

/** Six Normal stages followed by four Emergency (Advanced Training) stages. */
const NORMAL: [string, string[]][] = [
  ['Drill', ['1-1-1.txt', '1-1-2.txt']],
  ['Transport the Injured', ['1-2-1.txt', '1-2-2.txt']],
  ['Investigate Anomalies', ['1-3-1.txt', '1-3-2.txt']],
  ['Missing Party', ['1-4-1.txt', '1-4-2.txt']],
  ['Rescue Signal', ['1-5-1.txt', '1-5-2.txt']],
  ['Operation Uproot', ['1-6-1.txt', '1-6-2.txt']],
];
const EMERGENCY: [string, string[]][] = [
  ['Advanced Training I', ['1-1-1e.txt', '1-1-2e.txt']],
  ['Advanced Training II', ['1-2-1e.txt', '1-2-2e.txt']],
  ['Advanced Training III', ['1-3-1e.txt', '1-3-2e.txt']],
  ['Advanced Training IV', ['1-4-1e.txt', '1-4-2e.txt']],
];
const BONUS: [string, string[]][] = [
  [
    'Always-404',
    ['always-404-1-1-1.txt', 'battleavg/always-404-1-1-2.txt', 'always-404-1-1-3.txt'],
  ],
];
const LANES = [NORMAL, EMERGENCY, BONUS];
/** Midnight stays in its own reading chapter, with the existing catalog names. */
const NIGHT: [string, string[]][] = [
  ['Petite Courier I', ['1-1-1n.txt', '1-1-2n.txt']],
  ['Petite Courrier II', ['1-2-1n.txt', '1-2-2n.txt']],
  ['Petite Courrier III', ['1-3-1n.txt', '1-3-2n.txt']],
  ['Petite Courrier IV', ['1-4-1n.txt', '1-4-2n.txt']],
];
const keys = (lane: [string, string[]][]) => lane.map(([, files]) => files[0]);
const NORMAL_KEYS = keys(NORMAL);
const EMERGENCY_KEYS = keys(EMERGENCY);
const BONUS_KEYS = keys(BONUS);
const NIGHT_KEYS = keys(NIGHT);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 1 Awakening');
const night = navigation.chapters.main.find((item) => item.name === 'EP. 1 Night Stage');
if (!chapter) throw new Error('EP. 1 Awakening missing from generated catalog');
if (!night) throw new Error('EP. 1 Night Stage missing from generated catalog');

describe('EP. 1 Awakening Normal, Emergency and bonus reading tree', () => {
  test('catalog keeps the official bundles for each mode plus the Always-404 bonus', () => {
    expect(chapter.stories.map((story) => [story.name, story.files]))
      .toEqual([...NORMAL, ...EMERGENCY, ...BONUS]);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(23);
    expect(new Set(used).size).toBe(23);
    used.forEach((file) => expect(fs.existsSync(`public/stories/${file}`), file).toBe(true));
    // No Midnight script is pulled back into the parent chapter.
    used.forEach((file) => expect(file).not.toMatch(/n\.txt$/i));
    // Every original root EP1 script is owned by exactly one chapter: the
    // Normal/Emergency/bonus parent or the separate Night Stage chapter.
    const local = fs.readdirSync('public/stories')
      .filter((file) => /^(1-|always-404)/.test(file))
      .sort();
    const rootUsed = used.filter((file) => !file.includes('/'));
    expect(local).toEqual([
      ...rootUsed, ...night.stories.flatMap((story) => story.files),
    ].sort());
  });

  test('Night Stage remains its own four-node Midnight chapter', () => {
    expect(night.stories.map((story) => [story.name, story.files])).toEqual(NIGHT);
    expect(night.stories.flatMap((story) => story.files)).toEqual(NIGHT_KEYS.flatMap(
      (key) => NIGHT.find(([, files]) => files[0] === key)![1],
    ));
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[NIGHT_STAGE] as {
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.groups).toEqual([['1-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      NIGHT_KEYS.slice(1).map((key, index) => `${NIGHT_KEYS[index]}->${key}`),
    );
    expect(generated.nested).toBeUndefined();
  });

  test('parent keeps each mode ordered and rolls completed tracks into the next', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[AWAKENING] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 1');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([[NORMAL_KEYS[0]]]);
    const expectedEdges = [
      ...NORMAL_KEYS.slice(1).map((key, index) => `${NORMAL_KEYS[index]}->${key}`),
      ...EMERGENCY_KEYS.slice(1).map((key, index) => `${EMERGENCY_KEYS[index]}->${key}`),
      `${NORMAL_KEYS[NORMAL_KEYS.length - 1]}->${EMERGENCY_KEYS[0]}`,
      `${EMERGENCY_KEYS[EMERGENCY_KEYS.length - 1]}->${BONUS_KEYS[0]}`,
    ];
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(expectedEdges);
    expect(generated.edges).toHaveLength(10);
    // Only the two established rollover bridges leave the Normal/Emergency
    // tracks; the bonus is reached only from the last Emergency stage and no
    // Midnight node enters the parent.
    const normalTrack = new Set(NORMAL_KEYS);
    const emergencyTrack = new Set(EMERGENCY_KEYS);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([
      { source: NORMAL_KEYS.at(-1), target: EMERGENCY_KEYS[0] },
      { source: EMERGENCY_KEYS.at(-1), target: BONUS_KEYS[0] },
    ]);
    expect(generated.edges.some((edge) => (
      NIGHT_KEYS.includes(edge.source) || NIGHT_KEYS.includes(edge.target)
    ))).toBe(false);
  });

  test('live chart graph and baked cache carry the full unified route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[AWAKENING] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(
      [...NORMAL, ...EMERGENCY, ...BONUS].map(([name]) => name),
    );
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[AWAKENING] as {
      nodes: { label: string; column: number; row: number }[];
      paths: unknown[];
    };
    const byColumn = [...baked.nodes].sort((a, b) => a.column - b.column);
    expect(byColumn.map((node) => node.label)).toEqual(
      [...NORMAL, ...EMERGENCY, ...BONUS].map(([name]) => name),
    );
    expect(byColumn.map((node) => node.column)).toEqual(
      Array.from({ length: 11 }, (_, index) => index),
    );
    expect(new Set(byColumn.map((node) => node.row)).size).toBe(1);
    expect(baked.paths).toHaveLength(10);
  });

  test('unified parent route follows Normal -> Emergency -> Always-404 and Night stays separate', () => {
    const fullRoute = [...NORMAL_KEYS, ...EMERGENCY_KEYS, ...BONUS_KEYS];
    LANES.forEach((lane) => {
      const laneKeys = keys(lane);
      lane.forEach(([, files], index) => {
        const key = laneKeys[index];
        const route = navigation.routeForEntry(key);
        if (!route) throw new Error(`missing route ${key}`);
        expect(route.steps.map((step) => step.nodeKey)).toEqual(fullRoute);
        expect(route.currentStepIndex).toBe(fullRoute.indexOf(key));
        expect(route.terminal).toBe(true);
        expect(route.deadEnd).toBe(false);
        expect(navigation.branchChoicesFor(key)).toBeUndefined();
        expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual(files);
      });
    });
    NIGHT.forEach(([, files], index) => {
      const key = files[0];
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing night route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(NIGHT_KEYS);
      expect(route.currentStepIndex).toBe(index);
    });
  });
});
