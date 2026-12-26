import crypto from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';

const HUNT = 'main::EP. 11 The Hunt';
const ALT_POINT = '11-10-4-point9292.txt';
const OFFICIAL_POINT = '11-4-4e-point9292.txt';

/** Six Normal stages with point interludes kept mid-stage in Torrent and House. */
const NORMAL: [string, string[]][] = [
  ['Torrent Breaker', ['11-1-1.txt', '11-1-4-point9245.txt', '11-1-2.txt']],
  ['Electronic Eye', ['11-2-1.txt', '11-2-2.txt']],
  ['Silent Pursuit', ['11-3-1.txt', '11-3-2.txt']],
  ['Prior to Destruction', ['11-4-1.txt', '11-4-2.txt']],
  ['House in the Street', ['11-5-1.txt', '11-5-4-point9015.txt', '11-5-2.txt']],
  ['Underworld', ['11-6-1.txt', '11-6-2.txt']],
];
/** Four Emergency stages with mid-stage point interludes in Strange and Great Escape. */
const EMERGENCY: [string, string[]][] = [
  ['Strange Journey', ['11-1-1e.txt', '11-1-4e-point9102.txt', '11-1-2e.txt']],
  ['Plan of Attack', ['11-2-1e.txt', '11-2-2e.txt']],
  ['Fishing in Troubled Waters', ['11-3-1e.txt', '11-3-2e.txt']],
  ['Great Escape', ['11-4-1e.txt', OFFICIAL_POINT, '11-4-2e.txt']],
];
const TITLES = [...NORMAL, ...EMERGENCY].map(([name]) => name);
const KEYS = [...NORMAL, ...EMERGENCY].map(([, files]) => files[0]);
const CANONICAL_FILES = [...NORMAL, ...EMERGENCY].flatMap(([, files]) => files);
const chapter = navigation.chapters.main.find((item) => item.name === 'EP. 11 The Hunt');
if (!chapter) throw new Error('EP. 11 The Hunt missing from generated catalog');

describe('EP. 11 The Hunt corrected bundles and reading tree', () => {
  test('catalog puts all four point interludes between start and end', () => {
    expect(chapter.stories.map((story) => [story.name, story.files]))
      .toEqual([...NORMAL, ...EMERGENCY]);
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).toEqual(CANONICAL_FILES);
    expect(used).toHaveLength(24);
    expect(new Set(used).size).toBe(24);
    used.forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    // Reject the former upstream start -> end -> point order for each.
    expect(chapter.stories[0].files).toEqual([
      '11-1-1.txt', '11-1-4-point9245.txt', '11-1-2.txt',
    ]);
    expect(chapter.stories[4].files).toEqual([
      '11-5-1.txt', '11-5-4-point9015.txt', '11-5-2.txt',
    ]);
    expect(chapter.stories[6].files).toEqual([
      '11-1-1e.txt', '11-1-4e-point9102.txt', '11-1-2e.txt',
    ]);
    expect(chapter.stories[9].files).toEqual([
      '11-4-1e.txt', OFFICIAL_POINT, '11-4-2e.txt',
    ]);
  });

  test('alternate point copy stays on disk in both mirrors but is never reread', () => {
    const sha = (path: string) => crypto.createHash('sha256')
      .update(fs.readFileSync(path)).digest('hex');
    // CN keeps an exact duplicate copy; EN is a slightly reworded copy of
    // the same six-paragraph gameplay tip, not a separate story scene.
    expect(sha(`public/stories-cn/${ALT_POINT}`))
      .toBe(sha(`public/stories-cn/${OFFICIAL_POINT}`));
    expect(sha(`public/stories/${ALT_POINT}`))
      .not.toBe(sha(`public/stories/${OFFICIAL_POINT}`));
    [ALT_POINT, OFFICIAL_POINT].forEach((file) => {
      expect(fs.existsSync(`public/stories/${file}`), `EN ${file}`).toBe(true);
      expect(fs.existsSync(`public/stories-cn/${file}`), `CN ${file}`).toBe(true);
    });
    const used = chapter.stories.flatMap((story) => story.files as string[]);
    expect(used).not.toContain(ALT_POINT);
    expect(used.filter((file) => file.includes('point9292'))).toEqual([OFFICIAL_POINT]);
    expect(chapter.stories.some((story) => story.name.includes('10-4'))).toBe(false);
    // EN and CN each contain canonical 24 plus the one retained alternate.
    const en = fs.readdirSync('public/stories').filter((file) => /^11-/.test(file)).sort();
    const cn = fs.readdirSync('public/stories-cn').filter((file) => /^11-/.test(file)).sort();
    expect(en).toEqual([...CANONICAL_FILES, ALT_POINT].sort());
    expect(cn).toEqual([...CANONICAL_FILES, ALT_POINT].sort());
    expect(en).toHaveLength(25);
    expect(cn).toHaveLength(25);
  });

  test('map is one explicit unified Normal -> Emergency reading tree', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[HUNT] as {
      source: string;
      sourceGroup?: string;
      groups: string[][];
      edges: { source: string; target: string }[];
      nested?: boolean;
    };
    expect(generated.source).toBe('interpreter');
    expect(generated.sourceGroup).toBe('Chapter 11');
    expect(generated.nested).toBe(true);
    expect(generated.groups).toEqual([['11-1-1.txt']]);
    const normal = NORMAL.map(([, files]) => files[0]);
    const emergency = EMERGENCY.map(([, files]) => files[0]);
    expect(generated.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual([
      ...normal.slice(1).map((key, index) => `${normal[index]}->${key}`),
      ...emergency.slice(1).map((key, index) => `${emergency[index]}->${key}`),
      '11-6-1.txt->11-1-1e.txt',
    ]);
    expect(generated.edges).toHaveLength(9);
    expect(generated.edges.some((edge) => /point/i.test(edge.source) || /point/i.test(edge.target)))
      .toBe(false);
  });

  test('live chart graph and baked cache retain the ten nodes and full ordered route', () => {
    const generated = JSON.parse(fs.readFileSync('src/data/storyline-maps.json', 'utf8'))
      .chapters[HUNT] as { edges: { source: string; target: string }[] };
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    expect(graph.nodes.map((node) => node.label)).toEqual(TITLES);
    expect(graph.edges.map((edge) => `${edge.source}->${edge.target}`)).toEqual(
      generated.edges.map((edge) => `${edge.source}->${edge.target}`),
    );
    const baked = JSON.parse(fs.readFileSync('src/data/story-chart-cache.json', 'utf8'))
      .chapters[HUNT] as {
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

  test('routes expose each corrected bundle in order and Great Escape excludes the alternate', () => {
    const all = [...NORMAL, ...EMERGENCY];
    all.forEach(([, files], index) => {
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
    const greatEscape = navigation.storyPartEntries('11-4-1e.txt').map((entry) => entry.key);
    expect(greatEscape).toEqual(['11-4-1e.txt', OFFICIAL_POINT, '11-4-2e.txt']);
    expect(greatEscape).not.toContain(ALT_POINT);
  });
});
