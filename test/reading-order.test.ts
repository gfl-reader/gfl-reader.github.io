import { assert, describe, test } from 'vitest';

import type { Chapter, GfChaptersInfo, Story } from '../src/types/assets';
import {
  READING_ORDER, additionalChapters, mangaBundleKeys, resolveReadingOrder,
} from '../src/story/readingOrder';
import { Navigation } from '../src/story/navigation';
import { readingEntryIsSideBranch, readingEntryTitle } from '../src/story/display';

function story(files: string[], name = files[0]): Story {
  return { name, description: '', files };
}

function chapter(name: string, stories: Story[]): Chapter {
  return { name, description: '', stories };
}

const chapters: GfChaptersInfo = {
  main: [
    chapter('Prologue', [story(['prologue.txt'])]),
    chapter('EP. 0 Chapter 0', [story(['0-1.txt'])]),
    chapter('EP. 1 Awakening', [story(['1-1.txt'])]),
    chapter('EP. 2 Echo', [story(['2-1.txt'])]),
    chapter('EP. 4 Message', [story(['4-1.txt'])]),
    chapter('EP. 5 Kindling', [story(['5-1.txt'])]),
    chapter('EP. 5.5 Operation Cube', [story(['5.5-1.txt'])]),
    chapter('EP. 7.5 Arctic Warfare', [story(['arctic-1.txt'])]),
    chapter('EP. 7.75 Blindfold Theorem', [story(['blindfold-1.txt'])]),
    chapter('EP. 10.5 Singularity', [
      story(['-16-2-1.txt']),
      story(['-16-3-1.txt']),
      story(['-16-8-4-point5627.txt']),
      story(['-16-4-1.txt']),
      story(['-16-9-2first.txt']),
    ]),
  ],
  event: [chapter('Butterfly in a Cocoon', [story(['butterfly.txt'])])],
  colab: [],
  upgrading: [
    chapter('ST AR-15', [story(['memoir/star.txt'])]),
    chapter('M4A1', [story(['memoir/m4a1.txt'])]),
    chapter('M4 SOPMOD II', [story(['memoir/sopmod.txt'])]),
  ],
  bonding: [],
  anniversary: [],
  anniversary5: [],
  anniversary4: [],
  anniversary3: [],
  help: [],
  skin: [],
};

describe('reading order', () => {
  test('every entry has a saga and a title', () => {
    READING_ORDER.forEach((entry) => {
      assert.ok(entry.title.length > 0);
      assert.ok(entry.saga.length > 0);
    });
  });

  test('matches chapters by campaign number', () => {
    const resolved = resolveReadingOrder(chapters);
    const chapter2 = resolved.find((entry) => entry.title === 'Chapter 2');
    assert.equal(chapter2?.chapters[0]?.name, 'EP. 2 Echo');
    const cube = resolved.find((entry) => entry.title === 'Operation Cube');
    assert.equal(cube?.chapters[0]?.name, 'EP. 5.5 Operation Cube');
  });

  test('manga read bundle excludes Arctic Warfare and Operation Cube Plus', () => {
    const resolved = resolveReadingOrder(chapters);
    const arctic = resolved.find((entry) => entry.title === 'Arctic Warfare');
    const cubePlus = resolved.find((entry) => entry.title === 'Operation Cube+');
    assert.equal(arctic?.chapters[0]?.name, 'EP. 7.5 Arctic Warfare');
    assert.equal(cubePlus?.chapters[0]?.name, 'EP. 7.75 Blindfold Theorem');
    assert.equal(arctic?.mangaBundle, false);
    assert.equal(cubePlus?.mangaBundle, false);
    const keys = mangaBundleKeys(resolved);
    assert.ok(keys.includes('1-1.txt'));
    assert.ok(keys.includes('5.5-1.txt'));
    assert.ok(!keys.includes('arctic-1.txt'));
    assert.ok(!keys.includes('blindfold-1.txt'));
    // Neural upgrades are also outside the manga read bundle.
    assert.ok(!keys.includes('memoir/m4a1.txt'));
    // The entries remain visible in the reading order.
    assert.ok(arctic && cubePlus);
  });

  test('matches chapters by name, including MOD stories', () => {
    const resolved = resolveReadingOrder(chapters);
    assert.equal(
      resolved.find((entry) => entry.title === 'Opening')?.chapters[0]?.name,
      'Prologue',
    );
    assert.equal(
      resolved.find((entry) => entry.title === 'ST AR-15 MOD')?.chapters[0]?.name,
      'ST AR-15',
    );
    assert.equal(
      resolved.find((entry) => entry.title === 'M4A1 MOD')?.chapters[0]?.name,
      'M4A1',
    );
  });

  test('unmatched entries stay in the list without chapters', () => {
    const resolved = resolveReadingOrder(chapters);
    const missing = resolved.find((entry) => entry.title === 'Roche Limit');
    assert.ok(missing);
    assert.equal(missing?.chapters.length, 0);
    assert.equal(missing?.keys.length, 0);
  });

  test('additional content keeps the uncovered chapters classified', () => {
    const resolved = resolveReadingOrder(chapters);
    const additional = additionalChapters(chapters, resolved);
    const names = additional.flatMap((group) => group.chapters.map((c) => c.name));
    assert.ok(names.includes('Butterfly in a Cocoon'));
    assert.ok(!names.includes('EP. 1 Awakening'));
  });
});

describe('navigation', () => {
  const nav = new Navigation(chapters);

  test('indexes every playable file key', () => {
    assert.equal(nav.getEntry('1-1.txt')?.chapter.name, 'EP. 1 Awakening');
    assert.equal(nav.getEntry('-16-8-4-point5627.txt')?.chapter.name, 'EP. 10.5 Singularity');
  });

  test('follows unread stage graph branches first', () => {
    const unread = new Set(['-16-4-1.txt', '-16-8-4-point5627.txt']);
    const next = nav.findNextUnread('-16-3-1.txt', (key) => !unread.has(key));
    assert.equal(next?.key, '-16-4-1.txt');
  });

  test('walks back up the tree to a skipped branch', () => {
    const next = nav.findNextUnread(
      '-16-4-1.txt',
      (key) => key !== '-16-8-4-point5627.txt',
    );
    assert.equal(next?.key, '-16-8-4-point5627.txt');
  });

  test('moves to the next reading order chapter when a chapter is finished', () => {
    const next = nav.findNextUnread('1-1.txt', (key) => key !== '2-1.txt');
    assert.equal(next?.key, '2-1.txt');
  });

  test('falls back to the selection order for unlisted chapters', () => {
    const next = nav.findNextUnread('butterfly.txt', (key) => key !== 'memoir/star.txt');
    assert.equal(next?.key, 'memoir/star.txt');
  });

  test('nextInOrder follows the curated order', () => {
    assert.equal(nav.nextInOrder('1-1.txt')?.key, '2-1.txt');
  });

  test('first unread key of a reading entry', () => {
    const entry = nav.readingOrder.find((e) => e.title === 'Chapter 2');
    assert.ok(entry);
    assert.equal(
      nav.firstKeyOfReadingEntry(entry!, () => false),
      '2-1.txt',
    );
  });

  test('reading-order MOD titles use the canonical Neural Upgrade gun names', () => {
    const resolved = resolveReadingOrder(chapters);
    const sopmod = resolved.find((entry) => entry.chapterType === 'upgrading'
      && entry.chapters[0]?.name === 'M4 SOPMOD II');
    assert.ok(sopmod);
    assert.equal(readingEntryTitle(sopmod!), 'M4 SOPMOD II MOD');
  });
});

describe('reading order side branches', () => {
  test('Neural Upgrade keys and minor-event backstories hang off the main spine', () => {
    const resolved = resolveReadingOrder(chapters);
    const branches = READING_ORDER.filter((entry) => readingEntryIsSideBranch(entry));
    assert.ok(branches.length > 0);
    assert.ok(branches.every((entry) => (
      entry.chapterType === 'upgrading'
      || entry.nightStage
      || entry.title === 'Maze Guess'
      || entry.title === 'Lost in Thoughts'
    )));
    assert.equal(
      resolved.find((entry) => entry.title === 'ST AR-15 MOD')?.chapterType,
      'upgrading',
    );
    assert.equal(readingEntryIsSideBranch(resolved[0]), false);
    assert.equal(
      readingEntryIsSideBranch(READING_ORDER.find((entry) => entry.title === 'Maze Guess')!),
      true,
    );
  });
});
