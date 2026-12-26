import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const SILENCE = 'main::EP. 3 Silence';
const NIGHT_STAGE = 'main::EP. 3 Night Stage';

/** Six Normal stages and four Emergency (Data Retrieval) stages. */
const NORMAL: [string, string[]][] = [
  ['Clearing a Path', ['3-1-1.txt', '3-1-2.txt']],
  ['Intercepted Intelligence', ['3-2-1.txt', '3-2-2.txt']],
  ['Covert Reinforcement', ['3-3-1.txt', '3-3-2.txt']],
  ['Defensive Operation', ['3-4-1.txt', '3-4-2.txt']],
  ['Swift Counterattack', ['3-5-1.txt', '3-5-2.txt']],
  ['No Hunting', ['3-6-1.txt', '3-6-2.txt']],
];
const EMERGENCY: [string, string[]][] = [
  ['Data Retrieval I', ['3-1-1e.txt', '3-1-2e.txt']],
  ['Data Retrieval II', ['3-2-1e.txt', '3-2-2e.txt']],
  ['Data Retrieval III', ['3-3-1e.txt', '3-3-2e.txt']],
  ['Data Retrieval IV', ['3-4-1e.txt', '3-4-2e.txt']],
];
/** Midnight remains in its own chapter. */
const NIGHT: [string, string[]][] = [
  ['Anonymous Rescue I', ['3-1-1n.txt', '3-1-2n.txt']],
  ['Anonymous Rescue II', ['3-2-1n.txt', '3-2-2n.txt']],
  ['Anonymous Rescue III', ['3-3-1n.txt', '3-3-2n.txt']],
  ['Anonymous Rescue IV', ['3-4-1n.txt', '3-4-2n.txt']],
];
const keys = (lane: [string, string[]][]) => lane.map(([, files]) => files[0]);
const NORMAL_KEYS = keys(NORMAL);
const EMERGENCY_KEYS = keys(EMERGENCY);
const NIGHT_KEYS = keys(NIGHT);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 3 Silence');
const night = navigation.chapters.main.find((item) => item.name === 'EP. 3 Night Stage');
if (!chapter) throw new Error('EP. 3 Silence missing from generated catalog');
if (!night) throw new Error('EP. 3 Night Stage missing from generated catalog');

describe('EP. 3 Silence Normal and Emergency reading tree', () => {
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
    const local = fs.readdirSync('public/stories').filter((file) => /^3-/.test(file)).sort();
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
    expect(generated.groups).toEqual([['3-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      NIGHT_KEYS.slice(1).map((key, index) => `${NIGHT_KEYS[index]}->${key}`),
    );
    expect(generated.edges).toHaveLength(3);
    expect(generated.nested).toBeUndefined();
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[SILENCE] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 3');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([[NORMAL_KEYS[0]]]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...NORMAL_KEYS.slice(1).map((key, index) => `${NORMAL_KEYS[index]}->${key}`),
      ...EMERGENCY_KEYS.slice(1).map((key, index) => `${EMERGENCY_KEYS[index]}->${key}`),
      '3-6-1.txt->3-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(NORMAL_KEYS);
    const emergencyTrack = new Set(EMERGENCY_KEYS);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '3-6-1.txt', target: '3-1-1e.txt' }]);
    expect(generated.edges.some((edge) => (
      NIGHT_KEYS.includes(edge.source) || NIGHT_KEYS.includes(edge.target)
    ))).toBe(false);
  });

  test('live chart graph and baked cache carry the complete ordered route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[SILENCE] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    const titles = [...NORMAL, ...EMERGENCY].map(([name]) => name);
    expect(graph.nodes.map((node) => node.label)).toEqual(titles);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[SILENCE] as {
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

  test('parent route ends at Data Retrieval IV; Night routes stay separate', () => {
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
