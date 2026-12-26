import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::Freaky Pandemic';
const CHAPTERS: [string, string[]][] = [
  ['Spoiled Staccato', ['-34-1-1first.txt']],
  ['Open Bag Surprise', ['-34-2-1first.txt']],
  ['Shelf Life', ['-34-3-1first.txt']],
  ['Preservative', ['-34-4-1first.txt', '-34-4-2end.txt']],
];
const TITLES = CHAPTERS.map(([title]) => title);
const KEYS = CHAPTERS.map(([, files]) => files[0]);
const FILES = CHAPTERS.flatMap(([, files]) => files);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.event.find((item) => item.name === 'Freaky Pandemic');
if (!chapter) throw new Error('Freaky Pandemic missing from generated catalog');

describe('Freaky Pandemic linear curation', () => {
  test('four official titles and five mirrored scripts form the expected bundles', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(CHAPTERS);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(FILES);
    expect(used).toHaveLength(5);
    expect(new Set(used).size).toBe(5);
    const en = fs.readdirSync('public/stories').filter((file) => /^-34-/.test(file)).sort();
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^-34-/.test(file)).sort();
    expect(en).toEqual([...FILES].sort());
    expect(cn).toEqual([...FILES].sort());
    FILES.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    // Only Preservative has a second part; its start must precede its end.
    expect(CHAPTERS.filter(([, files]) => files.length > 1).map(([name]) => name))
      .toEqual(['Preservative']);
    expect(CHAPTERS[3][1]).toEqual(['-34-4-1first.txt', '-34-4-2end.txt']);
  });

  test('map is one explicit four-node linear chain matching the playlist', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Halloween 2019');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['-34-1-1first.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toEqual([
      { source: '-34-1-1first.txt', target: '-34-2-1first.txt' },
      { source: '-34-2-1first.txt', target: '-34-3-1first.txt' },
      { source: '-34-3-1first.txt', target: '-34-4-1first.txt' },
    ]);
    expect(chapter.stories.map((story) => story.name)).toEqual(TITLES);
  });

  test('live graph and baked cache carry the complete ordered four-node route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[MAP_KEY] as {
      nodes: { label: string; column: number; row: number }[];
      paths: unknown[];
    };
    const byColumn = [...baked.nodes].sort((a, b) => a.column - b.column);
    expect(byColumn.map((node) => node.label)).toEqual(TITLES);
    expect(byColumn.map((node) => node.column)).toEqual([0, 1, 2, 3]);
    expect(new Set(byColumn.map((node) => node.row)).size).toBe(1);
    expect(baked.paths).toHaveLength(3);
  });

  test('every chapter is on the canonical route and Preservative owns both its parts', () => {
    CHAPTERS.forEach(([, files], index) => {
      const key = files[0];
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(KEYS);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
      expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual(files);
    });
    expect(navigation.storyPartEntries('-34-4-1first.txt').map((entry) => entry.key))
      .toEqual(['-34-4-1first.txt', '-34-4-2end.txt']);
  });
});
