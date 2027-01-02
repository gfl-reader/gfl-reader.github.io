import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import {
  extractSearchContentLines, fullTextEntryUrl, fullTextIndexLanguage, fullTextModuleUrl,
  prepareFullTextQuery, resolveFullTextSearchTarget, SEARCH_LOAD_TIMEOUT_MS, SEARCH_PAGE_SIZE,
} from '../src/story/fullTextSearch';
import { extractSearchContent, searchRecordTitle } from './search-indexing';

const storySearch = fs.readFileSync('src/components/simulator/StorySearch.vue', 'utf8');
const storyList = fs.readFileSync('src/components/simulator/StoryList.vue', 'utf8');
const home = fs.readFileSync('src/components/simulator/ReadingOrderView.vue', 'utf8');
const simulator = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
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
    assert.ok(!storySearch.includes('jieba'));
    assert.ok(storySearch.includes('fullTextModuleUrl(base, language)'));
    assert.ok(storySearch.includes('fullTextEntryUrl(base, language)'));
    assert.ok(storySearch.includes('await module.init()'));
    assert.ok(storySearch.includes('SEARCH_LOAD_TIMEOUT_MS'));
    assert.ok(!storySearch.includes('pageLength: 0'));
    assert.ok(storySearch.includes('SEARCH_PAGE_SIZE'));
    assert.ok(storySearch.includes('resultHandles.slice(start, start + SEARCH_PAGE_SIZE)'));
    assert.ok(storySearch.includes('searchTotal.value = response.results.length'));
    assert.ok(storySearch.includes('searchError.value'));
    assert.ok(storySearch.includes('@keyup.enter="search()"'));
    assert.ok(storySearch.includes('Show more results'));
    assert.ok(SEARCH_PAGE_SIZE > 0 && SEARCH_PAGE_SIZE <= 100);
    assert.ok(SEARCH_LOAD_TIMEOUT_MS > 0);
  });

  test('sidebar and home titlebar share the redesigned search component', () => {
    assert.ok(storyList.includes("import StorySearch from './StorySearch.vue';"));
    assert.ok(storyList.includes('<story-search v-model="filter" @select="selectSearchResult" />'));
    assert.ok(home.includes("import StorySearch from './StorySearch.vue';"));
    assert.ok(home.includes('<story-search v-model="homeSearch" compact @select="openSearchResult" />'));
    assert.ok(storySearch.includes('class="story-search-field"'));
    assert.ok(storySearch.includes('class="story-search-dialog menu-frame"'));
    const fieldStyle = storySearch.slice(
      storySearch.indexOf('.story-search-field {'),
      storySearch.indexOf('.story-search-field:focus-within'),
    );
    assert.ok(fieldStyle.includes('border:1px solid var(--menu-border);'));
    assert.ok(!fieldStyle.includes('clip-path'));
  });

  test('maps indexed prose and Pagefind hits back to exact raw lines', () => {
    const script = [
      '```lua global',
      'extern.defineCharacters("[]")',
      '```',
      '',
      ':background[] /images/background/black.png',
      '',
      ':narrator[M4A1] :color[#fff] <p>open your eyes</p>',
      '',
      ':narrator[M4A1] :color[#fff] <p>second line here</p>',
    ].join('\n');
    const layout = extractSearchContentLines(script);
    assert.equal(layout.lines.find((line) => line.line === 7)?.text, 'open your eyes');
    assert.equal(layout.lines.find((line) => line.line === 9)?.text, 'second line here');
    const target = resolveFullTextSearchTarget(script, {
      key: 'test.txt',
      content: layout.content,
      locations: [layout.tokens.indexOf('second')],
      excerpt: '<mark>second</mark> line here',
    });
    assert.equal(target?.line, 9);
    assert.equal(target?.ordinal, 2);
    const first = resolveFullTextSearchTarget(script, {
      key: 'test.txt',
      content: layout.content,
      locations: [layout.tokens.indexOf('open')],
      excerpt: '<mark>open</mark> your eyes',
    });
    assert.equal(first?.line, 7);
    assert.equal(first?.ordinal, 1);

    // Indexed prefix words before the body are offset away from line lookup.
    const prefixed = `Chapter Title ${layout.content}`;
    const prefixedTokens = prefixed.trim().split(/\s+/);
    const offset = prefixedTokens.length - layout.tokens.length;
    const hit = prefixedTokens.indexOf('second');
    assert.ok(hit >= offset);
    const prefixedTarget = resolveFullTextSearchTarget(script, {
      key: 'test.txt',
      content: prefixed,
      locations: [hit],
      excerpt: '<mark>second</mark> line here',
    });
    assert.equal(prefixedTarget?.line, 9);
  });

  test('search results open their exact line and resume backfills the log', () => {
    assert.ok(storySearch.includes('locations: result.locations'));
    assert.ok(storySearch.includes('excerpt: result.excerpt'));
    assert.ok(storySearch.includes('content: result.content'));
    assert.ok(storyList.includes("'search-select': [selection: FullTextSearchSelection]"));
    const titlebar = home.slice(
      home.indexOf('<div class="topbar-search">'),
      home.indexOf('</div>', home.indexOf('<story-search', home.indexOf('<div class="topbar-search">'))) + 6,
    );
    assert.ok(titlebar.includes('<story-search v-model="homeSearch" compact'));
    assert.ok(simulator.includes('pendingSearchJump?.key === key'));
    assert.ok(simulator.includes('resolveFullTextSearchTarget(readableMarkdown, pendingJump.selection)'));
    assert.ok(simulator.includes('teller.value.jumpToSearchTarget(target)'));
    assert.ok(simulator.includes(':search-target="searchJumpTarget"'));
    assert.ok(teller.includes('replayStoryToTarget(searchTarget)'));
    assert.ok(teller.includes('collectBackfilledHistory(record)'));
    assert.ok(teller.includes(
      'history.splice(0, history.length, ...(backfilled ?? record.history ?? []));',
    ));
    assert.ok(teller.includes('narrator: narrator.value,'));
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
