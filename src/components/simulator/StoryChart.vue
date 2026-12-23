<script setup lang="ts">
import dagre from '@dagrejs/dagre';
import {
  BaseEdge, VueFlow, useVueFlow, ConnectionMode, ConnectionLineType,
  Position,
  type Node, type Edge,
} from '@vue-flow/core';
import { MiniMap } from '@vue-flow/minimap';
import {
  computed, ref, nextTick, onMounted, watch,
} from 'vue';

import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/minimap/dist/style.css';

import { CHAPTER_EDGES, CHAPTER_GROUPS } from './edges';
import StoryNode from './StoryNode.vue';
import { alignColumnLeft, alignNearbyRows, routedNodeEdgePath } from './edgeRouting';
import { getStoryProgress } from '../../story/progress';
import { chapters as chapterPresets } from '../../story/chapterData';

function chapterForGraph(id: string) {
  const separator = id.indexOf('::');
  if (separator < 0) {
    return undefined;
  }
  const type = id.slice(0, separator) as keyof typeof chapterPresets;
  const name = id.slice(separator + 2);
  return chapterPresets[type]?.find((chapter) => chapter.name === name);
}

const props = defineProps<{
  epName: string;
  focusKey?: string;
  /** Only an explicit editor may connect nodes; the reader map is read-only. */
  editable?: boolean;
}>();
const emit = defineEmits<{
  'update:value': [value: string],
}>();

interface NodeData {
  label: string;
  type: 'circ' | 'square' | 'star';
  group?: number;
  status?: 'unread' | 'reading' | 'read';
}

function readStatus(key: string): NodeData['status'] {
  const saved = getStoryProgress(key);
  if (!saved) {
    return 'unread';
  }
  return saved.status === 'read' ? 'read' : 'reading';
}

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
  addEdges, updateNodeInternals, fitView,
  onConnect, onNodeClick, toObject,
} = useVueFlow();
onConnect((params) => {
  if (props.editable) {
    addEdges(params);
  }
});

onNodeClick((event) => {
  emit('update:value', event.node.id);
});

function newGraph() {
  const graph = new dagre.graphlib.Graph<{
    id: string,
    label: string,
    group?: number,
  }>();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({ rankdir: 'LR' });
  return graph;
}

function layout(chapter: string) {
  const connectivity = newGraph();
  const stories = chapterForGraph(chapter)?.stories;
  stories?.forEach((story) => {
    const id = typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
    const label = story.name;
    // Leave enough horizontal room for the rendered label, icon and status
    // mark so neighbouring stage boxes never touch.
    const width = Math.max(160, 88 + label.length * 8);
    connectivity.setNode(id, {
      id, label, width, height: 36,
    });
  });
  const chapterEdges = CHAPTER_EDGES[chapter] ?? [];
  if (!stories || stories.length === 0) {
    return { nodes: [], edges: [], bounds: null };
  }
  chapterEdges.forEach((edge) => connectivity.setEdge(edge.source, edge.target));
  let groupMinY: number[][] = [];
  if (CHAPTER_GROUPS[chapter]) {
    let paddingTop = 0;
    const sections = CHAPTER_GROUPS[chapter];
    const routedPaths = new Map<string, string>();
    // Each section is laid out on its own lane. A generated map connects the
    // end of one lane to the start of the next (curated reading order); that
    // cross-lane edge is drawn by Vue Flow but must not pull the next lane's
    // nodes into this dagre layout.
    const sectionRoots = new Set(sections.map((group) => group[0]));
    groupMinY = sections.map((group, i) => {
      const graph = newGraph();
      function copyDeep(id: string) {
        graph.setNode(id, connectivity.node(id));
        (connectivity.successors(id) as unknown as string[])?.forEach((next) => {
          if (!sectionRoots.has(next)) {
            copyDeep(next);
          }
        });
        connectivity.outEdges(id)?.forEach(({ v, w }) => {
          if (graph.hasNode(v) && graph.hasNode(w)) {
            graph.setEdge(v, w);
          }
        });
      }
      group.forEach(copyDeep);
      dagre.layout(graph);
      alignNearbyRows(graph);
      if (chapter === 'main::EP. 10.75 Continuum Turbulence') {
        // The three endings right of Black Doll share one tidy left edge.
        alignColumnLeft(graph, '-25-11-1.txt');
      }
      graph.edges().forEach(({ v, w }) => {
        const edgeData = graph.edge(v, w) as { points?: { x: number; y: number }[] };
        const sourceNode = graph.node(v);
        const targetNode = graph.node(w);
        if (!edgeData?.points || !sourceNode || !targetNode) {
          return;
        }
        const waypoints = edgeData.points.slice(1, -1).map((point) => ({
          x: point.x, y: point.y + paddingTop,
        }));
        routedPaths.set(`${v}->${w}`, routedNodeEdgePath(
          { x: sourceNode.x, y: sourceNode.y + paddingTop, width: sourceNode.width },
          { x: targetNode.x, y: targetNode.y + paddingTop, width: targetNode.width },
          waypoints,
        ));
      });
      let maxX = 0;
      let maxY = 0;
      graph.nodes().forEach((id) => {
        const {
          x, y, width, height,
        } = graph.node(id);
        maxX = Math.max(maxX, x + width);
        maxY = Math.max(maxY, y + height);
        connectivity.setNode(id, {
          ...connectivity.node(id), x, y: y + paddingTop, group: i,
        });
      });
      const rect = [0, paddingTop, maxX, maxY + 20];
      paddingTop += maxY + 100;
      return rect;
    });
    // Return below with these routed paths in scope.
    const groupedNodes = connectivity.nodes().map((node): Node<NodeData> => {
      const {
        x, y, width, height, label, id,
      } = connectivity.node(node);
      const successors = connectivity.successors(node)?.length ?? 0;
      return {
        id,
        type: 'story',
        targetPosition: Position.Left,
        sourcePosition: Position.Right,
        // Dagre coordinates are box centers; Vue Flow positions are top-left.
        position: { x: x - width / 2, y: y - height / 2 },
        data: {
          label,
          type: successors >= 2 ? 'star' : 'square',
          status: readStatus(id),
        },
      };
    }).concat(groupMinY.map(([x, y, w, h], i) => ({
      id: `group-${i}`,
      position: { x, y },
      width: w,
      height: h,
      focusable: false,
      selectable: false,
      draggable: false,
    })));
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    connectivity.nodes().forEach((node) => {
      const {
        x, y, width, height,
      } = connectivity.node(node);
      minX = Math.min(minX, x - width / 2);
      minY = Math.min(minY, y - height / 2);
      maxX = Math.max(maxX, x + width / 2);
      maxY = Math.max(maxY, y + height / 2);
    });
    return {
      nodes: groupedNodes,
      edges: chapterEdges.map((edge) => {
        const path = routedPaths.get(`${edge.source}->${edge.target}`);
        return path ? { ...edge, type: 'routed', data: { path } } : edge;
      }),
      bounds: {
        minX, minY, maxX, maxY,
      },
    };
  }
  stories?.forEach((story, i) => {
    const id = typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
    connectivity.setNode(id, {
      ...connectivity.node(id),
      x: (i % 5) * 280,
      y: Math.floor(i / 5) * 72,
    });
  });
  return {
    nodes: connectivity.nodes().map((node): Node<NodeData> => {
      const {
        x, y, label, id,
      } = connectivity.node(node);
      const successors = connectivity.successors(node)?.length ?? 0;
      return {
        id,
        type: 'story',
        targetPosition: Position.Left,
        sourcePosition: Position.Right,
        position: { x, y },
        data: {
          label,
          type: successors >= 2 ? 'star' : 'square',
          status: readStatus(id),
        },
      };
    }).concat(groupMinY.map(([x, y, w, h], i) => ({
      id: `group-${i}`,
      position: { x, y },
      width: w,
      height: h,
      focusable: false,
      selectable: false,
      draggable: false,
    }))),
    edges: chapterEdges,
    bounds: connectivity.nodes().reduce((result, node) => {
      const {
        x, y, width, height,
      } = connectivity.node(node);
      return {
        minX: Math.min(result.minX, x),
        minY: Math.min(result.minY, y),
        maxX: Math.max(result.maxX, x + (width ?? 160)),
        maxY: Math.max(result.maxY, y + (height ?? 36)),
      };
    }, {
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    }),
  };
}

function updateChart(chapter: string) {
  if (!chapterForGraph(chapter)
    || !Object.prototype.hasOwnProperty.call(CHAPTER_EDGES, chapter)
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
  const handle = setInterval(updateNodeInternals, 100);
  setTimeout(() => clearInterval(handle), 1000);
  nextTick(() => {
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

onMounted(() => {
  updateChart(props.epName);
});
watch(() => props.epName, (newEpName) => {
  updateChart(newEpName);
});

declare global {
  interface Window {
    exportChart: () => void;
  }
}

window.exportChart = () => {
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(toObject().edges.map(({ source, target }) => ({ source, target }))));
};
</script>
<template>
  <div class="story-chart" :class="{ editable }">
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
      <template #edge-routed="edgeProps">
        <base-edge :id="edgeProps.id" :path="edgeProps.data.path" />
      </template>
      <mini-map node-color="#fdb300" mask-color="#000000aa" />
    </vue-flow>
  </div>
</template>
<style scoped>
.story-chart {
  width: 100%;
  height: 70vh;
  background: #0b0b0d;
  border: 1px solid #ffffff12;
  --vf-node-bg: #101014;
  --vf-node-text: #e8e8ea;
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
.story-chart :deep(.vue-flow__edge:hover .vue-flow__edge-path) {
  stroke: #fdb300;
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
.story-chart :deep(svg rect[id^="group-"]) {
  display: none;
}
.story-chart :deep(.vue-flow__minimap) {
  background-color: #0b0b0d;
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
