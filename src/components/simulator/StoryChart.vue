<script setup lang="ts">
import {
  BaseEdge, VueFlow, useVueFlow, ConnectionMode, ConnectionLineType,
  Position,
  type Node, type Edge,
} from '@vue-flow/core';
import { MiniMap } from '@vue-flow/minimap';
import {
  computed, ref, nextTick, onBeforeUnmount, onMounted, watch,
} from 'vue';

import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/minimap/dist/style.css';

import { CHAPTER_GROUPS, CHAPTER_VIRTUAL_NODES } from './edges';
import StoryNode from './StoryNode.vue';
import {
  gridEdgePath, layoutStoryChart, storyNodeWidth, type GridBounds, type GridNode,
} from './chartLayout';
import { bakedRouteMap, lookupBakedStageChart } from './chartBake';
import { gridEdgeKey, routeGridEdges } from './gridRouting';
import { getStoryProgress, isMediaPlayed } from '../../story/progress';
import { rememberedCanonRoute } from '../../story/canonRoute';
import { navigation } from '../../story/navigation';
import { chapters as chapterPresets } from '../../story/chapterData';
import {
  activeStageEdgeIds, buildStageChartGraph, canonicalRouteForDeadEnds,
  chapterHasDeadEnds, progressedStageEdgeIds, type StageChartGraph,
  type StageGraphMediaKind, type StageMediaNodeInfo,
} from './stageChartGraph';
import type { Chapter } from '../../types/assets';
import { isDualRandomnessChapterName } from '../../story/dualRandomness';
import {
  ISOMER_PARTS, isIsomerChapterName,
} from '../../story/isomer';
import {
  LONGITUDINAL_CHARACTER_LANES, LONGITUDINAL_STRAIN_CHAPTER,
} from '../../story/longitudinalStrain';
import { buildDualRandomnessChart } from './dualRandomnessChart';
import {
  hasPoincareGameplayMap, poincareGameplayStageNodes,
} from '../../story/poincareGameplay';
import {
  forceLandscapeActive, logicalViewportSize, readerViewportScale,
  rotatedScreenToContainerClientPoint, type LogicalPoint,
} from '../../story/viewport';
import {
  CHART_INERTIA_MIN_SPEED, chartInertiaStep, smoothPanVelocity,
  type PanVelocity,
} from '../../story/chartInertia';

/**
 * Splice native gameplay-map stages into the stage selector as real nodes
 * immediately after the story node they follow.
 */
function withPoincareGameplayStages(input: StageChartGraph): StageChartGraph {
  const nodes = [...input.nodes];
  const edges = [...input.edges];
  const media = { ...input.media };
  const grouped = new Map<string, string[]>();
  poincareGameplayStageNodes().forEach((stage) => {
    nodes.push({
      id: stage.key,
      label: stage.label,
      width: storyNodeWidth(stage.label),
      media: 'gameplay',
    });
    media[stage.key] = { kind: 'gameplay', label: stage.label };
    const group = grouped.get(stage.afterStoryKey) ?? [];
    group.push(stage.key);
    grouped.set(stage.afterStoryKey, group);
  });
  grouped.forEach((gameKeys, afterStoryKey) => {
    const existingTargets = edges
      .filter((edge) => edge.source === afterStoryKey)
      .map((edge) => edge.target);
    for (let index = edges.length - 1; index >= 0; index -= 1) {
      if (edges[index].source === afterStoryKey) edges.splice(index, 1);
    }
    edges.push({ source: afterStoryKey, target: gameKeys[0] });
    for (let index = 0; index + 1 < gameKeys.length; index += 1) {
      edges.push({ source: gameKeys[index], target: gameKeys[index + 1] });
    }
    existingTargets.forEach((target) => {
      edges.push({ source: gameKeys[gameKeys.length - 1], target });
    });
  });
  return { nodes, edges, media };
}

function chapterForGraph(id: string) {
  const separator = id.indexOf('::');
  if (separator < 0) {
    return undefined;
  }
  const type = id.slice(0, separator) as keyof typeof chapterPresets;
  const name = id.slice(separator + 2);
  return chapterPresets[type]?.find((chapter) => (
    chapter.name === name && navigation.epForChapter(chapter) === id
  ));
}

const props = defineProps<{
  epName: string;
  focusKey?: string;
  /** Only an explicit editor may connect nodes; the reader map is read-only. */
  editable?: boolean;
}>();
const emit = defineEmits<{
  'update:value': [value: string];
}>();

interface NodeData {
  label: string;
  type: 'circ' | 'square' | 'star';
  group?: number;
  status?: 'unread' | 'reading' | 'read';
  /** Reader's current stage node (gold highlight). */
  current?: boolean;
  /** PV, credits roll, or event ED shown on the stage selector. */
  media?: StageGraphMediaKind;
  laneId?: 'commander' | 'angelia';
}

function readStatus(key: string): 'unread' | 'reading' | 'read' {
  const saved = getStoryProgress(key);
  if (!saved) {
    return 'unread';
  }
  return saved.status === 'read' ? 'read' : 'reading';
}

/** The currently reading node: explicit reader focus, else latest started node. */
function currentChartNodeId(
  chapter: Chapter,
  nodeIds: readonly string[],
): string | undefined {
  const focus = props.focusKey;
  if (focus) {
    const focusStart = navigation.storyStartKey(focus);
    const match = nodeIds.find((id) => (
      id === focus
      || id === focusStart
      || navigation.storyPartEntries(id).some((entry) => entry.key === focus)
    ));
    if (match) return match;
  }
  let latestReading: { key: string; updatedAt: number } | undefined;
  let latestStarted: { key: string; updatedAt: number } | undefined;
  navigation.entriesForChapter(chapter).forEach((entry) => {
    const record = getStoryProgress(entry.key);
    if (!record) return;
    const updatedAt = record.updatedAt ?? 0;
    if (record.status !== 'read'
      && (!latestReading || updatedAt > latestReading.updatedAt)) {
      latestReading = { key: entry.key, updatedAt };
    }
    if (!latestStarted || updatedAt > latestStarted.updatedAt) {
      latestStarted = { key: entry.key, updatedAt };
    }
  });
  const candidate = latestReading ?? latestStarted;
  if (!candidate) return undefined;
  const start = navigation.storyStartKey(candidate.key);
  return nodeIds.find((id) => id === start)
    ?? nodeIds.find((id) => id === candidate!.key);
}

const chartRoot = ref<HTMLDivElement | null>(null);
const nodes = ref<Node<NodeData>[]>([]);
const edges = ref<Edge[]>([]);
const emptyMessage = ref('');
/** Room around the outer story boxes so edge nodes can be moved clear of the minimap. */
const PAN_MARGIN = 360;
const graphBounds = ref<{
  minX: number; minY: number; maxX: number; maxY: number;
} | null>(null);
const translateExtent = computed<[[number, number], [number, number]]>(() => {
  const bounds = graphBounds.value;
  if (!bounds) {
    return [[-PAN_MARGIN, -PAN_MARGIN], [PAN_MARGIN, PAN_MARGIN]];
  }
  return [
    [bounds.minX - PAN_MARGIN, bounds.minY - PAN_MARGIN],
    [bounds.maxX + PAN_MARGIN, bounds.maxY + PAN_MARGIN],
  ];
});
const {
  addEdges, updateNodeInternals, fitView, panBy,
  onConnect, onNodeClick, onMoveStart, onMove, onMoveEnd,
} = useVueFlow();
onConnect((params) => {
  if (props.editable) {
    addEdges(params);
  }
});

onNodeClick((event) => {
  emit('update:value', event.node.id);
});

/** Minimap scales with the 1920x1080 short-edge reference unit: 360x270 at
 * 1x (2.5x the earlier 144x108) and ~173x130 on phones (1.5x the earlier
 * 115x86) so nodes stay legible on small screens. */
const MINIMAP_BASE_WIDTH = 360;
const MINIMAP_BASE_HEIGHT = 270;
const minimapSize = computed(() => {
  const { width, height } = logicalViewportSize();
  const scale = Math.max(0.48, readerViewportScale(width, height));
  return {
    width: Math.round(MINIMAP_BASE_WIDTH * scale),
    height: Math.round(MINIMAP_BASE_HEIGHT * scale),
  };
});

/** Flick-to-pan inertia, mirroring the native momentum of the chapter timeline. */
let inertiaFrame = 0;
let inertiaVelocity: PanVelocity | null = null;
let lastPanSample: { x: number; y: number; zoom: number; t: number } | null = null;
let panChangesZoom = false;

function moveSourceEvent(event: WheelEvent | { sourceEvent?: Event | null }): Event | undefined {
  return 'sourceEvent' in event ? event.sourceEvent ?? undefined : undefined;
}
function isPanSource(source: Event | undefined): boolean {
  if (source instanceof TouchEvent) {
    return true;
  }
  // d3's sourceEvent is the live mousemove/touchmove; exclude wheel zoom.
  return source instanceof MouseEvent && !('deltaY' in source)
    && source.type !== 'dblclick';
}
function stopInertia() {
  if (inertiaFrame) {
    cancelAnimationFrame(inertiaFrame);
    inertiaFrame = 0;
  }
  inertiaVelocity = null;
}
function startInertia() {
  if (!inertiaVelocity
    || Math.hypot(inertiaVelocity.x, inertiaVelocity.y) < CHART_INERTIA_MIN_SPEED) {
    inertiaVelocity = null;
    return;
  }
  let last = performance.now();
  const step = (now: number) => {
    const velocity = inertiaVelocity;
    if (!velocity) {
      inertiaFrame = 0;
      return;
    }
    const { delta, next, active } = chartInertiaStep(velocity, now - last);
    last = now;
    inertiaVelocity = next;
    // panBy respects Vue Flow's translateExtent and reports false at the bounds.
    const moved = panBy({ x: delta.x, y: delta.y });
    if (!moved || !active) {
      stopInertia();
      return;
    }
    inertiaFrame = requestAnimationFrame(step);
  };
  inertiaFrame = requestAnimationFrame(step);
}
onMoveStart(({ event }) => {
  if (isPanSource(moveSourceEvent(event))) {
    stopInertia();
    lastPanSample = null;
    panChangesZoom = false;
  }
});
onMove(({ event, flowTransform }) => {
  if (!isPanSource(moveSourceEvent(event))) {
    return;
  }
  const now = performance.now();
  if (lastPanSample) {
    if (flowTransform.zoom !== lastPanSample.zoom) {
      // Pinch zoom, not a plain pan flick.
      panChangesZoom = true;
      inertiaVelocity = null;
    } else {
      inertiaVelocity = smoothPanVelocity(
        inertiaVelocity,
        flowTransform.x - lastPanSample.x,
        flowTransform.y - lastPanSample.y,
        now - lastPanSample.t,
      );
    }
  }
  lastPanSample = { ...flowTransform, t: now };
});
onMoveEnd(({ event }) => {
  if (!isPanSource(moveSourceEvent(event))) {
    return;
  }
  // Holding still before release should not launch a stale flick.
  if (lastPanSample && performance.now() - lastPanSample.t > 90) {
    inertiaVelocity = null;
  }
  lastPanSample = null;
  if (!panChangesZoom) {
    startInertia();
  }
  panChangesZoom = false;
});

function layout(chapter: string) {
  const chapterEntry = chapterForGraph(chapter);
  const stories = chapterEntry?.stories;
  if (!chapterEntry || !stories || stories.length === 0) {
    return { nodes: [], edges: [], bounds: null };
  }
  // The chart must use the same chapter edges as the branch chooser and reader
  // navigation instead of indexing the raw edge map directly.
  const dualChart = isDualRandomnessChapterName(chapterEntry.name)
    ? buildDualRandomnessChart(chapterEntry, readStatus)
    : undefined;
  const chapterEdges = navigation.edgesForChapter(chapterEntry);
  const graph = dualChart
    ? {
      nodes: dualChart.nodes,
      edges: dualChart.edges,
      media: {} as Record<string, StageMediaNodeInfo>,
    }
    : buildStageChartGraph(chapterEntry, chapterEdges, CHAPTER_VIRTUAL_NODES[props.epName] ?? []);
  const chartGraph = !dualChart && hasPoincareGameplayMap(chapterEntry.name)
    ? withPoincareGameplayStages(graph) : graph;
  const branchGraph = navigation.branchGraphForChapter(chapterEntry);
  // The bright canonical line is reserved for chapters that actually have
  // dead-end branches; ordinary branching chapters stay muted.
  const deadEndChapter = chapterHasDeadEnds(branchGraph);
  // In dead-end chapters the bright line follows the reader's remembered
  // branch order, not the default canonical route reconstructed from focusKey.
  const activeRoute = deadEndChapter
    ? rememberedCanonRoute(navigation.epForChapter(chapterEntry), branchGraph)
    : undefined;
  const canonicalRoute = canonicalRouteForDeadEnds(branchGraph);
  // Baked layouts/routes match this exact graph. An adjusted graph or the
  // editable chart misses the signature and is laid out/routed live.
  const baked = props.editable
    ? undefined
    : lookupBakedStageChart(chapter, chartGraph.nodes, chartGraph.edges, canonicalRoute);
  let result: { nodes: GridNode[]; edges?: typeof chartGraph.edges; bounds: GridBounds };
  if (baked) {
    result = { nodes: baked.nodes, edges: chartGraph.edges, bounds: baked.bounds };
  } else if (dualChart) {
    result = { nodes: dualChart.nodes, edges: dualChart.edges, bounds: dualChart.bounds };
  } else {
    result = layoutStoryChart(chartGraph.nodes, chartGraph.edges, { canonicalRoute });
  }
  const gridById = new Map(result.nodes.map((node) => [node.id, node]));
  const routedPaths = baked
    ? bakedRouteMap(chartGraph.edges, baked.paths)
    : routeGridEdges(result.nodes, chartGraph.edges);
  const currentNodeId = currentChartNodeId(
    chapterEntry,
    chartGraph.nodes.map((node) => node.id),
  );
  const progressedNodeIds = new Set<string>();
  const connectorNodeIds = new Set<string>();
  const hubNodeIds = new Set<string>();
  const groupedNodes = result.nodes.map((node): Node<NodeData> => {
    const dualMeta = dualChart?.meta.get(node.id);
    const successors = new Set(chartGraph.edges
      .filter((edge) => edge.source === node.id)
      .map((edge) => edge.target));
    const media = chartGraph.media[node.id];
    let nodeType: NodeData['type'] = 'square';
    if (dualMeta?.kind === 'hub') {
      nodeType = 'star';
    } else if (media || dualMeta?.kind === 'media') {
      nodeType = 'circ';
    } else if (successors.size >= 2) {
      nodeType = 'star';
    }
    const data: NodeData = {
      label: node.label,
      type: nodeType,
    };
    if (media) {
      data.media = media.kind;
    } else if (dualMeta?.kind === 'media') {
      data.media = dualMeta.media;
    } else {
      data.status = dualMeta?.status ?? readStatus(node.id);
    }
    data.current = node.id === currentNodeId && !data.media;
    const isMediaNode = Boolean(data.media) || dualMeta?.kind === 'media';
    const isHubNode = !isMediaNode && (dualMeta?.kind === 'hub'
      || !navigation.getEntry(node.id));
    if (isMediaNode) {
      connectorNodeIds.add(node.id);
      let creditsRead = false;
      if (media?.kind === 'credits' && media.cueStoryKey) {
        creditsRead = readStatus(media.cueStoryKey) === 'read';
      }
      if (isMediaPlayed(node.id) || creditsRead) {
        progressedNodeIds.add(node.id);
      }
    } else if (isHubNode) {
      hubNodeIds.add(node.id);
    } else if (data.status === 'read' || data.status === 'reading'
      || node.id === currentNodeId) {
      // The progress line connects through the currently reading node too.
      progressedNodeIds.add(node.id);
    }
    return {
      id: node.id,
      type: 'story',
      targetPosition: Position.Left,
      sourcePosition: Position.Right,
      // Grid coordinates are already top-left box positions for Vue Flow.
      position: { x: node.x, y: node.y },
      data,
    };
  });
  const progressedEdges = progressedStageEdgeIds(chartGraph.edges, {
    progressed: progressedNodeIds,
    connectors: connectorNodeIds,
    hubs: hubNodeIds,
  });
  const allowedRouteEdges = activeRoute
    ? activeStageEdgeIds(
      chartGraph.edges,
      chartGraph.media,
      activeRoute.map((nodeKey) => ({ nodeKey })),
    )
    : undefined;
  const activeEdgeIds = new Set<string>();
  progressedEdges.forEach((id) => {
    if (!allowedRouteEdges || allowedRouteEdges.has(id)) activeEdgeIds.add(id);
  });
  const mappedEdges = chartGraph.edges.map((edge) => {
    const source = gridById.get(edge.source);
    const target = gridById.get(edge.target);
    const id = `${edge.source}_${edge.target}`;
    if (!source || !target) {
      return {
        ...edge, id, class: 'route-muted', data: { active: false },
      };
    }
    const active = activeEdgeIds.has(id);
    return {
      ...edge,
      id,
      class: active ? 'route-active' : 'route-muted',
      type: 'routed',
      data: {
        path: routedPaths.get(gridEdgeKey(edge.source, edge.target))
          ?? gridEdgePath(source as GridNode, target as GridNode, result.nodes),
        active,
      },
    };
  });
  // Active route edges paint last so their gold glow stays on top of muted lines.
  mappedEdges.sort((left, right) => (
    Number(Boolean(left.data?.active)) - Number(Boolean(right.data?.active))
  ));
  const laneLabelNodes: Node<NodeData>[] = (dualChart?.laneLabels ?? []).map((label) => ({
    id: label.id,
    type: 'lane-label',
    position: { x: label.x, y: label.y },
    draggable: false,
    selectable: false,
    connectable: false,
    data: { label: label.label, type: 'square', laneId: label.laneId },
  }));
  if (chapterEntry.name === LONGITUDINAL_STRAIN_CHAPTER) {
    LONGITUDINAL_CHARACTER_LANES.forEach((lane) => {
      const target = gridById.get(lane.childKey);
      if (!target) return;
      laneLabelNodes.push({
        id: `longitudinal-lane-label:${lane.hubKey}:${lane.childKey}`,
        type: 'lane-label',
        position: { x: target.x, y: target.y - 18 },
        draggable: false,
        selectable: false,
        connectable: false,
        data: { label: lane.character, type: 'square' },
      });
    });
  }
  if (isIsomerChapterName(chapterEntry.name)) {
    ISOMER_PARTS.forEach((part) => {
      part.lanes.forEach((lane) => {
        if (!lane.label) return;
        const target = gridById.get(lane.nodes[0]);
        if (!target) return;
        laneLabelNodes.push({
          id: `isomer-lane-label:${part.id}:${lane.id}`,
          type: 'lane-label',
          position: { x: target.x, y: target.y - 18 },
          draggable: false,
          selectable: false,
          connectable: false,
          data: { label: lane.label, type: 'square' },
        });
      });
    });
  }
  return {
    nodes: [...groupedNodes, ...laneLabelNodes],
    edges: mappedEdges,
    bounds: result.bounds,
  };
}

function updateChart(chapter: string) {
  stopInertia();
  if (!chapterForGraph(chapter)
    || !Object.prototype.hasOwnProperty.call(CHAPTER_GROUPS, chapter)) {
    nodes.value = [];
    edges.value = [];
    graphBounds.value = null;
    emptyMessage.value = 'No storyline map is available for this chapter yet.';
    return;
  }
  emptyMessage.value = '';
  const layoutResult = layout(chapter);
  nodes.value = layoutResult.nodes;
  edges.value = layoutResult.edges;
  graphBounds.value = layoutResult.bounds;
  nextTick(() => {
    updateNodeInternals();
    setTimeout(async () => {
      const focus = props.focusKey;
      if (focus && nodes.value.some((node) => node.id === focus)) {
        await fitView({
          nodes: [focus], padding: 0.55, maxZoom: 1.35, duration: 300,
        });
      } else {
        await fitView({ padding: 0.12, duration: 300 });
      }
    }, 120);
  });
}

/** Vue Flow's d3-zoom pan/pinch/zoom and selection handlers read clientX/clientY
 * directly and subtract the rotated container's axis-aligned screen bounding
 * box. Under CSS rotation those are physical portrait axes, so re-emit every
 * gesture event in logical chart axes before Vue Flow sees it: pointer events
 * alone miss iOS touch pan/pinch and mouse/wheel pan/zoom. */
type AdaptedEvent = Event & { gflRotationAdapted?: boolean };
const GESTURE_TYPES = [
  'pointerdown', 'pointermove', 'pointerup', 'pointercancel',
  'touchstart', 'touchmove', 'touchend', 'touchcancel',
  'mousedown', 'mousemove', 'mouseup', 'dblclick',
  'wheel',
] as const;
type GestureFamily = 'pointer' | 'touch' | 'mouse';
const activeGestures = new Set<GestureFamily>();

function gestureFamily(type: string): GestureFamily {
  if (type.startsWith('pointer')) return 'pointer';
  if (type.startsWith('touch')) return 'touch';
  return 'mouse';
}

function rotatedTouch(touch: Touch, fallbackTarget: EventTarget, point: LogicalPoint): Touch {
  return new Touch({
    identifier: touch.identifier,
    target: touch.target instanceof Element ? touch.target : fallbackTarget,
    clientX: point.x,
    clientY: point.y,
    screenX: point.x,
    screenY: point.y,
    pageX: point.x + window.scrollX,
    pageY: point.y + window.scrollY,
    radiusX: touch.radiusX,
    radiusY: touch.radiusY,
    rotationAngle: touch.rotationAngle,
    force: touch.force,
  });
}

function adaptRotatedTouchList(
  list: TouchList,
  target: EventTarget,
  rect: DOMRect,
): Touch[] {
  const touches: Touch[] = [];
  for (let index = 0; index < list.length; index += 1) {
    const touch = list[index];
    touches.push(rotatedTouch(
      touch,
      target,
      rotatedScreenToContainerClientPoint(touch.clientX, touch.clientY, rect),
    ));
  }
  return touches;
}

function adaptRotatedEvent(event: Event) {
  const adapted = event as AdaptedEvent;
  if (adapted.gflRotationAdapted || !forceLandscapeActive()) {
    return;
  }
  const root = chartRoot.value;
  const { target } = event;
  const flow = root?.querySelector('.vue-flow');
  if (!root || !flow || !(target instanceof Element)) {
    return;
  }
  // Keep adapting continuation events even if the pointer leaves the chart
  // mid-gesture; d3 listens on window capture for drag moves and releases.
  if (!root.contains(target) && activeGestures.size === 0) {
    return;
  }
  const family = gestureFamily(event.type);
  if (event.type === 'pointerdown' || event.type === 'mousedown'
    || event.type === 'touchstart') {
    activeGestures.add(family);
  } else if (event.type === 'pointerup' || event.type === 'pointercancel'
    || event.type === 'mouseup' || event.type === 'touchend'
    || event.type === 'touchcancel') {
    activeGestures.delete(family);
  }
  const rect = flow.getBoundingClientRect();
  const mouse = event instanceof TouchEvent
    ? (event.touches[0] ?? event.changedTouches[0])
    : event as MouseEvent;
  const { x, y } = rotatedScreenToContainerClientPoint(
    mouse.clientX,
    mouse.clientY,
    rect,
  );
  const modifiers = {
    altKey: event instanceof MouseEvent ? event.altKey : false,
    ctrlKey: event instanceof MouseEvent ? event.ctrlKey : false,
    metaKey: event instanceof MouseEvent ? event.metaKey : false,
    shiftKey: event instanceof MouseEvent ? event.shiftKey : false,
  };
  let synthetic: Event;
  if (event instanceof TouchEvent) {
    synthetic = new TouchEvent(event.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      touches: adaptRotatedTouchList(event.touches, target, rect),
      targetTouches: adaptRotatedTouchList(event.targetTouches, target, rect),
      changedTouches: adaptRotatedTouchList(event.changedTouches, target, rect),
      ...modifiers,
    });
  } else if (event instanceof WheelEvent) {
    synthetic = new WheelEvent(event.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y,
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      deltaZ: event.deltaZ,
      deltaMode: event.deltaMode,
      button: event.button,
      buttons: event.buttons,
      ...modifiers,
    });
  } else if (event instanceof PointerEvent) {
    synthetic = new PointerEvent(event.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      button: event.button,
      buttons: event.buttons,
      isPrimary: event.isPrimary,
      pressure: event.pressure,
      ...modifiers,
    });
  } else {
    synthetic = new MouseEvent(event.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y,
      button: 'button' in mouse ? mouse.button : 0,
      buttons: 'buttons' in mouse ? mouse.buttons : 0,
      detail: 'detail' in event && typeof event.detail === 'number' ? event.detail : 0,
      ...modifiers,
    });
  }
  Object.defineProperty(synthetic, 'gflRotationAdapted', { value: true });
  // Canceling pointerdown suppresses compatibility mouse events that d3-zoom
  // relies on; stop propagation only so the synthetic event replaces it.
  if (!event.type.startsWith('pointer')) {
    event.preventDefault();
  }
  event.stopImmediatePropagation();
  target.dispatchEvent(synthetic);
}

/** Keep the focused stage node inside the visible chart area. */
function revealFocusedChartNode(event: FocusEvent) {
  const { target } = event;
  const root = chartRoot.value;
  if (!(target instanceof HTMLElement) || !root) {
    return;
  }
  const node = target.closest<HTMLElement>('.vue-flow__node-story');
  if (!node || !root.contains(node)) {
    return;
  }
  const container = root.getBoundingClientRect();
  const rect = node.getBoundingClientRect();
  const margin = 24;
  if (rect.left >= container.left + margin && rect.right <= container.right - margin
    && rect.top >= container.top + margin && rect.bottom <= container.bottom - margin) {
    return;
  }
  panBy({
    x: (container.left + container.width / 2) - (rect.left + rect.width / 2),
    y: (container.top + container.height / 2) - (rect.top + rect.height / 2),
  });
}

onMounted(() => {
  updateChart(props.epName);
  GESTURE_TYPES.forEach((type) => {
    window.addEventListener(type, adaptRotatedEvent, true);
  });
});
onBeforeUnmount(() => {
  stopInertia();
  GESTURE_TYPES.forEach((type) => {
    window.removeEventListener(type, adaptRotatedEvent, true);
  });
  activeGestures.clear();
});
watch(() => props.epName, (newEpName) => {
  updateChart(newEpName);
});
</script>
<template>
  <div ref="chartRoot" class="story-chart" :class="{ editable }"
    @focusin="revealFocusedChartNode">
    <div v-if="emptyMessage" class="story-chart-empty">{{ emptyMessage }}</div>
    <vue-flow v-else :nodes="nodes" :edges="edges"
      :connection-mode="ConnectionMode.Strict"
      :connection-line-type="ConnectionLineType.SimpleBezier"
      :nodes-draggable="false"
      :nodes-connectable="!!editable"
      :edges-updatable="!!editable"
      :connect-on-click="!!editable"
      :translate-extent="translateExtent"
    >
      <template #node-story="specialNodeProps">
        <story-node v-bind="specialNodeProps" />
      </template>
      <template #node-lane-label="laneLabelProps">
        <div class="story-lane-label" :class="`lane-${laneLabelProps.data.laneId}`">
          {{ laneLabelProps.data.label }}
        </div>
      </template>
      <template #edge-routed="edgeProps">
        <base-edge :id="edgeProps.id" :path="edgeProps.data.path" />
      </template>
      <mini-map node-color="#fdb300" mask-color="#00000088"
        :width="minimapSize.width" :height="minimapSize.height" />
    </vue-flow>
  </div>
</template>
<style scoped>
.story-chart {
  width: 100%;
  height: calc(var(--viewport-height, 100vh) * 0.7);
  touch-action: none;
  background: #0b0b0d;
  border: 1px solid #ffffff12;
  --vf-node-bg: #101014;
  --vf-node-text: #e8e8ea;
}
.story-chart :deep(.vue-flow),
.story-chart :deep(.vue-flow__pane) {
  touch-action: none;
}
@media (max-width: 900px), (max-height: 540px) {
  .story-chart {
    /* Leave room for the modal header and compact padding in landscape. */
    height: clamp(220px, calc(var(--viewport-height, 100dvh) * 0.6), 520px);
  }
}
.story-chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #ffffff88;
  font-size: 14px;
}
.story-chart :deep(.vue-flow__edge-path) {
  stroke: #fdb30088;
  stroke-width: 1.5;
}
.story-chart :deep(.vue-flow__edge.route-muted .vue-flow__edge-path) {
  stroke: #fdb30066;
  stroke-width: 1.5;
}
.story-chart :deep(.vue-flow__edge.route-muted:hover .vue-flow__edge-path) {
  stroke: #fdb300cc;
}
.story-chart :deep(.vue-flow__edge.route-active .vue-flow__edge-path) {
  stroke: #ffb000;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  filter: drop-shadow(0 0 3px #fdb30055);
}
.story-chart :deep(.vue-flow__edge.route-active:hover .vue-flow__edge-path) {
  stroke: #ffd166;
}
.story-chart :deep(.vue-flow__node-default) {
  border: 1px dashed #fdb30044;
  background: #fdb30008;
  border-radius: 3px;
  color: #ffffff88;
  font-size: 11px;
}
.story-chart :deep(.vue-flow__node.selectable) {
  cursor: pointer;
}
.story-chart :deep(.vue-flow__node-lane-label) {
  padding: 0;
  border: none;
  background: transparent;
  box-shadow: none;
  pointer-events: none;
  cursor: default;
}
.story-lane-label {
  color: #ffffff99;
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.09em;
  line-height: 12px;
  text-transform: uppercase;
  white-space: nowrap;
}
.story-lane-label.lane-commander {
  color: #90caf9;
}
.story-lane-label.lane-angelia {
  color: #ffab91;
}
.story-chart :deep(svg rect[id^="group-"]) {
  display: none;
}
.story-chart :deep(.vue-flow__minimap) {
  background-color: #0b0b0d99;
  opacity: 0.65;
  /* Overview only: never intercept clicks on nodes or pan gestures behind it. */
  pointer-events: none !important;
}
.story-chart :deep(.vue-flow__minimap-mask) {
  fill: #fdb30011;
}
.story-chart:not(.editable) :deep(.vue-flow__handle) {
  pointer-events: none;
  opacity: 0;
}
</style>
