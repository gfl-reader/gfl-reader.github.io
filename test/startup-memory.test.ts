import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

const read = (file: string) => fs.readFileSync(path.resolve(file), 'utf8');

describe('home startup memory guards', () => {
  test('StoryCard keeps only near-viewport card images mounted', () => {
    const card = read('src/components/simulator/StoryCard.vue');
    expect(card).toContain('new IntersectionObserver((entries) => {');
    expect(card).toContain("card.closest('.reading-home')");
    expect(card).toContain("rootMargin: '400px 0px'");
    expect(card).toContain('viewportObserver?.disconnect();');
    expect(card).toMatch(/<img v-if="nearViewport && cover"[\s\S]*?loading="lazy" decoding="async"/);
    expect(card).toMatch(/<img v-if="nearViewport && art"[\s\S]*?loading="lazy" decoding="async"/);
    expect(card).toMatch(/<img v-if="nearViewport && dollSrc"[\s\S]*?loading="lazy" decoding="async"/);
    expect(card).not.toContain('<img v-if="cover"');
    expect(card).not.toContain('<img v-if="art"');
    expect(card).not.toContain('<img v-if="dollSrc"');
  });

  test('StorySimulator lazy-loads the reader, compiler, chart, and list chunks', () => {
    const simulator = read('src/components/simulator/StorySimulator.vue');
    expect(simulator).toContain(
      "const StoryTeller = defineAsyncComponent(() => import('../viewer/StoryTeller.vue'));",
    );
    expect(simulator).toContain(
      "const StoryChart = defineAsyncComponent(() => import('./StoryChart.vue'));",
    );
    expect(simulator).toContain(
      "const StoryList = defineAsyncComponent(() => import('./StoryList.vue'));",
    );
    expect(simulator).toContain("import('../../story/compiler')");
    expect(simulator).toContain("import('../../story/cgEffects')");
    expect(simulator).not.toContain("import { compileMarkdown } from '../../story/compiler';");
    expect(simulator).not.toContain("import StoryTeller from '../viewer/StoryTeller.vue';");
    expect(simulator).not.toContain("import { injectCgEffectTags } from '../../story/cgEffects';");
  });
});
