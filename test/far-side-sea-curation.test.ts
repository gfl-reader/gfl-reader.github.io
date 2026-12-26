import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::Far Side of the Sea';
const CHAPTERS: [string, string[]][] = [
  ['Island Getaway', ['-40-1-1first.txt', '-40-1-2end.txt']],
  ['Wheel of Fortune', ['-40-2-1first.txt', '-40-2-2end.txt']],
  ['Into the Dangerous Unknown', ['-40-3-1first.txt', '-40-3-2end.txt']],
  ['Last of the Summer Days', ['-40-4-1first.txt', '-40-4-2end.txt']],
];
const TITLES = CHAPTERS.map(([title]) => title);
const KEYS = CHAPTERS.map(([, files]) => files[0]);
const FILES = CHAPTERS.flatMap(([, files]) => files);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.event.find((item) => item.name === 'Far Side of the Sea');
if (!chapter) throw new Error('Far Side of the Sea missing from generated catalog');

describe('Far Side of the Sea linear curation', () => {
  test('four official titles each own their ordered start/end pair in every inventory', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(CHAPTERS);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(FILES);
    expect(used).toHaveLength(8);
    expect(new Set(used).size).toBe(8);
    const en = fs.readdirSync('public/stories').filter((file) => /^-40-/.test(file)).sort();
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^-40-/.test(file)).sort();
    expect(en).toEqual([...FILES].sort());
    expect(cn).toEqual([...FILES].sort());
    FILES.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    CHAPTERS.forEach(([, files], index) => {
      expect(files).toEqual([
        `-40-${index + 1}-1first.txt`, `-40-${index + 1}-2end.txt`,
      ]);
    });
  });

  test('map is one explicit four-node linear chain matching the playlist and unlock order', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Summer 2020: Far Side of the Sea');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['-40-1-1first.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toEqual([
      { source: '-40-1-1first.txt', target: '-40-2-1first.txt' },
      { source: '-40-2-1first.txt', target: '-40-3-1first.txt' },
      { source: '-40-3-1first.txt', target: '-40-4-1first.txt' },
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

  test('every chapter is on the canonical route and owns both ordered parts', () => {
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
  });
});
