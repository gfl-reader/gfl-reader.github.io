import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::One Coin Short';
const CHAPTERS: [string, string][] = [
  ['"When Will My Wish Come True?"', '-49-0-0.txt'],
  ["A Person's Struggle I", '-49-1-1.txt'],
  ["A Person's Struggle II", '-49-1-2.txt'],
  ['Heavy Metal & Tender Wood I', '-49-2-1.txt'],
  ['Heavy Metal & Tender Wood II', '-49-2-2.txt'],
  ['Buried Deception I', '-49-3-1.txt'],
  ['Buried Deception II', '-49-3-2.txt'],
  ['Cherry Blossom Snowfall I', '-49-4-1.txt'],
  ['Cherry Blossom Snowfall II', '-49-4-2.txt'],
  ['"When Fireworks Bloom"', '-49-5-1.txt'],
];
const TITLES = CHAPTERS.map(([title]) => title);
const KEYS = CHAPTERS.map(([, key]) => key);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.event.find((item) => item.name === 'One Coin Short');
if (!chapter) throw new Error('One Coin Short missing from generated catalog');

describe('One Coin Short linear curation', () => {
  test('ten official titles and single local scripts match both mirrors', () => {
    expect(chapter.stories.map((story) => [story.name, story.files]))
      .toEqual(CHAPTERS.map(([title, key]) => [title, [key]]));
    const local = fs.readdirSync('public/stories').filter((file) => /^-49-/.test(file)).sort();
    expect(local).toEqual([...KEYS].sort());
    expect(local).toHaveLength(10);
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^-49-/.test(file)).sort();
    expect(cn).toEqual([...KEYS].sort());
    KEYS.forEach((file) => expect(fs.existsSync(`public/stories-cn/${file}`), file).toBe(true));
    // Interpreter/Elmo raw-only notices never become nodes or get bundled.
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(10);
    expect(new Set(used).size).toBe(10);
    used.forEach((file) => expect(file).not.toMatch(/point|ext/i));
  });

  test('map is one explicit ten-node chain with the catalog order preserved', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      source: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['-49-0-0.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toHaveLength(9);
    // Each narrative episode stays contiguous in its playlist order.
    expect(chapter.stories.map((story) => story.name)).toEqual(TITLES);
    expect(chapter.stories.map((story) => (story.files as string[])[0])).toEqual(KEYS);
  });

  test('live graph and baked cache carry the same ordered ten-node route', () => {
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
    expect(byColumn.map((node) => node.column)).toEqual(
      Array.from({ length: 10 }, (_, index) => index),
    );
    expect(new Set(byColumn.map((node) => node.row)).size).toBe(1);
    expect(baked.paths).toHaveLength(9);
  });

  test('every chapter is on the one canonical route with no branches', () => {
    KEYS.forEach((key, index) => {
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(KEYS);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
      expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual([key]);
    });
  });
});
