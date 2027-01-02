import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const LOST = 'main::EP. 9 Lost';
const NIGHT_STAGE = 'main::EP. 9 Night Stage';

/** Six Normal stages and four Emergency (Hawk and Hound) stages. */
const NORMAL: [string, string[]][] = [
  ['Banquet after Dark', ['9-1-1.txt', '9-1-2.txt']],
  ['Probe', ['9-2-1.txt', '9-2-2.txt']],
  ['Forum', ['9-3-1.txt', '9-3-2.txt']],
  ['Double Search', ['9-4-1.txt', '9-4-2.txt']],
  ['Prelude', ['9-5-1.txt', '9-5-2.txt']],
  ['Breakthrough', ['9-6-1.txt', '9-6-2.txt']],
];
const EMERGENCY: [string, string[]][] = [
  ['Hawk and Hound I', ['9-1-1e.txt', '9-1-2e.txt']],
  ['Hawk and Hound II', ['9-2-1e.txt', '9-2-2e.txt']],
  ['Hawk and Hound III', ['9-3-1e.txt', '9-3-2e.txt']],
  ['Hawk and Hound IV', ['9-4-1e.txt', '9-4-2e.txt']],
];
/** Midnight stays in its own chapter; the raw-only Night II point remains outside the catalog. */
const NIGHT: [string, string[]][] = [
  ['The Way Back is Paved with Light I', ['9-1-1n.txt', '9-1-2n.txt']],
  ['The Way Back is Paved with Light II', ['9-2-1n.txt', '9-2-2n.txt']],
  ['The Way Back is Paved with Light III', ['9-3-1n.txt', '9-3-2n.txt']],
  ['The Way Back is Paved with Light IV', ['9-4-1n.txt', '9-4-2n.txt']],
];
const CN_ONLY_NIGHT_PART = '9-2-4n-point12571.txt';
const keys = (lane: [string, string[]][]) => lane.map(([, files]) => files[0]);
const NORMAL_KEYS = keys(NORMAL);
const EMERGENCY_KEYS = keys(EMERGENCY);
const NIGHT_KEYS = keys(NIGHT);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 9 Lost');
const night = navigation.chapters.main.find((item) => item.name === 'EP. 9 Night Stage');
if (!chapter) throw new Error('EP. 9 Lost missing from generated catalog');
if (!night) throw new Error('EP. 9 Night Stage missing from generated catalog');

describe('EP. 9 Lost Normal and Emergency reading tree', () => {
  test('catalog keeps six Normal and four Emergency bundles, complete in both mirrors', () => {
    expect(chapter.stories.map((story) => [story.name, story.files]))
      .toEqual([...NORMAL, ...EMERGENCY]);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(20);
    expect(new Set(used).size).toBe(20);
    used.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    used.forEach((file) => expect(file).not.toMatch(/n\.txt$/i));
    expect(used.filter((file) => file.endsWith('e.txt'))).toEqual(
      EMERGENCY.flatMap(([, files]) => files),
    );
    // EN has 29 root scripts: parent20, Night's eight bundled parts, and the
    // restored raw-only Night II point script.
    const nightFiles = night.stories.flatMap((story) => story.files as string[]);
    const en = fs.readdirSync('public/stories').filter((file) => /^9-/.test(file)).sort();
    expect(en).toEqual([...used, ...nightFiles, CN_ONLY_NIGHT_PART].sort());
    expect(en).toHaveLength(29);
    // Both mirrors keep the restored raw-only Night II point script. It is
    // not a parent node and not part of any current catalog bundle.
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^9-/.test(file)).sort();
    expect(cn).toEqual([...used, ...nightFiles, CN_ONLY_NIGHT_PART].sort());
    expect(cn).toHaveLength(29);
    expect(fs.existsSync(`public/stories/${CN_ONLY_NIGHT_PART}`)).toBe(true);
    expect(fs.existsSync(`public/stories-cn/${CN_ONLY_NIGHT_PART}`)).toBe(true);
    expect([...used, ...nightFiles]).not.toContain(CN_ONLY_NIGHT_PART);
  });

  test('Night Stage stays its own existing four-node Midnight chapter', () => {
    expect(night.stories.map((story) => [story.name, story.files])).toEqual(NIGHT);
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[NIGHT_STAGE] as {
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.groups).toEqual([['9-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      NIGHT_KEYS.slice(1).map((key, index) => `${NIGHT_KEYS[index]}->${key}`),
    );
    expect(generated.edges).toHaveLength(3);
    expect(generated.nested).toBe(true);
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[LOST] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 9');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([[NORMAL_KEYS[0]]]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...NORMAL_KEYS.slice(1).map((key, index) => `${NORMAL_KEYS[index]}->${key}`),
      ...EMERGENCY_KEYS.slice(1).map((key, index) => `${EMERGENCY_KEYS[index]}->${key}`),
      '9-6-1.txt->9-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(NORMAL_KEYS);
    const emergencyTrack = new Set(EMERGENCY_KEYS);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '9-6-1.txt', target: '9-1-1e.txt' }]);
    expect(generated.edges.some((edge) => (
      NIGHT_KEYS.includes(edge.source) || NIGHT_KEYS.includes(edge.target)
      || edge.source.includes('point12571') || edge.target.includes('point12571')
    ))).toBe(false);
  });

  test('live chart graph and baked cache carry the complete ordered route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[LOST] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    const titles = [...NORMAL, ...EMERGENCY].map(([name]) => name);
    expect(graph.nodes.map((node) => node.label)).toEqual(titles);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[LOST] as {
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

  test('parent route ends at Hawk and Hound IV; Night routes stay separate', () => {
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
