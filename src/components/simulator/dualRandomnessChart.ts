import type { Chapter } from '../../types/assets';
import { eventMediaForChapter } from '../../story/eventMedia';
import { creditsTimelineKey, getStoryCreditsCues } from '../../story/storyCredits';
import {
  DUAL_RANDOMNESS_CREDITS_STORY_KEY,
  DUAL_RANDOMNESS_PARTS,
  DUAL_RANDOMNESS_POSTCREDITS_KEY,
  dualRandomnessHubKey,
  dualRandomnessLaneRead,
  dualRandomnessSelectorLabel,
  type DualRandomnessPart,
} from '../../story/dualRandomness';
import {
  COLUMN_GAP, NODE_HEIGHT, ROW_PITCH, storyNodeWidth,
  type GridBounds, type GridNode,
} from './chartLayout';
import { firstStoryFileKey, type StageChartEdgeInput, type StageMediaKind } from './stageChartGraph';

export interface DualHubNodeMeta {
  kind: 'hub';
  partId: string;
  status: 'unread' | 'reading' | 'read';
}

export interface DualStoryNodeMeta {
  kind: 'story';
  status: 'unread' | 'reading' | 'read';
}

export interface DualMediaNodeMeta {
  kind: 'media';
  media: StageMediaKind;
}

export type DualChartNodeMeta = DualHubNodeMeta | DualStoryNodeMeta | DualMediaNodeMeta;

export type DualChartEdge = StageChartEdgeInput;

export interface DualLaneLabel {
  id: string;
  label: string;
  laneId: 'commander' | 'angelia';
  /** Top-left position of the small label floating above the lane start. */
  x: number;
  y: number;
}

export interface DualRandomnessChart {
  nodes: GridNode[];
  edges: DualChartEdge[];
  meta: Map<string, DualChartNodeMeta>;
  laneLabels: DualLaneLabel[];
  bounds: GridBounds;
  columnPitch: number;
  rowPitch: number;
  columnCount: number;
  rowCount: number;
  /** Synthetic shared credits node after both Ending POVs. */
  creditsKey: string;
}

export function dualRandomnessCreditsKey(): string {
  return creditsTimelineKey(DUAL_RANDOMNESS_CREDITS_STORY_KEY, 0);
}

function hubStatus(
  part: DualRandomnessPart,
  readStatus: (key: string) => 'unread' | 'reading' | 'read',
): 'unread' | 'reading' | 'read' {
  if (part.lanes.every((lane) => dualRandomnessLaneRead(lane, (key) => readStatus(key) === 'read'))) {
    return 'read';
  }
  return part.lanes.some((lane) => lane.nodes.some((key) => readStatus(key) !== 'unread'))
    ? 'reading'
    : 'unread';
}

/**
 * Special linear stage-selector graph for Dual Randomness. The Part hubs form
 * one horizontal spine (left to right). Each Part forks into Commander above
 * and Angelia below; both POV lanes converge into the next Part node. Ending's
 * two POV nodes converge on one shared credits node, followed by the Event ED.
 */
export function buildDualRandomnessChart(
  chapter: Chapter,
  readStatus: (key: string) => 'unread' | 'reading' | 'read',
): DualRandomnessChart {
  const storyName = new Map<string, string>();
  chapter.stories.forEach((story) => {
    storyName.set(firstStoryFileKey(story), story.name);
  });
  const meta = new Map<string, DualChartNodeMeta>();
  const laneLabelSeeds: {
    id: string;
    label: string;
    laneId: 'commander' | 'angelia';
    column: number;
    row: number;
  }[] = [];
  const rawNodes: {
    id: string;
    label: string;
    column: number;
    row: number;
    width: number;
    height: number;
  }[] = [];
  const edges: DualChartEdge[] = [];
  const addEdge = (source: string, target: string | undefined, extra?: Partial<DualChartEdge>) => {
    if (!target) return;
    if (!edges.some((edge) => edge.source === source && edge.target === target)) {
      edges.push({ source, target, ...extra });
    }
  };
  const addNode = (
    id: string,
    label: string,
    column: number,
    row: number,
    nodeMeta: DualChartNodeMeta,
  ) => {
    const width = storyNodeWidth(label);
    rawNodes.push({
      id, label, column, row, width, height: NODE_HEIGHT,
    });
    meta.set(id, nodeMeta);
  };

  let cursor = 0;
  const eventMedia = eventMediaForChapter(chapter.name);
  let lastPv: string | undefined;
  eventMedia.start.forEach((link, index) => {
    addNode(link.key, link.label, index, 0, { kind: 'media', media: 'pv' });
    if (lastPv) addEdge(lastPv, link.key);
    lastPv = link.key;
  });
  if (eventMedia.start.length > 0) cursor = eventMedia.start.length;

  const creditsKey = dualRandomnessCreditsKey();
  DUAL_RANDOMNESS_PARTS.forEach((part, partIndex) => {
    // Part V is a single linear Angelia stretch with no selector node; its
    // stories sit on the spine between Part IV's convergence and Ending.
    const hasHub = part.lanes.length > 1 || part.id === 'ending';
    const hubId = hasHub ? dualRandomnessHubKey(part.id) : undefined;
    const hubColumn = cursor;
    const laneStartColumn = hasHub ? hubColumn + 1 : hubColumn;
    if (hubId) {
      addNode(hubId, dualRandomnessSelectorLabel(part), hubColumn, 0, {
        kind: 'hub',
        partId: part.id,
        status: hubStatus(part, readStatus),
      });
      if (partIndex === 0 && lastPv) {
        addEdge(lastPv, hubId);
      }
    }
    const nextPart = DUAL_RANDOMNESS_PARTS[part.index + 1];
    let nextTarget: string | undefined;
    if (nextPart) {
      const nextHasHub = nextPart.lanes.length > 1 || nextPart.id === 'ending';
      nextTarget = nextHasHub
        ? dualRandomnessHubKey(nextPart.id)
        : nextPart.lanes[0]?.nodes[0];
    }
    const endingTerminals: string[] = [];
    let longestLane = 0;
    part.lanes.forEach((lane) => {
      let row = 0;
      if (part.lanes.length > 1) {
        row = lane.id === 'commander' ? -1 : 1;
      }
      const laneIds: string[] = [];
      laneLabelSeeds.push({
        id: `dual-lane-label:${part.id}:${lane.id}`,
        label: lane.label,
        laneId: lane.id,
        column: laneStartColumn,
        row,
      });
      lane.nodes.forEach((key, nodeIndex) => {
        const label = storyName.get(key) ?? key;
        const column = laneStartColumn + nodeIndex;
        addNode(key, label, column, row, { kind: 'story', status: readStatus(key) });
        laneIds.push(key);
      });
      longestLane = Math.max(longestLane, lane.nodes.length);
      if (hubId) addEdge(hubId, laneIds[0]);
      for (let index = 0; index + 1 < laneIds.length; index += 1) {
        addEdge(laneIds[index], laneIds[index + 1]);
      }
      const terminal = laneIds[laneIds.length - 1];
      if (!terminal) return;
      if (part.id === 'ending') {
        endingTerminals.push(terminal);
      } else {
        // Both POV branches converge into the next Part node (or directly
        // into Part V's first story when there is no Part V selector node).
        addEdge(terminal, nextTarget);
      }
    });

    if (part.id === 'ending') {
      const creditsColumn = hubColumn + longestLane + 1;
      const creditsLabel = 'Credits';
      const creditsCues = getStoryCreditsCues(DUAL_RANDOMNESS_CREDITS_STORY_KEY);
      addNode(
        creditsKey,
        creditsLabel,
        creditsColumn,
        0,
        { kind: 'media', media: creditsCues.length > 0 ? 'credits' : 'song' },
      );
      endingTerminals.forEach((terminal) => addEdge(terminal, creditsKey));
      let previous = creditsKey;
      let mediaColumn = creditsColumn;
      if (storyName.has(DUAL_RANDOMNESS_POSTCREDITS_KEY)) {
        mediaColumn += 1;
        const postCreditsLabel = storyName.get(DUAL_RANDOMNESS_POSTCREDITS_KEY)!;
        addNode(
          DUAL_RANDOMNESS_POSTCREDITS_KEY,
          postCreditsLabel,
          mediaColumn,
          0,
          { kind: 'story', status: readStatus(DUAL_RANDOMNESS_POSTCREDITS_KEY) },
        );
        addEdge(previous, DUAL_RANDOMNESS_POSTCREDITS_KEY);
        previous = DUAL_RANDOMNESS_POSTCREDITS_KEY;
      }
      eventMedia.end.forEach((link, i) => {
        addNode(link.key, link.label, mediaColumn + 1 + i, 0, {
          kind: 'media',
          media: link.kind === 'pv' ? 'pv' : 'song',
        });
        addEdge(previous, link.key);
        previous = link.key;
      });
      cursor = mediaColumn + 1 + eventMedia.end.length;
      return;
    }

    // The next Part node sits directly after the longest branch ends.
    cursor = laneStartColumn + longestLane;
  });

  const widestNode = rawNodes.reduce((widest, node) => Math.max(widest, node.width), 0);
  const columnPitch = widestNode + COLUMN_GAP;
  const nodes: GridNode[] = rawNodes.map((node) => ({
    id: node.id,
    label: node.label,
    width: node.width,
    height: node.height,
    column: node.column,
    row: node.row,
    columnPitch,
    x: node.column * columnPitch,
    y: node.row * ROW_PITCH,
  }));
  const bounds = nodes.reduce<GridBounds>((result, node) => ({
    minX: Math.min(result.minX, node.x),
    minY: Math.min(result.minY, node.y),
    maxX: Math.max(result.maxX, node.x + node.width),
    maxY: Math.max(result.maxY, node.y + node.height),
  }), {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  });
  const rows = nodes.map((node) => node.row);
  const laneLabels: DualLaneLabel[] = laneLabelSeeds.map((seed) => ({
    id: seed.id,
    label: seed.label,
    laneId: seed.laneId,
    x: seed.column * columnPitch,
    y: seed.row * ROW_PITCH - 18,
  }));
  return {
    nodes,
    edges,
    meta,
    laneLabels,
    bounds,
    columnPitch,
    rowPitch: ROW_PITCH,
    columnCount: Math.max(0, ...nodes.map((node) => node.column + 1)),
    rowCount: nodes.length > 0 ? Math.max(...rows) - Math.min(...rows) + 1 : 0,
    creditsKey,
  };
}
