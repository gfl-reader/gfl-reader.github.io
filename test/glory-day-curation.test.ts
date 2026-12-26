import crypto from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'colab::Glory Day';
const MAIN: [string, string, string[]][] = [
  ['-19-1-1.txt', 'Stalker', ['-19-1-1.txt', '-19-1-2first.txt']],
  ['-19-2-1.txt', 'HeartBeat', ['-19-2-1.txt', '-19-2-2first.txt']],
  ['-19-3-1.txt', 'Waiting For You!', ['-19-3-1.txt', '-19-3-2.txt']],
  ['-20-1-1.txt', 'Sunset Rider', ['-20-1-1.txt', '-20-1-2first.txt']],
  ['-20-2-1.txt', 'Fate', ['-20-2-1.txt', '-20-2-2first.txt']],
  [
    '-20-3-1.txt', 'End of the Moonlight',
    ['-20-3-1.txt', '-20-3-2first.txt', '-20-3-2end.txt'],
  ],
];
const MINIGAMES: [string, string, string[]][] = [
  [
    '-19-2-4-point6737.txt', 'K2 - Ask to Wind',
    ['-19-2-4-point6737.txt', '-19-2-4-point6738.txt', 'battleavg/-19-2-egg.txt'],
  ],
  [
    '-19-3-4-point6750.txt', 'M950A - Fallen Angel',
    ['-19-3-4-point6750.txt', '-19-3-4-point7023.txt', 'battleavg/-19-3-egg.txt'],
  ],
  [
    '-20-1-4-point6780.txt', 'TMP - Virgin Force',
    ['-20-1-4-point6780.txt', '-20-1-4-point7026.txt', 'battleavg/-20-1-egg.txt'],
  ],
  [
    '-20-2-4-point6819.txt', 'AEK-999 - Syriana',
    ['-20-2-4-point6819.txt', '-20-2-4-point7029.txt', 'battleavg/-20-2-egg.txt'],
  ],
  [
    '-20-3-4-point6845.txt', 'Thunder - Oblivion',
    ['-20-3-4-point6845.txt', '-20-3-4-point6846.txt', 'battleavg/-20-3-egg.txt'],
  ],
];
const chapter = navigation.chapters.colab.find((item) => item.name === 'Glory Day');
if (!chapter) throw new Error('Glory Day missing from generated catalog');

describe('Glory Day main spine and optional rhythm-game stories', () => {
  test('six official main stages exclude optional gate/tutorial files', () => {
    expect(chapter.stories.map((story) => [story.files[0], story.name, story.files])).toEqual([
      ...MAIN, ...MINIGAMES,
    ]);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(28);
    expect(new Set(used).size).toBe(28);
    used.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), file).toBe(true);
    });
    // All point/tutorial and post-challenge egg files live only in their song
    // story, never mixed into the six main mission nodes.
    MAIN.forEach(([, , files]) => {
      files.forEach((file) => {
        expect(file).not.toMatch(/point\d+|egg/);
      });
    });
    MINIGAMES.forEach(([, , files]) => {
      expect(files[0]).toMatch(/-point\d+\.txt$/);
      expect(files[1]).toMatch(/-point\d+\.txt$/);
      expect(files[2]).toMatch(/^battleavg\/.*-egg\.txt$/);
    });
  });

  test('byte-identical duplicate is retained on disk but not reread in Waiting For You!', () => {
    const sha = (file: string) => crypto.createHash('sha256')
      .update(fs.readFileSync(file)).digest('hex');
    expect(sha('public/stories/-19-3-2.txt'))
      .toBe(sha('public/stories/-19-3-2first.txt'));
    expect(MAIN[2][2]).toEqual(['-19-3-1.txt', '-19-3-2.txt']);
    expect(chapter.stories.flatMap((story) => story.files)).not.toContain('-19-3-2first.txt');
    expect(navigation.storyPartEntries('-19-3-1.txt').map((entry) => entry.key)).toEqual(
      MAIN[2][2],
    );
  });

  test('main spine is linear and optional song stories are standalone roots', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      groups: string[][];
      edges: { source: string; target: string }[];
    };
    expect(generated.groups).toEqual([
      [MAIN[0][0]], ...MINIGAMES.map(([first]) => [first]),
    ]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      MAIN.slice(1).map(([file], index) => `${MAIN[index][0]}->${file}`),
    );
    expect(generated.edges.some((edge) => /egg|point\d+/.test(edge.source))).toBe(false);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual([
      ...MAIN.map(([, name]) => name), ...MINIGAMES.map(([, name]) => name),
    ]);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
  });

  test('canonical main route reaches End of the Moonlight without optional nodes', () => {
    const expected = MAIN.map(([key]) => key);
    MAIN.forEach(([key], index) => {
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing main route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual(expected);
      expect(route.terminal).toBe(true);
      expect(route.deadEnd).toBe(false);
      expect(route.currentStepIndex).toBe(index);
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
    });
    MINIGAMES.forEach(([key, , files]) => {
      const route = navigation.routeForEntry(key);
      if (!route) throw new Error(`missing optional route ${key}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual([key]);
      expect(route.terminal).toBe(true);
      expect(navigation.storyPartEntries(key).map((entry) => entry.key)).toEqual(files);
      expect(navigation.branchChoicesFor(key)).toBeUndefined();
    });
  });
});
