/** Width of one chapter-timeline node cell (matches .timeline-node flex-basis). */
export const TIMELINE_NODE_WIDTH = 132;

export interface TimelineProgressPart {
  key: string;
  current?: boolean;
  status?: string;
}

/**
 * Index of the current chapter-timeline node: explicit `current` wins, then
 * the story key fallback. Returns -1 when neither identifies a node.
 */
export function timelineCurrentIndex(
  parts: readonly TimelineProgressPart[],
  storyKey: string,
): number {
  return parts.findIndex((part) => (
    part.current !== undefined ? part.current : part.key === storyKey
  ));
}

/**
 * Orange progress rail length in pixels: from the first dot's centre through
 * the current node's dot centre. Read/reading/unread statuses do not change
 * the rail; remaining nodes keep the muted base rail.
 */
export function timelineProgressWidth(
  parts: readonly TimelineProgressPart[],
  storyKey: string,
): number {
  const index = timelineCurrentIndex(parts, storyKey);
  return index > 0 ? index * TIMELINE_NODE_WIDTH : 0;
}
