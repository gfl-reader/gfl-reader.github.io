import { readFileSync } from 'node:fs';
import { assert, describe, test } from 'vitest';

import { layoutStoryChart, storyNodeWidth } from '../src/components/simulator/chartLayout';
import { chapters } from '../src/story/chapterData';
import { chapterNodes, navigation } from '../src/story/navigation';
import { nodeStatsFor, setStoriesRead } from '../src/story/progress';

const readingOrderView = readFileSync(
  new URL('../src/components/simulator/ReadingOrderView.vue', import.meta.url),
  'utf8',
);

describe('main page card stage counter', () => {
  test('visible nodes are catalog stories, not individual .txt files', () => {
    const ep1 = chapters.main.find((chapter) => chapter.name === 'EP. 1 Awakening');
    if (!ep1) throw new Error('missing EP. 1 Awakening');

    const nodes = chapterNodes(ep1);
    assert.equal(nodes.length, 11, 'EP. 1 exposes 11 visible stage-map nodes');
    assert.equal(nodes.reduce((sum, node) => sum + node.files.length, 0), 23);
    assert.deepEqual(nodes[0], {
      key: '1-1-1.txt',
      files: ['1-1-1.txt', '1-1-2.txt'],
    });

    // The stage chart renders one Vue Flow node per chapterNodes() entry.
    const chartNodes = layoutStoryChart(ep1.stories.map((story) => {
      const files = Array.isArray(story.files[0]) ? story.files[0] : [story.files[0]];
      return { id: files[0] ?? '', label: story.name, width: storyNodeWidth(story.name) };
    }), navigation.edgesForChapter(ep1));
    assert.equal(chartNodes.nodes.length, nodes.length);

    navigation.chapterOrder.forEach((chapter) => {
      assert.equal(
        chapterNodes(chapter).length,
        chapter.stories.length,
        `${chapter.name} node count follows the visible catalog stories`,
      );
    });
  });

  test('a node counts as read only after all of its parts are read', () => {
    const keys = ['part-1a.txt', 'part-1b.txt', 'part-2.txt', 'part-3a.txt', 'part-3b.txt'];
    const nodes = [keys.slice(0, 2), keys.slice(2, 3), keys.slice(3)];
    setStoriesRead(keys, false);
    try {
      assert.deepEqual(nodeStatsFor(nodes), {
        total: 3, read: 0, reading: 0, unread: 3,
      });

      setStoriesRead(['part-1a.txt'], true);
      assert.deepEqual(nodeStatsFor(nodes), {
        total: 3, read: 0, reading: 1, unread: 2,
      });

      setStoriesRead(['part-1b.txt'], true);
      assert.deepEqual(nodeStatsFor(nodes), {
        total: 3, read: 1, reading: 0, unread: 2,
      });

      setStoriesRead(['part-2.txt', 'part-3a.txt'], true);
      assert.deepEqual(nodeStatsFor(nodes), {
        total: 3, read: 2, reading: 1, unread: 0,
      });

      setStoriesRead(['part-3b.txt'], true);
      assert.deepEqual(nodeStatsFor(nodes), {
        total: 3, read: 3, reading: 0, unread: 0,
      });
    } finally {
      setStoriesRead(keys, false);
    }
  });

  test('reading-order and library cards feed the counter from node stats', () => {
    assert.ok(readingOrderView.includes(
      ':read-count="nodeStats(entry.chapters).read"',
    ));
    assert.ok(readingOrderView.includes(
      ':total="nodeStats(entry.chapters).total"',
    ));
    assert.ok(readingOrderView.includes(
      ':read-count="nodeStats([chapter]).read"',
    ));
    assert.ok(readingOrderView.includes(
      ':total="nodeStats([chapter]).total"',
    ));
    assert.ok(!readingOrderView.includes('statsFor(entry.keys)'));
    assert.ok(!readingOrderView.includes('statsFor(navigation.chapterKeys(chapter))'));
    assert.ok(readingOrderView.includes('chapterNodes(chapter).map((node) => node.files)'));
    // Bar and percentage count displayed prose lines read; x/y counts finished nodes.
    assert.ok(readingOrderView.includes('weightedReadingProgress('));
    assert.ok(readingOrderView.includes('mandatoryReadingKeys(navigation.readingOrder)'));
    assert.ok(readingOrderView.includes(':percent="percent(entry.keys)"'));
    assert.ok(!readingOrderView.includes('weightedNodeReadingProgress('));
    assert.ok(!readingOrderView.includes(':percent="nodePercent(entry.chapters)"'));
  });
});
