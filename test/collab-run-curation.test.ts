import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const maps = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8')).chapters as
  Record<string, { groups: string[][]; edges: { source: string; target: string }[] }>;

const RABBIT = 'colab::Operation Rabbit Hunt';
const RABBIT_STORIES = [
  ['St. Elmo', ['-8-1-1.txt', '-8-1-2first.txt']],
  ['T-Doll Annihilation', ['-8-2-1.txt', '-8-2-2first.txt', '-8-2-2end.txt']],
  ['Hunting Game', ['-8-3-1.txt', '-8-3-2first.txt']],
  ['Operation Rabbit Hunt', ['-8-4-1.txt', '-8-4-2first.txt', '-8-4-2end.txt']],
] as const;
const RABBIT_EDGES = [
  '-8-1-1.txt->-8-2-1.txt',
  '-8-2-1.txt->-8-3-1.txt',
  '-8-3-1.txt->-8-4-1.txt',
];

const ONLY = 'colab::Only Master';
const ONLY_STORIES = [
  ['The Honkai Descends', ['-14-1-1.txt', '-14-1-4-point4968.txt', '-14-1-2first.txt']],
  ['Curiousity Killed The Cat', ['-14-2-1.txt', '-14-2-2first.txt']],
  ['Kiana Sorties', ['-14-3-1.txt', '-14-3-2first.txt']],
  ['Entry Forbidden', ['-14-4-1.txt', '-14-4-2first.txt', '-14-4-2end.txt']],
  ['Inauspicious Lightning', ['-15-1-1.txt', '-15-1-2first.txt']],
  ['Swelling Desire', ['-15-2-1.txt', '-15-2-2first.txt', '-15-2-2end.txt']],
  ['Resentment', ['-15-3-1.txt', '-15-3-2first.txt']],
  ['If Only, One Day...', ['-15-4-1.txt', '-15-4-2first.txt', '-15-4-2end.txt']],
] as const;
const ONLY_EDGES = [
  '-14-1-1.txt->-14-2-1.txt',
  '-14-2-1.txt->-14-3-1.txt',
  '-14-3-1.txt->-14-4-1.txt',
  '-14-4-1.txt->-15-1-1.txt',
  '-15-1-1.txt->-15-2-1.txt',
  '-15-2-1.txt->-15-3-1.txt',
  '-15-3-1.txt->-15-4-1.txt',
];

describe('collab linear runs', () => {
  test('Operation Rabbit Hunt follows raw mission sub-order and interpreter Part I-IV', () => {
    const chapter = navigation.chapters.colab.find((item) => item.name === 'Operation Rabbit Hunt');
    if (!chapter) throw new Error('Operation Rabbit Hunt missing');
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(RABBIT_STORIES);
    chapter.stories.flatMap((story) => story.files as string[]).forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), file).toBe(true);
    });
    expect(maps[RABBIT]?.groups).toEqual([['-8-1-1.txt']]);
    expect(maps[RABBIT]?.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(RABBIT_EDGES);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    // Catalog title remains the official Operation Rabbit Hunt; chapter-free
    // node display policy aliases only that final repeated label to Finale.
    expect(graph.nodes.map((node) => node.label)).toEqual([
      'St. Elmo', 'T-Doll Annihilation', 'Hunting Game', 'Finale',
    ]);
    expect(navigation.routeForEntry('-8-4-1.txt')?.steps.map((step) => step.nodeKey)).toEqual([
      '-8-1-1.txt', '-8-2-1.txt', '-8-3-1.txt', '-8-4-1.txt',
    ]);
    ['-8-1-1.txt', '-8-2-1.txt', '-8-3-1.txt'].forEach((key) => {
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
    });
  });

  test('Only Master/Solitaire is one eight-stage linear run with interpreter English titles', () => {
    const chapter = navigation.chapters.colab.find((item) => item.name === 'Only Master');
    if (!chapter) throw new Error('Only Master missing');
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(ONLY_STORIES);
    chapter.stories.flatMap((story) => story.files as string[]).forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), file).toBe(true);
    });
    expect(maps[ONLY]?.groups).toEqual([['-14-1-1.txt']]);
    expect(maps[ONLY]?.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(ONLY_EDGES);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(
      ONLY_STORIES.map(([name]) => name),
    );
    expect(navigation.routeForEntry('-15-4-1.txt')?.steps.map((step) => step.nodeKey)).toEqual([
      '-14-1-1.txt', '-14-2-1.txt', '-14-3-1.txt', '-14-4-1.txt',
      '-15-1-1.txt', '-15-2-1.txt', '-15-3-1.txt', '-15-4-1.txt',
    ]);
    // The mid-stage warning stays in its interpreter order between the first
    // and second script parts of Imminent Collapse.
    expect(navigation.storyPartEntries('-14-1-1.txt').map((entry) => entry.key)).toEqual(
      ONLY_STORIES[0][1],
    );
    ONLY_EDGES.forEach((edge) => {
      expect(navigation.branchChoicesFor(edge.split('->')[0])).toBeUndefined();
    });
  });
});
