import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const PURGATORY = 'main::EP. 10 Purgatory';
const NIGHT_STAGE = 'main::EP. 10 Night Stage';

/** Six Normal stages. Cleanup's Point5302 is a mid-stage interlude. */
const NORMAL: [string, string[]][] = [
  ['Departure Day', ['10-1-1.txt', '10-1-2.txt']],
  ['Toward the Frontlines', ['10-2-1.txt', '10-2-2.txt']],
  ['Into the Hinterland', ['10-3-1.txt', '10-3-2.txt']],
  ['Cleanup', ['10-4-1.txt', '10-4-4-point5302.txt', '10-4-2.txt']],
  ['On the Run', ['10-5-1.txt', '10-5-2.txt']],
  ['Desperate Breakout', ['10-6-1.txt', '10-6-2.txt']],
];
/** Four Emergency stages. Betrayal II's Point5417 is a mid-stage interlude. */
const EMERGENCY: [string, string[]][] = [
  ['Betrayal I', ['10-1-1e.txt', '10-1-2e.txt']],
  ['Betrayal II', ['10-2-1e.txt', '10-2-4e-point5417.txt', '10-2-2e.txt']],
  ['Betrayal III', ['10-3-1e.txt', '10-3-2e.txt']],
  ['Betrayal IV', ['10-4-1e.txt', '10-4-2e.txt']],
];
/** Midnight remains in its own chapter, with its existing point placements. */
const NIGHT: [string, string[]][] = [
  ['The Battlefield without Her I', ['10-1-1n.txt', '10-1-2n.txt']],
  [
    'The Battlefield without Her II',
    ['10-2-1n.txt', '10-2-4n-point80527.txt', '10-2-2n.txt'],
  ],
  ['The Battlefield without Her III', ['10-3-1n.txt', '10-3-2n.txt']],
  [
    'The Battlefield without Her IV',
    ['10-4-1n.txt', '10-4-4n-point80626.txt', '10-4-2n.txt'],
  ],
];
const keys = (lane: [string, string[]][]) => lane.map(([, files]) => files[0]);
const NORMAL_KEYS = keys(NORMAL);
const EMERGENCY_KEYS = keys(EMERGENCY);
const NIGHT_KEYS = keys(NIGHT);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 10 Purgatory');
const night = navigation.chapters.main.find((item) => item.name === 'EP. 10 Night Stage');
if (!chapter) throw new Error('EP. 10 Purgatory missing from generated catalog');
if (!night) throw new Error('EP. 10 Night Stage missing from generated catalog');

describe('EP. 10 Purgatory parent bundles and reading tree', () => {
  test('catalog keeps six Normal and four Emergency bundles with both parent interludes in the middle', () => {
    expect(chapter.stories.map((story) => [story.name, story.files]))
      .toEqual([...NORMAL, ...EMERGENCY]);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(22);
    expect(new Set(used).size).toBe(22);
    used.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    used.forEach((file) => expect(file).not.toMatch(/n\.txt$/i));
    // The two upstream misorders are explicitly rejected: neither point is
    // appended after its stage end nor moved into another node.
    expect(used.slice(used.indexOf('10-4-1.txt'), used.indexOf('10-4-1.txt') + 3)).toEqual([
      '10-4-1.txt', '10-4-4-point5302.txt', '10-4-2.txt',
    ]);
    expect(used.slice(used.indexOf('10-2-1e.txt'), used.indexOf('10-2-1e.txt') + 3)).toEqual([
      '10-2-1e.txt', '10-2-4e-point5417.txt', '10-2-2e.txt',
    ]);
    // EN and CN each have all 32 mirrored scripts: parent 22 plus Night 10.
    const nightFiles = night.stories.flatMap((story) => story.files as string[]);
    const all = [...used, ...nightFiles].sort();
    const en = fs.readdirSync('public/stories').filter((file) => /^10-/.test(file)).sort();
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^10-/.test(file)).sort();
    expect(en).toEqual(all);
    expect(cn).toEqual(all);
    expect(en).toHaveLength(32);
  });

  test('Night Stage stays its existing four-node Midnight chapter and point placements', () => {
    expect(night.stories.map((story) => [story.name, story.files])).toEqual(NIGHT);
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[NIGHT_STAGE] as {
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.groups).toEqual([['10-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      NIGHT_KEYS.slice(1).map((key, index) => `${NIGHT_KEYS[index]}->${key}`),
    );
    expect(generated.edges).toHaveLength(3);
    expect(generated.nested).toBeUndefined();
    expect(navigation.storyPartEntries('10-2-1n.txt').map((entry) => entry.key)).toEqual(
      NIGHT[1][1],
    );
    expect(navigation.storyPartEntries('10-4-1n.txt').map((entry) => entry.key)).toEqual(
      NIGHT[3][1],
    );
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[PURGATORY] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 10');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([[NORMAL_KEYS[0]]]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...NORMAL_KEYS.slice(1).map((key, index) => `${NORMAL_KEYS[index]}->${key}`),
      ...EMERGENCY_KEYS.slice(1).map((key, index) => `${EMERGENCY_KEYS[index]}->${key}`),
      '10-6-1.txt->10-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(NORMAL_KEYS);
    const emergencyTrack = new Set(EMERGENCY_KEYS);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '10-6-1.txt', target: '10-1-1e.txt' }]);
    expect(generated.edges.some((edge) => (
      NIGHT_KEYS.includes(edge.source) || NIGHT_KEYS.includes(edge.target)
      || /point/i.test(edge.source) || /point/i.test(edge.target)
    ))).toBe(false);
  });

  test('live chart graph and baked cache retain the ten parent nodes and ordered route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[PURGATORY] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    const titles = [...NORMAL, ...EMERGENCY].map(([name]) => name);
    expect(graph.nodes.map((node) => node.label)).toEqual(titles);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[PURGATORY] as {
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

  test('routes read each parent bundle in the corrected order; Night routes remain separate', () => {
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
