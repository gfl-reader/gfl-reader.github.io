import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const GASP = 'main::EP. 12 Gasp';
/** Six Normal stages and four Emergency Morning Conference stages. */
const NORMAL: [string, string[]][] = [
  ['Rein Buckle', ['12-1-1.txt', '12-1-2.txt']],
  ['Chasing Phantoms', ['12-2-1.txt', '12-2-2.txt']],
  ['The Philosophy of Killing', ['12-3-1.txt', '12-3-2.txt']],
  ['Smoke Signal', ['12-4-1.txt', '12-4-2.txt']],
  ['Ephemeral Memories', ['12-5-1.txt', '12-5-2.txt']],
  ['Goodbye, Daybreak', ['12-6-1.txt', '12-6-2.txt']],
];
const EMERGENCY: [string, string[]][] = [
  ['Morning Conference I', ['12-1-1e.txt', '12-1-2e.txt']],
  ['Morning Conference II', ['12-2-1e.txt', '12-2-2e.txt']],
  ['Morning Conference III', ['12-3-1e.txt', '12-3-2e.txt']],
  ['Morning Conference IV', ['12-4-1e.txt', '12-4-2e.txt']],
];
/** Raw-only in-node gameplay tips restored in both mirrors but outside the catalog. */
const CN_ONLY_POINTS = [
  '12-1-1e-point90271.txt', '12-1-1e-point90278.txt',
  '12-1-4-point90005.txt', '12-1-4-point90009.txt',
  '12-2-4-point90087.txt',
];
const ALL = [...NORMAL, ...EMERGENCY];
const TITLES = ALL.map(([name]) => name);
const KEYS = ALL.map(([, files]) => files[0]);
const CORE_FILES = ALL.flatMap(([, files]) => files);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 12 Gasp');
if (!chapter) throw new Error('EP. 12 Gasp missing from generated catalog');

describe('EP. 12 Gasp Normal and Emergency reading tree', () => {
  test('catalog keeps the six Normal and four Emergency bundles available in EN', () => {
    expect(chapter.stories.map((story) => [story.name, story.files])).toEqual(ALL);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(CORE_FILES);
    expect(used).toHaveLength(20);
    expect(new Set(used).size).toBe(20);
    used.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    expect(TITLES).toHaveLength(10);
  });

  test('five raw-only point tips stay in both restored mirrors but absent from the EN-backed catalog', () => {
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    CN_ONLY_POINTS.forEach((file) => {
      expect(file).toMatch(/point\d+\.txt$/);
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN should keep ${file}`).toBe(true);
      expect(used).not.toContain(file);
      expect(chapter.stories.some((story) => (story.files as string[]).includes(file))).toBe(false);
    });
    const en = fs.readdirSync('public/stories').filter((file) => /^12-/.test(file)).sort();
    expect(en).toEqual([...CORE_FILES, ...CN_ONLY_POINTS].sort());
    expect(en).toHaveLength(25);
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^12-/.test(file)).sort();
    expect(cn).toEqual([...CORE_FILES, ...CN_ONLY_POINTS].sort());
    expect(cn).toHaveLength(25);
    // They are in-node parts, never additional named nodes: still ten titles.
    expect(chapter.stories).toHaveLength(10);
    expect(chapter.stories.flatMap((story) => story.files as string[]).some((file) => /point/.test(file)))
      .toBe(false);
  });

  test('parent explicitly follows each mode and has only one rollover connector', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[GASP] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 12');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['12-1-1.txt']]);
    const normal = NORMAL.map(([, files]) => files[0]);
    const emergency = EMERGENCY.map(([, files]) => files[0]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...normal.slice(1).map((key, index) => `${normal[index]}->${key}`),
      ...emergency.slice(1).map((key, index) => `${emergency[index]}->${key}`),
      '12-6-1.txt->12-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    const normalTrack = new Set(normal);
    const emergencyTrack = new Set(emergency);
    expect(generated.edges.filter((edge) => (
      !(normalTrack.has(edge.source) && normalTrack.has(edge.target))
      && !(emergencyTrack.has(edge.source) && emergencyTrack.has(edge.target))
    ))).toEqual([{ source: '12-6-1.txt', target: '12-1-1e.txt' }]);
    expect(generated.edges.some((edge) => /point/i.test(edge.source) || /point/i.test(edge.target)))
      .toBe(false);
  });

  test('live chart graph and baked cache carry the complete ordered ten-node route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[GASP] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[GASP] as {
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
