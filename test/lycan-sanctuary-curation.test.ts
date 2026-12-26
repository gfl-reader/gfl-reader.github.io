import fs from 'node:fs';
import { assert, describe, test } from 'vitest';
import generatedMaps from '../src/data/storyline-maps.json';
import { navigation } from '../src/story/navigation';
import type { GfChaptersInfo } from '../src/types/assets';

interface MapData {
  chapters: Record<string, {
    groups: string[][];
    edges: { source: string; target: string }[];
  }>;
}

const chapters = JSON.parse(
  fs.readFileSync('src/assets/chapters.json', 'utf8'),
) as GfChaptersInfo;
const map = (generatedMaps as unknown as MapData).chapters['event::Lycan Sanctuary'];
const foundChapter = chapters.event.find((item) => item.name === 'Lycan Sanctuary');
if (!foundChapter) throw new Error('Lycan Sanctuary missing from generated catalog');
const chapter = foundChapter;

const shared: [string, string][] = [
  ['-52-0-1.txt', 'Lycan: The Hunt Prologue'],
  ['-52-1-1.txt', "Hunter's Patrol"],
  ['-52-2-1.txt', 'Target or Trap'],
  ['-52-3-1.txt', 'Twilight Labyrinth I'],
  ['-52-4-1.txt', "Witch's Tent"],
  ['-52-5-1.txt', 'Pond of Demons'],
  ['-52-6-1.txt', 'Signal Fire'],
  ['-52-7-1.txt', 'Chaos Relay · Stage 7-1'],
  ['-52-8-1.txt', 'Chaos Relay · Stage 8-1'],
];
const endings: [string, string][] = [
  ['-52-e-1.txt', 'Song of Medicines and Poisons'],
  ['-52-e-2.txt', 'Waiting Through the Night'],
  ['-52-e-3.txt', 'Sweet Soiree'],
  ['-52-e-4.txt', 'Nib of Innocence'],
  ['-52-e-5.txt', 'Dreamcatcher'],
];
const endingFiles = endings.map(([file]) => file);

describe('Lycan Sanctuary source curation', () => {
  test('splits Chaos Relay into its two mirrored scripts and keeps official names', () => {
    assert.deepEqual(
      chapter.stories.map((story) => [story.files[0], story.name]),
      [...shared, ...endings],
    );
    // Both scripts are real mirrored narrative chapters, not invented stubs.
    [...shared, ...endings].forEach(([file]) => {
      assert.ok(fs.existsSync(`public/stories/${file}`), `missing EN ${file}`);
      assert.ok(fs.existsSync(`public/stories-cn/${file}`), `missing CN ${file}`);
    });
    assert.equal(chapter.stories.some((story) => story.files.length !== 1), false);
    assert.equal(
      chapter.stories.some((story) => story.files.some((file) => (
        /battleavg\/-52-dxg|^-52-(?:ext|pachinko)/i.test(String(file))
      ))),
      false,
      'absent battle voice and one-line gameplay popups are not story nodes',
    );
  });

  test('six stall stories lead through both Chaos Relay scripts before the endings', () => {
    assert.ok(map);
    assert.deepEqual(map.groups, [['-52-0-1.txt']]);
    const edges = map.edges.map((edge) => `${edge.source}->${edge.target}`);
    const allShared = shared.map(([file]) => file);
    for (let index = 0; index + 1 < allShared.length; index += 1) {
      assert.ok(
        edges.includes(`${allShared[index]}->${allShared[index + 1]}`),
        `missing shared transition ${allShared[index]} -> ${allShared[index + 1]}`,
      );
    }
    assert.equal(map.edges.length, 13);
    assert.equal(edges.includes('-52-7-1.txt->-52-e-1.txt'), false);
  });

  test('all five vote denouements branch terminally from Episode IX, never from each other', () => {
    assert.ok(map);
    const keys = map.edges.map((edge) => `${edge.source}->${edge.target}`);
    endingFiles.forEach((file) => {
      assert.ok(keys.includes(`-52-8-1.txt->${file}`), `missing denouement branch ${file}`);
      assert.equal(
        map.edges.some((edge) => edge.source === file),
        false,
        `${file} is terminal and cannot lead to another ending`,
      );
    });
    assert.deepEqual(
      map.edges.filter((edge) => edge.source === '-52-8-1.txt').map((edge) => edge.target),
      endingFiles,
    );
  });

  test('timeline routes follow one shared run and the chosen ending branch', () => {
    const expectedPrefix = shared.map(([file]) => file);
    endings.forEach(([file]) => {
      const route = navigation.routeForEntry(file);
      if (!route) throw new Error(`missing route for ${file}`);
      assert.deepEqual(
        route.steps.map((step) => step.nodeKey),
        [...expectedPrefix, file],
        `${file} must follow only the shared run then its own ending`,
      );
      assert.equal(route.terminal, true, `${file} should be a terminal route`);
      // The branch graph picks the last child as its default route; the other
      // four denouements are terminal alternates. No canonical CT styling is
      // applied to ordinary branching chapters.
      assert.equal(route.deadEnd, file !== '-52-e-5.txt', `${file} terminal branch role`);
    });
    const choices = navigation.branchChoicesFor('-52-8-1.txt');
    if (!choices) throw new Error('missing Episode IX branch choices');
    assert.deepEqual(choices.options.map((option) => option.key), endingFiles);
    assert.deepEqual(
      choices.options.map((option) => option.title),
      endings.map(([, title]) => title),
    );
    assert.equal(choices.canonicalKey, '-52-e-5.txt');
    assert.equal(navigation.branchChoicesFor('-52-7-1.txt'), undefined);
    assert.equal(navigation.routeForEntry('-52-e-4.txt')?.steps.some(
      (step) => step.nodeKey.startsWith('-52-e-') && step.nodeKey !== '-52-e-4.txt',
    ), false);
  });
});
