import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::The Waves Wrangler';
const CHAPTERS: [string, string[]][] = [
  ['Tidal Bore', ['-47-1-1.txt', '-47-1-2.txt']],
  ['Undercurrent', ['-47-2-1.txt', '-47-2-2.txt', '-47-2-ws-1.txt']],
  ['Pursuit', ['-47-3-1.txt', '-47-3-2.txt']],
  ['Zero-Sum', ['-47-4-1.txt', '-47-4-2.txt']],
];
const TITLES = CHAPTERS.map(([title]) => title);
const KEYS = CHAPTERS.map(([, files]) => files[0]);
const FILES = CHAPTERS.flatMap(([, files]) => files);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.event.find((item) => item.name === 'The Waves Wrangler');
if (!chapter) throw new Error('The Waves Wrangler missing from generated catalog');

describe('The Waves Wrangler linear curation', () => {
  test('four official titles own all nine mirrored parts, with Undercurrent retaining WS-1', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(CHAPTERS);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(FILES);
    expect(used).toHaveLength(9);
    expect(new Set(used).size).toBe(9);
    const en = fs.readdirSync('public/stories').filter((file) => /^-47-/.test(file)).sort();
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^-47-/.test(file)).sort();
    expect(en).toEqual([...FILES].sort());
    expect(cn).toEqual([...FILES].sort());
    FILES.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    // Undercurrent is the only node with three local parts; the raw-only
    // Skill-1/2/3 notices never enter the catalog or any bundle.
    expect(CHAPTERS.filter(([, files]) => files.length !== 2).map(([name, files]) => ({
      name, count: files.length,
    }))).toEqual([{ name: 'Undercurrent', count: 3 }]);
    expect(used.some((file) => /skill/i.test(file))).toBe(false);
  });

  test('map is one explicit four-node linear chain matching playlist and raw unlock order', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Summer 2021: The Waves Wrangler');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['-47-1-1.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toEqual([
      { source: '-47-1-1.txt', target: '-47-2-1.txt' },
      { source: '-47-2-1.txt', target: '-47-3-1.txt' },
      { source: '-47-3-1.txt', target: '-47-4-1.txt' },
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

  test('every chapter is on the canonical route and owns its ordered parts', () => {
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
    expect(navigation.storyPartEntries('-47-2-1.txt').map((entry) => entry.key)).toEqual([
      '-47-2-1.txt', '-47-2-2.txt', '-47-2-ws-1.txt',
    ]);
  });
});
