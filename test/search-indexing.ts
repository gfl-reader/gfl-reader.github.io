/**
 * Pure helpers shared by the Pagefind indexer and its tests.
 */

export { extractSearchContent } from '../src/story/fullTextSearch';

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
