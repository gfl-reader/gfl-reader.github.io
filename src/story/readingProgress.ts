import countData from '../data/story-line-counts.json';

/**
 * Generated counts of displayed prose turns per story node, one map per
 * mirrored language. Regenerate with `pnpm build-line-counts`.
 */
export interface StoryLineCountData {
  schemaVersion: number;
  description?: string;
  en: Record<string, number>;
  zh: Record<string, number>;
}

export type StoryLanguage = 'en' | 'zh';

export interface WeightedReadingProgress {
  /** Sum of visible prose turns in every unique node. */
  totalLines: number;
  /** Sum of visible prose turns in nodes whose progress status is `read`. */
  readLines: number;
  /** Integer percentage (0-100), rounded with Math.round; 0 when total is 0. */
  percent: number;
}

const GENERATED_COUNTS = countData as StoryLineCountData;

function validCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Displayed prose turns for one story key in the selected reader language.
 * The reader falls back to the other mirrored language when the selected
 * script is missing, so the line weight follows the same fallback.
 */
export function storyLineCount(
  key: string,
  language: StoryLanguage,
  counts: StoryLineCountData = GENERATED_COUNTS,
): number {
  const normalized = key.replace(/\\/g, '/');
  const preferred = counts[language]?.[normalized];
  if (validCount(preferred)) {
    return preferred;
  }
  const fallback = counts[language === 'zh' ? 'en' : 'zh']?.[normalized];
  return validCount(fallback) ? fallback : 0;
}

/**
 * Reading progress weighted by each node's count of displayed prose turns.
 *
 * A node contributes its whole line count only when the existing progress
 * store reports it as `read`; a node merely started (`reading`) contributes
 * nothing, matching how the previous node-count percentage worked. Node
 * progress/checkpoint semantics are not changed. Keys are deduplicated so
 * the same node cannot count twice in an aggregate.
 */
export function weightedReadingProgress(
  keys: readonly string[],
  isRead: (key: string) => boolean,
  language: StoryLanguage = 'en',
  counts: StoryLineCountData = GENERATED_COUNTS,
): WeightedReadingProgress {
  let totalLines = 0;
  let readLines = 0;
  new Set(keys).forEach((key) => {
    const lines = storyLineCount(key, language, counts);
    totalLines += lines;
    if (isRead(key)) {
      readLines += lines;
    }
  });
  return {
    totalLines,
    readLines,
    percent: totalLines > 0 ? Math.round((readLines / totalLines) * 100) : 0,
  };
}

/**
 * Line-weighted progress over visible story nodes, where each node owns one
 * or more script parts. A node contributes its whole line weight only after
 * every part is `read`; an in-progress node contributes nothing even if its
 * earlier parts have already been finished. This matches `nodeStatsFor` and
 * the reader's node statuses.
 */
export function weightedNodeReadingProgress(
  nodes: readonly (readonly string[])[],
  isRead: (key: string) => boolean,
  language: StoryLanguage = 'en',
  counts: StoryLineCountData = GENERATED_COUNTS,
): WeightedReadingProgress {
  let totalLines = 0;
  let readLines = 0;
  const seenNodes = new Set<string>();
  const seenFiles = new Set<string>();
  nodes.forEach((files) => {
    const parts = [...new Set(files)].filter((key) => !seenFiles.has(key));
    const nodeKey = parts[0] ?? files[0];
    if (!nodeKey || seenNodes.has(nodeKey)) {
      return;
    }
    seenNodes.add(nodeKey);
    parts.forEach((key) => seenFiles.add(key));
    const lines = parts.reduce((sum, key) => sum + storyLineCount(key, language, counts), 0);
    totalLines += lines;
    if (parts.length > 0 && parts.every(isRead)) {
      readLines += lines;
    }
  });
  return {
    totalLines,
    readLines,
    percent: totalLines > 0 ? Math.round((readLines / totalLines) * 100) : 0,
  };
}
