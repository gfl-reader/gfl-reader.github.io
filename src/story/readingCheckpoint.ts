/**
 * Sequential chapter progress is a single reading cursor.
 *
 * Fresh or manual navigation to a node checks in all earlier nodes, then
 * leaves the target and everything after it unread so they start from their
 * beginning. Resuming saved state bypasses this plan and restores the cursor.
 */
export interface SequentialCheckpointPlan {
  readBefore: string[];
  clearFromTarget: string[];
}

/** The saved-progress fields needed to decide whether a node can resume. */
export interface ReadingCursorRecord {
  status?: string;
  save?: string;
  snapshot?: { ended?: boolean };
  /** Displayed turns saved with the cursor; the start has at most the first line. */
  history?: readonly unknown[];
  updatedAt?: number;
}

export interface UnfinishedReadingTarget {
  /** Node to open when the chapter is reopened from the home screen. */
  key: string;
  /** Whether that node has a saved mid-story cursor to restore. */
  resume: boolean;
}

export function sequentialCheckpointPlan(
  orderedKeys: readonly string[],
  targetKey: string,
): SequentialCheckpointPlan | undefined {
  const index = orderedKeys.indexOf(targetKey);
  if (index < 0) return undefined;
  // Every story node is linear: skipping ahead checks in all earlier nodes,
  // including former excerpt nodes, and starts the target onward fresh.
  return {
    readBefore: orderedKeys.slice(0, index),
    clearFromTarget: orderedKeys.slice(index),
  };
}

/** A node is resumable while it is unfinished and carries a saved, visible cursor. */
/** End-of-chapter popup handoff: resume only when the unread chapter is not the next chapter. */
export function chapterPopupResumeAllowed(
  unreadKey: string | undefined,
  nextChapterKey: string | undefined,
): boolean {
  return unreadKey !== undefined
    && nextChapterKey !== undefined
    && unreadKey !== nextChapterKey;
}

export function isResumableReadingRecord(
  record: ReadingCursorRecord | undefined,
): boolean {
  return record?.status === 'reading'
    && typeof record.save === 'string' && record.save !== ''
    && record.snapshot !== undefined
    && record.snapshot.ended !== true;
}

/**
 * Whether a saved cursor is still at the node's starting turn, where resuming
 * would only redraw the line the fresh load already shows. A record without
 * history is treated as unknown so legacy positions keep their prompt.
 */
export function isStartingLineReadingRecord(
  record: ReadingCursorRecord | undefined,
): boolean {
  return record?.status === 'reading'
    && Array.isArray(record.history)
    && record.history.length <= 1;
}

/**
 * Where reopening an unfinished chapter should continue. The latest unfinished
 * node with a saved cursor is the last read position; if every started node
 * was completed, reading continues from the first node that is not read yet.
 * Untouched and fully read chapters return undefined so callers start fresh.
 */
export function unfinishedReadingTarget(
  orderedKeys: readonly string[],
  records: Readonly<Record<string, ReadingCursorRecord | undefined>>,
): UnfinishedReadingTarget | undefined {
  if (orderedKeys.length === 0) {
    return undefined;
  }
  const hasProgress = orderedKeys.some((key) => records[key] !== undefined);
  if (!hasProgress || orderedKeys.every((key) => records[key]?.status === 'read')) {
    return undefined;
  }
  let latest: { key: string; updatedAt: number } | undefined;
  for (let index = 0; index < orderedKeys.length; index += 1) {
    const key = orderedKeys[index];
    const record = records[key];
    if (isResumableReadingRecord(record)) {
      const updatedAt = record?.updatedAt ?? 0;
      // Equal timestamps prefer the later node in chapter order.
      if (latest === undefined || updatedAt >= latest.updatedAt) {
        latest = { key, updatedAt };
      }
    }
  }
  if (latest !== undefined) {
    return { key: latest.key, resume: true };
  }
  const next = orderedKeys.find((key) => records[key]?.status !== 'read');
  return next === undefined ? undefined : { key: next, resume: false };
}
