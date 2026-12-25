import { describe, expect, test } from 'vitest';
import rawChapters from '../src/assets/chapters.json';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { chapterDisplayName, storyNodeTitle } from '../src/story/display';
import { navigation } from '../src/story/navigation';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function chapterForms(chapterName: string): string[] {
  const short = chapterName.replace(/^EP\.\s*\d+(?:\.\d+)?\s+/i, '').trim();
  return [...new Set([chapterName.trim(), short, chapterDisplayName(chapterName)].filter(Boolean))];
}

function hasChapterName(chapterName: string, label: string): boolean {
  return chapterForms(chapterName).some((form) => (
    new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp(form)}(?![A-Za-z0-9])`, 'i').test(label)
  ));
}

function nodeLabel(chapterName: string, file: string): string {
  const entry = navigation.chapterOrder.find((item) => item.name === chapterName
    && item.stories.some((story) => story.files.some((key) => (
      typeof key === 'string' ? key === file : key[0] === file
    ))));
  if (!entry) throw new Error(`missing raw chapter ${chapterName}`);
  const graph = buildStageChartGraph(entry, navigation.edgesForChapter(entry));
  const node = graph.nodes.find((item) => item.id === file);
  if (!node) throw new Error(`missing graph node ${file}`);
  return node.label;
}

describe('story node display titles', () => {
  test('never repeat the chapter name in stage-selector nodes', () => {
    navigation.chapterOrder.forEach((chapter) => {
      const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
      graph.nodes.forEach((node) => {
        expect(hasChapterName(chapter.name, node.label), `${chapter.name} → ${node.label}`).toBe(false);
      });
    });
  });

  test('timeline, route steps and branch choices use the same chapter-free node titles', () => {
    navigation.chapterOrder.forEach((chapter) => {
      navigation.flowOrderForChapter(chapter).forEach((entry) => {
        expect(hasChapterName(chapter.name, entry.title), `${chapter.name} → ${entry.title}`).toBe(false);
        const route = navigation.routeForEntry(entry.key);
        route?.steps.forEach((step) => {
          expect(hasChapterName(chapter.name, step.title), `${chapter.name} → ${step.title}`).toBe(false);
        });
        navigation.branchChoicesFor(entry.key)?.options.forEach((option) => {
          expect(hasChapterName(chapter.name, option.title), `${chapter.name} → ${option.title}`).toBe(false);
        });
      });
    });
  });

  test('removes redundant chapter prefixes, possessives and suffixes without changing the catalog', () => {
    const expected: [string, string, string][] = [
      ['Silent Sandtable', '-77-1-1.txt', 'Prologue'],
      ['Theater', 'theater/theaterguide.txt', 'Briefing'],
      ['Battle Voice Extras', 'battleavg/-suke-huanhu.txt', 'Voice Fragments'],
      ['Operation Rabbit Hunt', '-8-4-1.txt', 'Finale'],
      ['Type 92', 'memoir/13_1.txt', 'Memoir 1'],
      ['Type 92', 'memoir/13_2.txt', 'Memoir 2'],
      ['Type 92', 'memoir/13_3.txt', 'Memoir 3'],
      ['Type 92', 'memoir/13_4.txt', 'Memoir 4'],
      ['Type 56-1', 'memoir/66_1.txt', 'A · Memoir 1'],
      ['Type 56-1', 'memoir/66_2.txt', 'A · Memoir 2'],
      ['Type 56-1', 'memoir/66_3.txt', 'A · Memoir 3'],
      ['Type 56-1', 'memoir/66_4.txt', 'A · Memoir 4'],
      ['G36', 'skin/2407.txt', '50 Days'],
      ['G36C', 'skin/3802.txt', 'Burning-Eyed'],
      ['FAL', 'skin/2406.txt', 'Summer'],
      ['Ameli', 'skin/2409.txt', 'Receive'],
    ];
    expected.forEach(([chapter, file, title]) => {
      expect(nodeLabel(chapter, file), `${chapter} → ${file}`).toBe(title);
    });
    // Catalog/source titles remain intact; only the node display layer changes.
    expect(rawChapters.event.find((chapter) => chapter.name === 'Silent Sandtable')?.stories[0].name)
      .toBe('Silent Sandtable');
    expect(rawChapters.upgrading.find((chapter) => chapter.name === 'Type 92')?.stories[0].name)
      .toBe('Type 92 · 1');
  });

  test('falls back to a neutral label if a future exact match has no alias', () => {
    expect(storyNodeTitle('New Chapter', { name: 'New Chapter', files: ['future.txt'] }))
      .toBe('Story');
    expect(storyNodeTitle('New Chapter', { name: "New Chapter's Return", files: ['future.txt'] }))
      .toBe('Return');
    expect(storyNodeTitle('EP. 4.5 New Chapter', { name: 'New Chapter II', files: ['future.txt'] }))
      .toBe('II');
    expect(storyNodeTitle('EP. 4.5 New Chapter', {
      name: 'Chapter 4.5 - New Chapter: Return', files: ['future.txt'],
    })).toBe('Return');
  });
});
