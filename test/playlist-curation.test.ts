import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import type { GfChaptersInfo } from '../src/types/assets';
import generatedMaps from '../src/data/storyline-maps.json';
import {
  CHAPTER_EDGES,
} from '../src/components/simulator/edges';
import {
  PLAYLIST_CHAPTER_IDS,
  PLAYLIST_STORY_OVERRIDES,
  PLAYLIST_TREES,
} from './storyline-playlist-curation';

interface MapData {
  chapters: Record<string, {
    groups: string[][];
    edges: { source: string; target: string }[];
    virtualNodes?: { key: string; label: string }[];
  }>;
}
const maps = (generatedMaps as unknown as MapData).chapters;
const raw = JSON.parse(fs.readFileSync('src/assets/chapters.json', 'utf8')) as GfChaptersInfo;
const primary = (story: { files: (string | string[])[] }) => (
  typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0]
);
const chapter = (type: keyof GfChaptersInfo, name: string) => {
  const found = raw[type].find((item) => item.name === name);
  if (!found) throw new Error(`missing ${type}::${name}`);
  return found;
};
const storyByKey = (id: string, key: string) => {
  const [type, name] = id.split('::') as [keyof GfChaptersInfo, string];
  return chapter(type, name).stories.find((story) => primary(story) === key);
};
const edgesOf = (id: string, hand = false) => (
  hand ? CHAPTER_EDGES[id] : maps[id].edges
).map(({ source, target }) => `${source}->${target}`);

describe('playlist-derived node curation', () => {
  test('every playlist node backed by a local script survives the short-scene collapse', () => {
    assert.ok(PLAYLIST_CHAPTER_IDS.length >= 60);
    PLAYLIST_CHAPTER_IDS.forEach((id) => {
      assert.ok(maps[id] || CHAPTER_EDGES[id], `${id}: no map`);
    });
    // These scripts have fewer than 10 paragraphs but are real separate video nodes.
    const paragraphs = (file: string) => (
      (fs.readFileSync(`public/stories/${file}`, 'utf8').match(/<p>(?!<\/p>).*?<\/p>/g) ?? []).length
    );
    assert.ok(paragraphs('-51-ext-1-1.txt') < 10);
    assert.ok(paragraphs('-51-slg-mission-3.txt') < 10);
    assert.ok(paragraphs('-46-9-7.txt') < 10);
    ['Pursuit II', 'Simulation II', 'Simulation III'].forEach((name, index) => {
      const keys = ['-51-ext-1-1.txt', '-51-slg-mission-2.txt', '-51-slg-mission-3.txt'];
      const story = storyByKey('main::EP. 13.8 Fixed Point', keys[index]);
      assert.equal(story?.name, name);
      assert.deepEqual(story?.files, [keys[index]]);
    });
    const fixed = maps['main::EP. 13.8 Fixed Point'];
    assert.equal(fixed.groups.length, 1);
    assert.ok(edgesOf('main::EP. 13.8 Fixed Point').includes('-51-1-4.txt->-51-ext-1-1.txt'));
    assert.ok(edgesOf('main::EP. 13.8 Fixed Point').includes('-51-slg-mission-2.txt->-51-slg-mission-3.txt'));
  });

  test('upstream bundled stories are split where the sources list separate nodes', () => {
    const va11 = chapter('colab', 'Valhalla');
    assert.equal(va11.stories.length, 16);
    const bars = va11.stories.filter((story) => story.name === 'Bar Story');
    assert.equal(bars.length, 8);
    bars.forEach((story, index) => {
      assert.deepEqual(story.files, [[`va11/va11_${index + 1}.txt`, 'Bartender Story']]);
    });
    assert.equal(va11.stories[1].name, 'Bar Story');
    assert.equal(va11.stories[2].name, 'Adolescence');
    assert.equal(va11.stories[10].name, 'Fear of Public Speaking');
    assert.equal(va11.stories[14].name, 'The Last Rain In The World');

    const devil = chapter('colab', "My Devil's Frontline");
    const frozen = storyByKey("colab::My Devil's Frontline", '-46-2-ws-1.txt');
    assert.equal(frozen?.name, 'Frozen');
    assert.deepEqual(frozen?.files, ['-46-2-ws-1.txt', '-46-2-ws-2.txt']);
    const backAlley = storyByKey("colab::My Devil's Frontline", '-46-9-5.txt');
    assert.equal(backAlley?.name, 'Girl in the Back Alley');
    assert.deepEqual(backAlley?.files, ['-46-9-5.txt', '-46-9-6.txt']);
    const knocks = storyByKey("colab::My Devil's Frontline", '-46-9-7.txt');
    assert.equal(knocks?.name, 'The One Who Knocks');
    assert.deepEqual(knocks?.files, ['-46-9-7.txt', '-46-9-8.txt']);
    assert.equal(storyByKey("colab::My Devil's Frontline", '-46-7-2.txt')?.name, 'Debt and Oath');
    assert.equal(storyByKey("colab::My Devil's Frontline", '-46-7-3.txt')?.name, 'The Journey Home');
    assert.equal(devil.stories.length, 24);

    const fixedOverride = PLAYLIST_STORY_OVERRIDES['main::EP. 13.8 Fixed Point'];
    assert.equal(fixedOverride.length, 37);
    assert.equal(raw.main.find((item) => item.name === 'EP. 13.8 Fixed Point')?.stories
      .some((story) => primary(story) === '-51-ext-1-1.txt'), true);
  });

  test('video names replace local MTL titles and German umlauts are restored', () => {
    assert.equal(storyByKey('main::EP. 15.3 Zero Charge', '-70-a-4.txt')?.name, 'Doppelgänger');
    assert.equal(raw.main.find((item) => item.name === 'EP. 15.3 Zero Charge')?.stories
      .some((story) => story.name === 'Doppelgaenger'), false);
    assert.equal(storyByKey('main::EP. 10.5 Singularity', '-16-4-1.txt')?.name, 'Stroke Dead-Center I');
    assert.equal(storyByKey('main::EP. 10.5 Singularity', '-17-14-1.txt')?.name, 'Minor Pieces Draw I');
    assert.equal(storyByKey('main::EP. 10.5 Singularity', '-16-8-4-point5627.txt')?.name, 'Compression Initiates I');
    assert.equal(storyByKey('main::EP. 10.5 Singularity', '-16-12-2first.txt')?.name, 'Re-Ignition I');
    assert.equal(storyByKey('colab::Bounty Feast', '-43-5-1.txt')?.name, 'Extraction Point');
    assert.equal(storyByKey('colab::Bounty Feast', '-43-b-1.txt')?.name, 'Chug It!');
    assert.equal(storyByKey('colab::Bounty Feast', '-43-a-1.txt')?.name, 'Connection Successful');
    const theater = chapter('colab', 'Dream Theater');
    assert.deepEqual(theater.stories.map((story) => story.name), [
      'No. 9', 'Kaleidoscope', 'New Fork', 'Twilight Stars',
      'Full-Length PlayⅠ', 'Full-Length PlayⅡ', 'Magic of Happiness', 'Agency Shooting Range',
      'Honest Pinocchio', 'Promised Dawn', 'Garden of Old', 'Hai capito',
      'That which must be protected', 'Perfect Harmony',
    ]);
    assert.equal(storyByKey('main::EP. 14 Slow Shock', '-58-1-a1.txt')?.name, 'In the Wild North');
    assert.equal(storyByKey('main::EP. 14 Slow Shock', '-58-2-r3.txt')?.name, 'Left Turn-Right Turn');
    assert.equal(storyByKey('main::EP. 13.9 Longitudinal Strain', '-54-o-7.txt')?.name, 'Door to First-Class Carriage');
    assert.equal(storyByKey('main::EP. 13.9 Longitudinal Strain', '-54-c-8point1.txt')?.name, 'Torna a Surriento');
    assert.equal(storyByKey('main::EP. 13.5 Mirror Stage', '-44-b3-2-1.txt')?.name, "Clothos' Thread I");
    assert.equal(storyByKey('main::EP. 13.5 Mirror Stage', '-44-a4-1.txt')?.name, "Schrödinger's cat");
    assert.equal(storyByKey('main::EP. 15.7 Roche Limit', '-75-a-2.txt')?.name, "Tokarev's Memory I");
    assert.equal(storyByKey('main::EP. 15.8 Virtual Pair', '-76-a-18.txt')?.name, "Reichenbach's Symphony II");
    assert.equal(storyByKey('main::EP. 1 Night Stage', '1-1-1n.txt')?.name, 'Petite Courier I');
    assert.equal(storyByKey('colab::Through the Looking-Glass', '-64-3-3.txt')?.name, 'Earl Grey Gin');
    assert.equal(storyByKey('main::EP. 15.9 Quantum Fluctuation', '-77-a-30.txt')?.name, '"Farewell To Tenderness"');
  });

  test('non-local video additions are not invented as nodes', () => {
    ['Trust', 'Nike II', 'Reflective Surface', 'Atropos\' Shears II',
      'La Fontaine\'s Fables', 'Sequence: 10876', 'New Blade Chronicles I',
      'The Room', 'Anna', 'Avec Nous!', 'Memory Fragment 01', 'Echo I',
    ].forEach((name) => {
      const scopedChapters: [keyof GfChaptersInfo, string][] = [
        ['main', 'EP. 10.5 Singularity'], ['main', 'EP. 11.5 Isomer'],
        ['main', 'EP. 11.75 Shattered Connexion'], ['main', 'EP. 13.25 Dual Randomness'],
        ['main', 'EP. 13.5 Mirror Stage'], ['main', 'EP. 13.8 Fixed Point'],
        ['main', 'EP. 14 Slow Shock'],
        ['main', 'EP. 15.1 The Summer Garden of Forking Paths'],
        ['main', 'EP. 15.8 Virtual Pair'], ['event', 'Butterfly in a Cocoon'],
        ['colab', 'Glory Day'], ['colab', 'Dream Theater'], ['colab', 'Lorenz Butterfly'],
      ];
      const inScope = scopedChapters.some(([type, chapterName]) => (
        chapter(type, chapterName).stories.some((story) => story.name === name)
      ));
      assert.equal(inScope, false, `${name} must not be invented`);
    });
    const all = Object.values(raw)
      .flatMap((list) => list.flatMap((item) => item.stories.map((story) => story.name)));
    // Old descriptive news bundle names are no longer used as node titles.
    assert.equal(all.includes('Aktuelle Kamera: The Bremen Disappearance'), false);
    assert.equal(all.includes("Shadowless's Farewell Broadcast"), false);
  });

  test('Mirror Stage news broadcasts are the 14 timestamp nodes from the video', () => {
    const mirror = chapter('main', 'EP. 13.5 Mirror Stage');
    const news = mirror.stories.filter((story) => story.files.some((file) => (
      /^-44-n-/.test(typeof file === 'string' ? file : file[0])
    )));
    assert.deepEqual(news.map((story) => story.name), [
      'AM 10:00', 'PM 08:03', 'PM 10:00', 'PM 04:35',
      'AM 10:00', 'PM 06:30', 'PM 11:07',
      'AM 10:00', 'PM 03:03', 'PM 11:01',
      'AM 08:06', 'AM 11:05', 'PM 06:09', 'PM 11:01',
    ]);
    assert.deepEqual(news.map((story) => story.files), [
      ['-44-n-0.txt'], ['-44-n-0-a.txt'], ['-44-n-1.txt'], ['-44-n-1-a.txt'],
      ['-44-n-2-1.txt'], ['-44-n-2-2.txt'], ['-44-n-2-a.txt'],
      ['-44-n-3-1.txt'], ['-44-n-3-a.txt'], ['-44-n-3-b.txt'],
      ['-44-n-4-a.txt'], ['-44-n-4-b.txt'], ['-44-n-4-c.txt'], ['-44-n-4-d.txt'],
    ]);
    assert.equal(mirror.stories.length, 95, '81 story nodes + 14 separate news broadcasts');
    assert.equal(news.some((story) => story.name === 'Aktuelle Kamera: The Bremen Disappearance'), false);
  });

  test('Poincare Recurrence nodes carry their video act title plus official stage label', () => {
    const poincare = chapter('main', 'EP. 13.75 Poincaré Recurrence');
    const titles = poincare.stories.map((story) => story.name);
    [
      'Decreasing Entropy ①', 'Decreasing Entropy ②', 'Decreasing Entropy ⑮',
      'Rekindling Starlight I', 'Rekindling Starlight XV',
      'Reversing Entropy IA', 'Reversing Entropy VIIA',
      'Falling Star Alpha', 'Falling Star Nu',
      'Darkest Decline 1', 'Darkest Decline 1010',
      'Endgame Chaos Pico', 'Endgame Chaos Tera',
    ].forEach((title) => assert.ok(titles.includes(title), `missing Poincare node ${title}`));
    assert.equal(titles.some((title) => /^[①-⑮]+$/.test(title)), false, 'no bare circled numbers');
    assert.ok(titles.includes('No. 10876'), 'named interludes keep their titles');
    assert.ok(titles.includes('The Black Tile Legend'));
    assert.equal(poincare.stories.length, 67);
  });

  test('collab chapters outside the playlist are curated too (Rabbit Hunt, Only Master)', () => {
    const rabbit = chapter('colab', 'Operation Rabbit Hunt');
    assert.deepEqual(rabbit.stories.map((story) => story.name), [
      'St. Elmo', 'T-Doll Annihilation', 'Hunting Game', 'Operation Rabbit Hunt',
    ]);
    assert.deepEqual(rabbit.stories.map((story) => story.files), [
      ['-8-1-1.txt', '-8-1-2first.txt'],
      ['-8-2-1.txt', '-8-2-2first.txt', '-8-2-2end.txt'],
      ['-8-3-1.txt', '-8-3-2first.txt'],
      ['-8-4-1.txt', '-8-4-2first.txt', '-8-4-2end.txt'],
    ]);
    const master = chapter('colab', 'Only Master');
    assert.deepEqual(master.stories.map((story) => story.name), [
      'The Honkai Descends', 'Curiousity Killed The Cat', 'Kiana Sorties',
      'Entry Forbidden', 'Inauspicious Lightning', 'Swelling Desire',
      'Resentment', 'If Only, One Day...',
    ]);
    assert.deepEqual(master.stories.map((story) => story.files), [
      ['-14-1-1.txt', '-14-1-4-point4968.txt', '-14-1-2first.txt'],
      ['-14-2-1.txt', '-14-2-2first.txt'],
      ['-14-3-1.txt', '-14-3-2first.txt'],
      ['-14-4-1.txt', '-14-4-2first.txt', '-14-4-2end.txt'],
      ['-15-1-1.txt', '-15-1-2first.txt'],
      ['-15-2-1.txt', '-15-2-2first.txt', '-15-2-2end.txt'],
      ['-15-3-1.txt', '-15-3-2first.txt'],
      ['-15-4-1.txt', '-15-4-2first.txt', '-15-4-2end.txt'],
    ]);
    // No duplicate story titles remain anywhere in the catalog except the
    // deliberate repeated video labels (Splinter Point, news timestamps, Bar Story).
    const allowedDuplicates = new Set([
      'EP. 10.5 Singularity|Splinter Point',
      'EP. 13.5 Mirror Stage|AM 10:00',
      'EP. 13.5 Mirror Stage|PM 11:01',
      'Valhalla|Bar Story',
      'Dolls|INSAS',
      // The Glistening Bloom reuses the five official activity-stage titles
      // across its different Day/Night location scenes.
      'The Glistening Bloom|Convenience Store - Welcome!',
      'The Glistening Bloom|Dance Studio - Head Up, Back Straight, Hip Turned',
      'The Glistening Bloom|Karaoke Box - Do-Re-Mi',
      'The Glistening Bloom|Bathhouse - Glup, Glup',
      'The Glistening Bloom|Fast Food Restaurant - Hiss, Sizzle, Whoosh',
    ]);
    const unexpected: string[] = [];
    Object.values(raw).forEach((list) => list.forEach((item) => {
      const names = item.stories.map((story) => story.name);
      new Set(names.filter((name, index) => names.indexOf(name) !== index)).forEach((name) => {
        if (!allowedDuplicates.has(`${item.name}|${name}`)) unexpected.push(`${item.name}: ${name}`);
      });
    }));
    assert.deepEqual(unexpected, []);
  });

  test('The Glistening Bloom separates every activity, ending and character lane', () => {
    const id = 'colab::The Glistening Bloom';
    const bloom = chapter('colab', 'The Glistening Bloom');
    const map = maps[id];
    const primaryFile = (story: { files: (string | string[])[] }) => (
      typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0]
    );

    // All 102 local scripts are real standalone stories; the old catalog
    // bundled the Day/Night alternatives and the 3-story character arcs.
    assert.equal(bloom.stories.length, 102);
    assert.equal(new Set(bloom.stories.map(primaryFile)).size, 102);
    assert.ok(bloom.stories.every((story) => (
      story.files.length === 1 && typeof story.files[0] === 'string'
    )));
    assert.deepEqual(bloom.stories.map((story) => story.name), [
      'From Griffin, With Love',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 1 – Noon',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 1 – Night',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 2 – Noon',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 2 – Night',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 3 – Noon',
      'Karaoke Box - Do-Re-Mi',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 3 – Night',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Day 4 – Noon',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 4 – Night',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 5 – Noon',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 5 – Night',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 6 – Noon',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Day 6 – Night',
      'Convenience Store - Welcome!',
      'Dance Studio - Head Up, Back Straight, Hip Turned',
      'Karaoke Box - Do-Re-Mi',
      'Bathhouse - Glup, Glup',
      'Fast Food Restaurant - Hiss, Sizzle, Whoosh',
      'Day 7 – Noon',
      'A Night of Laughter and Tears',
      'A Night of Neon Colors',
      'A Night of Rising Wind',
      'A Night of Grayish White',
      'A Loose Backdrop',
      "Don't Let the Music Stop, Dance Till You Drop",
      'The Distance from Shoulder to Shoulder',
      'Do Your Best, Part-Timer!',
      'Rush! To the Top!',
      'Inspiration! Springing Forth!',
      'Keep Clear!', 'Precious Treasure', 'Heart of the Cherry Blossom',
      'Rampaging Radio Show!', 'Rampaging Memories!', 'Rampage at the Graduation Ceremony',
      'Pavilion in the Rain', 'Moonlit Ocean', 'Dazzling Love',
      'Strangers in a Foreign Land', 'When Did the Moon Start Shining?', 'Drifting Apart in the Haze',
      'Traveler in Time', 'Sound of the Sea', 'Until the Sun Goes Down',
      'Perfect Strangers', 'Top Secret Agent', 'The Remains of the Day',
      'Night-Time Fantasia', 'Gift Giver', '"Please Don\'t Go"',
    ]);

    const edges = edgesOf(id);
    const edgeSet = new Set(edges);
    assert.equal(edges.length, 138);
    assert.deepEqual(map.groups, [[
      '-57-0-1.txt',
      '-57-y3-2.txt', '-57-x3-2.txt', '-57-a3-2.txt', '-57-c3-2.txt',
      '-57-w3-2.txt', '-57-l3-2.txt', '-57-d3-2.txt',
    ]]);
    assert.equal(PLAYLIST_TREES[id].edges.length, 138);

    const phases: [string, string, string[]][] = [
      ['-57-0-1.txt', '-57-1-1.txt', ['-57-d1-1.txt', '-57-a1-1.txt', '-57-c1-1.txt', '-57-w1-1.txt', '-57-x1-1.txt']],
      ['-57-1-1.txt', '-57-1-2.txt', ['-57-l1-2.txt', '-57-w1-2.txt', '-57-x1-2.txt', '-57-a1-2.txt', '-57-d1-2.txt']],
      ['-57-1-2.txt', '-57-2-1.txt', ['-57-d2-1.txt', '-57-x2-1.txt', '-57-y2-1.txt', '-57-c2-1.txt', '-57-l2-1.txt']],
      ['-57-2-1.txt', '-57-2-2.txt', ['-57-y2-2.txt', '-57-l2-2.txt', '-57-c2-2.txt', '-57-w2-2.txt', '-57-x2-2.txt']],
      ['-57-2-2.txt', '-57-3-1.txt', ['-57-d3-1.txt', '-57-l3-1.txt', '-57-y3-1.txt', '-57-w3-1.txt', '-57-x3-1.txt']],
      ['-57-3-1.txt', '-57-3-2.txt', ['-57-3-point1.txt', '-57-3-point2.txt']],
      ['-57-3-2.txt', '-57-4-1.txt', ['-57-y4-1.txt', '-57-a4-1.txt', '-57-c4-1.txt']],
      ['-57-4-1.txt', '-57-4-2.txt', ['-57-d4-2.txt', '-57-l4-2.txt', '-57-y4-2.txt', '-57-a4-2.txt', '-57-x4-2.txt']],
      ['-57-4-2.txt', '-57-5-1.txt', ['-57-d5-1.txt', '-57-l5-1.txt', '-57-a5-1.txt', '-57-w5-1.txt', '-57-x5-1.txt']],
      ['-57-5-1.txt', '-57-5-2.txt', ['-57-c5-2.txt', '-57-w5-2.txt', '-57-d5-2.txt', '-57-x5-2.txt', '-57-l5-2.txt']],
      ['-57-5-2.txt', '-57-6-1.txt', ['-57-d6-1.txt', '-57-a6-1.txt', '-57-c6-1.txt', '-57-w6-1.txt', '-57-x6-1.txt']],
      ['-57-6-1.txt', '-57-6-2.txt', ['-57-6-point2.txt', '-57-6-point1.txt']],
      ['-57-6-2.txt', '-57-7-1.txt', ['-57-y7-1.txt', '-57-a7-1.txt', '-57-l7-1.txt', '-57-d7-1.txt', '-57-w7-1.txt']],
    ];
    phases.forEach(([before, after, choices]) => {
      choices.forEach((choice) => {
        assert.ok(edgeSet.has(`${before}->${choice}`), `Bloom missing fork ${before}->${choice}`);
        assert.ok(edgeSet.has(`${choice}->${after}`), `Bloom missing merge ${choice}->${after}`);
      });
      assert.equal(edges.filter((edge) => edge.startsWith(`${before}->`)).length, choices.length);
    });

    const endings = [
      '-57-8-0.txt', '-57-8-1.txt', '-57-8-2.txt', '-57-8-3.txt', '-57-8-4.txt',
      '-57-8-5.txt', '-57-8-6.txt', '-57-8-7.txt', '-57-8-8.txt', '-57-8-9.txt',
    ];
    endings.forEach((ending) => {
      assert.ok(edgeSet.has(`-57-7-1.txt->${ending}`), `Bloom missing ending ${ending}`);
      assert.equal(edges.some((edge) => edge.startsWith(`${ending}->`)), false, `${ending} must be terminal`);
    });

    const lanes = [
      ['-57-y3-2.txt', '-57-y6-2.txt', '-57-y7-2.txt'],
      ['-57-x3-2.txt', '-57-x6-2.txt', '-57-x7-2.txt'],
      ['-57-a3-2.txt', '-57-a6-2.txt', '-57-a7-2.txt'],
      ['-57-c3-2.txt', '-57-c6-2.txt', '-57-c7-2.txt'],
      ['-57-w3-2.txt', '-57-w6-2.txt', '-57-w7-2.txt'],
      ['-57-l3-2.txt', '-57-l6-2.txt', '-57-l7-2.txt'],
      ['-57-d3-2.txt', '-57-d6-2.txt', '-57-d7-2.txt'],
    ];
    lanes.forEach(([first, second, third]) => {
      assert.ok(edgeSet.has(`${first}->${second}`));
      assert.ok(edgeSet.has(`${second}->${third}`));
      assert.equal(edges.some((edge) => edge.startsWith(`${first}->`) && !edge.endsWith(`->${second}`)), false);
      assert.equal(edges.some((edge) => edge.endsWith(`->${first}`)), false, `${first} is an optional-lane root`);
      assert.equal(edges.some((edge) => edge.startsWith(`${third}->`)), false, `${third} must be terminal`);
    });
    // No character lane crosses into another lane, an ending, or another chapter.
    const characterKeys = new Set(lanes.flat());
    const endingKeys = new Set(endings);
    edges.forEach((edge) => {
      const [source, target] = edge.split('->');
      const crossesLane = characterKeys.has(source)
        && (endingKeys.has(target) || !characterKeys.has(target));
      assert.equal(crossesLane, false);
    });
  });

  test('Isomer keeps EX chapters linearly between numbered stages and forks POV routes through hubs', () => {
    const id = 'main::EP. 11.5 Isomer';
    const isomer = chapter('main', 'EP. 11.5 Isomer');
    assert.equal(isomer.stories.length, 50, 'all local scripts remain separate story nodes');
    const nameOf = (key: string) => storyByKey(id, key)?.name;
    assert.equal(nameOf('-31-0-1.txt'), 'Souvenir');
    assert.equal(nameOf('-31-1a11-1.txt'), 'Illusory Peace I EX');
    assert.equal(nameOf('-31-1a21-1.txt'), 'Illusory Peace II EX');
    assert.equal(nameOf('-31-1b31-1.txt'), 'Cat and Mouse III EX');
    assert.equal(nameOf('-31-2a11-1.txt'), 'Faith of Blood I EX I');
    assert.equal(nameOf('-31-2a12-1.txt'), 'Faith of Blood I EX II');
    assert.equal(nameOf('-31-2a21-1.txt'), 'Faith of Blood II EX');
    assert.equal(nameOf('-31-2b11-1.txt'), 'Wolf and Owl I EX');
    assert.equal(nameOf('-31-3c21-1.txt'), 'Above the Hubbub II EX');
    assert.equal(nameOf('-31-3c61-1.txt'), 'Above the Hubbub VI EX I');
    assert.equal(nameOf('-31-3c62-1.txt'), 'Above the Hubbub VI EX II');
    assert.deepEqual(storyByKey(id, '-31-3c3-1.txt')?.files, [
      '-31-3c3-1.txt',
      'battleavg/-31-specialbattletips-1.txt',
      'battleavg/-31-specialbattletips-3.txt',
      'battleavg/-31-specialbattletips-4.txt',
      'battleavg/-31-specialbattletips-5.txt',
      'battleavg/-31-specialbattletips-6.txt',
      'battleavg/-31-specialbattletips-fly.txt',
      'battleavg/-31-specialbattletips-spdup.txt',
      'battleavg/-31-specialbattletips-lose.txt',
      'battleavg/-31-specialbattletips-victory.txt',
    ]);

    const edges = edgesOf(id);
    const edgeSet = new Set(edges);
    const map = maps[id];
    assert.equal(edges.length, 56);
    assert.deepEqual(map.groups, [['-31-0-1.txt']]);
    assert.deepEqual(map.virtualNodes, [
      { key: 'isomer-hub:part-2', label: 'Part II POV selector' },
      { key: 'isomer-hub:part-3', label: 'Part III POV selector' },
    ]);
    const routes: string[][] = [
      ['-31-1a1-1.txt', '-31-1a11-1.txt', '-31-1a2-1.txt', '-31-1a21-1.txt', '-31-1a3-1.txt', '-31-1a4-1.txt', '-31-1a5-1.txt'],
      ['-31-1b1-1.txt', '-31-1b2-1.txt', '-31-1b3-1.txt', '-31-1b31-1.txt', '-31-1b4-1.txt'],
      ['-31-1c1-1.txt', '-31-1c2-1.txt', '-31-1c3-1.txt', '-31-1c4-1.txt'],
      ['-31-2a1-1.txt', '-31-2a11-1.txt', '-31-2a12-1.txt', '-31-2a2-1.txt', '-31-2a21-1.txt', '-31-2a3-1.txt'],
      ['-31-2b1-1.txt', '-31-2b11-1.txt', '-31-2b2-1.txt', '-31-2b3-1.txt', '-31-2b4-1.txt'],
      ['-31-2c1-1.txt', '-31-2c2-1.txt'],
      ['-31-3a1-1.txt', '-31-3a2-1.txt', '-31-3a3-1.txt'],
      ['-31-3b1-1.txt', '-31-3b2-1.txt', '-31-3b3-1.txt', '-31-3b4-1.txt', '-31-3b5-1.txt', '-31-3b6-1.txt', '-31-3b7-1.txt'],
      ['-31-3c1-1.txt', '-31-3c2-1.txt', '-31-3c21-1.txt', '-31-3c3-1.txt', '-31-3c4-1.txt', '-31-3c5-1.txt', '-31-3c6-1.txt', '-31-3c61-1.txt', '-31-3c62-1.txt', '-31-4-1.txt'],
    ];
    routes.forEach((route) => {
      for (let i = 0; i + 1 < route.length; i += 1) {
        assert.ok(edgeSet.has(`${route[i]}->${route[i + 1]}`), `Isomer missing ${route[i]}->${route[i + 1]}`);
      }
      // No shortcut skips an EX chapter or any other linear continuation.
      route.slice(0, -2).forEach((source) => {
        assert.equal(edges.filter((edge) => edge.startsWith(`${source}->`)).length, 1);
      });
    });
    // Souvenir itself is the Part I POV fork; no separate Part I hub exists.
    routes.slice(0, 3).forEach((route) => assert.ok(edgeSet.has(`-31-0-1.txt->${route[0]}`)));
    assert.equal(edges.some((edge) => edge.includes('isomer-hub:part-1')), false);
    // Part I routes converge at the Part II selector, which splits the next POV routes.
    routes.slice(0, 3).forEach((route) => assert.ok(edgeSet.has(`${route.at(-1)}->isomer-hub:part-2`)));
    routes.slice(3, 6).forEach((route) => assert.ok(edgeSet.has(`isomer-hub:part-2->${route[0]}`)));
    routes.slice(3, 6).forEach((route) => assert.ok(edgeSet.has(`${route.at(-1)}->isomer-hub:part-3`)));
    routes.slice(6, 8).forEach((route) => assert.ok(edgeSet.has(`isomer-hub:part-3->${route[0]}`)));
    // Part III routes converge directly into Part IV's single finale lane.
    routes.slice(6, 8).forEach((route) => assert.ok(edgeSet.has(`${route.at(-1)}->-31-3c1-1.txt`)));
  });

  test('Permitted! Reloading... is the ten-chapter linear Elmo/IOP chain, without tutorial tips', () => {
    const id = 'event::Permitted! Reloading...';
    const chapterNames = [
      'Supplementary Testing', 'Call-to-Arms', 'Unexpected Development', 'Survival Margin',
      'Restart', 'Outsider Insight', 'New-Found Courage', 'Never Too Late',
      'On the Horizon', 'Revelations',
    ];
    const permitted = chapter('event', 'Permitted! Reloading...');
    assert.deepEqual(permitted.stories.map((story) => story.name), chapterNames);
    assert.deepEqual(
      permitted.stories.map((story) => story.files), (
        Array.from({ length: 10 }, (_, index) => [`-62-${index + 1}.txt`])
      ),
    );
    const edges = edgesOf(id);
    assert.equal(edges.length, 9);
    for (let index = 1; index < 10; index += 1) {
      assert.ok(edges.includes(`-62-${index}.txt->-62-${index + 1}.txt`));
    }
    assert.deepEqual(maps[id].groups, [['-62-1.txt']]);
    assert.equal(permitted.stories.some((story) => (
      story.files.some((file) => String(file).includes('Sangvis-Tutorial'))
    )), false, 'one-line combat tutorials are not narrative stages');
  });

  test('playlist trees encode real forks and meetings', () => {
    const eclipses = edgesOf('main::EP. 13.95 Eclipses & Saros');
    const eclipseChain = [
      '-56-1-a.txt', '-56-1-b.txt', '-56-2-0.txt', '-56-4-0.txt', '-56-5-a.txt', '-56-5-b.txt',
      '-56-6-0.txt', '-56-8-0.txt', '-56-9-a.txt', '-56-9-b.txt', '-56-10-0.txt', '-56-12-0.txt',
      '-56-13-a.txt', '-56-13-b.txt', '-56-14-0.txt', '-56-15-point3.txt', '-56-16-0.txt',
      '-56-17-a.txt', '-56-17-b.txt',
    ];
    assert.equal(eclipses.length, eclipseChain.length - 1);
    for (let i = 0; i + 1 < eclipseChain.length; i += 1) {
      assert.ok(eclipses.includes(`${eclipseChain[i]}->${eclipseChain[i + 1]}`));
    }
    assert.equal(edgesOf('main::EP. 13.95 Eclipses & Saros').some((edge) => /^-56-4-0\.txt->-56-5-b|^-56-16-0\.txt->-56-17-b/.test(edge)), false, 'no fork bypasses paired scenes');

    const devil = edgesOf("colab::My Devil's Frontline");
    [
      '-46-7-2.txt->-46-9-1.txt', '-46-7-2.txt->-46-9-3.txt',
      '-46-7-2.txt->-46-9-5.txt', '-46-7-2.txt->-46-9-7.txt',
      '-46-9-1.txt->-46-7-3.txt', '-46-9-3.txt->-46-7-3.txt',
      '-46-9-5.txt->-46-7-3.txt', '-46-9-7.txt->-46-7-3.txt',
      '-46-7-3.txt->-46-8-1.txt',
    ].forEach((edge) => assert.ok(devil.includes(edge), `My Devil missing ${edge}`));

    const strain = edgesOf('main::EP. 13.9 Longitudinal Strain');
    [
      // Bar Counter forks into three character lanes; each lane is a chain.
      '-54-o-3.txt->-54-a-1.txt', '-54-o-3.txt->-54-b-1.txt', '-54-o-3.txt->-54-c-1.txt',
      '-54-a-1.txt->-54-a-3.txt', '-54-a-3.txt->-54-a-4.txt', '-54-a-4.txt->-54-o-4.txt',
      '-54-b-1.txt->-54-b-3.txt', '-54-b-3.txt->-54-o-4.txt',
      '-54-c-1.txt->-54-c-3.txt', '-54-c-3.txt->-54-c-4.txt', '-54-c-4.txt->-54-o-4.txt',
      // Toilet forks into the second set of three character lanes.
      '-54-o-4.txt->-54-o-5.txt',
      '-54-o-5.txt->-54-a-5.txt', '-54-a-5.txt->-54-a-7.txt', '-54-a-7.txt->-54-o-6.txt',
      '-54-o-5.txt->-54-b-4.txt', '-54-b-4.txt->-54-b-5.txt',
      '-54-b-5.txt->-54-b-7.txt', '-54-b-7.txt->-54-o-6.txt',
      '-54-o-5.txt->-54-c-5.txt', '-54-c-5.txt->-54-c-7.txt',
      '-54-c-7.txt->-54-c-8point1.txt', '-54-c-8point1.txt->-54-o-6.txt',
      // Hanging Screen continues through its credits into Post-credits, then
      // forks into six character lanes, all ending at Vox Lux.
      '-54-o-15.txt->-54-o-15-postcredits.txt',
      '-54-o-15-postcredits.txt->-54-t-1.txt', '-54-t-1.txt->-54-t-2.txt', '-54-t-2.txt->-54-t-3.txt',
      '-54-t-3.txt->-54-t-4.txt', '-54-t-4.txt->-54-a-15.txt',
      '-54-o-15-postcredits.txt->-54-p-1.txt', '-54-p-1.txt->-54-p-2.txt', '-54-p-2.txt->-54-p-3.txt',
      '-54-p-3.txt->-54-a-15.txt',
      '-54-o-15-postcredits.txt->-54-k-1.txt', '-54-k-1.txt->-54-k-2.txt', '-54-k-2.txt->-54-k-3.txt',
      '-54-k-3.txt->-54-k-4.txt', '-54-k-4.txt->-54-a-15.txt',
      '-54-o-15-postcredits.txt->-54-d-1.txt', '-54-d-1.txt->-54-d-2.txt', '-54-d-2.txt->-54-d-3.txt',
      '-54-d-3.txt->-54-d-4.txt', '-54-d-4.txt->-54-a-15.txt',
      '-54-o-15-postcredits.txt->-54-w-1.txt', '-54-w-1.txt->-54-w-2.txt', '-54-w-2.txt->-54-w-3.txt',
      '-54-w-3.txt->-54-w-4.txt', '-54-w-4.txt->-54-a-15.txt',
      '-54-o-15-postcredits.txt->-54-n-1.txt', '-54-n-1.txt->-54-n-2.txt', '-54-n-2.txt->-54-n-3.txt',
      '-54-n-3.txt->-54-a-15.txt',
    ].forEach((edge) => assert.ok(strain.includes(edge), `Longitudinal missing ${edge}`));
    // Tracks within a character lane are sequential, not siblings fanned
    // directly from the fork node.
    [
      '-54-o-3.txt->-54-a-3.txt', '-54-o-3.txt->-54-c-4.txt',
      '-54-o-5.txt->-54-a-7.txt', '-54-o-5.txt->-54-c-8point1.txt',
      '-54-o-15.txt->-54-t-2.txt', '-54-o-15.txt->-54-d-4.txt',
      '-54-t-1.txt->-54-a-15.txt', '-54-d-1.txt->-54-a-15.txt',
    ].forEach((edge) => assert.equal(strain.includes(edge), false, `Longitudinal wrong flat fan ${edge}`));

    const slow = edgesOf('main::EP. 14 Slow Shock');
    [
      // Five perspective lanes: Black Iris is its own lane; the other four
      // are continuous chains of artwork stages converging at Tree of Life.
      '-58-start.txt->-58-2-r1.txt',
      '-58-1-a1.txt->-58-1-a2.txt', '-58-1-a2.txt->-58-1-a4.txt', '-58-1-a4.txt->-58-1-a6.txt',
      '-58-1-a6.txt->-58-1-a7.txt', '-58-1-a7.txt->-58-2-r1.txt',
      '-58-1-b1.txt->-58-1-b3.txt', '-58-1-b3.txt->-58-1-b5.txt', '-58-1-b5.txt->-58-1-b6.txt',
      '-58-1-b6.txt->-58-2-r1.txt',
      '-58-1-c1.txt->-58-1-c2.txt', '-58-1-c2.txt->-58-1-c3.txt', '-58-1-c3.txt->-58-1-c4.txt',
      '-58-1-c4.txt->-58-1-c6.txt', '-58-1-c6.txt->-58-1-c8.txt', '-58-1-c8.txt->-58-2-r1.txt',
      '-58-1-d1.txt->-58-1-d2.txt', '-58-1-d2.txt->-58-1-d3-point1.txt',
      '-58-1-d3-point1.txt->-58-1-d4.txt', '-58-1-d4.txt->-58-1-d5.txt',
      '-58-1-d5.txt->-58-1-d6-point1.txt', '-58-1-d6-point1.txt->-58-1-d7.txt',
      '-58-1-d7.txt->-58-2-r1.txt',
      // Then the straight shared trunk.
      '-58-2-r1.txt->-58-2-t1.txt', '-58-2-t1.txt->-58-2-t2.txt',
    ].forEach((edge) => assert.ok(slow.includes(edge), `Slow Shock missing ${edge}`));
    assert.equal(slow.length, 59);
    assert.equal(
      slow.some((edge) => /^-58-1-a1\.txt->-58-1-a[467]\.txt$/.test(edge)),
      false,
      'a lane root must not fan directly to every track',
    );

    const lorenz = edgesOf('colab::Lorenz Butterfly');
    assert.equal(lorenz.filter((edge) => edge.startsWith('-73-a-24.txt->')).length, 9);

    // Locally verified hand-authored gameplay branching stays intact.
    const singularity = edgesOf('main::EP. 10.5 Singularity', true);
    assert.ok(singularity.includes('-16-3-1.txt->-16-4-1.txt'));
    assert.ok(singularity.includes('-16-3-1.txt->-16-8-4-point5627.txt'));
    assert.ok(singularity.includes('-17-4-1.txt->-17-5-2first.txt'));
    assert.ok(singularity.includes('-17-4-1.txt->-17-6-2first.txt'));
    [
      '-16-7-2first.txt->-16-16-1.txt',
      '-16-10-1.txt->-16-11-2first.txt',
      '-16-11-2first.txt->-16-16-1.txt',
      '-16-10-1.txt->-16-12-2first.txt',
      '-16-15-2first.txt->-16-16-1.txt',
      '-17-5-2first.txt->-17-18-1.txt',
      '-17-9-2first.txt->-17-18-1.txt',
      '-17-1-1.txt->-17-10-1.txt',
      '-17-12-2first.txt->-17-13-1.txt',
      '-17-13-1.txt->-17-18-1.txt',
      '-17-12-2first.txt->-17-14-1.txt',
      '-17-17-1.txt->-17-18-1.txt',
    ].forEach((edge) => assert.ok(singularity.includes(edge), `Singularity missing ${edge}`));
    // The train battle node is the post-credits episode, not a stop between
    // Messenger and the second Splinter Point.
    [
      '-16-16-1.txt->-17-1-1.txt',
      '-18-6-1.txt->battleavg/-18-day3-6b.txt',
      'battleavg/-18-day3-6b.txt->-18-7-1.txt',
      '-18-7-1.txt->-18-8-1.txt',
    ].forEach((edge) => assert.ok(singularity.includes(edge), `Singularity missing ${edge}`));
    assert.equal(singularity.includes('-16-16-1.txt->battleavg/-18-day3-6b.txt'), false);
    assert.equal(singularity.includes('battleavg/-18-day3-6b.txt->-17-1-1.txt'), false);
    assert.equal(singularity.length, 46);
    assert.ok(maps['main::EP. 10.5 Singularity'], 'Singularity playlist tree is published');
  });

  test('plain-arrow orders follow the video/interpreter interleaving', () => {
    const keys = (id: string) => maps[id].edges.map((edge) => edge.target);
    const cartesian = ['-69-a-2.txt', ...keys('main::EP. 15.2 Cartesian Theater')];
    assert.equal(cartesian.indexOf('-69-s-1.txt'), cartesian.indexOf('-69-a-4.txt') + 1);
    assert.equal(cartesian.indexOf('-69-s-2.txt'), cartesian.indexOf('-69-a-8.txt') + 1);
    const kernel = ['-74-a-0.txt', ...keys('main::EP. 15.6 Convolutional Kernel')];
    assert.equal(kernel.indexOf('-74-s-1.txt'), kernel.indexOf('-74-a-0.txt') + 1);
    assert.equal(kernel.indexOf('-74-s-7.txt'), kernel.indexOf('-74-a-30.txt') + 1);
    const quantum = ['-77-a-2.txt', ...keys('main::EP. 15.9 Quantum Fluctuation')];
    assert.deepEqual(quantum, [
      '-77-a-2.txt', '-77-a-4.txt', '-77-a-6.txt', '-77-a-8.txt',
      '-77-a-10.txt', '-77-a-12.txt', '-77-a-14.txt', '-77-a-16.txt',
      '-77-a-18.txt', '-77-a-20.txt', '-77-a-22.txt', '-77-a-24.txt',
      '-77-a-26.txt', '-77-a-28.txt', '-77-a-30.txt', '-77-a-32.txt',
      '-77-a-34.txt', '-77-a-44.txt', '-77-a-46.txt',
      '-77-a-46-postcredits.txt', '-77-a-48.txt',
    ]);
    const dual = [...maps['main::EP. 13.25 Dual Randomness'].edges]
      .map((edge) => edge.target);
    assert.ok(dual.indexOf('-41-1-2.txt') < dual.indexOf('-41-2-1first.txt'));
    assert.ok(dual.indexOf('-41-3-7.txt') < dual.indexOf('-41-4-1first.txt'));
    const bounty = ['-43-0-1.txt', ...maps['colab::Bounty Feast'].edges.map((edge) => edge.target)];
    assert.ok(bounty.indexOf('-43-a-1.txt') < bounty.indexOf('-43-d-1.txt'));
    assert.ok(bounty.indexOf('-43-e-2.txt') < bounty.indexOf('-43-c-1.txt'));
    assert.equal(PLAYLIST_TREES['main::EP. 13.8 Fixed Point'].edges.length, 37);
  });
});
