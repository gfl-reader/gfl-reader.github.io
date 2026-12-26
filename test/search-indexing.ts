/**
 * Pure helpers shared by the Pagefind indexer and its tests.
 */

/**
 * Extract searchable dialogue text from a compiled story script.
 * Removes the Lua preamble, directive prefixes and HTML tags, keeping the
 * spoken prose and narrator names.
 */
export function extractSearchContent(markdown: string): string {
  const luaStart = markdown.indexOf('```lua');
  const bodyStart = luaStart >= 0 ? markdown.indexOf('```', luaStart + 6) : -1;
  let text = bodyStart >= 0 ? markdown.slice(bodyStart + 3) : markdown;
  const narrators = [
    ...new Set([...text.matchAll(/:narrator\[([^\]]+)]/g)].map((match) => match[1])),
  ];
  text = text.replace(/^.+?(?:<p>|$)/mg, '').replace(/<[^>]+?>/mg, '');
  return `${narrators.join(' ')} ${text}`.trim();
}

/** Display title for one catalog file; mirrors the reader's menu entries. */
export function searchRecordTitle(
  chapterName: string,
  storyName: string,
  fileIndex: number,
  fileCount: number,
): string {
  const part = fileCount > 1 ? `Part ${fileIndex + 1}` : '';
  return [chapterName, storyName, part].filter(Boolean).join(' - ');
}
