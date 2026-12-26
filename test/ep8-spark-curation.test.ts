import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const SPARK = 'main::EP. 8 Spark';
const NIGHT_STAGE = 'main::EP. 8 Night Stage';

/** Six Normal stages and four Emergency (Parader) stages. */
const NORMAL: [string, string[]][] = [
  ['Report Meeting', ['8-1-1.txt', '8-1-2.txt']],
  ['The Last Supper', ['8-2-1.txt', '8-2-2.txt']],
  ['Acceleration', ['8-3-1.txt', '8-3-2.txt']],
  ['Unwelcomed Guest', ['8-4-1.txt', '8-4-2.txt']],
  ['Shadow in the Sky', ['8-5-1.txt', '8-5-2.txt']],
  ['Mission', ['8-6-1.txt', '8-6-2.txt']],
];
const EMERGENCY: [string, string[]][] = [
  ['Parader I', ['8-1-1e.txt', '8-1-2e.txt']],
  ['Parader II', ['8-2-1e.txt', '8-2-2e.txt']],
  ['Parader III', ['8-3-1e.txt', '8-3-2e.txt']],
  ['Parader IV', ['8-4-1e.txt', '8-4-2e.txt']],
];
/** Midnight remains in its own chapter; stage II legitimately has three parts. */
const NIGHT: [string, string[]][] = [
  ['Eagle and Jackdaw I', ['8-1-1n.txt', '8-1-2n.txt']],
  [
    'Eagle and Jackdaw II',
    ['8-2-1n.txt', '8-2-4n-point7123.txt', '8-2-2n.txt'],
  ],
  ['Eagle and Jackdaw III', ['8-3-1n.txt', '8-3-2n.txt']],
  ['Eagle and Jackdaw IV', ['8-4-1n.txt', '8-4-2n.txt']],
];
const keys = (lane: [string, string[]][]) => lane.map(([, files]) => files[0]);
const NORMAL_KEYS = keys(NORMAL);
const EMERGENCY_KEYS = keys(EMERGENCY);
const NIGHT_KEYS = keys(NIGHT);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 8 Spark');
const night = navigation.chapters.main.find((item) => item.name === 'EP. 8 Night Stage');
if (!chapter) throw new Error('EP. 8 Spark missing from generated catalog');
if (!night) throw new Error('EP. 8 Night Stage missing from generated catalog');

describe('EP. 8 Spark Normal and Emergency reading tree', () => {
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
    // All 29 local root scripts belong to either the parent (20) or Night (9).
    const local = fs.readdirSync('public/stories').filter((file) => /^8-/.test(file)).sort();
    expect(local).toEqual([
      ...used, ...night.stories.flatMap((story) => story.files as string[]),
    ].sort());
    expect(local).toHaveLength(29);
  });

  test('Night Stage stays its own four-node Midnight chapter with the three-part stage II', () => {
    expect(night.stories.map((story) => [story.name, story.files])).toEqual(NIGHT);
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[NIGHT_STAGE] as {
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.groups).toEqual([['8-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      NIGHT_KEYS.slice(1).map((key, index) => `${NIGHT_KEYS[index]}->${key}`),
    );
    expect(generated.edges).toHaveLength(3);
    expect(generated.nested).toBeUndefined();
    expect(navigation.storyPartEntries('8-2-1n.txt').map((entry) => entry.key)).toEqual(
      NIGHT[1][1],
    );
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[SPARK] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 8');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([[NORMAL_KEYS[0]]]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...NORMAL_KEYS.slice(1).map((key, index) => `${NORMAL_KEYS[index]}->${key}`),
      ...EMERGENCY_KEYS.slice(1).map((key, index) => `${EMERGENCY_KEYS[index]}->${key}`),
      '8-6-1.txt->8-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(NORMAL_KEYS);
    const emergencyTrack = new Set(EMERGENCY_KEYS);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '8-6-1.txt', target: '8-1-1e.txt' }]);
    expect(generated.edges.some((edge) => (
      NIGHT_KEYS.includes(edge.source) || NIGHT_KEYS.includes(edge.target)
      || edge.source.includes('point7123') || edge.target.includes('point7123')
    ))).toBe(false);
  });

  test('live chart graph and baked cache carry the complete ordered route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[SPARK] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    const titles = [...NORMAL, ...EMERGENCY].map(([name]) => name);
    expect(graph.nodes.map((node) => node.label)).toEqual(titles);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[SPARK] as {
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

  test('parent route ends at Parader IV; Night routes stay separate', () => {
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
