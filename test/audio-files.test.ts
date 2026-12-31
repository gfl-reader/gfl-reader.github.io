import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import type { GfChaptersInfo } from '../src/types/assets';
import {
  readingEntryIsSideBranch, readingEntryKicker, readingEntryLabel, readingEntryTitle,
  readingEntryIsAudioFiles,
} from '../src/story/display';
import { mandatoryReadingKeys, readingEntryIsOptional, resolveReadingOrder } from '../src/story/readingOrder';

const rawChapters = JSON.parse(
  fs.readFileSync('src/assets/chapters.json', 'utf8'),
) as GfChaptersInfo;
const rawMaps = JSON.parse(
  fs.readFileSync('src/data/storyline-maps.json', 'utf8'),
) as {
  chapters: Record<string, { groups: string[][]; edges: { source: string; target: string }[] }>;
};
const rawLineCounts = JSON.parse(
  fs.readFileSync('src/data/story-line-counts.json', 'utf8'),
) as { en: Record<string, number>; zh: Record<string, number> };

const AUDIO_FILES = [
  '001', '002', '003', '004', '005', '006', '007', '008', '009', '010',
  '011', '012', '013', '014', '016', '017', '018', '019',
];

describe('Deep Dive Audio Files chapter', () => {
  test('sits immediately after Deep Dive in the main-story catalog', () => {
    const { main } = rawChapters;
    const deepDive = main.findIndex((chapter) => chapter.name === 'EP. 8.5 Deep Dive');
    assert.ok(deepDive >= 0);
    const audio = main.findIndex((chapter) => chapter.name === 'EP. 8.5 Audio Files');
    assert.equal(audio, deepDive + 1);
    const chapters = main[audio];
    assert.deepEqual(
      chapters.stories.map((story) => story.name),
      AUDIO_FILES.map((number) => `Audio File #${number}`),
    );
    chapters.stories.forEach((story) => {
      assert.equal(story.files.length, 1, `${story.name} is one standalone clip`);
      const [file] = story.files as string[];
      assert.match(file, /^-85-audio-\d{3}\.txt$/);
      assert.ok(fs.existsSync(`public/stories/${file}`), `${file} exists on disk`);
    });
    // Audio File #015 has no recovered transcript, so it is not stubbed.
    assert.equal(
      chapters.stories.some((story) => story.name === 'Audio File #015'),
      false,
    );
  });

  test('every clip is its own map node in numeric order (no #016 to #019 jump)', () => {
    const map = rawMaps.chapters['main::EP. 8.5 Audio Files'];
    assert.ok(map);
    assert.deepEqual(map.groups, [['-85-audio-001.txt']]);
    const edges = map.edges.map((edge) => `${edge.source}->${edge.target}`);
    const expected = AUDIO_FILES.map((number) => `-85-audio-${number}.txt`);
    assert.equal(edges.length, expected.length - 1);
    for (let i = 0; i + 1 < expected.length; i += 1) {
      assert.ok(edges.includes(`${expected[i]}->${expected[i + 1]}`), `${expected[i]} -> next`);
    }
    assert.equal(edges.includes('-85-audio-016.txt->-85-audio-019.txt'), false);
    assert.ok(edges.includes('-85-audio-016.txt->-85-audio-017.txt'));
    assert.ok(edges.includes('-85-audio-017.txt->-85-audio-018.txt'));
    assert.ok(edges.includes('-85-audio-018.txt->-85-audio-019.txt'));
  });

  test('all clips have prose weights so the reading progress bar works', () => {
    AUDIO_FILES.forEach((number) => {
      const key = `-85-audio-${number}.txt`;
      assert.ok((rawLineCounts.en[key] ?? 0) > 0, `${key} has EN line weight`);
    });
  });

  test('is a mandatory blue reading-order side chapter right after Deep Dive', () => {
    const resolved = resolveReadingOrder(rawChapters);
    const deepDive = resolved.find((entry) => entry.title === 'Deep Dive');
    const audio = resolved.find((entry) => entry.chapters[0]?.name === 'EP. 8.5 Audio Files');
    if (!deepDive) throw new Error('missing Deep Dive reading entry');
    if (!audio) throw new Error('missing Audio Files reading entry');
    assert.ok(audio.index > deepDive.index);
    assert.equal(audio.optional, undefined);
    assert.equal(readingEntryIsOptional(audio), false);
    assert.ok(mandatoryReadingKeys(resolved).includes('-85-audio-001.txt'));
    assert.equal(readingEntryIsSideBranch(audio), true);
    assert.equal(readingEntryIsAudioFiles(audio), true);
    assert.equal(audio.nightStage, true);
    assert.equal(audio.mangaBundle, false);
    assert.equal(readingEntryKicker(audio), 'Chapter 8.5');
    assert.equal(readingEntryTitle(audio), 'Audio Files');
    assert.equal(readingEntryLabel(audio), 'Chapter 8.5 - Audio Files');
    // The chapter card uses kicker + title to render "CH.8.5 Audio Files".
    assert.equal(audio.keys.length, 18);
  });

  test('has a default cover chosen from a frequently used Deep Dive background', () => {
    const choices = JSON.parse(
      fs.readFileSync('src/data/cover-choices.json', 'utf8'),
    ) as Record<string, string>;
    const cover = choices['EP. 8.5 Audio Files'];
    assert.ok(cover, 'explicit cover choice exists');
    // The lightweight Pages checkout omits the ignored image mirror.
    if (fs.existsSync('public/images/background/black.png')) {
      assert.ok(fs.existsSync(`public${cover}`), `cover asset ${cover} exists`);
    }
    assert.equal(cover, '/images/background/metro.png');
  });
});
