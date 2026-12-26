import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import {
  fullTextEntryUrl, fullTextIndexLanguage, fullTextModuleUrl,
  prepareFullTextQuery, SEARCH_LOAD_TIMEOUT_MS, SEARCH_PAGE_SIZE,
} from '../src/story/fullTextSearch';
import { extractSearchContent, searchRecordTitle } from './search-indexing';

const storyList = fs.readFileSync('src/components/simulator/StoryList.vue', 'utf8');
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8')) as {
  scripts: Record<string, string>;
};

describe('full-text search', () => {
  test('keeps English words, accents and quoted phrases intact', () => {
    assert.equal(prepareFullTextQuery('  Café  "Tactical Doll"  '), 'Café "Tactical Doll"');
    assert.equal(prepareFullTextQuery("don't"), "don't");
    assert.equal(prepareFullTextQuery('What is going on?'), 'What is going on?');
    assert.equal(prepareFullTextQuery(' \t\n '), '');
  });

  test('selects the Pagefind index matching the reader language', () => {
    assert.equal(fullTextIndexLanguage('en'), 'en');
    assert.equal(fullTextIndexLanguage('zh'), 'zh');
    assert.equal(
      fullTextModuleUrl('https://example.com/index.html', 'en'),
      'https://example.com/search/en/pagefind.js',
    );
    assert.equal(
      fullTextEntryUrl('https://example.com/sub/index.html', 'zh'),
      'https://example.com/sub/search/zh/pagefind-entry.json',
    );
  });

  test('extracts spoken prose and narrator names from compiled scripts', () => {
    const script = [
      '```lua global',
      'extern.defineCharacters("[{\\"name\\": \\"M4A1\\"}]")',
      '```',
      '',
      ':background[] /images/background/black.png',
      ':narrator[Agent] :color[#fff] <p>open your eyes</p>',
      '',
      ':narrator[M4A1] <p>Cough&nbsp;...cough</p>',
    ].join('\n');
    const content = extractSearchContent(script);
    assert.ok(content.includes('Agent M4A1'));
    assert.ok(content.includes('open your eyes'));
    assert.ok(content.includes('Cough&nbsp;...cough'));
    assert.ok(!content.includes('defineCharacters'));
    assert.ok(!content.includes(':background'));
    assert.ok(!content.includes('<p>'));
  });

  test('extracts scripts without a Lua preamble', () => {
    assert.equal(extractSearchContent(':narrator[Kalina] <p>Hello</p>'), 'Kalina Hello');
  });

  test('builds result titles matching the reader menu', () => {
    assert.equal(searchRecordTitle('Prologue', 'Part 1', 0, 12), 'Prologue - Part 1 - Part 1');
    assert.equal(searchRecordTitle('EP. 1 Awakening', 'Drill', 0, 1), 'EP. 1 Awakening - Drill');
  });

  test('client uses relative index path, native ranking, paged excerpts and errors', () => {
    assert.ok(!storyList.includes('jieba'));
    assert.ok(storyList.includes('fullTextModuleUrl(base, language)'));
    assert.ok(storyList.includes('fullTextEntryUrl(base, language)'));
    assert.ok(storyList.includes('await module.init()'));
    assert.ok(storyList.includes('SEARCH_LOAD_TIMEOUT_MS'));
    assert.ok(!storyList.includes('pageLength: 0'));
    assert.ok(storyList.includes('SEARCH_PAGE_SIZE'));
    assert.ok(storyList.includes('resultHandles.slice(start, start + SEARCH_PAGE_SIZE)'));
    assert.ok(storyList.includes('searchTotal.value = response.results.length'));
    assert.ok(storyList.includes('searchError.value'));
    assert.ok(storyList.includes('@keyup.enter="search()"'));
    assert.ok(storyList.includes('Show more results'));
    assert.ok(SEARCH_PAGE_SIZE > 0 && SEARCH_PAGE_SIZE <= 100);
    assert.ok(SEARCH_LOAD_TIMEOUT_MS > 0);
  });

  test('dev and build scripts ensure the index exists', () => {
    assert.ok(packageJson.scripts.dev.includes('pnpm build-index'));
    assert.ok(packageJson.scripts['build-only'].includes('pnpm build-index'));
    assert.ok(packageJson.scripts['build-index'].includes('build-index:en build-index:zh'));
    assert.ok(packageJson.scripts['build-index:en'].includes('--source en=public/stories'));
    assert.ok(packageJson.scripts['build-index:en'].includes('--output public/search/en'));
    assert.ok(packageJson.scripts['build-index:zh'].includes('--source zh=public/stories-cn'));
    assert.ok(packageJson.scripts['build-index:zh'].includes('--output public/search/zh'));
    const viteConfig = fs.readFileSync('vite.config.ts', 'utf8');
    assert.ok(viteConfig.includes("'**/public/search/**'"));
  });
});
