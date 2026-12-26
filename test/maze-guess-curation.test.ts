import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const MAP_KEY = 'event::Maze Guess';
const TIPS = ['-59-t1.txt', '-59-t2.txt', '-59-t3.txt', '-59-t4.txt', '-59-t5.txt'];
const STAGES: { name: string; files: string[] }[] = [
  {
    name: 'Initial Inference',
    files: [
      '-59-a-1-start.txt', '-59-a-1-point1.txt', '-59-a-1-point2.txt',
      '-59-a-1-point3.txt', '-59-a-1-end.txt',
    ],
  },
  {
    name: 'Analytic Inference',
    files: [
      '-59-a-2-start.txt', '-59-a-2-point1.txt', '-59-a-2-point2.txt',
      '-59-a-2-end.txt',
    ],
  },
  {
    name: 'Transcendental Inference',
    files: [
      '-59-a-3-start.txt', '-59-a-3-point1.txt', '-59-a-3-point2.txt',
      '-59-a-3-end.txt',
    ],
  },
  {
    name: 'Interpolation Analysis',
    files: [
      '-59-b-1-start.txt', '-59-b-1-point1.txt', '-59-b-1-point2.txt',
      '-59-b-1-point3.txt', '-59-b-1-end.txt',
    ],
  },
  {
    name: 'Error Analysis',
    files: [
      '-59-b-2-start.txt', '-59-b-2-point1.txt', '-59-b-2-point2.txt',
      '-59-b-2-end.txt',
    ],
  },
  {
    name: 'Asymptotic Analysis',
    files: [
      '-59-b-3-start.txt', '-59-b-3-point1.txt', '-59-b-3-point2.txt',
      '-59-b-3-point3.txt', '-59-b-3-end.txt',
    ],
  },
  {
    name: 'Harmonic Simulation',
    files: [
      '-59-c-1-start.txt', '-59-c-1-point1.txt', '-59-c-1-point2.txt',
      '-59-c-1-end.txt',
    ],
  },
  {
    name: 'Real Analysis Simulation',
    files: [
      '-59-c-2-start.txt', '-59-c-2-point1.txt', '-59-c-2-end.txt',
    ],
  },
  {
    name: 'Complex Manifold Simulation',
    files: [
      '-59-c-3-start.txt', '-59-c-3-point1.txt', '-59-c-3-point2.txt',
      '-59-c-3-end.txt',
    ],
  },
  {
    name: 'Bayesian Decision Theory',
    files: [
      '-59-m-start.txt', '-59-m-point1.txt', '-59-m-point2.txt',
      '-59-m-point3.txt', '-59-m-end.txt',
    ],
  },
];
const EDGES = [
  ['-59-a-1-start.txt', '-59-a-2-start.txt'],
  ['-59-a-1-start.txt', '-59-b-1-start.txt'],
  ['-59-a-1-start.txt', '-59-c-1-start.txt'],
  ['-59-a-2-start.txt', '-59-a-3-start.txt'],
  ['-59-a-3-start.txt', '-59-m-start.txt'],
  ['-59-b-1-start.txt', '-59-b-2-start.txt'],
  ['-59-b-2-start.txt', '-59-b-3-start.txt'],
  ['-59-b-3-start.txt', '-59-m-start.txt'],
  ['-59-c-1-start.txt', '-59-c-2-start.txt'],
  ['-59-c-2-start.txt', '-59-c-3-start.txt'],
  ['-59-c-3-start.txt', '-59-m-start.txt'],
];
const chapter = navigation.chapters.event.find((item) => item.name === 'Maze Guess');
if (!chapter) throw new Error('Maze Guess missing from generated catalog');

describe('Maze Guess official-stage curation', () => {
  test('ten official missions replace the arbitrary 23-node fallback', () => {
    expect(chapter.stories.map((story) => story.name)).toEqual(STAGES.map((stage) => stage.name));
    expect(chapter.stories.map((story) => story.files)).toEqual(
      STAGES.map((stage) => stage.files),
    );
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toHaveLength(43);
    expect(new Set(used).size).toBe(43);
    // Every real narrative script is owned by exactly one official mission;
    // Divergence/Convergence have no scripts and are not fabricated as nodes.
    const local = fs.readdirSync('public/stories').filter((file) => (
      /^-59-[abc]-[123]-(?:start|point\d+|end)\.txt$|^-59-m-(?:start|point\d+|end)\.txt$/
        .test(file)
    ));
    expect([...used].sort()).toEqual(local.sort());
    expect(chapter.stories.some((story) => story.files.some((file) => (
      TIPS.includes(String(file))
    )))).toBe(false);
    // The five pure gameplay tutorial cards stay on disk (zero deletions), but
    // are not stage-selector nodes or bundled into Bayesian Decision Theory.
    TIPS.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`)).toBe(true);
      expect(used).not.toContain(file);
    });
  });

  test('map authors three parallel lanes and their convergence', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[MAP_KEY] as {
      groups: string[][];
      edges: { source: string; target: string }[];
    };
    const pairs = (edges: { source: string; target: string }[]) => edges
      .map((edge) => `${edge.source}->${edge.target}`).sort();
    expect(generated.groups).toEqual([['-59-a-1-start.txt']]);
    expect(pairs(generated.edges)).toEqual(pairs(EDGES.map(([source, target]) => ({
      source, target,
    }))));
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(STAGES.map((stage) => stage.name));
    expect(pairs(graph.edges)).toEqual(pairs(EDGES.map(([source, target]) => ({
      source, target,
    }))));
  });

  test('Inference unlocks all three lanes and every lane converges on Bayesian Decision', () => {
    const root = '-59-a-1-start.txt';
    const choices = navigation.branchChoicesFor(root);
    if (!choices) throw new Error('missing Maze Guess branch choices');
    expect(choices.options.map((option) => option.key)).toEqual([
      '-59-a-2-start.txt', '-59-b-1-start.txt', '-59-c-1-start.txt',
    ]);
    expect(choices.options.map((option) => option.title)).toEqual([
      'Analytic Inference', 'Interpolation Analysis', 'Harmonic Simulation',
    ]);
    const lanes: [string, string[]][] = [
      ['-59-a-2-start.txt', [
        root, '-59-a-2-start.txt', '-59-a-3-start.txt', '-59-m-start.txt',
      ]],
      ['-59-b-1-start.txt', [
        root, '-59-b-1-start.txt', '-59-b-2-start.txt', '-59-b-3-start.txt',
        '-59-m-start.txt',
      ]],
      ['-59-c-1-start.txt', [
        root, '-59-c-1-start.txt', '-59-c-2-start.txt', '-59-c-3-start.txt',
        '-59-m-start.txt',
      ]],
    ];
    lanes.forEach(([, expectedRoute]) => {
      expectedRoute.slice(1, -1).forEach((key) => {
        const route = navigation.routeForEntry(key);
        if (!route) throw new Error(`missing route ${key}`);
        expect(route.steps.map((step) => step.nodeKey)).toEqual(expectedRoute);
      });
    });
    const finale = navigation.routeForEntry('-59-m-start.txt');
    if (!finale) throw new Error('missing Bayesian Decision route');
    expect(finale.steps[0]?.nodeKey).toBe(root);
    expect(finale.steps[finale.steps.length - 1]?.nodeKey).toBe('-59-m-start.txt');
    expect(finale.terminal).toBe(true);
    // The route editor per node retains all its mid-scene and ending parts in
    // the interpreter's narrative order rather than playing start then end.
    expect(navigation.storyPartEntries(root).map((entry) => entry.key)).toEqual(
      STAGES[0].files,
    );
    expect(navigation.storyPartEntries('-59-m-start.txt').map((entry) => entry.key)).toEqual(
      STAGES[9].files,
    );
    expect(navigation.branchChoicesFor('-59-a-3-start.txt')).toBeUndefined();
    expect(navigation.branchChoicesFor('-59-m-start.txt')).toBeUndefined();
  });
});
