import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

describe('home startup memory guards', () => {
  test('keeps near-viewport card images mounted and lazy-loads heavy chunks', () => {
    expect(read('src/components/simulator/StoryCard.vue')).toContain('new IntersectionObserver((entries) => {');
    const simulator = read('src/components/simulator/StorySimulator.vue');
    expect(simulator).toContain("defineAsyncComponent(() => import('../viewer/StoryTeller.vue'))");
    expect(simulator).toContain("defineAsyncComponent(() => import('./StoryChart.vue'))");
    expect(simulator).toContain("import('../../story/annotateStory')");
  });
});
