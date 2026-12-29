/** Width of one chapter-timeline node cell (matches .timeline-node flex-basis). */
export const TIMELINE_NODE_WIDTH = 132;
/** Compact touch/narrow-screen node cell width (matches --timeline-node-width). */
export const TIMELINE_COMPACT_NODE_WIDTH = 92;
/** CSS breakpoints shared with the compact timeline media query. */
export const TIMELINE_COMPACT_MAX_WIDTH = 900;
export const TIMELINE_COMPACT_MAX_HEIGHT = 540;

/** Compact timeline for narrow windows or phone landscape height. */
export function timelineUsesCompactLayout(width: number, height: number): boolean {
  return width <= TIMELINE_COMPACT_MAX_WIDTH || height <= TIMELINE_COMPACT_MAX_HEIGHT;
}

/** Node width chosen for the current logical viewport. */
export function timelineNodeWidthForViewport(width: number, compact: boolean): number {
  return width <= TIMELINE_COMPACT_MAX_WIDTH || compact
    ? TIMELINE_COMPACT_NODE_WIDTH
    : TIMELINE_NODE_WIDTH;
}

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
  nodeWidth: number = TIMELINE_NODE_WIDTH,
): number {
  const index = timelineCurrentIndex(parts, storyKey);
  return index > 0 ? index * nodeWidth : 0;
}
