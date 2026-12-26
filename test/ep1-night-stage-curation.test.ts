import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'main::EP. 1 Night Stage';
/** Established playlist-verified display names, including the first single-r rename. */
const CHAPTERS: [string, string[]][] = [
  ['Petite Courier I', ['1-1-1n.txt', '1-1-2n.txt']],
  ['Petite Courrier II', ['1-2-1n.txt', '1-2-2n.txt']],
  ['Petite Courrier III', ['1-3-1n.txt', '1-3-2n.txt']],
  ['Petite Courrier IV', ['1-4-1n.txt', '1-4-2n.txt']],
];
const TITLES = CHAPTERS.map(([title]) => title);
const KEYS = CHAPTERS.map(([, files]) => files[0]);
const FILES = CHAPTERS.flatMap(([, files]) => files);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 1 Night Stage');
const parent = navigation.chapters.main.find((item) => item.name === 'EP. 1 Awakening');
if (!chapter) throw new Error('EP. 1 Night Stage missing from generated catalog');
if (!parent) throw new Error('EP. 1 Awakening missing from generated catalog');

describe('EP. 1 Night Stage linear Midnight curation', () => {
  test('four established titles own all eight mirrored Midnight scripts', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(CHAPTERS);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(FILES);
    expect(used).toHaveLength(8);
    expect(new Set(used).size).toBe(8);
    const localPattern = /^1-\d-\dn\.txt$/i;
    const en = fs.readdirSync('public/stories').filter((file) => localPattern.test(file)).sort();
    const cn = fs.readdirSync('public/stories-cn').filter((file) => localPattern.test(file)).sort();
    expect(en).toEqual([...FILES].sort());
    expect(cn).toEqual([...FILES].sort());
    FILES.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    CHAPTERS.forEach(([, files], index) => {
      expect(files).toEqual([`1-${index + 1}-1n.txt`, `1-${index + 1}-2n.txt`]);
    });
    // Midnight stays entirely out of the explicitly curated EP1 Awakening parent.
    const parentFiles = parent.stories.flatMap((story) => story.files as string[]);
    FILES.forEach((file) => expect(parentFiles).not.toContain(file));
    // The first-title spelling remains the existing playlist rename; we did
    // not apply a silent rename to the single-r or double-r form.
    expect(chapter.stories[0].name).toBe('Petite Courier I');
    expect(chapter.stories.slice(1).map((story) => story.name)).toEqual([
      'Petite Courrier II', 'Petite Courrier III', 'Petite Courrier IV',
    ]);
  });

  test('map is one explicit four-node linear Midnight chain', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 1');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['1-1-1n.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toEqual([
      { source: '1-1-1n.txt', target: '1-2-1n.txt' },
      { source: '1-2-1n.txt', target: '1-3-1n.txt' },
      { source: '1-3-1n.txt', target: '1-4-1n.txt' },
    ]);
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

  test('every Midnight chapter is on the canonical route and owns both ordered parts', () => {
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
