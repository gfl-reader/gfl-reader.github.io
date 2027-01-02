import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const OBLIVIONE = 'main::EP. 13 The Oblivione';
/** Six Normal stages, each with its ordered First/End core pair. */
const NORMAL: [string, string[]][] = [
  ['Stay in Position', ['13-1-1first.txt', '13-1-2end.txt']],
  ['Confidential Document', ['13-2-1first.txt', '13-2-2end.txt']],
  ['Familiar Figure', ['13-3-1first.txt', '13-3-2end.txt']],
  ['Old Friend', ['13-4-1first.txt', '13-4-2end.txt']],
  ['Closing In', ['13-5-1first.txt', '13-5-2end.txt']],
  ['Coda', ['13-6-1first.txt', '13-6-2end.txt']],
];
/** Four Emergency Immemorial core pairs. */
const EMERGENCY: [string, string[]][] = [
  ['Immemorial I', ['13-1-1e.txt', '13-1-2e.txt']],
  ['Immemorial II', ['13-2-1e.txt', '13-2-2e.txt']],
  ['Immemorial III', ['13-3-1e.txt', '13-3-2e.txt']],
  ['Immemorial IV', ['13-4-1e.txt', '13-4-2e.txt']],
];
/** Six raw-only gameplay tips restored in both mirrors, assigned to existing titles by Elmo. */
const CN_ONLY_EXTS = [
  '13-ext13-1-point91126.txt', // Stay in Position
  '13-ext13-1e-point91358.txt', // Immemorial I
  '13-ext13-3-point91264.txt', // Old Friend
  '13-ext13-3e-point91432.txt', // Confidential Document
  '13-ext13-5-point91320.txt', // Closing In
  '13-ext13-6-point91347.txt', // Coda
];
const ALL = [...NORMAL, ...EMERGENCY];
const TITLES = ALL.map(([name]) => name);
const KEYS = ALL.map(([, files]) => files[0]);
const CORE_FILES = ALL.flatMap(([, files]) => files);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 13 The Oblivione');
if (!chapter) throw new Error('EP. 13 The Oblivione missing from generated catalog');

describe('EP. 13 The Oblivione Normal and Emergency reading tree', () => {
  test('catalog keeps the six Normal and four Emergency core bundles available in EN', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(ALL);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(CORE_FILES);
    expect(used).toHaveLength(20);
    expect(new Set(used).size).toBe(20);
    used.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    NORMAL.forEach(([, files], index) => {
      expect(files).toEqual([`13-${index + 1}-1first.txt`, `13-${index + 1}-2end.txt`]);
    });
    EMERGENCY.forEach(([, files], index) => {
      expect(files).toEqual([`13-${index + 1}-1e.txt`, `13-${index + 1}-2e.txt`]);
    });
  });

  test('six raw ext tips stay in both restored mirrors and outside the EN-backed catalog', () => {
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    CN_ONLY_EXTS.forEach((file) => {
      expect(file).toMatch(/^13-ext13-.*point\d+\.txt$/);
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN should keep ${file}`).toBe(true);
      expect(used).not.toContain(file);
      expect(chapter.stories.some((story) => (story.files as string[]).includes(file))).toBe(false);
    });
    const en = fs.readdirSync('public/stories').filter((file) => /^13-/.test(file)).sort();
    expect(en).toEqual([...CORE_FILES, ...CN_ONLY_EXTS].sort());
    expect(en).toHaveLength(26);
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^13-/.test(file)).sort();
    expect(cn).toEqual([...CORE_FILES, ...CN_ONLY_EXTS].sort());
    expect(cn).toHaveLength(26);
    expect(cn.filter((file) => !CORE_FILES.includes(file))).toEqual([...CN_ONLY_EXTS].sort());
    // Still ten official story nodes; ext gameplay tips do not become nodes.
    expect(chapter.stories).toHaveLength(10);
    expect(used.some((file) => /ext13|point/.test(file))).toBe(false);
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[OBLIVIONE] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 13');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['13-1-1first.txt']]);
    const normal = NORMAL.map(([, files]) => files[0]);
    const emergency = EMERGENCY.map(([, files]) => files[0]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...normal.slice(1).map((key, index) => `${normal[index]}->${key}`),
      ...emergency.slice(1).map((key, index) => `${emergency[index]}->${key}`),
      '13-6-1first.txt->13-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(normal);
    const emergencyTrack = new Set(emergency);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '13-6-1first.txt', target: '13-1-1e.txt' }]);
    expect(generated.edges.some((edge) => /ext13|point/i.test(edge.source) || /ext13|point/i.test(edge.target)))
      .toBe(false);
  });

  test('live chart graph and baked cache carry the complete ordered ten-node route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[OBLIVIONE] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[OBLIVIONE] as {
      nodes: { label: string; column: number; row: number }[];
      paths: unknown[];
    };
    const byColumn = [...baked.nodes].sort((a, b) => a.column - b.column);
    expect(byColumn.map((node) => node.label)).toEqual(TITLES);
    expect(byColumn.map((node) => node.column)).toEqual(
      Array.from({ length: 10 }, (_, index) => index),
    );
    expect(new Set(byColumn.map((node) => node.row)).size).toBe(1);
    expect(baked.paths).toHaveLength(9);
  });

  test('all ten parent routes are canonical and expose the available ordered parts', () => {
    ALL.forEach(([, files], index) => {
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
