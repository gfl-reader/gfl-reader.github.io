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
    expect(simulator).toContain("import('../../story/annotateStory')");
    expect(read('src/story/annotateStory.ts')).toContain("import('./cgEffects')");
    expect(simulator).not.toContain("import { compileMarkdown } from '../../story/compiler';");
    expect(simulator).not.toContain("import StoryTeller from '../viewer/StoryTeller.vue';");
    expect(simulator).not.toMatch(/from ['"]\.\.\/\.\.\/story\/cgEffects['"]/);
  });

  test('home startup does not statically import heavy cover datasets', () => {
    const covers = read('src/story/covers.ts');
    const readingOrder = read('src/components/simulator/ReadingOrderView.vue');
    [
      'mod-dolls.json', 'collection-portraits.json', 'chapter-cover-candidates.json',
      'collection-face-anchors.json', 'skin-face-anchors.json',
    ].forEach((name) => {
      expect(covers).not.toMatch(new RegExp(`import\\s+\\w+\\s+from\\s+['"][^'"]*${name}`));
      expect(covers).toContain(`import('../data/${name}')`);
    });
    expect(readingOrder).toContain('loadFaceAnchors();');
    expect(readingOrder).toContain('loadCollectionMedia();');
  });

  test('offline downloader and Poincare gameplay dataset are lazy on the home screen', () => {
    const readingOrder = read('src/components/simulator/ReadingOrderView.vue');
    const simulator = read('src/components/simulator/StorySimulator.vue');
    const offlineState = read('src/story/offlineState.ts');
    const offline = read('src/story/offline.ts');

    expect(readingOrder).not.toMatch(/from ['"]\.\.\/\.\.\/story\/offline['"]/);
    expect(readingOrder).toContain("import('../../story/offline')");
    expect(offlineState).not.toContain('covers');
    expect(offline).not.toMatch(/from ['"]\.\/covers['"]/);
    expect(simulator).not.toMatch(/from ['"]\.\.\/\.\.\/story\/poincareGameplay['"]/);
    expect(simulator).toContain("import('../../story/poincareGameplay')");
  });
});
