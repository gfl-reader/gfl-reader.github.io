import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::The Photo Studio Mystery';
const CHAPTERS: [string, string, string[]][] = [
  ['Rumors of the Haunted Mansion', '-37-1-1.txt', ['-37-1-1.txt']],
  ['The Empty House', '-37-2-1.txt', ['-37-2-1.txt']],
  ['The Griffin Builder', '-37-3-1first.txt', [
    '-37-3-1first.txt', '-37-3-4-point70626.txt', '-37-3-4-point70633.txt',
    '-37-3-2end.txt',
  ]],
  ['The Missing MDR', '-37-4-1.txt', ['-37-4-1.txt', '-37-4-4-point70712.txt']],
  ['The Crooked Man', '-37-5-1first.txt', ['-37-5-1first.txt', '-37-5-2end.txt']],
  ['The Seven Tangerine Pips', '-37-6-1.txt', [
    '-37-6-1.txt', '-37-6-4-point70901.txt', '-37-6-4-point70905.txt',
    '-37-6-4-point70906.txt', '-37-6-4-point70912.txt', '-37-6-4-point70918.txt',
    '-37-6-4-point70919.txt', '-37-6-4-point70923.txt',
  ]],
  ['The Second Neural Cloud', '-37-7-1first.txt', [
    '-37-7-1first.txt', '-37-7-4-point71024.txt', '-37-7-2end.txt',
  ]],
  ["Lee Enfield's Last Bow I", '-37-8-1.txt', ['-37-8-1.txt']],
  ["Lee Enfield's Last Bow II", '-37-9-1.txt', ['-37-9-1.txt']],
];
const KEYS = CHAPTERS.map(([, key]) => key);
const TITLES = CHAPTERS.map(([title]) => title);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.event.find(
  (item) => item.name === 'The Photo Studio Mystery',
);
if (!chapter) throw new Error('The Photo Studio Mystery missing from generated catalog');

describe('The Photo Studio Mystery official linear tree', () => {
  test('nine official chapters carry all 23 mirrored scripts in correct order', () => {
    expect(chapter.stories.map((story) => [story.name, story.files[0], story.files])).toEqual(
      CHAPTERS,
    );
    const files = chapter.stories.flatMap((story) => story.files as string[]);
    expect(files).toHaveLength(23);
    expect(new Set(files).size).toBe(23);
    files.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), file).toBe(true);
    });
    // The tenth raw mission is an endless challenge, not a narrative node;
    // all 23 local scripts are already owned by the nine story missions.
    expect(fs.readdirSync('public/stories').filter((file) => /^-37-/.test(file)).sort())
      .toEqual([...files].sort());
    expect(chapter.stories.some((story) => /\u221e|Infinity/.test(story.name))).toBe(false);
  });

  test('one linear nine-node tree preserves interpreter and Elmo part order', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      groups: string[][];
      edges: { source: string; target: string }[];
    };
    expect(generated.groups).toEqual([['-37-1-1.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toHaveLength(8);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    CHAPTERS.forEach(([, key, files]) => {
      expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual(files);
    });
  });

  test('every stage is reachable only along the single narrative route', () => {
    CHAPTERS.forEach(([title], index) => {
      expect(navigation.branchChoicesFor(KEYS[index])).toBeUndefined();
      if (index === 0) return;
      const route = navigation.routeForEntry(KEYS[index]);
      if (!route) throw new Error(`missing route ${title}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(KEYS);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
    });
  });
});
