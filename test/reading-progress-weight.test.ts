import fs from 'node:fs';
import path from 'node:path';

import {
  assert, test,
} from 'vitest';

import countData from '../src/data/story-line-counts.json';
import stripCrossBaseSpoilerText from '../src/story/contentFilters';
import { stripExcerptAdvisoryText } from '../src/story/excerpts';
import {
  isStoryRead, loadProgress, recordStoryState, setStoriesRead,
} from '../src/story/progress';
import {
  storyLineCount, weightedNodeReadingProgress, weightedReadingProgress, type StoryLineCountData,
  type StoryLanguage,
} from '../src/story/readingProgress';
import {
  countVisibleStoryLines, visibleStoryText,
} from '../src/story/storyTextLines';

function fixture(
  en: Record<string, number>,
  zh: Record<string, number> = {},
): StoryLineCountData {
  return { schemaVersion: 1, en, zh };
}

test('visible prose turns exclude staging, empty paragraphs and markup-only lines', () => {
  const markdown = [
    '```lua global',
    'extern.defineCharacters("[]")',
    '```',
    ':background[] /images/background/room.png',
    ':audio[] /audio/bgm/theme.m4a',
    ':se[] /audio/se/door.m4a',
    ':sprites[/0/] :remote[] :narrator[] :color[#fff] <p></p>',
    ':classes[blank] :sprites[/0/] :remote[] :narrator[] :color[#fff] <p> &nbsp; </p>',
    ':sprites[/0/] :remote[] :narrator[] :color[#fff] <p>\u200b</p>',
    ':sprites[/0/] :remote[] :narrator[] :color[#fff] <p><br></p>',
    ':sprites[/0/] :remote[] :narrator[A] :color[#fff] <p><span style="color: #FFFF00">Visible <strong>prose</strong></span></p>',
    ':sprites[/0/] :remote[] :narrator[B] :color[#fff] <p>Second turn.</p>',
    '- choice one',
  ].join('\n');

  assert.equal(countVisibleStoryLines(markdown), 2);
  assert.equal(visibleStoryText('<p> &nbsp; </p>'), '');
  assert.equal(visibleStoryText('<span>Visible</span>'), 'Visible');
});

test('reader-hidden excerpt advisories and spoiler notices are not prose turns', () => {
  const normal = ':sprites[/0/] :narrator[] :color[#fff] <p>Normal prose.</p>';
  const excerptAdvisory = ':sprites[/0/] :narrator[] :color[#fff] <p><span style="color: #FFFF00">For the sake of continuity, please read this excerpt after you have completed "Sweet Dreams Box - Beginning".</span></p>';
  const cnAdvisory = ':sprites[/0/] :narrator[] :color[#fff] <p><span style="color: #FFFF00">为保证故事体验的流畅，请在阅读“美梦箱·始”章节后阅读本碎片。</span></p>';
  const spoiler = ':sprites[/0/] :narrator[] :color[#fff] <p>【System Prompt】Spoiler alert - Please only proceed with the following battle after completing Episode 7.</p>';
  const markdown = [normal, excerptAdvisory, cnAdvisory, spoiler].join('\n');

  assert.equal(countVisibleStoryLines(markdown), 4);
  const withoutAdvisories = stripExcerptAdvisoryText(markdown);
  assert.equal(countVisibleStoryLines(withoutAdvisories), 2);
  const readable = stripExcerptAdvisoryText(
    stripCrossBaseSpoilerText(markdown, '-7-1-1.txt'),
  );
  assert.equal(countVisibleStoryLines(readable), 1);
});

test('a 25-node chapter totalling 25k lines is 25% of a 100k-line story', () => {
  const en: Record<string, number> = {};
  for (let index = 1; index <= 25; index += 1) {
    en[`chapter1/${index}.txt`] = 1000;
  }
  for (let index = 1; index <= 75; index += 1) {
    en[`other/${index}.txt`] = 1000;
  }
  const allNodes = Object.keys(en);
  assert.deepEqual(
    weightedReadingProgress(allNodes, (key) => key.startsWith('chapter1/'), 'en', fixture(en)),
    { totalLines: 100000, readLines: 25000, percent: 25 },
  );
});

test('each read node contributes its own line weight, not one equal node share', () => {
  const counts = fixture({
    'heavy.txt': 40000,
    'light.txt': 10000,
    'rest.txt': 50000,
  });
  const keys = ['heavy.txt', 'light.txt', 'rest.txt'];

  assert.deepEqual(
    weightedReadingProgress(keys, (key) => key === 'heavy.txt', 'en', counts),
    { totalLines: 100000, readLines: 40000, percent: 40 },
  );
  assert.deepEqual(
    weightedReadingProgress(keys, (key) => key === 'light.txt', 'en', counts),
    { totalLines: 100000, readLines: 10000, percent: 10 },
  );
  assert.deepEqual(
    weightedReadingProgress(keys, (key) => key !== 'rest.txt', 'en', counts),
    { totalLines: 100000, readLines: 50000, percent: 50 },
  );
  assert.deepEqual(
    weightedReadingProgress(keys, () => true, 'en', counts),
    { totalLines: 100000, readLines: 100000, percent: 100 },
  );
});

test('EN and CN use their own prose counts with mirrored-language fallback', () => {
  const counts = fixture(
    { 'shared.txt': 100, 'en-only.txt': 100 },
    { 'shared.txt': 300, 'zh-only.txt': 300 },
  );
  const keys = ['shared.txt'];

  assert.equal(storyLineCount('shared.txt', 'en', counts), 100);
  assert.equal(storyLineCount('shared.txt', 'zh', counts), 300);
  assert.equal(storyLineCount('en-only.txt', 'zh', counts), 100);
  assert.equal(storyLineCount('zh-only.txt', 'en', counts), 300);
  assert.equal(storyLineCount('missing.txt', 'en', counts), 0);
  assert.deepEqual(
    weightedReadingProgress(keys, () => true, 'en', counts),
    { totalLines: 100, readLines: 100, percent: 100 },
  );
  assert.deepEqual(
    weightedReadingProgress(keys, () => true, 'zh', counts),
    { totalLines: 300, readLines: 300, percent: 100 },
  );
  assert.deepEqual(
    weightedReadingProgress(['shared.txt', 'en-only.txt'], (key) => key === 'shared.txt', 'zh', counts),
    { totalLines: 400, readLines: 300, percent: 75 },
  );
});

test('weights deduplicate keys, round percentages and handle zero totals', () => {
  const counts = fixture({ a: 25, b: 75, zero: 0 });

  assert.deepEqual(
    weightedReadingProgress(['a', 'a', 'b'], (key) => key === 'a', 'en', counts),
    { totalLines: 100, readLines: 25, percent: 25 },
  );
  assert.deepEqual(
    weightedReadingProgress([], () => true, 'en', counts),
    { totalLines: 0, readLines: 0, percent: 0 },
  );
  assert.deepEqual(
    weightedReadingProgress(['missing.txt'], () => true, 'en', counts),
    { totalLines: 0, readLines: 0, percent: 0 },
  );
  assert.deepEqual(
    weightedReadingProgress(['zero'], () => true, 'en', counts),
    { totalLines: 0, readLines: 0, percent: 0 },
  );
  assert.deepEqual(
    weightedReadingProgress(['a', 'b'], () => false, 'en', counts),
    { totalLines: 100, readLines: 0, percent: 0 },
  );
  const rounding = fixture({ one: 1, five: 5 });
  assert.deepEqual(
    weightedReadingProgress(['one', 'five'], (key) => key === 'one', 'en', rounding),
    { totalLines: 6, readLines: 1, percent: 17 },
  );
  assert.deepEqual(
    weightedReadingProgress(['one', 'five'], (key) => key === 'five', 'en', rounding),
    { totalLines: 6, readLines: 5, percent: 83 },
  );
});

test('weighted progress follows stored read status, not started/reading status', async () => {
  await loadProgress();
  const startedKey = '__weighted-progress-started.txt';
  const readKey = '__weighted-progress-read.txt';
  setStoriesRead([startedKey, readKey], false);
  const snapshot = {
    background: '',
    style: '',
    classes: [],
    narrator: '',
    narratorColor: '#fff',
    sprites: [],
    remote: [],
    text: 'Still reading.',
    options: [],
    ended: false,
  };
  recordStoryState(startedKey, {
    save: 'started-save',
    snapshot,
    history: [],
    language: 'en',
  });
  assert.equal(isStoryRead(startedKey), false);
  const counts = fixture({ [startedKey]: 30, [readKey]: 70 });
  assert.deepEqual(
    weightedReadingProgress([startedKey, readKey], isStoryRead, 'en', counts),
    { totalLines: 100, readLines: 0, percent: 0 },
  );

  setStoriesRead([readKey], true);
  assert.equal(isStoryRead(readKey), true);
  assert.deepEqual(
    weightedReadingProgress([startedKey, readKey], isStoryRead, 'en', counts),
    { totalLines: 100, readLines: 70, percent: 70 },
  );

  setStoriesRead([startedKey, readKey], false);
});

test('a node counts as finished only when every part is read', async () => {
  await loadProgress();
  const a1 = '__node-progress-a1.txt';
  const a2 = '__node-progress-a2.txt';
  const b1 = '__node-progress-b1.txt';
  const keys = [a1, a2, b1];
  setStoriesRead(keys, false);
  const counts = fixture({
    [a1]: 30, [a2]: 20, [b1]: 50,
  });
  const nodes = [[a1, a2], [b1]];
  const started = (key: string) => ({
    save: `save-${key}`,
    snapshot: {
      background: '',
      style: '',
      classes: [],
      narrator: '',
      narratorColor: '#fff',
      sprites: [],
      remote: [],
      text: 'Still reading.',
      options: [],
      ended: false,
    },
    history: [],
    language: 'en' as const,
  });
  try {
    // Finishing the first part of a two-part node does not finish the node.
    recordStoryState(a1, { ...started(a1), snapshot: { ...started(a1).snapshot, ended: true } });
    assert.deepEqual(
      weightedNodeReadingProgress(nodes, isStoryRead, 'en', counts),
      { totalLines: 100, readLines: 0, percent: 0 },
    );

    // The current part is in progress; still no finished node.
    recordStoryState(a2, started(a2));
    assert.deepEqual(
      weightedNodeReadingProgress(nodes, isStoryRead, 'en', counts),
      { totalLines: 100, readLines: 0, percent: 0 },
    );

    setStoriesRead([a2, b1], true);
    assert.deepEqual(
      weightedNodeReadingProgress(nodes, isStoryRead, 'en', counts),
      { totalLines: 100, readLines: 100, percent: 100 },
    );
  } finally {
    setStoriesRead(keys, false);
  }
});

test('weighted node progress deduplicates shared nodes and handles zero weights', () => {
  const counts = fixture({
    'a1.txt': 25,
    'a2.txt': 25,
    'b.txt': 50,
    'zero.txt': 0,
  });
  const read = (key: string) => key === 'a1.txt' || key === 'a2.txt' || key === 'zero.txt';
  assert.deepEqual(
    weightedNodeReadingProgress(
      [['a1.txt', 'a2.txt'], ['b.txt'], ['a1.txt', 'a2.txt'], ['zero.txt']],
      read,
      'en',
      counts,
    ),
    { totalLines: 100, readLines: 50, percent: 50 },
  );
  assert.deepEqual(
    weightedNodeReadingProgress([], read, 'en', counts),
    { totalLines: 0, readLines: 0, percent: 0 },
  );
});

test('generated line counts match the current EN and CN story mirrors', () => {
  const generated = countData as unknown as StoryLineCountData;

  const listStories = (root: string): string[] => {
    const stories: string[] = [];
    const walk = (directory: string) => {
      fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
        const absolute = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          walk(absolute);
        } else if (entry.isFile() && entry.name.endsWith('.txt')) {
          stories.push(path.relative(root, absolute).split(path.sep).join('/'));
        }
      });
    };
    walk(root);
    return stories.sort();
  };

  (['en', 'zh'] as StoryLanguage[]).forEach((language) => {
    const root = language === 'en' ? 'public/stories' : 'public/stories-cn';
    const files = listStories(root);
    assert.deepEqual(Object.keys(generated[language]).sort(), files);
    files.forEach((key) => {
      const raw = fs.readFileSync(path.join(root, key), 'utf-8');
      const readable = stripExcerptAdvisoryText(stripCrossBaseSpoilerText(raw, key));
      assert.equal(
        generated[language][key],
        countVisibleStoryLines(readable),
        `${language} ${key}`,
      );
    });
  });
});
