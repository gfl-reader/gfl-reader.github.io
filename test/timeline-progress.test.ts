import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import {
  TIMELINE_NODE_WIDTH, timelineCurrentIndex, timelineProgressWidth,
  type TimelineProgressPart,
} from '../src/story/timelineProgress';

describe('chapter timeline connector progress', () => {
  const parts: TimelineProgressPart[] = [
    { key: 'a', status: 'read' },
    { key: 'b', status: 'read' },
    { key: 'c', status: 'reading' },
    { key: 'd', status: 'unread' },
    { key: 'e', status: 'unread' },
  ];

  test('progress rail runs from the first dot through the current node centre', () => {
    assert.equal(TIMELINE_NODE_WIDTH, 132);
    // Status alone does not move the rail; explicit current flags drive it.
    const currentAt = (index: number) => parts.map((part, partIndex) => ({
      ...part, current: partIndex === index,
    }));
    assert.equal(timelineCurrentIndex(currentAt(0), 'x'), 0);
    assert.equal(timelineProgressWidth(currentAt(0), 'x'), 0, 'first node: no preceding rail');
    assert.equal(timelineCurrentIndex(currentAt(2), 'x'), 2);
    assert.equal(timelineProgressWidth(currentAt(2), 'x'), 2 * 132, 'through current, not past it');
    assert.equal(timelineProgressWidth(currentAt(4), 'x'), 4 * 132, 'last node fills the whole rail');
    assert.equal(timelineProgressWidth(parts, 'x'), 0, 'no current node: no orange rail');
  });

  test('story-key fallback works for mixed read/reading/unread states', () => {
    assert.equal(timelineCurrentIndex(parts, 'c'), 2);
    assert.equal(timelineProgressWidth(parts, 'c'), 264);
    assert.equal(timelineCurrentIndex(parts, 'missing'), -1);
    assert.equal(timelineProgressWidth(parts, 'missing'), 0);
    // Even if a preceding node is still unread/reading, the rail reaches current.
    const readingEarly: TimelineProgressPart[] = [
      { key: 'a', status: 'unread' },
      { key: 'b', status: 'reading' },
      { key: 'c', status: 'unread', current: true },
    ];
    assert.equal(timelineProgressWidth(readingEarly, 'x'), 2 * 132);
  });

  test('StoryTeller template and CSS overlay the rail without layout shift', () => {
    const source = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    assert.ok(source.includes(':data-current-index="timelineIndex"'));
    assert.ok(source.includes("'--timeline-progress-width':"));
    assert.ok(source.includes('timelineProgressPx'));
    assert.ok(source.includes('.timeline-track-inner::before,'));
    assert.ok(source.includes('.timeline-track-inner::after'));
    assert.ok(source.includes('width: var(--timeline-progress-width, 0px)'));
    assert.ok(source.includes('background: #fdb300;'));
    // Both rails are absolutely positioned overlays with identical geometry.
    assert.ok(source.includes('top: calc(6px + var(--timeline-node-pad-top));'));
    assert.ok(source.includes('height: 2px;'));
    assert.ok(source.includes('pointer-events: none;'));
    // Nodes paint above the rail; no display/margin/flex change for the overlay.
    assert.ok(source.includes('.timeline-node {'));
    assert.ok(source.includes('z-index: 1;'));
  });
});
