import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import type { GfChaptersInfo } from '../src/types/assets';
import {
  CHAPTER_EDGES, CHAPTER_GROUPS, chapterGraphId, MAPPED_CHAPTERS,
} from '../src/components/simulator/edges';
import { navigation } from '../src/story/navigation';
import { chapters as normalizedChapters } from '../src/story/chapterData';
import generatedMaps from '../src/data/storyline-maps.json';

const rawChapters = JSON.parse(
  fs.readFileSync('src/assets/chapters.json', 'utf8'),
) as GfChaptersInfo;
const types = Object.keys(rawChapters) as (keyof GfChaptersInfo)[];

const HAND_AUTHORED = [
  'main::EP. 10.5 Singularity',
  'main::EP. 10.75 Continuum Turbulence',
  'main::EP. 11.5 Isomer',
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
    assert.equal(all.length, 279);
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
    assert.equal(Object.keys(generatedMaps.chapters).length, 274);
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
      const nodes = chapter.stories.map(firstKey);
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
        // Each evidence-backed flow is its own lane; separate lanes are NOT
        // joined by invented last-to-next bridges.
        assert.equal(map.edges.length, nodes.length - map.groups.length, `${id}: lanes are not independent paths`);
        nodes.forEach((node) => {
          assert.ok(
            (incoming.get(node) ?? 0) + (outgoing.get(node) ?? 0) > 0
              || map.groups.some((group) => group[0] === node),
            `${id}: orphan node ${node}`,
          );
          // Generated maps are collections of linear flow/branch lanes.
          assert.ok((incoming.get(node) ?? 0) <= 1, `${id}: merge at ${node}`);
          assert.ok((outgoing.get(node) ?? 0) <= 1, `${id}: split at ${node}`);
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
    assert.equal(multiNodeChapters, 189);
    assert.equal(singleNodeChapters, 85);
    assert.equal(generatedEdges, 3066);
  });

  test('interpreter perspective lanes stay separate with no invented bridges', () => {
    const dual = generatedMaps.chapters['main::EP. 13.25 Dual Randomness'];
    // C side, A side and the shared epilogue; gameplay-only Ranking map removed.
    assert.equal(dual.groups.length, 3, 'C/A perspective lanes plus epilogue');
    const mirror = generatedMaps.chapters['main::EP. 13.5 Mirror Stage'];
    assert.equal(mirror.groups.length, 3, 'A track, B track and news segments');
    assert.equal(
      mirror.edges.length,
      (rawChapters.main.find((c) => c.name === 'EP. 13.5 Mirror Stage')?.stories.length ?? 0)
        - mirror.groups.length,
    );
  });

  test('navigation resolves maps for main, event, collab, MOD and skin chapters', () => {
    const sampleNames = [
      'main::Prologue',
      'main::EP. 13.5 Mirror Stage',
      'main::EP. 14 Slow Shock',
      'main::EP. 15.9 Quantum Fluctuation',
      'event::C.E. 2020 Freaky Pandemic',
      'event::Love Bakery',
      'colab::Valhalla',
      'colab::Lorenz Butterfly',
      'bonding::Becoming a Star',
      'upgrading::SAA',
      'skin::SAA',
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
      id: 'main::EP. 10.5 Singularity',
      type: 'main',
      chapter: 'EP. 10.5 Singularity',
      terminals: ['-18-8-1.txt'],
    },
    {
      id: 'main::EP. 10.75 Continuum Turbulence',
      type: 'main',
      chapter: 'EP. 10.75 Continuum Turbulence',
      roots: 3,
      // Interrogation fantasy bad endings are real dead ends.
      terminals: [
        '-24-3-2first.txt', '-24-9-2first.txt', '-24-15-1.txt',
        '-25-12-2first.txt', '-25-13-2first.txt', '-25-14-2first.txt',
        '-25-15-2first.txt', '-25-16-2first.txt',
        '-26-8-2first.txt', '-26-10-2first.txt', '-26-15-2first.txt',
        '-26-18-2first.txt', '-28-1-1.txt',
      ],
    },
    {
      id: 'main::EP. 11.5 Isomer',
      type: 'main',
      chapter: 'EP. 11.5 Isomer',
      terminals: ['-31-4-1.txt'],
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

  test('Isomer side branches reconverge and its epilogue is attached', () => {
    const edges = new Set((CHAPTER_EDGES['main::EP. 11.5 Isomer'] ?? [])
      .map((edge) => `${edge.source}->${edge.target}`));
    [
      '-31-1a11-1.txt->-31-1a2-1.txt',
      '-31-1a21-1.txt->-31-1a3-1.txt',
      '-31-1b31-1.txt->-31-1b4-1.txt',
      '-31-2a12-1.txt->-31-2a2-1.txt',
      '-31-2a21-1.txt->-31-2a3-1.txt',
      '-31-2b11-1.txt->-31-2b2-1.txt',
      '-31-3c21-1.txt->-31-3c3-1.txt',
      '-31-3a3-1.txt->-31-3c1-1.txt',
      '-31-3c61-1.txt->-31-4-1.txt',
      '-31-3c62-1.txt->-31-4-1.txt',
    ].forEach((edge) => assert.ok(edges.has(edge), `missing Isomer wrap ${edge}`));
  });
});

describe('story titles from the interpreter', () => {
  test('raw filenames are replaced with interpreter titles or cleaned fallbacks', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('-44-n-0.txt'), 'News segments (unsorted)');
    assert.equal(titles.get('-44-a1-1first.txt'), 'An Arrow in Flight II');
    assert.equal(titles.has('-56-15-begin.txt'), false, 'tiny Battle Begin absorbed into preceding scene');
    assert.equal(titles.get('-51-4-1-env.txt'), undefined);
    assert.equal(titles.has('-2-1-4-point2207.txt'), false, 'tiny point scene absorbed into preceding scene');
    assert.equal(titles.has('-73-d1-attack.txt'), false, 'tiny attack scene absorbed into preceding scene');
    // Raw files that are absent from the interpreter fall back to a cleaned name.
    assert.equal(titles.get('-76-a-2.txt'), 'Ashen Paradise');
    assert.equal(titles.get('-77-a-2.txt'), 'The Lights in the Sky Are All Stars');
    assert.equal(titles.get('-77-a-36.txt'), '77 A 36');
    assert.equal(titles.get('13_1.txt'), '13 1');
    assert.equal(titles.get('returnplayer/1.txt'), 'Returnplayer 1');
    assert.equal(titles.get('-48-5-1.txt'), 'Episode 5: Darkest Decline');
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
    assert.equal(titles.get('-51-4-2-tip.txt'), 'A bunch of random stuff');
    assert.equal(titles.get('-33-59-4-point13290.txt'), 'Fractured Cognition IV- Combat');
    assert.equal(titles.has('-41-3-4-ex99point92405.txt'), false);
    assert.equal(titles.has('battleavg/-41-specoalbattletips.txt'), false);
    assert.equal(titles.has('-41-4-4-ex99point92686.txt'), false);
    assert.equal(titles.get('-36-5-ex.txt'), 'Escape Acceleration EX-II');
    assert.equal(titles.get('-44-t2-2-ex.txt'), '44 T2 2 Ex');
    assert.equal(titles.has('-75-ext-04.txt'), false, 'tiny Ext absorbed into preceding scene');
    assert.equal(titles.has('-76-ext-02.txt'), false, 'tiny Ext absorbed into preceding scene');
    assert.equal(titles.get('theater/theaterguide.txt'), 'Theaterguide');
    [
      '-68-point-1.txt', '-51-4-2-tip.txt', '-33-59-4-point13290.txt',
      '-36-5-ex.txt', '-44-t2-2-ex.txt',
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
    const bad = allStoryNames().filter(({ name, type }) => {
      const clean = name.trim();
      if (clean === '') return true;
      if (/\.txt$/i.test(clean) || /^-\d/.test(clean)) return true;
      if (/^(battleavg|letters|memoir|fetter|skin)[/\\]/i.test(clean)) return true;
      if (/^\d+$/.test(clean) && ['main', 'event', 'colab'].includes(type)) return true;
      return false;
    });
    assert.deepEqual(bad, []);
  });

  test('existing good titles, including numeric doll names, are preserved', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('1-1-1.txt'), 'Drill');
    assert.equal(titles.get('-24-2-1.txt'), 'Waste');
    assert.equal(titles.get('anniversary/65.txt'), '416');
    assert.equal(titles.get('letters/65.txt'), '416');
    assert.equal(titles.get('skin/301.txt'), 'Wish Upon A Star');
    assert.equal(titles.get('memoir/1_1.txt'), 'Part 1');
    // Normalized UI labels use the same updated chapter data as the map.
    const chartChapter = normalizedChapters.main.find((c) => c.name === 'EP. 13.5 Mirror Stage');
    assert.equal(
      chartChapter?.stories.find((s) => firstKey(s) === '-44-n-0.txt')?.name,
      'News segments (unsorted)',
    );
  });

  test('asset and public chapter catalogs stay identical', () => {
    const asset = fs.readFileSync('src/assets/chapters.json', 'utf8').trim();
    const pub = fs.readFileSync('public/stories/chapters.json', 'utf8').trim();
    assert.equal(asset, pub);
  });
});
