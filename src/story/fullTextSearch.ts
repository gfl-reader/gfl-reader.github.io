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

/** One raw script line's searchable prose and its word range in indexed content. */
export interface SearchContentLine {
  /** 1-based line number in the raw story markdown file. */
  line: number;
  /** Prose left after stripping directives, `<p>` wrappers and HTML tags. */
  text: string;
  /** Inclusive index into `content`'s whitespace tokens. */
  wordStart: number;
  /** Exclusive index into `content`'s whitespace tokens. */
  wordEnd: number;
  visible: boolean;
}

export interface SearchContentLayout {
  /** Exact indexed text: narrator names, then one stripped body per raw line. */
  content: string;
  /** Word tokens of `content`, matching Pagefind's excerpt word positions. */
  tokens: string[];
  lines: SearchContentLine[];
  /** Number of leading tokens occupied by the narrator-name prefix. */
  bodyWordStart: number;
}

function tokenizeSearchWords(text: string): string[] {
  const trimmed = text.trim();
  return trimmed === '' ? [] : trimmed.split(/\s+/);
}

function hasVisibleSearchProse(text: string): boolean {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u200b/g, '')
    .trim() !== '';
}

/**
 * Reproduces the indexer's display-prose extraction while keeping each raw
 * script line and its word offset. Used by the indexer and by the reader to
 * resolve a Pagefind hit back to the exact source line it matched.
 */
export function extractSearchContentLines(markdown: string): SearchContentLayout {
  const luaStart = markdown.indexOf('```lua');
  const bodyStart = luaStart >= 0 ? markdown.indexOf('```', luaStart + 6) : -1;
  const body = bodyStart >= 0 ? markdown.slice(bodyStart + 3) : markdown;
  const startLine = bodyStart >= 0
    ? markdown.slice(0, bodyStart + 3).split('\n').length
    : 1;
  const narrators = [
    ...new Set([...body.matchAll(/:narrator\[([^\]]+)]/g)].map((match) => match[1])),
  ];
  const narratorPrefix = narrators.join(' ');
  const bodyWordStart = tokenizeSearchWords(narratorPrefix).length;
  const processedLines: string[] = [];
  const lines: SearchContentLine[] = [];
  let bodyWords = 0;
  const rawLines = body.split('\n');
  rawLines.forEach((rawLine, index) => {
    const processed = rawLine
      .replace(/^.+?(?:<p>|$)/m, '')
      .replace(/<[^>]+?>/g, '');
    const words = tokenizeSearchWords(processed);
    const wordStart = bodyWordStart + bodyWords;
    bodyWords += words.length;
    processedLines.push(processed);
    lines.push({
      line: startLine + index,
      text: processed,
      wordStart,
      wordEnd: bodyWordStart + bodyWords,
      visible: hasVisibleSearchProse(processed),
    });
  });
  const content = `${narratorPrefix} ${processedLines.join('\n')}`.trim();
  return {
    content,
    tokens: tokenizeSearchWords(content),
    lines,
    bodyWordStart,
  };
}

/**
 * Extract searchable dialogue text from a compiled story script.
 * Removes the Lua preamble, directive prefixes and HTML tags, keeping the
 * spoken prose and narrator names.
 */
export function extractSearchContent(markdown: string): string {
  return extractSearchContentLines(markdown).content;
}

/** Minimal selection data carried from a Pagefind hit into the reader. */
export interface FullTextSearchSelection {
  key: string;
  locations?: number[];
  excerpt?: string;
  content?: string;
}

/** Exact raw story line resolved for a full-text search result. */
export interface FullTextSearchTarget {
  /** 1-based raw script line number. */
  line: number;
  /** Extracted prose of that line. */
  text: string;
  /** Ordinal among visible prose lines up to and including this one. */
  ordinal: number;
}

function normalizeVisibleText(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u200b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeExcerptEntities(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&amp;/g, '&');
}

function findTokenWindow(
  haystack: string[],
  needle: string[],
  locations: number[],
): number {
  if (needle.length === 0 || haystack.length < needle.length) {
    return -1;
  }
  const locationSet = new Set(locations);
  let bestStart = -1;
  let bestHits = -1;
  for (let start = 0; start <= haystack.length - needle.length; start += 1) {
    if (haystack[start] === needle[0]) {
      let matches = true;
      for (let offset = 1; offset < needle.length; offset += 1) {
        if (haystack[start + offset] !== needle[offset]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        let hits = 0;
        for (let index = start; index < start + needle.length; index += 1) {
          if (locationSet.has(index)) {
            hits += 1;
          }
        }
        if (hits > bestHits) {
          bestHits = hits;
          bestStart = start;
        }
        if (hits === locations.length) {
          break;
        }
      }
    }
  }
  return bestStart;
}

/**
 * Map one Pagefind result back to the raw story line containing the excerpt's
 * densest match. Pagefind word locations index the whitespace tokens of the
 * indexed record content, while `extractSearchContentLines` maps those tokens
 * back to the original script lines.
 */
export function resolveFullTextSearchTarget(
  markdown: string,
  selection: FullTextSearchSelection,
): FullTextSearchTarget | undefined {
  const layout = extractSearchContentLines(markdown);
  const fullTokens = tokenizeSearchWords(selection.content ?? '');
  const bodyTokens = layout.tokens;
  let tokenOffset = fullTokens.length - bodyTokens.length;
  const suffixMatches = tokenOffset >= 0 && bodyTokens.every(
    (token, index) => fullTokens[tokenOffset + index] === token,
  );
  if (!suffixMatches) {
    tokenOffset = -1;
  }

  const locations = (selection.locations ?? [])
    .filter((location) => Number.isInteger(location) && location >= 0);
  const excerptTokens = tokenizeSearchWords(decodeExcerptEntities(selection.excerpt ?? ''));
  const excerptStart = fullTokens.length > 0 && excerptTokens.length > 0
    ? findTokenWindow(fullTokens, excerptTokens, locations)
    : -1;
  const windowLocations = excerptStart >= 0
    ? locations.filter((location) => (
      location >= excerptStart && location < excerptStart + excerptTokens.length
    ))
    : [];
  const candidateLocations = windowLocations.length > 0 ? windowLocations : locations;

  const lineCounts = new Map<SearchContentLine, number>();
  const lineOrder: SearchContentLine[] = [];
  if (tokenOffset >= 0) {
    candidateLocations.forEach((location) => {
      const bodyIndex = location - tokenOffset;
      const line = layout.lines.find((entry) => (
        entry.visible && entry.wordStart <= bodyIndex && bodyIndex < entry.wordEnd
      ));
      if (!line) {
        return;
      }
      if (!lineCounts.has(line)) {
        lineOrder.push(line);
        lineCounts.set(line, 0);
      }
      lineCounts.set(line, (lineCounts.get(line) ?? 0) + 1);
    });
  }

  let targetLine: SearchContentLine | undefined;
  let bestCount = 0;
  lineOrder.forEach((line) => {
    const count = lineCounts.get(line) ?? 0;
    if (count > bestCount) {
      bestCount = count;
      targetLine = line;
    }
  });

  if (!targetLine) {
    const markedWords = [...(selection.excerpt ?? '').matchAll(
      /<mark(?:\s[^>]*)?>([\s\S]*?)<\/mark>/gi,
    )].map((match) => normalizeVisibleText(decodeExcerptEntities(match[1])))
      .filter((word) => word !== '');
    let bestScore = 0;
    layout.lines.forEach((entry) => {
      if (!entry.visible || markedWords.length === 0) {
        return;
      }
      const text = entry.text.toLocaleLowerCase();
      const score = markedWords.reduce((total, word) => (
        total + (text.includes(word.toLocaleLowerCase()) ? 1 : 0)
      ), 0);
      if (score > bestScore) {
        bestScore = score;
        targetLine = entry;
      }
    });
  }

  if (!targetLine) {
    return undefined;
  }
  const resolvedLine = targetLine;
  let ordinal = 0;
  layout.lines.forEach((entry) => {
    if (entry.line <= resolvedLine.line && entry.visible) {
      ordinal += 1;
    }
  });
  return {
    line: resolvedLine.line,
    text: resolvedLine.text,
    ordinal,
  };
}
