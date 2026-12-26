import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { layoutStoryChart, storyNodeWidth } from '../src/components/simulator/chartLayout';
import { chapters as chapterPresets } from '../src/story/chapterData';
import {
  isLongitudinalPovHub,
  LONGITUDINAL_CHARACTER_LANES,
  LONGITUDINAL_STRAIN_CHAPTER,
  longitudinalBranchLabel,
} from '../src/story/longitudinalStrain';
import { navigation } from '../src/story/navigation';

const chapter = chapterPresets.main.find((item) => item.name === LONGITUDINAL_STRAIN_CHAPTER)!;

const firstKey = (story: { files: (string | string[])[] }) => (
  typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0]
);

describe('Longitudinal Strain POV selector lanes', () => {
  test('fork hubs expose named character POVs instead of Branch A/B labels', () => {
    const bar = navigation.branchChoicesFor('-54-o-3.txt')!;
    assert.deepEqual(bar.options.map((option) => option.label), ['Lyudmila', 'Maggie', 'Erma']);
    assert.deepEqual(bar.options.map((option) => option.title), [
      'Waltz in A minor', 'Gene Takes a Drink', 'Méditation from Thaïs',
    ]);
    const toilet = navigation.branchChoicesFor('-54-o-5.txt')!;
    assert.deepEqual(toilet.options.map((option) => option.label), ['Lyudmila', 'Maggie', 'Erma']);
    assert.deepEqual(toilet.options.map((option) => option.title), [
      'Moonlight Sonata', 'Introduction and Rondo Capriccioso', 'The Canary',
    ]);
    const screen = navigation.branchChoicesFor('-54-o-15.txt')!;
    assert.deepEqual(screen.options.map((option) => option.label), [
      'Villanelle', 'Wealthy Woman', 'Nikolai', 'Catherine', 'Rugosa', 'Pavel',
    ]);
    assert.deepEqual(screen.options.map((option) => option.title), [
      'Étude No. 2', "Solveig's Song", 'Fantaisie-Impromptu',
      'Gymnopedie', 'Tzigane', 'Twelve Variations on "Ah vous dirai-je, Maman"',
    ]);
    assert.equal(isLongitudinalPovHub('-54-o-3.txt'), true);
    assert.equal(isLongitudinalPovHub('-54-o-5.txt'), true);
    assert.equal(isLongitudinalPovHub('-54-o-15.txt'), true);
    assert.equal(isLongitudinalPovHub('-54-o-4.txt'), false);
    assert.equal(longitudinalBranchLabel('-54-o-15.txt', '-54-n-1.txt'), 'Nikolai');
    assert.equal(LONGITUDINAL_CHARACTER_LANES.length, 12);
  });

  test('hub stories play their full text first; POV choices appear only on completion', () => {
    const simulator = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    const endCard = fs.readFileSync('src/components/viewer/ChapterEndCard.vue', 'utf8');
    assert.equal(simulator.includes('openLongitudinalPovSelector'), false);
    assert.equal(simulator.includes('isLongitudinalPovHub'), false);
    assert.equal(teller.includes('isLongitudinalPovHub'), false);
    // Stage-map, timeline and home selections open the real story entry.
    assert.ok(simulator.includes('openStoryKeyDirect(key)'));
    // At story end the existing branchChoice panel receives the POV button labels.
    assert.ok(simulator.includes('Read $'));
    assert.ok(simulator.includes("{option.label}'s POV"));
    assert.ok(teller.includes('<chapter-end-card v-else-if="ended && !endPanelDismissed'));
    assert.ok(endCard.includes('v-if="(branchChoices?.length ?? 0) > 0"'));
    assert.ok(teller.includes('v-else-if="ended && !endPanelDismissed'));
  });

  test('unread branch frontiers after a lane use the character POV labels', () => {
    const graph = navigation.branchGraphForChapter(chapter)!;
    const read = new Set([
      '-54-o-1.txt', '-54-o-2.txt', '-54-o-3.txt',
      '-54-a-1.txt', '-54-a-3.txt', '-54-a-4.txt',
    ]);
    const remaining = graph.convergingUnreadBranches('-54-a-4.txt', (key) => read.has(key));
    assert.deepEqual(remaining?.branches, [
      { targetKey: '-54-b-1.txt', label: 'Maggie' },
      { targetKey: '-54-c-1.txt', label: 'Erma' },
    ]);
    const toiletRead = new Set([
      ...read,
      '-54-b-1.txt', '-54-b-3.txt', '-54-c-1.txt', '-54-c-3.txt', '-54-c-4.txt',
      '-54-o-4.txt', '-54-o-5.txt',
      '-54-a-5.txt', '-54-a-7.txt',
    ]);
    assert.deepEqual(
      graph.convergingUnreadBranches('-54-a-7.txt', (key) => toiletRead.has(key))?.branches,
      [
        { targetKey: '-54-b-4.txt', label: 'Maggie' },
        { targetKey: '-54-c-5.txt', label: 'Erma' },
      ],
    );
  });

  test('every named character lane is one straight row, including Nikolai after Hanging Screen', () => {
    const inputs = chapter.stories.map((story) => ({
      id: firstKey(story), label: story.name, width: storyNodeWidth(story.name),
    }));
    const layout = layoutStoryChart(inputs, navigation.edgesForChapter(chapter));
    const row = new Map(layout.nodes.map((node) => [node.id, node.row]));
    const lanes: Record<string, string[][]> = {
      'Lyudmila@Bar Counter': [['-54-a-1.txt', '-54-a-3.txt', '-54-a-4.txt']],
      'Maggie@Bar Counter': [['-54-b-1.txt', '-54-b-3.txt']],
      'Erma@Bar Counter': [['-54-c-1.txt', '-54-c-3.txt', '-54-c-4.txt']],
      'Lyudmila@Toilet': [['-54-a-5.txt', '-54-a-7.txt']],
      'Maggie@Toilet': [['-54-b-4.txt', '-54-b-5.txt', '-54-b-7.txt']],
      'Erma@Toilet': [['-54-c-5.txt', '-54-c-7.txt', '-54-c-8point1.txt']],
      Villanelle: [['-54-t-1.txt', '-54-t-2.txt', '-54-t-3.txt', '-54-t-4.txt']],
      Pavel: [['-54-p-1.txt', '-54-p-2.txt', '-54-p-3.txt']],
      Catherine: [['-54-k-1.txt', '-54-k-2.txt', '-54-k-3.txt', '-54-k-4.txt']],
      Rugosa: [['-54-d-1.txt', '-54-d-2.txt', '-54-d-3.txt', '-54-d-4.txt']],
      'Wealthy Woman': [['-54-w-1.txt', '-54-w-2.txt', '-54-w-3.txt', '-54-w-4.txt']],
      Nikolai: [['-54-n-1.txt', '-54-n-2.txt', '-54-n-3.txt']],
    };
    const hangingRows = new Set<number>();
    Object.entries(lanes).forEach(([name, chains]) => {
      const first = row.get(chains[0][0])!;
      if (!name.includes('@')) hangingRows.add(first);
      chains.forEach((chain) => chain.forEach((key) => {
        assert.equal(row.get(key), first, `${name}: ${key} stays collinear on its branch`);
      }));
    });
    // Hanging Screen's six lanes occupy the six small centred offsets with no gap in the middle.
    assert.deepEqual(
      [...hangingRows].sort((a, b) => a - b),
      [-3, -2, -1, 1, 2, 3],
      'six POV branches keep concise consistent spacing',
    );
    assert.equal(row.get('-54-n-1.txt'), row.get('-54-n-3.txt'), 'Nikolai node cannot bend mid-lane');
    // The shared head/tail stays straight as well.
    assert.equal(row.get('-54-o-3.txt'), 0);
    assert.equal(row.get('-54-o-4.txt'), 0);
    assert.equal(row.get('-54-o-5.txt'), 0);
    assert.equal(row.get('-54-o-6.txt'), 0);
    assert.equal(row.get('-54-o-15.txt'), 0);
    assert.equal(row.get('-54-a-15.txt'), 0);
  });
});
