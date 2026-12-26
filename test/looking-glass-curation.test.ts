import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'colab::Through the Looking-Glass';
const CHAPTERS: [string, string][] = [
  ['-64-1-0.txt', "Stranger's Boon"],
  ['-64-2-0.txt', 'Beneath the Chestnut Tree'],
  ['-64-3-0.txt', 'Morning, New World'],
  ['-64-3-1.txt', "Potato's Legend"],
  ['-64-3-2.txt', 'Internet Rehab'],
  ['-64-3-3.txt', 'Earl Grey Gin'],
  ['-64-3-4.txt', 'Grape Juice'],
  ['-64-4-0.txt', 'Sakura Flowers and You'],
  ['-64-5-1.txt', "Major's Request"],
  ['-64-5-2.txt', 'A Free Prisoner'],
  ['-64-6-0.txt', 'To Retrace Steps'],
  ['-64-6-1.txt', 'Botched Ascension'],
  ['-64-7-1.txt', 'Best Wishes'],
  ['-64-7-2.txt', 'Hidden Behind the Photograph'],
  ['-64-8-1.txt', 'Furor'],
  ['-64-8-2.txt', 'Ghost in the Channel'],
  ['-64-9-1.txt', 'Crying Pudding'],
  ['-64-9-2.txt', 'A War Just For Me'],
  ['-64-10-0.txt', "Sundown at World's End"],
];
const FILES = CHAPTERS.map(([file]) => file);
const TITLES = CHAPTERS.map(([, title]) => title);
const EDGES = FILES.slice(1).map((file, index) => `${FILES[index]}->${file}`);
const chapter = navigation.chapters.colab.find(
  (item) => item.name === 'Through the Looking-Glass',
);
if (!chapter) throw new Error('Through the Looking-Glass missing from generated catalog');

describe('Through the Looking-Glass linear curation', () => {
  test('19 official narrative chapters in Elmo/playlist order with no gameplay-only stages invented', () => {
    expect(chapter.stories.map((story) => story.name)).toEqual(TITLES);
    expect(chapter.stories.map((story) => story.files)).toEqual(
      FILES.map((file) => [file]),
    );
    FILES.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), file).toBe(true);
    });
    expect(chapter.stories).toHaveLength(19);
    // Raw campaign-64 extras are absent from the EN narrative mirror; battle
    // missions Breakthrough/Exception/Wish/etc have no local story scripts.
    expect(fs.readdirSync('public/stories').filter((file) => /^-64-ext/.test(file))).toEqual([]);
    expect(TITLES.some((title) => /^(?:Breakthrough|Exception|Wish|Stolen Dreams)$/.test(title)))
      .toBe(false);
  });

  test('one linear 19-node tree matches Elmo order and interpreter multi-part chapters', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      groups: string[][];
      edges: { source: string; target: string }[];
    };
    expect(generated.groups).toEqual([['-64-1-0.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toHaveLength(18);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
  });

  test('every node follows the preceding chapter on one route with no branch choices', () => {
    FILES.forEach((file, index) => {
      expect(navigation.branchChoicesFor(file)).toBeUndefined();
      if (index === 0) return;
      const route = navigation.routeForEntry(file);
      if (!route) throw new Error(`missing route ${file}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(FILES);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
    });
  });
});
