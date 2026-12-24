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
