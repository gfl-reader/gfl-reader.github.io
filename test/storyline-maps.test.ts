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
        nodes.forEach((node) => {
          assert.ok(
            (incoming.get(node) ?? 0) + (outgoing.get(node) ?? 0) > 0,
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
    assert.equal(generatedEdges, 3385);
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

describe('story titles from the interpreter', () => {
  test('raw filenames are replaced with interpreter titles or cleaned fallbacks', () => {
    const titles = new Map(allStoryNames().map((entry) => [entry.file, entry.name]));
    assert.equal(titles.get('-44-n-0.txt'), 'News segments (unsorted)');
    assert.equal(titles.get('-44-a1-1first.txt'), 'An Arrow in Flight II');
    assert.equal(titles.get('-56-15-begin.txt'), 'Battle Begin');
    assert.equal(titles.get('-51-4-1-env.txt'), 'A bunch of random stuff');
    assert.equal(titles.get('-2-1-4-point2207.txt'), 'The Wolves Gather I');
    assert.equal(titles.get('-73-d1-attack.txt'), '73 D1 Attack');
    // Raw files that are absent from the interpreter fall back to a cleaned name.
    assert.equal(titles.get('-76-a-2.txt'), '76 A 2');
    assert.equal(titles.get('13_1.txt'), '13 1');
    assert.equal(titles.get('returnplayer/1.txt'), 'Returnplayer 1');
    assert.equal(titles.get('-48-5-1.txt'), 'Episode 5: Darkest Decline');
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
