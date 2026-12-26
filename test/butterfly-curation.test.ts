import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::Butterfly in a Cocoon';
const CHAPTERS: [string, (string | string[])[]][] = [
  ['Cold, Endless Night', ['-42-1-1first.txt']],
  ['Discourse in the Rain', ['-42-1-2.txt']],
  ['Reflection', ['-42-2-1first.txt']],
  ['Reminiscence', ['-42-2-2.txt']],
  ['The Nameless', [
    ['-42-3-1first.txt', 'Storyline'],
    ['-42-3-2.txt', 'Broken Echoes 1'],
    ['-42-3-3.txt', 'Broken Echoes 2'],
    ['-42-3-4.txt', 'Broken Echoes 3'],
    ['-42-3-5.txt', 'Broken Echoes 4'],
    ['-42-3-6.txt', 'Broken Echoes 5'],
    ['-42-3-7.txt', 'Broken Echoes 6'],
  ]],
  ['Trackless Tears', ['-42-3-8.txt']],
  ['Evanescent Butterfly', ['-42-4-1first.txt']],
  ['Breaking the Cocoon', ['-42-4-2.txt']],
];
const KEYS = [
  '-42-1-1first.txt', '-42-1-2.txt', '-42-2-1first.txt', '-42-2-2.txt',
  '-42-3-1first.txt', '-42-3-8.txt', '-42-4-1first.txt', '-42-4-2.txt',
];
const TITLES = CHAPTERS.map(([title]) => title);
const EDGES = KEYS.slice(1).map((key, index) => `${KEYS[index]}->${key}`);
const chapter = navigation.chapters.event.find((item) => item.name === 'Butterfly in a Cocoon');
if (!chapter) throw new Error('Butterfly in a Cocoon missing from generated catalog');

describe('Butterfly in a Cocoon linear curation', () => {
  test('eight official nodes own all 14 mirrored scripts; memory headings are not invented as nodes', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(CHAPTERS);
    const local = fs.readdirSync('public/stories').filter((file) => /^-42-/.test(file)).sort();
    const owned = CHAPTERS.flatMap(([, files]) => files.map((file) => (
      Array.isArray(file) ? file[0] : file
    ))).sort();
    expect(local).toEqual(owned);
    expect(local).toHaveLength(14);
    const primary = chapter.stories.map((story) => {
      const first = story.files[0];
      return typeof first === 'string' ? first : first[0];
    });
    expect(primary).toEqual(KEYS);
    // Playlist Memory Fragment 01-06 are video-only headings; the six local
    // mid-scene scripts already belong to The Nameless and are not duplicated
    // as extra nodes.
    expect(chapter.stories.some((story) => /^Memory Fragment \d+$/.test(story.name))).toBe(false);
    expect(chapter.stories).toHaveLength(8);
  });

  test('one linear eight-node tree follows playlist narrative order', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      groups: string[][];
      edges: { source: string; target: string }[];
    };
    expect(generated.groups).toEqual([['-42-1-1first.txt']]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
    expect(generated.edges).toHaveLength(7);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(EDGES);
  });

  test('every story advances along one route with no branch choices', () => {
    KEYS.forEach((key, index) => {
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
      if (index === 0) return;
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(KEYS);
      expect(route.currentStepIndex).toBe(index);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
    });
    // The bundled Nameless parts remain in their interpreter/Elmo order.
    expect(navigation.storyPartEntries('-42-3-1first.txt').map((entry) => entry.key)).toEqual([
      '-42-3-1first.txt', '-42-3-2.txt', '-42-3-3.txt', '-42-3-4.txt',
      '-42-3-5.txt', '-42-3-6.txt', '-42-3-7.txt',
    ]);
  });
});
