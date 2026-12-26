import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const COMET = 'main::EP. 6 Comet';
const NIGHT_STAGE = 'main::EP. 6 Night Stage';

/** Six Normal stages and four Emergency (Final Wish) stages. */
const NORMAL: [string, string[]][] = [
  ['Squad Negev', ['6-1-1.txt', '6-1-2.txt']],
  ['Double Rescue', ['6-2-1.txt', '6-2-2.txt']],
  ['Reunion', ['6-3-1.txt', '6-3-2.txt']],
  ['Prisoner', ['6-4-1.txt', '6-4-2.txt']],
  ['Resolve', ['6-5-1.txt', '6-5-2.txt']],
  ['Late Farewell', ['6-6-1.txt', '6-6-2.txt']],
];
const EMERGENCY: [string, string[]][] = [
  ['Final Wish I', ['6-1-1e.txt', '6-1-2e.txt']],
  ['Final Wish II', ['6-2-1e.txt', '6-2-2e.txt']],
  ['Final Wish III', ['6-3-1e.txt', '6-3-2e.txt']],
  ['Final Wish IV', ['6-4-1e.txt', '6-4-2e.txt']],
];
/** Midnight remains in its own chapter. */
const NIGHT: [string, string[]][] = [
  ['People in the Flask I', ['6-1-1n.txt', '6-1-2n.txt']],
  ['People in the Flask II', ['6-2-1n.txt', '6-2-2n.txt']],
  ['People in the Flask III', ['6-3-1n.txt', '6-3-2n.txt']],
  ['People in the Flask IV', ['6-4-1n.txt', '6-4-2n.txt']],
];
const keys = (lane: [string, string[]][]) => lane.map(([, files]) => files[0]);
const NORMAL_KEYS = keys(NORMAL);
const EMERGENCY_KEYS = keys(EMERGENCY);
const NIGHT_KEYS = keys(NIGHT);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 6 Comet');
const night = navigation.chapters.main.find((item) => item.name === 'EP. 6 Night Stage');
if (!chapter) throw new Error('EP. 6 Comet missing from generated catalog');
if (!night) throw new Error('EP. 6 Night Stage missing from generated catalog');

describe('EP. 6 Comet Normal and Emergency reading tree', () => {
  test('catalog keeps six Normal and four Emergency official bundles', () => {
    expect(chapter.stories.map((story) => [story.name, story.files]))
      .toEqual([...NORMAL, ...EMERGENCY]);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(20);
    expect(new Set(used).size).toBe(20);
    used.forEach((file) => expect(fs.existsSync(`public/stories/${file}`), file).toBe(true));
    used.forEach((file) => expect(file).not.toMatch(/n\.txt$/i));
    expect(used.filter((file) => file.endsWith('e.txt'))).toEqual(
      EMERGENCY.flatMap(([, files]) => files),
    );
    // All 28 local root scripts belong to either the parent (20) or Night (8).
    const local = fs.readdirSync('public/stories').filter((file) => /^6-/.test(file)).sort();
    expect(local).toEqual([
      ...used, ...night.stories.flatMap((story) => story.files as string[]),
    ].sort());
  });

  test('Night Stage stays its own four-node Midnight chapter', () => {
    expect(night.stories.map((story) => [story.name, story.files])).toEqual(NIGHT);
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[NIGHT_STAGE] as {
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.groups).toEqual([['6-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      NIGHT_KEYS.slice(1).map((key, index) => `${NIGHT_KEYS[index]}->${key}`),
    );
    expect(generated.edges).toHaveLength(3);
    expect(generated.nested).toBeUndefined();
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[COMET] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 6');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([[NORMAL_KEYS[0]]]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...NORMAL_KEYS.slice(1).map((key, index) => `${NORMAL_KEYS[index]}->${key}`),
      ...EMERGENCY_KEYS.slice(1).map((key, index) => `${EMERGENCY_KEYS[index]}->${key}`),
      '6-6-1.txt->6-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(NORMAL_KEYS);
    const emergencyTrack = new Set(EMERGENCY_KEYS);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '6-6-1.txt', target: '6-1-1e.txt' }]);
    expect(generated.edges.some((edge) => (
      NIGHT_KEYS.includes(edge.source) || NIGHT_KEYS.includes(edge.target)
    ))).toBe(false);
  });

  test('live chart graph and baked cache carry the complete ordered route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[COMET] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    const titles = [...NORMAL, ...EMERGENCY].map(([name]) => name);
    expect(graph.nodes.map((node) => node.label)).toEqual(titles);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[COMET] as {
      nodes: { label: string; column: number; row: number }[];
      paths: unknown[];
    };
    const byColumn = [...baked.nodes].sort((a, b) => a.column - b.column);
    expect(byColumn.map((node) => node.label)).toEqual(titles);
    expect(byColumn.map((node) => node.column)).toEqual(
      Array.from({ length: 10 }, (_, index) => index),
    );
    expect(new Set(byColumn.map((node) => node.row)).size).toBe(1);
    expect(baked.paths).toHaveLength(9);
  });

  test('parent route ends at Final Wish IV; Night routes stay separate', () => {
    const fullRoute = [...NORMAL_KEYS, ...EMERGENCY_KEYS];
    [...NORMAL, ...EMERGENCY].forEach(([, files], index) => {
      const key = files[0];
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(fullRoute);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
      expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual(files);
    });
    NIGHT.forEach(([, files], index) => {
      const key = files[0];
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing night route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(NIGHT_KEYS);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
      expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual(files);
    });
  });
});
