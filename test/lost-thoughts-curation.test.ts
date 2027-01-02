import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::Lost in Thoughts';
const ROOT = '-61-1-1.txt';
const MIDDLE = '-61-2-1.txt';
const ENDINGS = [
  ['-61-3-1.txt', 'Endgame Puzzle', 12],
  ['-61-3-2.txt', 'Cognitive Dimension', 18],
  ['-61-3-3.txt', 'Perfect Promotion', 21],
] as const;
const chapter = navigation.chapters.event.find((item) => item.name === 'Lost in Thoughts');
if (!chapter) throw new Error('Lost in Thoughts missing from generated catalog');

describe('Lost in Thoughts ending-branch curation', () => {
  test('five official narrative chapters remain, with no tutorial extras invented as nodes', () => {
    expect(chapter.stories.map((story) => [story.files[0], story.name])).toEqual([
      [ROOT, 'Do Not Feed'],
      [MIDDLE, 'Double Insurance'],
      ...ENDINGS.map(([file, name]) => [file, name]),
    ]);
    [...chapter.stories].forEach((story) => {
      expect(story.files).toHaveLength(1);
      expect(fs.existsSync(`public/stories/${story.files[0]}`)).toBe(true);
    });
    // Raw -61-ext-* are one-line Blending tutorial/pickup notices restored in
    // the EN/CN mirrors; they are not narrative nodes in the catalog.
    expect(fs.readdirSync('public/stories').filter((file) => /^-61-ext/.test(file))).toHaveLength(13);
    expect(chapter.stories.flatMap((story) => story.files).some((file) => (
      String(file).includes('-ext-')
    ))).toBe(false);
  });

  test('the three endings branch from Double Insurance instead of following each other', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      groups: string[][];
      edges: { source: string; target: string }[];
    };
    const expected = [
      `${ROOT}->${MIDDLE}`,
      ...ENDINGS.map(([file]) => `${MIDDLE}->${file}`),
    ];
    const actual = generated.edges.map((edge) => `${edge.source}->${edge.target}`);
    expect(actual).toEqual(expected);
    expect(generated.groups).toEqual([[ROOT]]);
    ENDINGS.forEach(([file]) => {
      expect(actual.includes(`${file}->`), `${file} must have no outgoing ending edge`).toBe(false);
      expect(actual.some((edge) => edge.includes(`->${file}`) && edge !== `${MIDDLE}->${file}`))
        .toBe(false);
    });
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(expected);
    expect(graph.nodes.map((node) => node.label)).toEqual([
      'Do Not Feed', 'Double Insurance',
      ...ENDINGS.map(([, name]) => name),
    ]);
  });

  test('only the root and middle are shared; every ending is its own terminal route', () => {
    const choices = navigation.branchChoicesFor(MIDDLE);
    if (!choices) throw new Error('missing Lost in Thoughts ending choices');
    expect(choices.options.map((option) => option.key)).toEqual(
      ENDINGS.map(([file]) => file),
    );
    expect(choices.options.map((option) => option.title)).toEqual(
      ENDINGS.map(([, name]) => name),
    );
    choices.options.forEach((option) => {
      expect(option.length).toBe(1);
      expect(option.reconverges).toBe(false);
    });
    ENDINGS.forEach(([file]) => {
      const route = navigation.routeForEntry(file);
      if (!route) throw new Error(`missing ending route ${file}`);
      expect(route.steps.map((step) => step.nodeKey)).toEqual([ROOT, MIDDLE, file]);
      expect(route.terminal).toBe(true);
      expect(navigation.branchChoicesFor(file)).toBeUndefined();
    });
    expect(navigation.branchChoicesFor(ROOT)).toBeUndefined();
    expect(navigation.storyPartEntries(MIDDLE).map((entry) => entry.key)).toEqual([MIDDLE]);
  });
});
