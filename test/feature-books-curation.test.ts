import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const maps = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8')).chapters as
  Record<string, { groups: string[][]; edges: { source: string; target: string }[] }>;

function paragraphs(file: string): number {
  const raw = fs.readFileSync(`public/stories/${file}`, 'utf8');
  return [...raw.matchAll(/<p>(.*?)<\/p>/g)]
    .map((match) => match[1].replace(/<[^>]+>/g, '').trim())
    .filter(Boolean).length;
}

describe('feature-book curation', () => {
  test('Gray Zone Exploration keeps its two ordered narrative briefings', () => {
    const chapter = navigation.chapters.event.find((item) => item.name === 'Gray Zone Exploration');
    if (!chapter) throw new Error('Gray Zone Exploration missing');
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual([
      ['A Bountiful Discovery', ['dailyeventstep2-02.txt']],
      ["M240L's Warning", ['dailyeventstep3-01.txt']],
    ]);
    // Both are substantial prose scenes, so neither is swallowed by the
    // under-10-paragraph short-scene collapse.
    expect(paragraphs('dailyeventstep2-02.txt')).toBeGreaterThanOrEqual(10);
    expect(paragraphs('dailyeventstep3-01.txt')).toBeGreaterThanOrEqual(10);
    const id = 'event::Gray Zone Exploration';
    expect(maps[id]?.groups).toEqual([['dailyeventstep2-02.txt']]);
    expect(maps[id]?.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      'dailyeventstep2-02.txt->dailyeventstep3-01.txt',
    ]);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual([
      'A Bountiful Discovery', "M240L's Warning",
    ]);
    const route = navigation.routeForEntry('dailyeventstep3-01.txt');
    expect(route?.steps.map((step) => step.nodeKey)).toEqual([
      'dailyeventstep2-02.txt', 'dailyeventstep3-01.txt',
    ]);
    expect(route?.terminal).toBe(true);
    expect(navigation.branchChoicesFor('dailyeventstep2-02.txt')).toBeUndefined();
  });

  test('Returning Commander keeps Elmo chapters 1..5 as one linear merged chain', () => {
    const chapter = navigation.chapters.event.find((item) => item.name === 'Returning Commander');
    if (!chapter) throw new Error('Returning Commander missing');
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual([
      ['Rendezvous Point A', ['returnplayer/1.txt']],
      ['Safe House 3', ['returnplayer/2.txt', 'returnplayer/3.txt']],
      ["Agent's Ambush", ['returnplayer/4.txt', 'returnplayer/5.txt']],
    ]);
    // Chapters 3 and 5 are the only short continuation beats; the established
    // under-10-paragraph rule keeps them with the preceding chapter.
    expect([1, 2, 3, 4, 5].map((n) => paragraphs(`returnplayer/${n}.txt`))).toEqual([
      10, 11, 4, 21, 6,
    ]);
    const id = 'event::Returning Commander';
    expect(maps[id]?.groups).toEqual([['returnplayer/1.txt']]);
    expect(maps[id]?.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      'returnplayer/1.txt->returnplayer/2.txt',
      'returnplayer/2.txt->returnplayer/4.txt',
    ]);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual([
      'Rendezvous Point A', 'Safe House 3', "Agent's Ambush",
    ]);
    const route = navigation.routeForEntry('returnplayer/4.txt');
    expect(route?.steps.map((step) => step.nodeKey)).toEqual([
      'returnplayer/1.txt', 'returnplayer/2.txt', 'returnplayer/4.txt',
    ]);
    expect(route?.terminal).toBe(true);
    // Multi-file nodes keep their Elmo chapter order 2 -> 3 and 4 -> 5.
    expect(navigation.storyPartEntries('returnplayer/2.txt').map((entry) => entry.key)).toEqual([
      'returnplayer/2.txt', 'returnplayer/3.txt',
    ]);
    expect(navigation.storyPartEntries('returnplayer/4.txt').map((entry) => entry.key)).toEqual([
      'returnplayer/4.txt', 'returnplayer/5.txt',
    ]);
    ['returnplayer/1.txt', 'returnplayer/2.txt', 'returnplayer/4.txt'].forEach((key) => {
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
    });
  });
});
