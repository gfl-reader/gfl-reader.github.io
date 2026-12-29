import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import type { GfChaptersInfo } from '../src/types/assets';
import {
  CHAPTER_EDGES, CHAPTER_GROUPS, chapterGraphId, hasStorylineBranches, MAPPED_CHAPTERS,
} from '../src/components/simulator/edges';
import { navigation } from '../src/story/navigation';
import { chapters as normalizedChapters } from '../src/story/chapterData';
import rawGeneratedMaps from '../src/data/storyline-maps.json';
import { PLAYLIST_TREES } from './storyline-playlist-curation';

interface GeneratedMap {
  type: string;
  name: string;
  source: 'interpreter' | 'catalog';
  sourceGroup?: string;
  groups: string[][];
  edges: { source: string; target: string }[];
  nested?: boolean;
  virtualNodes?: { key: string; label: string }[];
}

const generatedMaps = rawGeneratedMaps as unknown as { chapters: Record<string, GeneratedMap> };

const rawChapters = JSON.parse(
  fs.readFileSync('src/assets/chapters.json', 'utf8'),
) as GfChaptersInfo;
const types = Object.keys(rawChapters) as (keyof GfChaptersInfo)[];

const HAND_AUTHORED = [
  'main::Prologue',
  'main::EP. 0 Seed',
  'main::EP. 10.75 Continuum Turbulence',
  'main::EP. 11.75 Shattered Connexion',
  'main::EP. 12.5 Polarized Light',
];

function firstKey(story: { files: (string | string[])[] }): string {
  return typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
}

function allStoryNames(): { type: string; chapter: string; name: string; file: string }[] {
  return types.flatMap((type) => rawChapters[type].flatMap((chapter) => (
    chapter.stories.map((story) => ({
      type, chapter: chapter.name, name: story.name, file: firstKey(story),
    }))
  )));
}

describe('generated Storyline Connections maps', () => {
  test('every chapter in the library has a map entry and groups', () => {
    const all = types.flatMap((type) => rawChapters[type].map((chapter) => (
      chapterGraphId(type, chapter.name)
    )));
    assert.equal(all.length, 297);
    all.forEach((id) => {
      assert.ok(Object.prototype.hasOwnProperty.call(CHAPTER_EDGES, id), `${id} has no edges entry`);
      assert.ok(Object.prototype.hasOwnProperty.call(CHAPTER_GROUPS, id), `${id} has no groups entry`);
      assert.ok(MAPPED_CHAPTERS.includes(id), `${id} is not exposed as mapped`);
    });
    assert.equal(Object.keys(CHAPTER_EDGES).length, all.length);
    assert.equal(Object.keys(CHAPTER_GROUPS).length, all.length);
    assert.equal(MAPPED_CHAPTERS.length, all.length);
  });

  test('hand-authored maps stay in place and generated data covers the rest', () => {
    assert.deepEqual(
      Object.keys(generatedMaps.chapters).sort(), (
        types.flatMap((type) => rawChapters[type].map((chapter) => (
          chapterGraphId(type, chapter.name)
        ))).filter((id) => !HAND_AUTHORED.includes(id)).sort()
      ),
    );
    assert.equal(Object.keys(generatedMaps.chapters).length, 292);
    HAND_AUTHORED.forEach((id) => {
      assert.equal(Object.prototype.hasOwnProperty.call(generatedMaps.chapters, id), false);
      assert.ok((CHAPTER_EDGES[id] ?? []).length > 0, `${id} hand-authored edges missing`);
    });
  });

  test('generated nodes form complete, valid flows with no orphan grid', () => {
    let generatedEdges = 0;
    let multiNodeChapters = 0;
    let singleNodeChapters = 0;
    Object.entries(generatedMaps.chapters).forEach(([id, map]) => {
      const [type, ...nameParts] = id.split('::');
      const name = nameParts.join('::');
      const chapter = (rawChapters[type as keyof GfChaptersInfo] ?? [])
        .find((item) => item.name === name);
      if (!chapter) throw new Error(`generated chapter ${id} is missing from catalog`);
      const nodes = [
        ...chapter.stories.map(firstKey),
        ...(map.virtualNodes ?? []).map((node) => node.key),
      ];
      const nodeSet = new Set(nodes);
      const outgoing = new Map(nodes.map((node) => [node, 0]));
      const incoming = new Map(nodes.map((node) => [node, 0]));
      const successors = new Map<string, string[]>();
      const seenEdges = new Set<string>();
      map.edges.forEach((edge) => {
        generatedEdges += 1;
        assert.ok(nodeSet.has(edge.source), `${id}: unknown source ${edge.source}`);
        assert.ok(nodeSet.has(edge.target), `${id}: unknown target ${edge.target}`);
        assert.notEqual(edge.source, edge.target, `${id}: self-loop ${edge.source}`);
        const edgeId = `${edge.source}->${edge.target}`;
        assert.equal(seenEdges.has(edgeId), false, `${id}: duplicate edge ${edgeId}`);
        seenEdges.add(edgeId);
        outgoing.set(edge.source, (outgoing.get(edge.source) ?? 0) + 1);
        incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
        successors.set(edge.source, [...(successors.get(edge.source) ?? []), edge.target]);
      });
      if (nodes.length > 1) {
        multiNodeChapters += 1;
        assert.ok(map.edges.length > 0, `${id} has multiple stories but no edges`);
        // Authored flows keep their edges. A nested chapter gets one new
        // end-to-next-tree edge per authored tree (never inside a split).
        if (map.nested) {
          assert.equal(map.groups.length, 1, `${id}: nested trees share one conversation`);
          // Authored graphs can already contain reconverging edges or
          // wrap-around arcs. Nesting keeps those and adds exactly one
          // sequential link whenever the previous authored tree is a path.
          assert.ok(map.edges.length >= nodes.length - 1, `${id}: connected nested tree`);
        } else {
          assert.equal(map.edges.length, nodes.length - map.groups.length, `${id}: independent mode lanes`);
        }
        nodes.forEach((node) => {
          assert.ok(
            (incoming.get(node) ?? 0) + (outgoing.get(node) ?? 0) > 0
              || map.groups.some((group) => group[0] === node),
            `${id}: orphan node ${node}`,
          );
          // Nested trees gain only virtual last-to-next-tree edges, so their
          // first node can carry an extra incoming link; no gameplay choice
          // is invented and no authored node gains another exit.
          assert.ok((incoming.get(node) ?? 0) <= 1 || map.nested);
          if (!Object.prototype.hasOwnProperty.call(PLAYLIST_TREES, id)) {
            assert.ok((outgoing.get(node) ?? 0) <= 1, `${id}: split at ${node}`);
          }
        });
      } else {
        singleNodeChapters += 1;
        assert.equal(nodes.length, 1);
        assert.equal(map.edges.length, 0);
      }
      // Every group root must reach its complete assigned flow.
      const visited = new Set<string>();
      const walk = (node: string) => {
        if (visited.has(node)) return;
        visited.add(node);
        (successors.get(node) ?? []).forEach(walk);
      };
      map.groups.forEach((group) => {
        assert.ok(group.length > 0, `${id}: empty group`);
        group.forEach((root) => {
          assert.ok(nodeSet.has(root), `${id}: group root ${root} is not a node`);
          walk(root);
        });
      });
      assert.equal(visited.size, nodes.length, `${id}: unreachable nodes`);
      assert.ok(map.groups.length >= 1);
      assert.ok(['interpreter', 'catalog'].includes(map.source));
    });
    assert.equal(multiNodeChapters, 203);
    assert.equal(singleNodeChapters, 89);
    assert.ok(generatedEdges > 3087, 'nested tree continuations are explicit graph edges');
  });

  test('interpreter perspective trees are nested into one virtual chapter tree', () => {
    const dual = generatedMaps.chapters['main::EP. 13.25 Dual Randomness'];
    // C side, A side and the shared epilogue; gameplay-only Ranking map removed.
    assert.equal(dual.groups.length, 1, 'C/A perspectives and epilogue share one nested tree');
    assert.equal(dual.nested, true);
    const mirror = generatedMaps.chapters['main::EP. 13.5 Mirror Stage'];
    assert.equal(mirror.groups.length, 1, 'A/B tracks, news and epilogue subtrees share one graph');
    assert.equal(mirror.nested, true);
    assert.equal(
      mirror.edges.length,
      (rawChapters.main.find((c) => c.name === 'EP. 13.5 Mirror Stage')?.stories.length ?? 0)
        - 4 + 3,
    );
  });

  test('navigation resolves maps for main, event, collab, MOD and skin chapters', () => {
    const sampleNames = [
      'main::Prologue',
      'main::EP. 13.5 Mirror Stage',
      'main::EP. 14 Slow Shock',
      'main::EP. 15.9 Quantum Fluctuation',
      'event::Freaky Pandemic',
      'event::Love Bakery',
      'colab::Valhalla',
      'colab::Lorenz Butterfly',
      'bonding::Becoming a Star',
      'upgrading::Colt Revolver',
      'skin::Colt Revolver',
      'anniversary::Dolls',
      'help::Humans',
    ];
    sampleNames.forEach((id) => {
      const [type, name] = id.split('::');
      const chapter = navigation.chapters[type as keyof GfChaptersInfo]
        .find((c) => c.name === name);
      if (!chapter) throw new Error(`missing sample chapter ${id}`);
      assert.equal(navigation.epForChapter(chapter), id);
    });
    navigation.chapterOrder.forEach((chapter) => {
      assert.ok(navigation.epForChapter(chapter), `navigation has no map for ${chapter.name}`);
    });
  });

  test('branch menus are offered only where a real storyline split exists', () => {
    const dual = rawChapters.main.find((chapter) => chapter.name === 'EP. 13.25 Dual Randomness');
    const ct = normalizedChapters.main.find((chapter) => chapter.name === 'EP. 11.5 Isomer');
    const prologue = rawChapters.main.find((chapter) => chapter.name === 'Prologue');
    const ep1 = rawChapters.main.find((chapter) => chapter.name === 'EP. 1 Awakening');
    if (!dual || !ct || !prologue || !ep1) throw new Error('missing menu visibility sample');
    assert.equal(navigation.canOpenStorylineConnections(dual), true, 'Dual Randomness uses its POV selector map');
    assert.equal(navigation.canOpenStorylineConnections(prologue), false, 'opening chain uses timeline');
    assert.equal(navigation.canOpenStorylineConnections(ep1), false, 'alternate modes are not a branch split');
    assert.equal(navigation.canOpenStorylineConnections(ct), true, 'genuine choice graph stays available');
    assert.equal(hasStorylineBranches('main::EP. 13.25 Dual Randomness'), false);
    assert.equal(hasStorylineBranches('main::EP. 11.5 Isomer'), true);
    assert.equal(hasStorylineBranches('main::EP. 11.75 Shattered Connexion'), false);
  });
});

describe('hand-authored Storyline Connections maps', () => {
  const expected: {
    id: string;
    type: keyof GfChaptersInfo;
    chapter: string;
    terminals: string[];
    roots?: number;
  }[] = [
    {
      id: 'main::Prologue',
      type: 'main',
      chapter: 'Prologue',
      terminals: ['startavg/start11.txt'],
    },
    {
      id: 'main::EP. 0 Seed',
      type: 'main',
      chapter: 'EP. 0 Seed',
      terminals: ['0-4-2.txt'],
    },
    {
      id: 'main::EP. 10.75 Continuum Turbulence',
      type: 'main',
      chapter: 'EP. 10.75 Continuum Turbulence',
      // Only the canonical final node of each tree rolls onward. Every
      // side-branch ending, including those in the first two trees, remains
      // a real terminal.
      terminals: [
        '-24-3-2first.txt', '-24-9-2first.txt',
        '-25-12-2first.txt', '-25-13-2first.txt', '-25-14-2first.txt',
        '-25-15-2first.txt',
        '-26-8-2first.txt', '-26-10-2first.txt', '-26-15-2first.txt',
        '-26-18-2first.txt', '-28-1-1.txt',
      ],
    },
    {
      id: 'main::EP. 11.75 Shattered Connexion',
      type: 'main',
      chapter: 'EP. 11.75 Shattered Connexion',
      terminals: ['-33-87-1first.txt'],
    },
    {
      id: 'main::EP. 12.5 Polarized Light',
      type: 'main',
      chapter: 'EP. 12.5 Polarized Light',
      terminals: ['-36-5-6end.txt'],
    },
  ];

  test('opening archive keeps every prologue part and EP 0 stage as its own story', () => {
    const prologue = rawChapters.main.find((chapter) => chapter.name === 'Prologue');
    const chapterZero = rawChapters.main.find((chapter) => chapter.name === 'EP. 0 Seed');
    if (!prologue || !chapterZero) throw new Error('opening chapters missing');
    assert.equal(prologue.stories.length, 12);
    assert.deepEqual(
      prologue.stories.map((story) => story.name),
      Array.from({ length: 12 }, (_, index) => `Part ${index + 1}`),
    );
    assert.deepEqual(
      prologue.stories.map((story) => firstKey(story)),
      Array.from({ length: 12 }, (_, index) => `startavg/start${index}.txt`),
    );
    assert.equal(chapterZero.stories.length, 9);
    assert.deepEqual(chapterZero.stories.map((story) => firstKey(story)), [
      '0-1-1.txt', '0-1-2.txt', '0-2-1.txt', '0-2-3round2.txt', '0-2-2.txt',
      '0-3-1.txt', '0-3-2.txt', '0-4-1.txt', '0-4-2.txt',
    ]);
    assert.deepEqual(
      chapterZero.stories.map((story) => story.name),
      [
        'Warm-Up Exercise I',
        'Warm-Up Exercise II',
        'Dark Information I',
        'Dark Information II',
        'Dark Information III',
        'Defend the Base I',
        'Defend the Base II',
        'Final Challenge I',
        'Final Challenge II',
      ],
    );
    // Both tutorial routes are linear; Final Challenge is an official abridged
    // retelling, not a duplicate catalog entry to delete.
    assert.equal(CHAPTER_EDGES['main::Prologue'].length, 11);
    assert.equal(CHAPTER_EDGES['main::EP. 0 Seed'].length, 8);
  });

  test('Sangvis Ferri Arc early modes stay separate stages in one unified tree', () => {
    for (let number = 1; number <= 8; number += 1) {
      const chapter = rawChapters.main.find((item) => item.name.startsWith(`EP. ${number} `));
      if (!chapter) throw new Error(`missing EP ${number}`);
      // Night Battle stages moved into their own "EP. N Night Stage" chapters,
      // so the parent chapter keeps Normal + Emergency modes only.
      const modes = chapter.stories.filter((story) => (
        story.name !== 'Always-404' && story.description !== 'Night Battle'
      ));
      assert.equal(modes.length, 10, `EP ${number}: six Normal + four Emergency stages`);
      modes.forEach((story) => {
        // EP. 8's three-file night stages moved to their own chapters; every
        // remaining stage has two parts.
        assert.equal(story.files.length, 2, `EP ${number} ${story.name}: all parts of its own stage`);
      });
      const id = chapterGraphId('main', chapter.name);
      const map = (generatedMaps.chapters as Record<string, {
        groups: string[][]; edges: { source: string; target: string }[];
      }>)[id];
      if (!map) throw new Error(`missing generated map ${id}`);
      assert.equal(map.groups.length, 1, `EP ${number}: one unified chapter tree`);
      // Normal 6 stages chain (5 edges) + Emergency 4 stages chain (3 edges) +
      // one Normal-to-Emergency bridge.
      assert.equal(map.edges.length, number === 1 ? 10 : 9);
    }
    const ep1 = rawChapters.main.find((item) => item.name === 'EP. 1 Awakening');
    assert.deepEqual(ep1?.stories.slice(0, 3).map((story) => story.name), [
      'Drill', 'Transport the Injured', 'Investigate Anomalies',
    ]);
    assert.deepEqual(ep1?.stories.at(-1), {
      name: 'Always-404',
      description: '',
      files: [
        'always-404-1-1-1.txt', 'battleavg/always-404-1-1-2.txt', 'always-404-1-1-3.txt',
      ],
    });
    const ep8 = rawChapters.main.find((item) => item.name === 'EP. 8 Spark');
    assert.deepEqual(ep8?.stories.slice(2, 5).map((story) => story.name), [
      'Acceleration', 'Unwelcomed Guest', 'Shadow in the Sky',
    ]);
    const arctic = rawChapters.main.find((item) => item.name === 'EP. 7.5 Arctic Warfare');
    assert.equal(arctic?.stories.length, 13);
    assert.deepEqual(arctic?.stories.slice(0, 3).map((story) => story.name), [
      'The Wolves Gather I', 'The Wolves Gather II', 'The Wolves Gather III',
    ]);
    assert.deepEqual(arctic?.stories[0].files, [
      '-2-1-1.txt', '-2-1-4-point2207.txt', '-2-1-4-point2007.txt',
      '-2-1-4-point2179.txt', '-2-1-2first.txt',
    ]);
    assert.equal(CHAPTER_EDGES['main::EP. 7.5 Arctic Warfare'].length, 12);
  });

  test('wrapped hand maps are reachable from one root and keep only intended endings', () => {
    expected.forEach(({
      id, type, chapter: chapterName, terminals, roots: expectedRoots = 1,
    }) => {
      const chapter = rawChapters[type].find((c) => c.name === chapterName);
      if (!chapter) throw new Error(`missing chapter ${id}`);
      const nodes = chapter.stories.map(firstKey);
      const edges = CHAPTER_EDGES[id] ?? [];
      const roots = CHAPTER_GROUPS[id]?.map((group) => group[0]) ?? [];
      assert.equal(roots.length, expectedRoots, `${id}: unexpected root count`);
      const outgoing = new Map(nodes.map((node) => [node, 0]));
      const incoming = new Map(nodes.map((node) => [node, 0]));
      const successors = new Map<string, string[]>();
      const seenEdges = new Set<string>();
      edges.forEach((edge) => {
        assert.ok(outgoing.has(edge.source), `${id}: dangling source ${edge.source}`);
        assert.ok(outgoing.has(edge.target), `${id}: dangling target ${edge.target}`);
        assert.notEqual(edge.source, edge.target);
        const key = `${edge.source}->${edge.target}`;
        assert.equal(seenEdges.has(key), false, `${id}: duplicate edge ${key}`);
        seenEdges.add(key);
        outgoing.set(edge.source, (outgoing.get(edge.source) ?? 0) + 1);
        incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
        successors.set(edge.source, [...(successors.get(edge.source) ?? []), edge.target]);
      });
      // Every node is reachable from the single root (acyclic walk).
      const state = new Map<string, number>();
      const visited = new Set<string>();
      const walk = (node: string) => {
        assert.notEqual(state.get(node), 1, `${id}: cycle through ${node}`);
        if (state.get(node) === 2) return;
        state.set(node, 1);
        (successors.get(node) ?? []).forEach(walk);
        state.set(node, 2);
        visited.add(node);
      };
      roots.forEach(walk);
      assert.equal(visited.size, nodes.length, `${id}: unreachable nodes`);
      assert.deepEqual(
        nodes.filter((node) => (outgoing.get(node) ?? 0) === 0).sort(),
        [...terminals].sort(),
        `${id}: unexpected terminal set`,
      );
    });
  });
});

describe('story titles from the interpreter', () => {
  test('raw filenames are replaced with interpreter titles or cleaned fallbacks', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('-44-n-0.txt'), 'AM 10:00');
    assert.equal(titles.get('-44-a1-1first.txt'), 'An Arrow in Flight II');
    assert.equal(titles.has('-56-15-begin.txt'), false, 'tiny Battle Begin absorbed into preceding scene');
    assert.equal(titles.get('-51-4-1-env.txt'), undefined);
    assert.equal(titles.has('-2-1-4-point2207.txt'), false, 'tiny point scene absorbed into preceding scene');
    assert.equal(titles.has('-73-d1-attack.txt'), false, 'tiny attack scene absorbed into preceding scene');
    // Raw files absent from the English interpreter use curated real titles.
    // Official Elmo Library English titles win over CN-literal/LLM wording.
    assert.equal(titles.get('-76-a-2.txt'), 'Ashen Heaven');
    assert.equal(titles.get('-76-a-4.txt'), 'Birth of the Devil');
    assert.equal(titles.get('-76-a-8.txt'), "Goddess' Reply");
    assert.equal(titles.get('-76-a-10.txt'), 'Accolade');
    assert.equal(titles.get('-76-a-12.txt'), 'Bloodstained Venus');
    assert.equal(titles.get('-76-a-14.txt'), 'King vs King');
    assert.equal(titles.get('-76-a-16.txt'), "Reichenbach's Symphony I");
    assert.equal(titles.get('-76-a-18.txt'), "Reichenbach's Symphony II");
    assert.equal(titles.get('-76-a-20.txt'), 'Player');
    assert.equal(titles.get('-77-a-2.txt'), '"All The Lights in the Sky Are Stars"');
    assert.equal(titles.get('memoir/13_1.txt'), 'Type 92 · 1');
    assert.equal(titles.get('memoir/66_4.txt'), 'Type 56-1 A · 4');
    assert.equal(titles.get('returnplayer/1.txt'), 'Rendezvous Point A');
    assert.equal(titles.get('-48-5-1.txt'), 'Darkest Decline 1');
    assert.equal(titles.get('memoir/6_1.txt'), 'TT33 · 1');
    assert.equal(titles.get('memoir/6_4.txt'), 'TT33 · 4');
  });

  test('EP. 15.9 follows interpreter and official order with no temp titles', () => {
    const finalChapter = rawChapters.main.find((c) => c.name === 'EP. 15.9 Quantum Fluctuation');
    if (!finalChapter) throw new Error('missing EP. 15.9');
    const expectedFiles = [
      '-77-a-2.txt', '-77-a-4.txt', '-77-a-6.txt', '-77-a-8.txt',
      '-77-a-10.txt', '-77-a-12.txt', '-77-a-14.txt', '-77-a-16.txt',
      '-77-a-18.txt', '-77-a-20.txt', '-77-a-22.txt', '-77-a-24.txt',
      '-77-a-26.txt', '-77-a-28.txt', '-77-a-30.txt', '-77-a-32.txt',
      '-77-a-34.txt', '-77-a-44.txt', '-77-a-46.txt',
      '-77-a-46-postcredits.txt', '-77-a-48.txt',
    ];
    assert.deepEqual(finalChapter.stories.map(firstKey), expectedFiles);
    assert.deepEqual(finalChapter.stories.map((s) => s.name), [
      '"All The Lights in the Sky Are Stars"', '"New World"',
      '"Past The Infinite Darkness"', '"Achievement Point"',
      '"The Real Folk Blues, Part I"', '"The Real Folk Blues, Part II"',
      '"The Vision of Youth"', '"Coming of the Promised Day"', '"My Very Best Friend"',
      '"The Challengers"', '"Eclipse"', '"Hellfire"', '"Awakening"', '"Initialize"',
      '"Farewell To Tenderness"', '"From the New World"',
      '"Seeing A Dream Through to the End"', '"Journey\'s End"', '"Perfect World"',
      'Post-credits', '"Re;"',
    ]);
    const dream = finalChapter.stories.find((s) => firstKey(s) === '-77-a-34.txt');
    assert.equal(dream?.name, '"Seeing A Dream Through to the End"');
    assert.deepEqual(dream?.files, [
      '-77-a-34.txt', '-77-a-36.txt', '-77-a-38.txt', '-77-a-40.txt', '-77-a-42.txt',
    ]);
    assert.equal(finalChapter.stories.find((s) => firstKey(s) === '-77-a-48.txt')?.name, '"Re;"');
    assert.deepEqual(
      finalChapter.stories.find((s) => firstKey(s) === '-77-a-48.txt')?.files,
      ['-77-a-48.txt', '-78-8-0.txt', '-78-8-1.txt', '-78-8-2.txt', '-78-8-3.txt'],
    );
    ['-77-a-36.txt', '-77-a-38.txt', '-77-a-40.txt', '-77-a-42.txt', '-77-a-50.txt',
      '-77-1-1.txt', '-78-8-0.txt', '-78-8-1.txt', '-78-8-2.txt', '-78-8-3.txt']
      .forEach((file) => assert.ok(fs.existsSync(`public/stories/${file}`), `${file} kept on disk`));
    assert.equal(finalChapter.stories.some((s) => /^Stage 8-/.test(s.name)), false);
    assert.equal(finalChapter.stories.some((s) => (
      ['Countless Paths', '77 A 36', '77 A 38', '77 A 40', '77 A 42'].includes(s.name)
    )), false);

    const finalMap = generatedMaps.chapters['main::EP. 15.9 Quantum Fluctuation'];
    assert.equal(finalMap.source, 'interpreter');
    assert.equal(finalMap.groups.length, 1);
    assert.equal(finalMap.edges.length, expectedFiles.length - 1);
    expectedFiles.slice(0, -1).forEach((file, index) => {
      assert.deepEqual(finalMap.edges[index], { source: file, target: expectedFiles[index + 1] });
    });
    assert.equal(finalMap.edges.some((e) => e.source.includes('-77-1-1') || e.target.includes('-77-1-1')), false);
    assert.equal(finalMap.edges.some((e) => e.source.includes('-77-a-50') || e.target.includes('-77-a-50')), false);

    const sandtable = rawChapters.event.find((c) => c.name === 'Silent Sandtable');
    if (!sandtable) throw new Error('missing Silent Sandtable event chapter');
    assert.deepEqual(sandtable.stories.map((s) => [firstKey(s), s.name]), [
      ['-77-1-1.txt', 'Silent Sandtable'],
    ]);
    assert.deepEqual(sandtable.stories[0].files, ['-77-1-1.txt', '-77-a-50.txt']);
    const sandtableMap = generatedMaps.chapters['event::Silent Sandtable'];
    assert.deepEqual(sandtableMap.groups, [['-77-1-1.txt']]);
    assert.deepEqual(sandtableMap.edges, []);
  });

  test('remaining raw/temp titles are replaced by real or content-derived titles', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    const expected: Record<string, string> = {
      'memoir/13_1.txt': 'Type 92 · 1',
      'memoir/13_3.txt': 'Type 92 · 3',
      'memoir/13_4.txt': 'Type 92 · 4',
      'memoir/66_1.txt': 'Type 56-1 A · 1',
      'memoir/66_4.txt': 'Type 56-1 A · 4',
      'memoir/6_1.txt': 'TT33 · 1',
      'memoir/6_4.txt': 'TT33 · 4',
      'dailyeventstep2-02.txt': 'A Bountiful Discovery',
      'dailyeventstep3-01.txt': "M240L's Warning",
      'returnplayer/1.txt': 'Rendezvous Point A',
      'returnplayer/2.txt': 'Safe House 3',
      'returnplayer/4.txt': "Agent's Ambush",
      'theater/theaterguide.txt': 'Theater Briefing',
      'tutorials/step1-02.txt': 'The New Mission',
      'tutorials/step2-01.txt': 'The Capture Operation',
      'tutorials/step3-01.txt': 'Svarog Heavy Industries',
      '-52-e-1.txt': 'Song of Medicines and Poisons',
      '-52-e-2.txt': 'Waiting Through the Night',
      '-52-e-3.txt': 'Sweet Soiree',
      '-52-e-4.txt': 'Nib of Innocence',
      '-52-e-5.txt': 'Dreamcatcher',
      '-61-2-1.txt': 'Double Insurance',
      '-61-3-1.txt': 'Endgame Puzzle',
      '-61-3-2.txt': 'Cognitive Dimension',
      '-61-3-3.txt': 'Perfect Promotion',
      '-44-a1-1-1.txt': 'An Arrow in Flight I',
      '-48-5-5.txt': 'Darkest Decline 101',
      '-48-1-0.txt': 'Decreasing Entropy ①',
      '-48-3-1.txt': 'Reversing Entropy IA',
      '-48-4-1.txt': 'Falling Star Alpha',
      '-48-6-1.txt': 'Endgame Chaos Pico',
      '-48-2-1-gd-1.txt': 'No. 10876',
      '-48-d2-3-1-gd-4.txt': 'The Order Manifest',
      '-51-4-2-tip.txt': 'Not on the List',
      '-51-4-4-ponit3.txt': 'A Little Red',
      '-54-c-15point2.txt': 'The Antique Wristwatch',
      '-54-t-1.txt': 'Étude No. 2',
      '-75-a-14.txt': 'White Zone',
    };
    Object.entries(expected).forEach(([file, title]) => {
      assert.equal(titles.get(file), title, `${file} title`);
    });
    const tempLike = allStoryNames().filter(({ type, name, file }) => (
      ['main', 'event', 'colab'].includes(type) && (
        /news segments \(unsorted\)|seems to be out of place|intermission\?|random stuff|^idk\b/i.test(name)
        || /^(?:Memoir|Returnplayer|Theaterguide|Suke Rogue|Dailyeventstep|Step\d)/i.test(name)
        || /^\d+ [A-Za-z]?\d+/.test(name)
        || /^\d+ [A-Za-z] \d+$/.test(name)
        // "White Zone -" is the verbatim official Elmo Library title.
        || (/\s-$/.test(name) && file !== '-75-a-14.txt')
      )
    ));
    assert.deepEqual(tempLike, []);
  });

  test('Poincare hidden point scenes stay linear with their stages', () => {
    const poincare = generatedMaps.chapters['main::EP. 13.75 Poincaré Recurrence'];
    const chain = poincare.edges.map((edge) => `${edge.source}->${edge.target}`);
    [
      '-48-2-2.txt->-48-2-1-gd-1.txt',
      '-48-2-1-gd-1.txt->-48-2-1-gd-2.txt',
      '-48-2-1-gd-5.txt->-48-2-4.txt',
      '-48-3-2.txt->-48-d1-3-1-gd-1.txt',
      '-48-d1-3-1-gd-1.txt->-48-d2-3-1-gd-1.txt',
      '-48-d2-3-1-gd-1.txt->-48-d2-3-1-gd-3.txt',
      '-48-d2-3-1-gd-3.txt->-48-d2-3-1-gd-4.txt',
      '-48-d2-3-1-gd-4.txt->-48-3-4.txt',
      '-48-6-12.txt->-48-6-12-postcredits.txt',
    ].forEach((edge) => assert.ok(chain.includes(edge), `missing Poincare edge ${edge}`));
    assert.equal(
      poincare.edges.some((edge) => edge.source === '-48-6-12-postcredits.txt'),
      false,
      'Post-credits must stay terminal',
    );
    const poincareCatalog = rawChapters.main.find((chapter) => (
      chapter.name === 'EP. 13.75 Poincaré Recurrence'
    ));
    const eta = poincareCatalog?.stories.find((story) => firstKey(story) === '-48-4-7.txt');
    assert.ok(eta?.files.includes('-48-ext-4-3-2.txt'), 'theta field note folds into Falling Star Eta');
  });

  test('interpreter-backed lanes keep their order and evidence-free extras stay separate', () => {
    const mirror = generatedMaps.chapters['main::EP. 13.5 Mirror Stage'];
    const mirrorEdges = mirror.edges.map((e) => `${e.source}->${e.target}`);
    [
      '-44-a1-1-1.txt->-44-a1-1first.txt',
      '-44-b2-2-1.txt->battleavg/-suke-rogue.txt',
      'battleavg/-suke-rogue.txt->-44-b2-2-2.txt',
      '-44-n-0.txt->-44-n-0-a.txt',
      '-44-n-0-a.txt->-44-n-1.txt',
      '-44-n-4-c.txt->-44-n-4-d.txt',
    ].forEach((edge) => assert.ok(mirrorEdges.includes(edge), `missing Mirror Stage edge ${edge}`));
    assert.equal(mirrorEdges.includes('-44-n-4-d.txt->-44-n-0.txt'), false, 'news no longer wraps');
    assert.deepEqual(
      rawChapters.colab.find((c) => c.name === "My Devil's Frontline")?.stories
        .filter((s) => /-46-2-ws-/.test(firstKey(s))).map((s) => s.name),
      ['Frozen'],
    );

    const strain = generatedMaps.chapters['main::EP. 13.9 Longitudinal Strain'];
    const strainEdges = strain.edges.map((e) => `${e.source}->${e.target}`);
    [
      '-54-o-3.txt->-54-a-1.txt',
      '-54-a-1.txt->-54-a-3.txt',
      '-54-a-3.txt->-54-a-4.txt',
      '-54-a-4.txt->-54-o-4.txt',
      '-54-b-1.txt->-54-b-3.txt',
      '-54-b-3.txt->-54-o-4.txt',
      '-54-c-1.txt->-54-c-3.txt',
      '-54-c-3.txt->-54-c-4.txt',
      '-54-c-4.txt->-54-o-4.txt',
      '-54-o-5.txt->-54-a-5.txt',
      '-54-a-5.txt->-54-a-7.txt',
      '-54-a-7.txt->-54-o-6.txt',
      '-54-o-5.txt->-54-b-4.txt',
      '-54-b-4.txt->-54-b-5.txt',
      '-54-b-5.txt->-54-b-7.txt',
      '-54-b-7.txt->-54-o-6.txt',
      '-54-o-5.txt->-54-c-5.txt',
      '-54-c-5.txt->-54-c-7.txt',
      '-54-c-7.txt->-54-c-8point1.txt',
      '-54-c-8point1.txt->-54-o-6.txt',
      '-54-o-15.txt->-54-o-15-postcredits.txt',
      '-54-o-15-postcredits.txt->-54-t-1.txt',
      '-54-t-1.txt->-54-t-2.txt',
      '-54-t-2.txt->-54-t-3.txt',
      '-54-t-3.txt->-54-t-4.txt',
      '-54-t-4.txt->-54-a-15.txt',
      '-54-o-15-postcredits.txt->-54-d-1.txt',
      '-54-d-1.txt->-54-d-2.txt',
      '-54-d-2.txt->-54-d-3.txt',
      '-54-d-3.txt->-54-d-4.txt',
      '-54-d-4.txt->-54-a-15.txt',
      '-54-a-15.txt->-54-a-13point1.txt',
    ].forEach((edge) => assert.ok(strainEdges.includes(edge), `missing Longitudinal Strain edge ${edge}`));
    assert.equal(strainEdges.includes('-54-b-6point3.txt->-54-c-15point2.txt'), true);

    const theater = generatedMaps.chapters['colab::Dream Theater'];
    assert.deepEqual(theater.groups, [['-38-0-1.txt']]);
    assert.ok(theater.edges.some((e) => e.target === 'battleavg/-38-specialbattletips.txt'));
    assert.ok(theater.edges.some((e) => e.source === 'battleavg/-38-specialbattletips.txt'));

    const grayZone = generatedMaps.chapters['event::Gray Zone Exploration'];
    assert.equal(grayZone.source, 'catalog');
    assert.deepEqual(grayZone.groups, [['dailyeventstep2-02.txt']]);
    assert.deepEqual(grayZone.edges, [
      { source: 'dailyeventstep2-02.txt', target: 'dailyeventstep3-01.txt' },
    ]);

    const returning = generatedMaps.chapters['event::Returning Commander'];
    assert.equal(returning.source, 'catalog');
    assert.deepEqual(returning.groups, [['returnplayer/1.txt']]);
    assert.deepEqual(returning.edges, [
      { source: 'returnplayer/1.txt', target: 'returnplayer/2.txt' },
      { source: 'returnplayer/2.txt', target: 'returnplayer/4.txt' },
    ]);

    const theaterOnly = generatedMaps.chapters['event::Theater'];
    assert.deepEqual(theaterOnly.groups, [['theater/theaterguide.txt']]);
    assert.deepEqual(theaterOnly.edges, []);

    const assimilation = generatedMaps.chapters['event::Protocol Assimilation'];
    assert.deepEqual(assimilation.groups, [['tutorials/step1-02.txt']]);
    assert.deepEqual(assimilation.edges, [
      { source: 'tutorials/step1-02.txt', target: 'tutorials/step2-01.txt' },
      { source: 'tutorials/step2-01.txt', target: 'tutorials/step3-01.txt' },
    ]);

    const battleExtras = generatedMaps.chapters['event::Battle Voice Extras'];
    assert.deepEqual(battleExtras.groups, [['battleavg/-suke-huanhu.txt']]);
    assert.deepEqual(battleExtras.edges, []);

    // Normal/Emergency/Midnight and the Always-404 extra are sequential
    // subtrees of one chapter tree: each completed tree rolls into the next.
    [1, 2, 3].forEach((chapterNumber) => {
      const id = Object.keys(generatedMaps.chapters).find((key) => (
        key.startsWith('main::EP. ') && key.includes(`EP. ${chapterNumber} `)
      ));
      if (!id) throw new Error(`missing early chapter ${chapterNumber}`);
      const earlyMap = generatedMaps.chapters[id];
      assert.equal(earlyMap.groups.length, 1, `${id} has one unified tree`);
      assert.equal(earlyMap.nested, true);
    });
    const awakening = generatedMaps.chapters['main::EP. 1 Awakening'];
    // Midnight (night battle) stages now live in their own chapters, so the
    // parent chapter rolls from Normal into Emergency, then straight to the
    // Always-404 extra - never into a night stage.
    assert.deepEqual(awakening.edges.slice(-3), [
      { source: '1-3-1e.txt', target: '1-4-1e.txt' },
      { source: '1-6-1.txt', target: '1-1-1e.txt' },
      { source: '1-4-1e.txt', target: 'always-404-1-1-1.txt' },
    ]);
    // Each night stage is its own standalone chain of four stories.
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((chapterNumber) => {
      const id = Object.keys(generatedMaps.chapters).find((key) => (
        key === `main::EP. ${chapterNumber} Night Stage`
      ));
      if (!id) throw new Error(`missing night stage chapter EP. ${chapterNumber} Night Stage`);
      const nightMap = generatedMaps.chapters[id];
      assert.equal(nightMap.groups.length, 1, `${id} is a single tree`);
      assert.equal(nightMap.edges.length, 3, `${id} chains four night stories`);
    });
  });

  test('verified gameplay-only stages are removed from catalog and disk', () => {
    const files = new Set(types.flatMap((type) => normalizedChapters[type]
      .flatMap((chapter) => chapter.stories)
      .flatMap((story) => story.files.map((file) => (
        typeof file === 'string' ? file : file[0]
      )))));
    const removed = [
      '-68-ext-1.txt', '-74-ext-01.txt', '-74-ext-2-1.txt', '-70-ext-2-1.txt',
      '-71-15-ext.txt', '-72-ext-1-1.txt', '-77-ext-01.txt', '-61-ext-1.txt',
      '-44-ext-01.txt', '-44-t4-1-ex.txt', '-51-ext-3-1.txt', '-48-fixguide.txt',
      '-56-l3t-1.txt', 'daily_bonus_tips1.txt', 'zlsr_leveltip1.txt',
      'battleavg/-46-mn-t1.txt', '-46-mn-t1.txt', '-73-guide-special1.txt',
      'battleavg/-43-specialbattletips.txt', '-43-t0-ex.txt', '-51-5-1.txt',
      '-54-0-1.txt', '-58-ex-final.txt',
    ];
    removed.forEach((file) => {
      assert.equal(files.has(file), false, `${file} should not be in the catalog`);
      assert.equal(fs.existsSync(`public/stories/${file}`), false, `${file} should be deleted`);
    });
    // Secondary gameplay-only hint files were pruned from narrative stories.
    ['-44-l-c-1-1.txt', '-32-ext-4-1.txt', 'battleavg/-52-dxg.txt', '13-ext13-1-point91126.txt']
      .forEach((file) => {
        assert.equal(files.has(file), false, `${file} should be pruned`);
        assert.equal(fs.existsSync(`public/stories/${file}`), false);
      });
  });

  test('character/story context is kept, including surprising tip/Ext names', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('-68-point-1.txt'), 'Combat Report #1');
    assert.equal(titles.has('-68-point-6.txt'), false, 'tiny Combat Report absorbed into preceding scene');
    assert.equal(titles.get('-51-4-2-tip.txt'), 'Not on the List');
    assert.equal(titles.get('-33-59-4-point13290.txt'), 'Fractured Cognition IV- Combat');
    assert.equal(titles.has('-41-3-4-ex99point92405.txt'), false);
    assert.equal(titles.has('battleavg/-41-specoalbattletips.txt'), false);
    assert.equal(titles.has('-41-4-4-ex99point92686.txt'), false);
    assert.equal(titles.get('-36-5-ex.txt'), 'Escape Acceleration EX-II');
    assert.equal(titles.has('-75-ext-04.txt'), false, 'tiny Ext absorbed into preceding scene');
    assert.equal(titles.has('-76-ext-02.txt'), false, 'tiny Ext absorbed into preceding scene');
    assert.equal(titles.get('theater/theaterguide.txt'), 'Theater Briefing');
    [
      '-68-point-1.txt', '-51-4-2-tip.txt', '-33-59-4-point13290.txt',
      '-36-5-ex.txt',
      '-75-ext-04.txt', '-76-ext-02.txt', 'theater/theaterguide.txt',
    ].forEach((file) => assert.ok(fs.existsSync(`public/stories/${file}`), `${file} kept on disk`));
  });

  test('leading stage/ordinal numbering is stripped from displayed titles', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('-71-a-2.txt'), 'Petrichor');
    assert.equal(titles.get('-74-a-0.txt'), 'The Burning Sea of Suffering');
    assert.equal(titles.get('-74-a-2.txt'), 'Like a Scorching Wind');
    assert.equal(titles.get('-54-a-1.txt'), 'Waltz in A minor');
    assert.equal(titles.has('-54-a-6point1.txt'), false, 'tiny interlude absorbed into preceding scene');
    assert.equal(titles.get('-54-o-1.txt'), 'Train Timetable');
    assert.equal(titles.get('-68-point-1.txt'), 'Combat Report #1');
    const numbered = allStoryNames().filter(({ name }) => (
      /^\d+\s*[-–—]\s+/.test(name) || /^\d+-(?:α|β|γ)\d+\s/.test(name)
    ));
    assert.deepEqual(numbered, []);
  });

  test('every file referenced by the catalog exists on disk without duplicates', () => {
    const allKeys: string[] = [];
    types.forEach((type) => {
      rawChapters[type].forEach((chapter) => {
        chapter.stories.forEach((story) => {
          story.files.forEach((file) => {
            const key = typeof file === 'string' ? file : file[0];
            allKeys.push(key);
            assert.ok(fs.existsSync(`public/stories/${key}`), `missing script ${key}`);
          });
        });
      });
    });
    assert.equal(new Set(allKeys).size, allKeys.length, 'a script file is listed twice');
  });

  test('no story name is a raw script path or extension', () => {
    const binaryEpisodeFiles = new Set([
      '-48-5-1.txt', '-48-5-3.txt', '-48-5-5.txt', '-48-5-6.txt',
      '-48-5-7-point.txt', '-48-5-8.txt', '-48-5-10.txt',
    ]);
    const bad = allStoryNames().filter(({ name, type, file }) => {
      const clean = name.trim();
      if (clean === '') return true;
      if (/\.txt$/i.test(clean) || /^-\d/.test(clean)) return true;
      if (/^(battleavg|letters|memoir|fetter|skin)[/\\]/i.test(clean)) return true;
      // EP. 13.75 numbers each "Darkest Decline" chapter in binary in the CN
      // catalog and Elmo Library (1, 11, 101, ...). Those are real titles.
      if (/^\d+$/.test(clean) && ['main', 'event', 'colab'].includes(type)) {
        return !binaryEpisodeFiles.has(file);
      }
      return false;
    });
    assert.deepEqual(bad, []);
  });

  test('existing good titles are preserved and collection dolls use IOP canonical names', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('1-1-1.txt'), 'Drill');
    assert.equal(titles.get('-24-2-1.txt'), 'Waste');
    assert.equal(titles.get('anniversary/65.txt'), 'HK416');
    assert.equal(titles.get('letters/65.txt'), 'HK416');
    assert.equal(titles.get('anniversary/270.txt'), 'Type 4');
    assert.equal(titles.get('letters/270.txt'), 'Type 4');
    assert.equal(titles.get('anniversary/1.txt'), 'Colt Revolver');
    assert.equal(titles.get('anniversary/243.txt'), 'Howa Type 64');
    assert.equal(titles.get('anniversary/290.txt'), 'Howa Type 89');
    assert.equal(titles.get('skin/301.txt'), 'Wish Upon A Star');
    assert.equal(titles.get('memoir/1_1.txt'), 'Part 1');
    // Normalized UI labels use the same updated chapter data as the map.
    const chartChapter = normalizedChapters.main.find((c) => c.name === 'EP. 13.5 Mirror Stage');
    assert.equal(
      chartChapter?.stories.find((s) => firstKey(s) === '-44-n-0.txt')?.name,
      'AM 10:00',
    );
  });

  test('asset and public chapter catalogs stay identical', () => {
    const asset = fs.readFileSync('src/assets/chapters.json', 'utf8').trim();
    const pub = fs.readFileSync('public/stories/chapters.json', 'utf8').trim();
    assert.equal(asset, pub);
  });
});

describe('event archive curation', () => {
  test('Uncategorized and the C.E. calendar prefixes are gone; release order is used', () => {
    assert.deepEqual(rawChapters.event.map((chapter) => chapter.name), [
      'Freaky Pandemic',
      'A Snowy Night Capriccio',
      'The Photo Studio Mystery',
      'Far Side of the Sea',
      'Butterfly in a Cocoon',
      'The Waves Wrangler',
      'One Coin Short',
      'Love Bakery',
      'Lycan Sanctuary',
      'Maze Guess',
      'Lost in Thoughts',
      'Permitted! Reloading...',
      'Silent Sandtable',
      'Steel Rain Salute - Prelude',
      'Gray Zone Exploration',
      'Returning Commander',
      'Theater',
      'Protocol Assimilation',
      'Battle Voice Extras',
    ]);
    assert.equal(rawChapters.event.some((chapter) => (
      chapter.name === 'Uncategorized' || /^C\.E\.\s+\d{4}/.test(chapter.name)
    )), false);
    assert.equal(
      (generatedMaps.chapters as Record<string, unknown>)['event::Uncategorized'],
      undefined,
    );
  });

  test('Photo Studio Mystery and Waves Wrangler titles match Elmo and the interpreter', () => {
    const photo = rawChapters.event.find((chapter) => (
      chapter.name === 'The Photo Studio Mystery'
    ));
    assert.deepEqual(photo?.stories.map((story) => [firstKey(story), story.name]), [
      ['-37-1-1.txt', 'Rumors of the Haunted Mansion'],
      ['-37-2-1.txt', 'The Empty House'],
      ['-37-3-1first.txt', 'The Griffin Builder'],
      ['-37-4-1.txt', 'The Missing MDR'],
      ['-37-5-1first.txt', 'The Crooked Man'],
      ['-37-6-1.txt', 'The Seven Tangerine Pips'],
      ['-37-7-1first.txt', 'The Second Neural Cloud'],
      ['-37-8-1.txt', "Lee Enfield's Last Bow I"],
      ['-37-9-1.txt', "Lee Enfield's Last Bow II"],
    ]);
    // Each story keeps the full multi-file membership Elmo lists for that chapter.
    assert.deepEqual(photo?.stories[2].files, [
      '-37-3-1first.txt', '-37-3-4-point70626.txt', '-37-3-4-point70633.txt',
      '-37-3-2end.txt',
    ]);
    assert.deepEqual(photo?.stories[5].files, [
      '-37-6-1.txt', '-37-6-4-point70901.txt', '-37-6-4-point70905.txt',
      '-37-6-4-point70906.txt', '-37-6-4-point70912.txt', '-37-6-4-point70918.txt',
      '-37-6-4-point70919.txt', '-37-6-4-point70923.txt',
    ]);
    assert.deepEqual(
      rawChapters.event.find((chapter) => chapter.name === 'The Waves Wrangler')
        ?.stories.map((story) => story.name),
      ['Tidal Bore', 'Undercurrent', 'Pursuit', 'Zero-Sum'],
    );
  });

  test('collaborations and Griffin Memories keep their original release order', () => {
    assert.deepEqual(rawChapters.colab.map((chapter) => chapter.name), [
      'Operation Rabbit Hunt',
      'Only Master',
      'Glory Day',
      'Valhalla',
      'Dream Theater',
      'Bounty Feast',
      "My Devil's Frontline",
      'The Glistening Bloom',
      'Through the Looking-Glass',
      'Lorenz Butterfly',
    ]);
    assert.deepEqual(rawChapters.bonding.map((chapter) => chapter.name), [
      'Becoming a Star',
      'Weekend Poker Night',
      'Operation Starchaser',
      'Her Smile',
    ]);
  });

  test('Steel Rain Salute - Prelude is present with its merged Elmo/interpreter stages', () => {
    const steel = rawChapters.event.find((chapter) => (
      chapter.name === 'Steel Rain Salute - Prelude'
    ));
    assert.ok(steel, 'Steel Rain Salute - Prelude is missing from the event catalog');
    if (!steel) return;
    assert.equal(steel.stories.length, 1);
    assert.equal(steel.stories[0].name, 'Steel Rain Salute - Prelude');
    assert.deepEqual(steel.stories[0].files, [
      '-79-1-0.txt', '-79-1-1.txt', '-79-ext-01.txt',
    ]);
    const map = generatedMaps.chapters['event::Steel Rain Salute - Prelude'];
    assert.ok(map);
    assert.equal(map.edges.length, 0);
    assert.deepEqual(map.groups, [['-79-1-0.txt']]);
    steel.stories[0].files.forEach((file) => {
      assert.equal(typeof file, 'string');
      assert.ok(fs.existsSync(`public/stories/${file}`), `${file} missing from EN mirror`);
    });
  });

  test('Love Bakery forks into separate doll POV lanes: Giving Chocolates then side story', () => {
    const love = rawChapters.event.find((chapter) => chapter.name === 'Love Bakery');
    const filesFor = (name: string) => love?.stories.find((story) => story.name === name)
      ?.files.map((file) => (typeof file === 'string' ? file : file[0]));
    assert.deepEqual(filesFor('White Celebration'), [
      '-50-1-4.txt', '-50-ext-1-4-1.txt', '-50-ext-1-4-2.txt', '-50-ext-1-4-3.txt',
      '-50-ext-1-4-4.txt', '-50-ext-1-4-5.txt', '-50-ext-1-4-6.txt', '-50-3-1.txt',
    ]);
    assert.deepEqual(filesFor('Lewis'), ['-50-3-2.txt']);
    assert.deepEqual(filesFor('Innovative Items'), ['-50-2-1.txt']);
    assert.deepEqual(filesFor('Falcon'), ['-50-3-3.txt']);
    assert.deepEqual(filesFor('Song of Home'), ['-50-2-2.txt']);
    assert.deepEqual(filesFor('T77'), ['-50-3-11.txt']);
    assert.deepEqual(filesFor('Knew You My Heart More'), ['-50-2-10.txt']);
    assert.deepEqual(filesFor('Persica'), ['-50-3-12.txt']);
    assert.equal(love?.stories.length, 25);
    const map = generatedMaps.chapters['event::Love Bakery'];
    assert.equal(map.source, 'interpreter');
    assert.deepEqual(map.groups, [['-50-1-1.txt']]);
    assert.equal(map.edges.length, 24);
    const edges = new Set(map.edges.map((edge) => `${edge.source}->${edge.target}`));
    const branches: [string, string][] = [
      ['-50-3-2.txt', '-50-2-1.txt'], ['-50-3-3.txt', '-50-2-2.txt'],
      ['-50-3-4.txt', '-50-2-3.txt'], ['-50-3-5.txt', '-50-2-4.txt'],
      ['-50-3-6.txt', '-50-2-5.txt'], ['-50-3-7.txt', '-50-2-6.txt'],
      ['-50-3-8.txt', '-50-2-7.txt'], ['-50-3-9.txt', '-50-2-8.txt'],
      ['-50-3-10.txt', '-50-2-9.txt'], ['-50-3-11.txt', '-50-2-10.txt'],
    ];
    branches.forEach(([giving, side]) => {
      assert.ok(edges.has(`-50-1-4.txt->${giving}`), `Love Bakery missing choice ${giving}`);
      assert.ok(edges.has(`${giving}->${side}`), `Love Bakery missing paired side ${side}`);
      assert.equal(map.edges.some((edge) => edge.source === side), false, `${side} is a terminal POV lane`);
    });
    assert.ok(edges.has('-50-1-4.txt->-50-3-12.txt'), 'Persica secret branch forks from White Celebration');
  });

  test('zongzi mirror duplicates are removed and canonical memoirs stay under upgrading', () => {
    const listed = new Set(allStoryNames().map((entry) => entry.file));
    [
      '13_1.txt', '13_2.txt', '13_3.txt', '13_4.txt',
      '66_1.txt', '66_2.txt', '66_3.txt', '66_4.txt',
    ].forEach((file) => {
      assert.equal(listed.has(file), false, `${file} duplicate must leave the catalog`);
      assert.equal(fs.existsSync(`public/stories/${file}`), false, `${file} duplicate removed from disk`);
    });
    assert.equal(rawChapters.event.some((chapter) => chapter.stories.some((story) => (
      story.files.some((file) => /^(?:13|66)_[1-4]\.txt$/.test(String(file)))
    ))), false);

    const memoirNames = (chapterName: string) => rawChapters.upgrading
      .find((chapter) => chapter.name === chapterName)?.stories;
    assert.deepEqual(memoirNames('Type 92')?.map((story) => [firstKey(story), story.name]), [
      ['memoir/13_1.txt', 'Type 92 · 1'],
      ['memoir/13_2.txt', 'Type 92 · 2'],
      ['memoir/13_3.txt', 'Type 92 · 3'],
      ['memoir/13_4.txt', 'Type 92 · 4'],
    ]);
    assert.deepEqual(memoirNames('Type 56-1')?.map((story) => [firstKey(story), story.name]), [
      ['memoir/66_1.txt', 'Type 56-1 A · 1'],
      ['memoir/66_2.txt', 'Type 56-1 A · 2'],
      ['memoir/66_3.txt', 'Type 56-1 A · 3'],
      ['memoir/66_4.txt', 'Type 56-1 A · 4'],
    ]);
    assert.deepEqual(memoirNames('Type 56-1')?.map((story) => story.files), [
      ['memoir/66_1.txt'], ['memoir/66_2.txt'], ['memoir/66_3.txt'], ['memoir/66_4.txt'],
    ]);
    const canon = memoirNames('Type 56-1')?.[3];
    assert.equal(canon?.files.some((file) => /battleavg\//.test(String(file))), false);
    ['memoir/13_1.txt', 'memoir/13_4.txt', 'memoir/66_1.txt', 'memoir/66_4.txt']
      .forEach((file) => assert.ok(fs.existsSync(`public/stories/${file}`), `${file} kept`));

    const tokarevIndex = rawChapters.upgrading.findIndex((chapter) => (
      chapter.name === 'Tokarev'
    ));
    const order = rawChapters.upgrading.map((chapter) => chapter.name);
    assert.equal(tokarevIndex, order.indexOf('Nagant Revolver') + 1);
    assert.equal(order[tokarevIndex + 1], 'Stechkin');
    const tokarev = rawChapters.upgrading[tokarevIndex];
    assert.deepEqual(tokarev.stories.map((story) => [firstKey(story), story.name]), [
      ['memoir/6_1.txt', 'TT33 · 1'],
      ['memoir/6_2.txt', 'TT33 · 2'],
      ['memoir/6_3.txt', 'TT33 · 3'],
      ['memoir/6_4.txt', 'TT33 · 4'],
    ]);
    assert.ok(tokarev.stories.every((story) => story.description === 'Tokarev Neural Upgrade'));
    const tokarevMap = generatedMaps.chapters['upgrading::Tokarev'];
    assert.equal(tokarevMap.source, 'interpreter');
    assert.equal(tokarevMap.sourceGroup, 'MOD 3 Stories');
    assert.deepEqual(tokarevMap.groups, [['memoir/6_1.txt']]);
    assert.deepEqual(tokarevMap.edges, [
      { source: 'memoir/6_1.txt', target: 'memoir/6_2.txt' },
      { source: 'memoir/6_2.txt', target: 'memoir/6_3.txt' },
      { source: 'memoir/6_3.txt', target: 'memoir/6_4.txt' },
    ]);
  });

  test('battle voice fragments form one clearly named extras node', () => {
    const extras = rawChapters.event.find((chapter) => chapter.name === 'Battle Voice Extras');
    assert.equal(extras?.stories.length, 1);
    assert.equal(extras?.stories[0].name, 'Battle Voice Extras');
    assert.deepEqual(extras?.stories[0].files, [
      'battleavg/-suke-huanhu.txt',
      'battleavg/-lunasia-past.txt',
      'battleavg/-lunasia-now.txt',
      'battleavg/-lunasia-future.txt',
      'battleavg/-lunasia-lastbegin.txt',
      'battleavg/-lunasia-lastbattle.txt',
      'battleavg/-lunasia-lastace.txt',
      'battleavg/-lunasia-lastgain.txt',
      'battleavg/-lunasia-last.txt',
    ]);
    assert.match(extras?.stories[0].description ?? '', /battle voice fragments/i);
    // The nine fragments appear in one story only, never under the memoirs.
    const owners = types.flatMap((type) => rawChapters[type].flatMap((chapter) => (
      chapter.stories.flatMap((story) => story.files
        .filter((file) => /battleavg\/-(?:lunasia-|suke-huanhu)/.test(String(file)))
        .map((file) => `${chapter.name}::${story.name}::${String(file)}`))
    )));
    assert.equal(owners.length, 9);
    assert.ok(owners.every((entry) => entry.startsWith('Battle Voice Extras::Battle Voice Extras::')));
    assert.ok(!allStoryNames().some(({ file }) => file === '66_4.txt'));
  });

  test('every event chapter and the new Tokarev memoir has an explicit valid cover', () => {
    const choices = JSON.parse(
      fs.readFileSync('src/data/cover-choices.json', 'utf8'),
    ) as Record<string, string>;
    // Background images are a heavy local mirror that is intentionally not
    // committed; deployed builds fetch /images/ from the upstream media host.
    const hasCover = (cover: string) => {
      if (cover.startsWith('/images/')) {
        return !fs.existsSync('public/images') || fs.existsSync(`public${cover}`);
      }
      return fs.existsSync(`public${cover}`);
    };
    rawChapters.event.forEach((chapter) => {
      const cover = choices[chapter.name];
      assert.equal(typeof cover, 'string', `${chapter.name} has no explicit cover`);
      assert.ok(hasCover(cover), `${chapter.name} cover missing: ${cover}`);
    });
    assert.equal(typeof choices.Tokarev, 'string');
    assert.ok(hasCover(choices.Tokarev));
    [
      'C.E. 2020 Freaky Pandemic', 'C.E. 2020 A Snowy Night Capriccio',
      'C.E. 2020 The Photo Studio Mystery', 'C.E. 2020 Far Side of the Sea',
      'C.E. 2021 One Coin Short', 'C.E. 2021 The Waves Wrangler', 'Uncategorized',
    ].forEach((oldName) => {
      assert.equal(Object.prototype.hasOwnProperty.call(choices, oldName), false, oldName);
    });
    Object.entries(choices).forEach(([name, cover]) => {
      assert.ok(hasCover(cover), `${name} has a missing cover ${cover}`);
    });
  });
});
