import type { StoryLanguage } from './settings';

/** Number of result excerpts loaded for one page of full-text search hits. */
export const SEARCH_PAGE_SIZE = 50;
/** How long the UI waits for a Pagefind bundle/wasm request before failing. */
export const SEARCH_LOAD_TIMEOUT_MS = 15000;

/**
 * Pagefind performs its own Unicode normalization and language-aware
 * tokenization. Keep quoted phrases intact and avoid feeding English query
 * text through a CJK segmenter (which splits words such as "Café" or turns
 * quoted phrases into separate tokens).
 */
export function prepareFullTextQuery(rawQuery: string): string {
  return rawQuery.trim().replace(/[ \t\r\n]+/g, ' ');
}

/** Pagefind language index used for a reader language. */
export function fullTextIndexLanguage(language: StoryLanguage): StoryLanguage {
  return language === 'zh' ? 'zh' : 'en';
}

/** URL of the per-language Pagefind module, resolved against the page URL. */
export function fullTextModuleUrl(baseUrl: string, language: StoryLanguage): string {
  return new URL(
    `search/${fullTextIndexLanguage(language)}/pagefind.js`,
    baseUrl,
  ).href;
}

/** URL of the per-language Pagefind metadata entry, resolved against the page URL. */
export function fullTextEntryUrl(baseUrl: string, language: StoryLanguage): string {
  return new URL(
    `search/${fullTextIndexLanguage(language)}/pagefind-entry.json`,
    baseUrl,
  ).href;
}
