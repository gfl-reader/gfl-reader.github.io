import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

interface NightSpec {
  id: string;
  number: number;
  titles: string[];
  files: string[][];
}
const simple = (number: number, titles: string[]): NightSpec => ({
  id: `main::EP. ${number} Night Stage`,
  number,
  titles,
  files: titles.map((_, index) => [
    `${number}-${index + 1}-1n.txt`, `${number}-${index + 1}-2n.txt`,
  ]),
});
const SPECS: NightSpec[] = [
  simple(2, ['Professional Help I', 'Professional Help II', 'Professional Help III', 'Professional Help IV']),
  simple(3, ['Anonymous Rescue I', 'Anonymous Rescue II', 'Anonymous Rescue III', 'Anonymous Rescue IV']),
  simple(4, ['One-Week Teammates I', 'One-Week Teammates II', 'One-Week Teammates III', 'One-Week Teammates IV']),
  simple(5, ['Peculiar Vendor I', 'Peculiar Vendor II', 'Peculiar Vendor III', 'Peculiar Vendor IV']),
  simple(6, ['People in the Flask I', 'People in the Flask II', 'People in the Flask III', 'People in the Flask IV']),
  simple(7, ['One-Sided Memory I', 'One-Sided Memory II', 'One-Sided Memory III', 'One-Sided Memory IV']),
  {
    id: 'main::EP. 8 Night Stage',
    number: 8,
    titles: ['Eagle and Jackdaw I', 'Eagle and Jackdaw II', 'Eagle and Jackdaw III', 'Eagle and Jackdaw IV'],
    files: [
      ['8-1-1n.txt', '8-1-2n.txt'],
      ['8-2-1n.txt', '8-2-4n-point7123.txt', '8-2-2n.txt'],
      ['8-3-1n.txt', '8-3-2n.txt'],
      ['8-4-1n.txt', '8-4-2n.txt'],
    ],
  },
  simple(9, [
    'The Way Back is Paved with Light I', 'The Way Back is Paved with Light II',
    'The Way Back is Paved with Light III', 'The Way Back is Paved with Light IV',
  ]),
  {
    id: 'main::EP. 10 Night Stage',
    number: 10,
    titles: ['The Battlefield without Her I', 'The Battlefield without Her II', 'The Battlefield without Her III', 'The Battlefield without Her IV'],
    files: [
      ['10-1-1n.txt', '10-1-2n.txt'],
      ['10-2-1n.txt', '10-2-4n-point80527.txt', '10-2-2n.txt'],
      ['10-3-1n.txt', '10-3-2n.txt'],
      ['10-4-1n.txt', '10-4-4n-point80626.txt', '10-4-2n.txt'],
    ],
  },
];
const keysOf = (spec: NightSpec) => spec.files.map((files) => files[0]);
const texts = (spec: NightSpec) => spec.id.replace(/^.*Night Stage$/, '') + spec.titles.join(' | ');

describe('EP. 2-10 Night Stage explicit linear curation', () => {
  test('each separate chapter keeps its existing official titles and ordered EN/CN bundles', () => {
    SPECS.forEach((spec) => {
      const chapter = navigation.chapters.main.find((item) => item.name === spec.id.replace('main::', ''));
      if (!chapter) throw new Error(`missing ${spec.id}: ${texts(spec)}`);
      expect(chapter.stories.map((story) => [story.name, story.files]), spec.id)
        .toEqual(spec.titles.map((title, index) => [title, spec.files[index]]));
      expect(chapter.stories, spec.id).toHaveLength(4);
      const used = chapter.stories.flatMap((story) => story.files as string[]);
      expect(used, spec.id).toEqual(spec.files.flat());
      expect(new Set(used).size, spec.id).toBe(used.length);
      used.forEach((file) => {
        expect(fs.existsSync(`public/stories/${file}`), `${spec.id} EN ${file}`).toBe(true);
        expect(fs.existsSync(`public/stories-cn/${file}`), `${spec.id} CN ${file}`).toBe(true);
      });
      // All four nodes are primary Midnight scripts; any extra is a point
      // owned inside its host, never a fifth node.
      let extras: string[] = [];
      if (spec.number === 8) extras = ['8-2-4n-point7123.txt'];
      else if (spec.number === 10) {
        extras = ['10-2-4n-point80527.txt', '10-4-4n-point80626.txt'];
      }
      expect(used.filter((file) => !/n\.txt$/.test(file))).toEqual(extras);
    });
    // EP9's raw-only point stays outside the EN-backed catalog in both mirrors.
    expect(fs.existsSync('public/stories/9-2-4n-point12571.txt')).toBe(true);
    expect(fs.existsSync('public/stories-cn/9-2-4n-point12571.txt')).toBe(true);
    const ep9 = SPECS.find((spec) => spec.number === 9)!;
    expect(ep9.files.flat()).not.toContain('9-2-4n-point12571.txt');
  });

  test('maps, live graphs, and baked caches all carry one explicit four-node Midnight chain', () => {
    SPECS.forEach((spec) => {
      const chapter = navigation.chapters.main.find((item) => item.name === spec.id.replace('main::', ''))!;
      const keys = keysOf(spec);
      const expectedEdges = keys.slice(1).map((key, index) => `${keys[index]}->${key}`);
      const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
        .chapters[spec.id] as {
        source: string;
        sourceGroup?: string;
        groups: string[][];
        edges: { source: string; target: string }[];
        nested?: boolean;
      };
      expect(generated.source, spec.id).toBe('interpreter');
      expect(generated.sourceGroup, spec.id).toBe(`Chapter ${spec.number}`);
      expect(generated.nested, spec.id).toBe(true);
      expect(generated.groups, spec.id).toEqual([[keys[0]]]);
      expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`), spec.id)
        .toEqual(expectedEdges);
      expect(generated.edges, spec.id).toHaveLength(3);
      const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
      expect(graph.nodes.map((node) => node.label), spec.id).toEqual(spec.titles);
      expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`), spec.id).toEqual(expectedEdges);
      const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
        .chapters[spec.id] as {
        nodes: { label: string; column: number; row: number }[];
        paths: unknown[];
      };
      const byColumn = [...baked.nodes].sort((a, b) => a.column - b.column);
      expect(byColumn.map((node) => node.label), spec.id).toEqual(spec.titles);
      expect(byColumn.map((node) => node.column), spec.id).toEqual([0, 1, 2, 3]);
      expect(new Set(byColumn.map((node) => node.row)).size, spec.id).toBe(1);
      expect(baked.paths, spec.id).toHaveLength(3);
    });
  });

  test('routes and part lists expose each ordered bundle, including corrected EP8 Night II', () => {
    SPECS.forEach((spec) => {
      const keys = keysOf(spec);
      spec.titles.forEach((_, index) => {
        const key = keys[index];
        const route = navigation.routeForEntry(key);
        if (!route) throw new Error(`missing route ${key}`);
        expect(route.steps.map((step) => step.nodeKey), key).toEqual(keys);
        expect(route.currentStepIndex, key).toBe(index);
        expect(route.terminal, key).toBe(true);
        expect(route.deadEnd, key).toBe(false);
        expect(navigation.branchChoicesFor(key), key).toBeUndefined();
        expect(navigation.storyPartEntries(key).map((entry) => entry.key), key)
          .toEqual(spec.files[index]);
      });
    });
    expect(navigation.storyPartEntries('8-2-1n.txt').map((entry) => entry.key)).toEqual([
      '8-2-1n.txt', '8-2-4n-point7123.txt', '8-2-2n.txt',
    ]);
    expect(navigation.storyPartEntries('10-2-1n.txt').map((entry) => entry.key)).toEqual([
      '10-2-1n.txt', '10-2-4n-point80527.txt', '10-2-2n.txt',
    ]);
    expect(navigation.storyPartEntries('10-4-1n.txt').map((entry) => entry.key)).toEqual([
      '10-4-1n.txt', '10-4-4n-point80626.txt', '10-4-2n.txt',
    ]);
  });
});
