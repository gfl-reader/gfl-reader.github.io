import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import type { Chapter, GfChaptersInfo, Story } from '../src/types/assets';
import {
  READING_ORDER, READING_ORDER_ARC_SAGAS, READING_ORDER_BONUS_SAGA,
  READING_ORDER_SAGAS, additionalChapters, mandatoryReadingKeys, mangaBundleKeys,
  nextUnfinishedReadingEntry, readingEntryIsOptional, resolveReadingOrder,
} from '../src/story/readingOrder';
import { Navigation } from '../src/story/navigation';
import {
  chapterCardKicker, chapterCardTitle, readingEntryIsAudioFiles, readingEntryIsNightStage,
  readingEntryIsSideBranch, readingEntryKicker, readingEntryLabel, readingEntryTitle,
} from '../src/story/display';

function story(files: string[], name = files[0]): Story {
  return { name, description: '', files };
}

function chapter(name: string, stories: Story[]): Chapter {
  return { name, description: '', stories };
}

function modChapter(name: string, file: string): Chapter {
  return chapter(name, [story([file])]);
}

const ARC_MODS = [
  'ST AR-15', 'M4A1', 'UMP45', 'M4 SOPMOD II', 'UMP9', 'HK416',
  'M950A', 'M500', 'RO635', 'G11', 'AN-94', 'AK-15', 'AK-12', 'Tokarev',
];
// GFL2-returning characters not already placed as MOD cards in the arcs.
const BONUS_MODS = [
  'Mosin-Nagant', 'Nagant Revolver', 'Stechkin', 'SPAS-12', 'G36', 'KSVK',
  'PPSh-41', 'Suomi', 'MP5', 'Type 97 Shotgun', 'DP-12', 'Welrod MkII',
];
const LIBRARY_MODS = ['AS Val', 'IDW', 'Lee-Enfield', 'SV-98', 'Type 56-1'];
const chapters: GfChaptersInfo = {
  main: [
    chapter('Prologue', [story(['prologue.txt'])]),
    chapter('EP. 0 Seed', [story(['0-1.txt'])]),
    chapter('EP. 1 Awakening', [story(['1-1.txt'])]),
    chapter('EP. 1 Night Stage', [story(['1-night-1.txt'], 'Petite Courier I')]),
    chapter('EP. 2 Echo', [story(['2-1.txt'])]),
    chapter('EP. 2 Night Stage', [story(['2-night-1.txt'], 'Professional Help I')]),
    chapter('EP. 3 Silence', [story(['3-1.txt'])]),
    chapter('EP. 3 Night Stage', [story(['3-night-1.txt'], 'Anonymous Rescue I')]),
    chapter('EP. 4 Message', [story(['4-1.txt'])]),
    chapter('EP. 4 Night Stage', [story(['4-night-1.txt'], 'One-Week Teammates I')]),
    chapter('EP. 5 Kindling', [story(['5-1.txt'])]),
    chapter('EP. 5 Night Stage', [story(['5-night-1.txt'], 'Peculiar Vendor I')]),
    chapter('EP. 5.5 Operation Cube', [story(['5.5-1.txt'])]),
    chapter('EP. 6 Comet', [story(['6-1.txt'])]),
    chapter('EP. 6 Night Stage', [story(['6-night-1.txt'], 'People in the Flask I')]),
    chapter('EP. 7 Partner', [story(['7-1.txt'])]),
    chapter('EP. 7 Night Stage', [story(['7-night-1.txt'], 'One-Sided Memory I')]),
    chapter('EP. 7.5 Arctic Warfare', [story(['arctic-1.txt'])]),
    chapter('EP. 7.75 Blindfold Theorem', [story(['blindfold-1.txt'])]),
    chapter('EP. 8 Spark', [story(['8-1.txt'])]),
    chapter('EP. 8 Night Stage', [story(['8-night-1.txt'], 'Eagle and Jackdaw I')]),
    chapter('EP. 8.5 Deep Dive', [story(['8.5-1.txt'])]),
    chapter('EP. 8.5 Audio Files', [story(['-85-audio-001.txt'], 'Audio File #001')]),
    chapter('EP. 9 Lost', [story(['9-1.txt'])]),
    chapter('EP. 9 Night Stage', [story(['9-night-1.txt'], 'The Way Back is Paved with Light I')]),
    chapter('EP. 10 Purgatory', [story(['10-1.txt'])]),
    chapter('EP. 10 Night Stage', [story(['10-night-1.txt'], 'The Battlefield without Her IV')]),
    chapter('EP. 10.5 Singularity', [
      story(['-16-2-1.txt']),
      story(['-16-3-1.txt']),
      story(['-16-8-4-point5627.txt']),
      story(['-16-4-1.txt']),
      story(['-16-9-2first.txt']),
    ]),
    chapter('EP. 10.75 Continuum Turbulence', [story(['10.75-1.txt'])]),
    chapter('EP. 11 The Hunt', [story(['11-1.txt'])]),
    chapter('EP. 11.5 Isomer', [story(['11.5-1.txt'])]),
    chapter('EP. 11.75 Shattered Connexion', [story(['11.75-1.txt'])]),
    chapter('EP. 12 Gasp', [story(['12-1.txt'])]),
    chapter('EP. 12.5 Polarized Light', [story(['12.5-1.txt'])]),
    chapter('EP. 13 The Oblivione', [story(['13-1.txt'])]),
    chapter('EP. 13.25 Dual Randomness', [story(['13.25-1.txt'])]),
    chapter('EP. 13.5 Mirror Stage', [story(['13.5-1.txt'])]),
    chapter('EP. 13.75 Poincaré Recurrence', [story(['13.75-1.txt'])]),
    chapter('EP. 13.8 Fixed Point', [story(['13.8-1.txt'])]),
    chapter('EP. 13.9 Longitudinal Strain', [story(['13.9-1.txt'])]),
    chapter('EP. 13.95 Eclipses & Saros', [story(['13.95-1.txt'])]),
    chapter('EP. 14 Slow Shock', [story(['14-1.txt'])]),
    chapter('EP. 15.1 The Summer Garden of Forking Paths', [story(['15.1-1.txt'])]),
    chapter('EP. 15.2 Cartesian Theater', [story(['15.2-1.txt'])]),
    chapter('EP. 15.3 Zero Charge', [story(['15.3-1.txt'])]),
    chapter('EP. 15.4 Angular Gyrus', [story(['15.4-1.txt'])]),
    chapter('EP. 15.5 Isolation Forest', [story(['15.5-1.txt'])]),
    chapter('EP. 15.6 Convolutional Kernel', [story(['15.6-1.txt'])]),
    chapter('EP. 15.7 Roche Limit', [story(['15.7-1.txt'])]),
    chapter('EP. 15.8 Virtual Pair', [story(['15.8-1.txt'])]),
    chapter('EP. 15.9 Quantum Fluctuation', [story(['15.9-1.txt'])]),
  ],
  event: [
    chapter('Butterfly in a Cocoon', [story(['butterfly.txt'])]),
    chapter('Maze Guess', [story(['maze.txt'])]),
    chapter('Lost in Thoughts', [story(['lost.txt'])]),
  ],
  colab: [],
  upgrading: [
    modChapter('ST AR-15', 'memoir/star.txt'),
    modChapter('M4A1', 'memoir/m4a1.txt'),
    ...ARC_MODS.filter((name) => name !== 'ST AR-15' && name !== 'M4A1').map((name) => (
      modChapter(
        name,
        name === 'M4 SOPMOD II' ? 'memoir/sopmod.txt'
          : `memoir/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`,
      )
    )),
    ...BONUS_MODS.map((name) => (
      modChapter(name, `memoir/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`)
    )),
    ...LIBRARY_MODS.map((name) => (
      modChapter(name, `memoir/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`)
    )),
    modChapter('Type 56', 'memoir/type-56.txt'),
  ],
  bonding: [],
  anniversary: [],
  anniversary5: [],
  anniversary4: [],
  anniversary3: [],
  help: [],
  skin: [],
};

function titlesInSaga(resolved: ReturnType<typeof resolveReadingOrder>, saga: string) {
  return resolved.filter((entry) => entry.saga === saga).map((entry) => entry.title);
}

function bonusModTitles() {
  return BONUS_MODS.map((name) => `${name} MOD`);
}

describe('reading order', () => {
  test('every entry has a saga and a title', () => {
    READING_ORDER.forEach((entry) => {
      assert.ok(entry.title.length > 0);
      assert.ok(entry.saga.length > 0);
    });
  });

  test('uses the six requested arc splits and order', () => {
    assert.deepEqual([...READING_ORDER_SAGAS], [
      'Sangvis Ferri Arc',
      'KCCO Arc',
      'Berlin Arc',
      'Avernus Arc',
      'Frankfurt Arc',
      'Pre-GFL2 Bonus Content',
    ]);
    assert.equal(READING_ORDER_BONUS_SAGA, 'Pre-GFL2 Bonus Content');
    assert.deepEqual([...READING_ORDER_ARC_SAGAS], [
      'Sangvis Ferri Arc', 'KCCO Arc', 'Berlin Arc', 'Avernus Arc',
      'Frankfurt Arc',
    ]);
    const resolved = resolveReadingOrder(chapters);
    assert.deepEqual(titlesInSaga(resolved, 'Sangvis Ferri Arc'), [
      'Prologue', 'Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4',
      'Chapter 0', 'Chapter 5', 'Operation Cube', 'Chapter 6',
      'One-Week Teammates', 'Chapter 7', 'Arctic Warfare', 'Operation Cube+',
      'Chapter 8', 'Chapter 9', 'Deep Dive', 'Audio Files', 'Chapter 10',
      'Singularity', 'ST AR-15 MOD', 'M4A1 MOD',
    ]);
    assert.deepEqual(titlesInSaga(resolved, 'KCCO Arc'), [
      'Continuum Turbulence', 'UMP45 MOD', 'M4 SOPMOD II MOD', 'Chapter 11',
      'Isomer', 'UMP9 MOD', 'HK416 MOD', 'Shattered Connexion', 'Chapter 12',
      'Polarized Light', 'M950A MOD', 'M500 MOD',
    ]);
    assert.deepEqual(titlesInSaga(resolved, 'Berlin Arc'), [
      'Chapter 13', 'RO635 MOD', 'Dual Randomness', 'G11 MOD', 'Mirror Stage',
      'Poincaré Recurrence', 'AN-94 MOD', 'AK-15 MOD', 'Fixed Point',
    ]);
    assert.deepEqual(titlesInSaga(resolved, 'Avernus Arc'), [
      'Longitudinal Strain', 'Eclipses & Saros', 'Maze Guess', 'Slow Shock',
    ]);
    assert.deepEqual(titlesInSaga(resolved, 'Frankfurt Arc'), [
      'Lost in Thoughts', 'The Summer Garden of Forking Paths',
      'Cartesian Theater', 'Zero Charge', 'AK-12 MOD', 'Angular Gyrus',
      'Isolation Forest', 'Convolutional Kernel', 'Roche Limit', 'Tokarev MOD',
      'Virtual Pair', 'Quantum Fluctuation',
    ]);
    assert.deepEqual(titlesInSaga(resolved, READING_ORDER_BONUS_SAGA), [
      'Anonymous Rescue', 'Mosin-Nagant MOD', 'Nagant Revolver MOD',
      'Stechkin MOD', 'SPAS-12 MOD', 'G36 MOD', 'Petite Courier',
      'The Battlefield without Her', 'KSVK MOD', 'PPSh-41 MOD', 'Suomi MOD',
      'MP5 MOD', 'Peculiar Vendor', 'Type 97 Shotgun MOD', 'DP-12 MOD',
      'Eagle and the Jackdaw', 'Welrod MkII MOD',
    ]);
    const bonusIndexes = resolved
      .filter((entry) => entry.saga === READING_ORDER_BONUS_SAGA)
      .map((entry) => entry.index);
    const arcIndexes = resolved
      .filter((entry) => entry.saga !== READING_ORDER_BONUS_SAGA)
      .map((entry) => entry.index);
    assert.ok(Math.min(...bonusIndexes) > Math.max(...arcIndexes));
  });

  test('matches chapters by campaign number', () => {
    const resolved = resolveReadingOrder(chapters);
    const chapter2 = resolved.find((entry) => entry.title === 'Chapter 2');
    assert.equal(chapter2?.chapters[0]?.name, 'EP. 2 Echo');
    const cube = resolved.find((entry) => entry.title === 'Operation Cube');
    assert.equal(cube?.chapters[0]?.name, 'EP. 5.5 Operation Cube');
    assert.equal(
      resolved.find((entry) => entry.title === 'Operation Cube+')?.chapters[0]?.name,
      'EP. 7.75 Blindfold Theorem',
    );
  });

  test('MOD stories stay standalone cards exactly as before', () => {
    const resolved = resolveReadingOrder(chapters);
    const standaloneMods = resolved
      .filter((entry) => entry.chapterType === 'upgrading')
      .map((entry) => entry.title);
    assert.deepEqual(standaloneMods, [
      'ST AR-15 MOD', 'M4A1 MOD', 'UMP45 MOD', 'M4 SOPMOD II MOD', 'UMP9 MOD',
      'HK416 MOD', 'M950A MOD', 'M500 MOD', 'RO635 MOD', 'G11 MOD', 'AN-94 MOD',
      'AK-15 MOD', 'AK-12 MOD', 'Tokarev MOD', ...bonusModTitles(),
    ]);
    standaloneMods.forEach((title) => {
      const entry = resolved.find((candidate) => candidate.title === title)!;
      assert.equal(entry.chapters.length, 1, `${title} resolves to one upgrading chapter`);
      assert.ok(entry.keys.length > 0, `${title} has playable keys`);
    });
    assert.equal(
      readingEntryTitle(resolved.find((entry) => entry.title === 'M4 SOPMOD II MOD')!),
      'M4 SOPMOD II MOD',
    );
    assert.equal(
      readingEntryTitle(resolved.find((entry) => entry.title === 'G11 MOD')!),
      'G11 MOD',
    );
    // No "Mods: ..." subtitle/metadata was added to chapter cards.
    assert.equal(
      readingEntryLabel(resolved.find((entry) => entry.title === 'Continuum Turbulence')!),
      'Chapter 10.75 - Continuum Turbulence',
    );
  });

  test('manga read bundle excludes side campaigns, Singularity and bonus content', () => {
    const resolved = resolveReadingOrder(chapters);
    const arctic = resolved.find((entry) => entry.title === 'Arctic Warfare');
    const cubePlus = resolved.find((entry) => entry.title === 'Operation Cube+');
    const singularity = resolved.find((entry) => entry.title === 'Singularity');
    assert.equal(arctic?.chapters[0]?.name, 'EP. 7.5 Arctic Warfare');
    assert.equal(cubePlus?.chapters[0]?.name, 'EP. 7.75 Blindfold Theorem');
    assert.equal(arctic?.mangaBundle, false);
    assert.equal(cubePlus?.mangaBundle, false);
    assert.equal(singularity?.mangaBundle, false);
    const keys = mangaBundleKeys(resolved);
    assert.ok(keys.includes('1-1.txt'));
    assert.ok(keys.includes('5.5-1.txt'));
    assert.ok(!keys.includes('arctic-1.txt'));
    assert.ok(!keys.includes('blindfold-1.txt'));
    assert.ok(!keys.includes('-16-2-1.txt'));
    assert.ok(!keys.includes('memoir/star.txt'));
    assert.ok(!keys.includes('memoir/m4a1.txt'));
    assert.ok(!keys.includes('memoir/dp-12.txt'));
    assert.ok(!keys.includes('3-night-1.txt'));
    assert.ok(!keys.includes('4-night-1.txt'));
    assert.ok(!keys.includes('-85-audio-001.txt'));
    assert.ok(arctic && cubePlus && singularity);
  });

  test('matches chapters by name, including G36 without colliding with G3', () => {
    const resolved = resolveReadingOrder(chapters);
    assert.equal(
      resolved.find((entry) => entry.title === 'Prologue')?.chapters[0]?.name,
      'Prologue',
    );
    assert.equal(
      resolved.find((entry) => entry.title === 'G36 MOD')?.chapters[0]?.name,
      'G36',
    );
    assert.equal(
      resolved.find((entry) => entry.title === 'Nagant Revolver MOD')?.chapters[0]?.name,
      'Nagant Revolver',
    );
  });

  test('unmatched entries stay in the list without chapters', () => {
    const partial: GfChaptersInfo = { ...chapters, main: [], upgrading: [] };
    const resolved = resolveReadingOrder(partial);
    const missing = resolved.find((entry) => entry.title === 'Roche Limit');
    assert.ok(missing);
    assert.equal(missing?.chapters.length, 0);
    assert.equal(missing?.keys.length, 0);
    const missingMod = resolved.find((entry) => entry.title === 'DP-12 MOD');
    assert.ok(missingMod);
    assert.equal(missingMod?.chapters.length, 0);
    assert.equal(missingMod?.keys.length, 0);
  });

  test('additional content keeps uncovered chapters classified', () => {
    const resolved = resolveReadingOrder(chapters);
    const additional = additionalChapters(chapters, resolved);
    const names = additional.flatMap((group) => group.chapters.map((c) => c.name));
    assert.ok(names.includes('Butterfly in a Cocoon'));
    assert.ok(names.includes('Type 56'));
    assert.ok(names.includes('EP. 2 Night Stage'));
    assert.ok(names.includes('EP. 6 Night Stage'));
    assert.ok(names.includes('EP. 7 Night Stage'));
    assert.ok(names.includes('EP. 9 Night Stage'));
    assert.ok(!names.includes('EP. 1 Awakening'));
    // All reading-order night stages, Audio Files, minor-event backstories,
    // MODs and bonus stories count as covered.
    assert.ok(!names.includes('EP. 1 Night Stage'));
    assert.ok(!names.includes('EP. 3 Night Stage'));
    assert.ok(!names.includes('EP. 4 Night Stage'));
    assert.ok(!names.includes('EP. 5 Night Stage'));
    assert.ok(!names.includes('EP. 8 Night Stage'));
    assert.ok(!names.includes('EP. 10 Night Stage'));
    assert.ok(!names.includes('EP. 8.5 Audio Files'));
    assert.ok(!names.includes('Maze Guess'));
    assert.ok(!names.includes('Lost in Thoughts'));
    assert.ok(!names.includes('ST AR-15'));
    assert.ok(!names.includes('G11'));
    assert.ok(!names.includes('DP-12'));
    assert.ok(!names.includes('G36'));
    assert.ok(!names.includes('Welrod MkII'));
    assert.ok(!names.includes('Nagant Revolver'));
    assert.ok(!names.includes('Mosin-Nagant'));
    // Non-returning side-event mentions stay out of the GFL2 bonus list.
    assert.ok(names.includes('AS Val'));
    assert.ok(names.includes('IDW'));
    assert.ok(names.includes('SV-98'));
    assert.ok(names.includes('Type 56-1'));
    assert.ok(!names.includes('Tokarev'));
  });
});

describe('optional reading material', () => {
  const resolved = resolveReadingOrder(chapters);

  test('pre-GFL2 bonus entries are optional', () => {
    const optional = resolved.filter((entry) => readingEntryIsOptional(entry));
    assert.deepEqual(optional.map((entry) => entry.title), [
      'Anonymous Rescue', 'Mosin-Nagant MOD', 'Nagant Revolver MOD',
      'Stechkin MOD', 'SPAS-12 MOD', 'G36 MOD', 'Petite Courier',
      'The Battlefield without Her', 'KSVK MOD', 'PPSh-41 MOD', 'Suomi MOD',
      'MP5 MOD', 'Peculiar Vendor', 'Type 97 Shotgun MOD', 'DP-12 MOD',
      'Eagle and the Jackdaw', 'Welrod MkII MOD',
    ]);
    optional.forEach((entry) => {
      assert.equal(entry.optional === true || entry.bonus === true, true, entry.title);
    });
    const mandatory = resolved.filter((entry) => !readingEntryIsOptional(entry));
    assert.equal(mandatory.some((entry) => entry.chapterType === 'upgrading'
      && entry.bonus === true), false);
    // Required arc chapters and their inline MOD cards stay mandatory.
    assert.equal(readingEntryIsOptional(resolved.find((entry) => entry.title === 'Chapter 1')!), false);
    assert.equal(readingEntryIsOptional(resolved.find((entry) => entry.title === 'ST AR-15 MOD')!), false);
    // Night 4 stayed in the main story, so it is mandatory now.
    assert.equal(readingEntryIsOptional(resolved.find((entry) => entry.title === 'One-Week Teammates')!), false);
    assert.equal(readingEntryIsOptional(resolved.find((entry) => entry.title === 'Audio Files')!), false);
  });

  test('reading percentage keys exclude every optional entry', () => {
    const keys = mandatoryReadingKeys(resolved);
    assert.ok(keys.includes('1-1.txt'));
    assert.ok(keys.includes('15.9-1.txt'));
    assert.ok(keys.includes('memoir/star.txt'));
    assert.ok(keys.includes('memoir/m4a1.txt'));
    assert.ok(keys.includes('memoir/g11.txt'));
    assert.ok(keys.includes('4-night-1.txt')); // mandatory Night 4 in main story
    // Audio Files and Night 4 are mandatory; optional night stages and bonus content never count.
    assert.ok(keys.includes('-85-audio-001.txt'));
    [
      '3-night-1.txt', '10-night-1.txt',
      '1-night-1.txt', '5-night-1.txt', '8-night-1.txt',
      'memoir/dp-12.txt', 'memoir/g36.txt', 'memoir/welrod-mkii.txt',
      'memoir/mosin-nagant.txt', 'memoir/nagant-revolver.txt',
      'memoir/mp5.txt', 'memoir/spas-12.txt', 'memoir/suomi.txt',
      'memoir/stechkin.txt', 'memoir/ksvk.txt', 'memoir/type-97-shotgun.txt',
      'memoir/ppsh-41.txt',
    ].forEach((key) => assert.ok(!keys.includes(key), `${key} is not in reading %`));
    const expected = resolved
      .filter((entry) => !readingEntryIsOptional(entry))
      .flatMap((entry) => entry.keys);
    assert.deepEqual([...keys].sort(), [...new Set(expected)].sort());
  });
});

describe('navigation', () => {
  const nav = new Navigation(chapters);

  test('indexes every playable file key', () => {
    assert.equal(nav.getEntry('1-1.txt')?.chapter.name, 'EP. 1 Awakening');
    assert.equal(nav.getEntry('-16-8-4-point5627.txt')?.chapter.name, 'EP. 10.5 Singularity');
  });

  test('standalone MOD chapters resolve to their own reading entries', () => {
    const entryFor = (name: string) => nav.readingEntryForChapter(
      chapters.upgrading!.find((c) => c.name === name)!,
    )?.title;
    assert.equal(entryFor('ST AR-15'), 'ST AR-15 MOD');
    assert.equal(entryFor('M4 SOPMOD II'), 'M4 SOPMOD II MOD');
    assert.equal(entryFor('G11'), 'G11 MOD');
    assert.equal(entryFor('AK-15'), 'AK-15 MOD');
    assert.equal(entryFor('DP-12'), 'DP-12 MOD');
    assert.equal(entryFor('Welrod MkII'), 'Welrod MkII MOD');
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

  test('nextInOrder follows the curated order and skips optional entries', () => {
    assert.equal(nav.nextInOrder('1-1.txt')?.key, '2-1.txt');
    assert.equal(nav.nextInOrder('3-1.txt')?.key, '4-1.txt');
    assert.equal(nav.nextInOrder('4-1.txt')?.key, '0-1.txt');
    assert.equal(nav.nextInOrder('0-1.txt')?.key, '5-1.txt');
    assert.equal(nav.nextInOrder('6-1.txt')?.key, '4-night-1.txt');
    assert.equal(nav.nextInOrder('4-night-1.txt')?.key, '7-1.txt');
    assert.equal(nav.nextInOrder('8.5-1.txt')?.key, '-85-audio-001.txt');
    assert.equal(nav.nextInOrder('-85-audio-001.txt')?.key, '10-1.txt');
    assert.equal(nav.nextInOrder('10-1.txt')?.key, '-16-2-1.txt');
    assert.equal(nav.nextInOrder('-16-9-2first.txt')?.key, 'memoir/star.txt');
    const bonusKeys = resolveReadingOrder(chapters)
      .filter((entry) => entry.bonus)
      .flatMap((entry) => entry.keys);
    const afterMain = nav.nextInOrder('15.9-1.txt');
    assert.ok(afterMain);
    assert.ok(!bonusKeys.includes(afterMain!.key));
    const afterLastBonus = nav.nextInOrder(
      resolveReadingOrder(chapters).find((entry) => entry.title === 'Welrod MkII MOD')!.keys[0],
    );
    assert.ok(!afterLastBonus || !bonusKeys.includes(afterLastBonus.key));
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
    const sopmod = resolved.find((entry) => entry.chapters[0]?.name === 'M4 SOPMOD II')!;
    assert.equal(readingEntryTitle(sopmod), 'M4 SOPMOD II MOD');
    assert.equal(readingEntryKicker(sopmod), 'Neural Upgrade');
    const bonus = resolved.find((entry) => entry.title === 'DP-12 MOD');
    assert.ok(bonus);
    assert.equal(readingEntryTitle(bonus!), 'DP-12 MOD');
    assert.equal(readingEntryKicker(bonus!), 'Neural Upgrade');
  });
});

describe('reading order side branches', () => {
  test('Neural Upgrade keys, night stages and bonus stories hang off the main spine', () => {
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

describe('night stage and optional reading entries', () => {
  test('Night 4 One-Week Teammates is mandatory between Chapter 6 and 7', () => {
    const resolved = resolveReadingOrder(chapters);
    const titles = resolved.map((entry) => entry.title);
    const indexOf = (title: string) => titles.indexOf(title);
    assert.ok(indexOf('One-Week Teammates') > indexOf('Chapter 6'));
    assert.ok(indexOf('One-Week Teammates') < indexOf('Chapter 7'));
    const oneWeek = resolved.find((entry) => entry.title === 'One-Week Teammates')!;
    assert.equal(oneWeek.chapters[0]?.name, 'EP. 4 Night Stage');
    assert.equal(oneWeek.saga, 'Sangvis Ferri Arc');
    assert.equal(oneWeek.nightStage, true);
    assert.equal(oneWeek.optional, undefined);
    assert.equal(oneWeek.bonus, undefined);
    assert.equal(readingEntryIsOptional(oneWeek), false);
    assert.equal(readingEntryIsNightStage(oneWeek), true);
    assert.equal(readingEntryKicker(oneWeek), 'Chapter 4 NIGHT');
    assert.equal(readingEntryTitle(oneWeek), 'One-Week Teammates');
    // Still styled as the blue night-stage branch, but tracked as mandatory.
    assert.equal(readingEntryIsSideBranch(oneWeek), true);
  });

  test('Audio Files stays mandatory blue side entry after Deep Dive; Night 3/10 are bonus', () => {
    const resolved = resolveReadingOrder(chapters);
    const titles = resolved.map((entry) => entry.title);
    const indexOf = (title: string) => titles.indexOf(title);
    assert.ok(indexOf('Audio Files') > indexOf('Deep Dive'));
    assert.ok(indexOf('Audio Files') < indexOf('Chapter 10'));
    assert.ok(indexOf('Chapter 4') < indexOf('Chapter 5'));
    const audio = resolved.find((entry) => entry.title === 'Audio Files')!;
    assert.equal(audio.chapters[0]?.name, 'EP. 8.5 Audio Files');
    assert.equal(audio.saga, 'Sangvis Ferri Arc');
    assert.equal(audio.nightStage, true);
    assert.equal(audio.optional, undefined);
    assert.equal(audio.bonus, undefined);
    assert.equal(readingEntryIsOptional(audio), false);
    assert.ok(mandatoryReadingKeys(resolved).includes('-85-audio-001.txt'));
    assert.equal(audio.mangaBundle, false);
    assert.equal(readingEntryIsSideBranch(audio), true);
    assert.equal(readingEntryIsAudioFiles(audio), true);
    assert.equal(readingEntryKicker(audio), 'Chapter 8.5');
    assert.equal(readingEntryTitle(audio), 'Audio Files');
    assert.equal(readingEntryLabel(audio), 'Chapter 8.5 - Audio Files');
    assert.equal(audio.keys.length, 1);
  });

  test('bonus night stages are GFL2-returnee stages not already in the arcs', () => {
    const resolved = resolveReadingOrder(chapters);
    const bonusNights = resolved.filter((entry) => entry.bonus && entry.nightStage);
    assert.deepEqual(bonusNights.map((entry) => entry.title), [
      'Anonymous Rescue', 'Petite Courier', 'The Battlefield without Her',
      'Peculiar Vendor', 'Eagle and the Jackdaw',
    ]);
    assert.deepEqual(bonusNights.map((entry) => entry.chapters[0]?.name), [
      'EP. 3 Night Stage', 'EP. 1 Night Stage', 'EP. 10 Night Stage',
      'EP. 5 Night Stage', 'EP. 8 Night Stage',
    ]);
    assert.deepEqual(bonusNights.map((entry) => entry.keys[0]), [
      '3-night-1.txt', '1-night-1.txt', '10-night-1.txt', '5-night-1.txt',
      '8-night-1.txt',
    ]);
    bonusNights.forEach((entry) => {
      assert.equal(entry.saga, READING_ORDER_BONUS_SAGA);
      assert.equal(entry.nightStage, true);
      assert.equal(entry.bonus, true);
      assert.equal(entry.mangaBundle, false);
      assert.equal(readingEntryIsNightStage(entry), true);
      assert.equal(readingEntryIsOptional(entry), true);
    });
    const nightChapter = chapters.main.find((c) => c.name === 'EP. 3 Night Stage')!;
    assert.equal(chapterCardKicker(nightChapter, 'main'), 'Chapter 3 NIGHT');
    assert.equal(chapterCardTitle(nightChapter, 'main'), 'Anonymous Rescue');
    // Night 4 and Audio Files are mandatory blue side entries in the arcs.
    const arcs = resolved.filter((entry) => entry.nightStage && !entry.bonus)
      .map((entry) => entry.title);
    assert.deepEqual(arcs, ['One-Week Teammates', 'Audio Files']);
    assert.equal(
      readingEntryIsOptional(resolved.find((entry) => entry.title === 'One-Week Teammates')!),
      false,
    );
  });

  test('manga bundle excludes night stages, Audio Files and Singularity', () => {
    const resolved = resolveReadingOrder(chapters);
    const keys = mangaBundleKeys(resolved);
    assert.ok(!keys.includes('3-night-1.txt'));
    assert.ok(!keys.includes('4-night-1.txt'));
    assert.ok(!keys.includes('10-night-1.txt'));
    assert.ok(!keys.includes('-16-2-1.txt'));
    assert.ok(!keys.includes('-85-audio-001.txt'));
  });

  test('navigation skips every optional entry as next chapter', () => {
    const nav = new Navigation(chapters);
    assert.equal(nav.findNextUnread('3-1.txt', () => false)?.key, '4-1.txt');
    assert.equal(nav.nextInOrder('3-1.txt')?.key, '4-1.txt');
    assert.equal(nav.nextInOrder('4-1.txt')?.key, '0-1.txt');
    assert.equal(nav.nextInOrder('0-1.txt')?.key, '5-1.txt');
    // Night 4 and Audio Files are mandatory now, in reading-order sequence.
    assert.equal(nav.nextInOrder('6-1.txt')?.key, '4-night-1.txt');
    assert.equal(nav.nextInOrder('4-night-1.txt')?.key, '7-1.txt');
    assert.equal(nav.nextInOrder('8.5-1.txt')?.key, '-85-audio-001.txt');
    assert.equal(nav.nextInOrder('-85-audio-001.txt')?.key, '10-1.txt');
    assert.equal(nav.nextInOrder('10-1.txt')?.key, '-16-2-1.txt');
    assert.equal(nav.nextInOrder('-16-9-2first.txt')?.key, 'memoir/star.txt');
    const resolved = resolveReadingOrder(chapters);
    const bonusKeys = resolved.filter((entry) => entry.bonus)
      .flatMap((entry) => entry.keys);
    const afterMain = nav.nextInOrder('15.9-1.txt');
    assert.ok(afterMain);
    assert.ok(!bonusKeys.includes(afterMain!.key));
  });

  test('next unfinished chapter prefers the latest started-but-unfinished entry', () => {
    const entries: {
      title: string; keys: string[]; optional?: boolean; bonus?: boolean;
    }[] = [
      { title: 'Finished', keys: ['finished.txt'], optional: false },
      { title: 'Optional night', keys: ['night.txt'], optional: true },
      { title: 'Unfinished early', keys: ['early-1.txt', 'early-2.txt'], optional: false },
      { title: 'Unfinished later', keys: ['later-1.txt', 'later-2.txt'], optional: false },
      { title: 'Unstarted next', keys: ['next.txt'], optional: false },
      { title: 'Bonus', keys: ['bonus.txt'], bonus: true },
    ];
    const read = new Set(['finished.txt', 'early-2.txt']);
    const isRead = (key: string) => read.has(key);
    // A started chapter wins over later unstarted chapters.
    assert.equal(nextUnfinishedReadingEntry(entries, isRead)?.title, 'Unfinished early');
    // With two started unfinished chapters, the latest in reading order wins.
    read.add('later-1.txt');
    assert.equal(nextUnfinishedReadingEntry(entries, isRead)?.title, 'Unfinished later');
    // Once every started chapter is complete, continue with the unstarted one.
    read.add('early-1.txt');
    read.add('later-2.txt');
    assert.equal(nextUnfinishedReadingEntry(entries, isRead)?.title, 'Unstarted next');
    // Optional and bonus entries never become the automatic next chapter.
    read.add('next.txt');
    assert.equal(nextUnfinishedReadingEntry(entries, isRead), undefined);
  });
});

describe('reading order against the shipped catalog', () => {
  const rawChapters = JSON.parse(
    fs.readFileSync('src/assets/chapters.json', 'utf8'),
  ) as GfChaptersInfo;
  const resolved = resolveReadingOrder(rawChapters);

  test('every curated entry resolves to exactly one real chapter', () => {
    const unresolved = resolved
      .filter((entry) => entry.chapters.length !== 1)
      .map((entry) => entry.title);
    assert.deepEqual(unresolved, []);
    assert.equal(resolved.find((entry) => entry.title === 'Anonymous Rescue')
      ?.chapters[0]?.name, 'EP. 3 Night Stage');
    assert.equal(resolved.find((entry) => entry.title === 'Dual Randomness')
      ?.chapters[0]?.name, 'EP. 13.25 Dual Randomness');
    assert.equal(resolved.find((entry) => entry.title === 'Zero Charge')
      ?.chapters[0]?.name, 'EP. 15.3 Zero Charge');
    assert.equal(resolved.find((entry) => entry.title === 'G11 MOD')
      ?.chapters[0]?.name, 'G11');
    assert.equal(resolved.find((entry) => entry.title === 'G36 MOD')
      ?.chapters[0]?.name, 'G36');
    assert.equal(resolved.find((entry) => entry.title === 'Welrod MkII MOD')
      ?.chapters[0]?.name, 'Welrod MkII');
  });

  test('all GFL2-returning MOD stories are covered once across arcs and bonus', () => {
    const standalone = resolved.filter((entry) => entry.chapterType === 'upgrading');
    assert.equal(standalone.length, ARC_MODS.length + BONUS_MODS.length);
    const names = standalone.map((entry) => entry.chapters[0]?.name);
    assert.equal(new Set(names).size, names.length, 'no MOD card is duplicated');
    assert.deepEqual(
      resolved.filter((entry) => entry.saga === READING_ORDER_BONUS_SAGA
        && entry.chapterType === 'upgrading').map((entry) => entry.chapters[0]?.name),
      BONUS_MODS,
    );
    // MOD cards already in the arcs stay there and are not repeated in bonus.
    const arcModNames = resolved
      .filter((entry) => entry.saga !== READING_ORDER_BONUS_SAGA
        && entry.chapterType === 'upgrading')
      .map((entry) => entry.chapters[0]?.name);
    assert.deepEqual(arcModNames, [
      'ST AR-15', 'M4A1', 'UMP45', 'M4 SOPMOD II', 'UMP9', 'HK416', 'M950A',
      'M500', 'RO635', 'G11', 'AN-94', 'AK-15', 'AK-12', 'Tokarev',
    ]);
    // All listed cards have playable keys.
    standalone.forEach((entry) => {
      assert.ok(entry.keys.length > 0, `${entry.title} has keys`);
    });
  });

  test('optional entries stay visible and the rest remains in the library', () => {
    const ordered = new Set(resolved.flatMap((entry) => (
      entry.chapters.map((ch) => ch.name)
    )));
    [
      'EP. 1 Night Stage', 'EP. 3 Night Stage', 'EP. 4 Night Stage',
      'EP. 5 Night Stage', 'EP. 8 Night Stage', 'EP. 10 Night Stage',
      'EP. 8.5 Audio Files', 'Maze Guess', 'Lost in Thoughts',
    ].forEach((name) => assert.ok(ordered.has(name), `${name} is in the reading order`));
    [
      'EP. 2 Night Stage', 'EP. 6 Night Stage', 'EP. 7 Night Stage', 'EP. 9 Night Stage',
      'Butterfly in a Cocoon',
    ].forEach((name) => assert.ok(!ordered.has(name), `${name} stays in the library`));
    const additional = additionalChapters(rawChapters, resolved);
    const libraryMain = additional.find((group) => group.type === 'main')?.chapters
      .map((ch) => ch.name) ?? [];
    assert.ok(libraryMain.includes('EP. 2 Night Stage'));
    assert.ok(libraryMain.includes('EP. 6 Night Stage'));
    assert.ok(libraryMain.includes('EP. 7 Night Stage'));
    assert.ok(libraryMain.includes('EP. 9 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 1 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 3 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 4 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 5 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 8 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 10 Night Stage'));
    assert.ok(!libraryMain.includes('EP. 8.5 Audio Files'));
    const libraryUpgrading = additional.find((group) => group.type === 'upgrading')?.chapters
      .map((ch) => ch.name) ?? [];
    assert.ok(!libraryUpgrading.includes('ST AR-15'));
    assert.ok(!libraryUpgrading.includes('G11'));
    assert.ok(!libraryUpgrading.includes('DP-12'));
    assert.ok(!libraryUpgrading.includes('Welrod MkII'));
    assert.ok(libraryUpgrading.includes('Type 56'));
    // Five side-event/mention-only MODs are intentionally not in the GFL2 bonus.
    ['AS Val', 'IDW', 'Lee-Enfield', 'SV-98', 'Type 56-1'].forEach((name) => {
      assert.ok(libraryUpgrading.includes(name), `${name} stays in Neural upgrade library`);
    });
  });

  test('mandatory reading keys exclude every optional stage and bonus entry', () => {
    const keys = mandatoryReadingKeys(resolved);
    const optionalKeys = [...new Set(resolved
      .filter((entry) => readingEntryIsOptional(entry))
      .flatMap((entry) => entry.keys))];
    optionalKeys.forEach((key) => {
      assert.ok(!keys.includes(key), `${key} optional key is not counted`);
    });
    assert.ok(keys.includes('1-1-1.txt'));
    assert.ok(keys.includes('memoir/55_1.txt'));
    const ak12 = resolved.find((entry) => entry.title === 'AK-12 MOD')!;
    assert.ok(keys.includes(ak12.keys[0])); // arc MOD cards stay mandatory
  });
});

describe('night stage card banner', () => {
  const cardSource = fs.readFileSync(
    new URL('../src/components/simulator/StoryCard.vue', import.meta.url),
    'utf8',
  );

  test('CH.x NIGHT uses the same big chapter-number styling as regular chapters', () => {
    assert.ok(cardSource.includes("prefix: 'CH.',"));
    assert.ok(cardSource.includes('night: isNightStage,'));
    assert.ok(cardSource.includes('<span v-if="chapterBanner.night" class="card-chapter-night">NIGHT</span>'));
    assert.ok(cardSource.includes('<span class="card-chapter-number">{{ chapterBanner.number }}</span>'));
    assert.ok(cardSource.includes('.card-chapter-night {'));
    assert.ok(!/CH\.\$\{match\[1\]\} NIGHT/.test(cardSource));
  });

  test('night cover blend stays scoped without trapping footer controls under card-hit', () => {
    assert.ok(cardSource.includes(
      '<div class="card-cover" :class="{ \'night-stage\': isNightStage }">',
    ));
    assert.ok(cardSource.includes('.card-cover.night-stage {'));
    assert.ok(cardSource.includes('.card-cover.night-stage .card-image {'));
    assert.ok(cardSource.includes('isolation: isolate;'));
    assert.ok(!cardSource.includes('.card-inner.night-stage'));
    assert.ok(cardSource.includes('Footer stays outside .card-cover'));
    // The blue top strip paints above zoomed cover images that overflow the
    // cover box (card-image stays z-index auto), while the MOD portrait layer
    // (z-index 1, later in paint order inside .card-inner) still crosses over it.
    const stripRule = /\.card-inner::before \{([^}]*)\}/s.exec(cardSource)?.[1] ?? '';
    const dollRule = /\.card-doll \{([^}]*)\}/s.exec(cardSource)?.[1] ?? '';
    assert.ok(stripRule.includes('position: relative;'));
    assert.ok(/z-index:\s*1;/.test(stripRule));
    assert.ok(!/z-index:\s*[2-9]/.test(stripRule));
    assert.ok(/z-index:\s*1;/.test(dollRule));
    const imageRule = /\.card-image \{([^}]*)\}/s.exec(cardSource)?.[1] ?? '';
    assert.ok(!/z-index:/.test(imageRule));
    assert.ok(cardSource.includes('<div class="card-cover" :class="{ \'night-stage\': isNightStage }">'));
    assert.ok(cardSource.includes('class="card-doll"'));
  });
});

describe('reading order arc headings', () => {
  const orderSource = fs.readFileSync(
    new URL('../src/components/simulator/ReadingOrderView.vue', import.meta.url),
    'utf8',
  );

  test('arc sections show only the arc name; the bonus section keeps its kicker', () => {
    assert.ok(!orderSource.includes('Arc {{'));
    assert.ok(orderSource.includes('<h2>{{ saga.name }}</h2>'));
    assert.ok(orderSource.includes('<span class="saga-kicker">Bonus</span>'));
    assert.ok(orderSource.includes('<h2>{{ bonusSaga.name }}</h2>'));
  });
});
