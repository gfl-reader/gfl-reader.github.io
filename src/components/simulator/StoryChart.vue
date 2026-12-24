<script setup lang="ts">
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

import { CHAPTER_GROUPS } from './edges';
import StoryNode from './StoryNode.vue';
import {
  gridEdgePath, layoutStoryChart, storyNodeWidth, type GridNode,
} from './chartLayout';
import { getStoryProgress } from '../../story/progress';
import { navigation } from '../../story/navigation';
import { chapters as chapterPresets } from '../../story/chapterData';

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

function layout(chapter: string) {
  const chapterEntry = chapterForGraph(chapter);
  const stories = chapterEntry?.stories;
  if (!chapterEntry || !stories || stories.length === 0) {
    return { nodes: [], edges: [], bounds: null };
  }
  const inputs = stories.map((story) => {
    const id = typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
    // Leave enough horizontal room for the rendered label, icon and status
    // mark so neighbouring stage boxes never touch.
    return {
      id, label: story.name, width: storyNodeWidth(story.name),
    };
  });
  // The chart must use the same chapter edges as the branch chooser and reader
  // navigation instead of indexing the raw edge map directly.
  const chapterEdges = navigation.edgesForChapter(chapterEntry);
  const activeEdgeIds = new Set<string>();
  const activeRoute = props.focusKey ? navigation.routeForEntry(props.focusKey) : undefined;
  if (activeRoute && activeRoute.steps.length > 1) {
    for (let index = 0; index + 1 < activeRoute.steps.length; index += 1) {
      const source = activeRoute.steps[index].nodeKey;
      const target = activeRoute.steps[index + 1].nodeKey;
      const id = `${source}_${target}`;
      if (chapterEdges.some((edge) => edge.source === source && edge.target === target)) {
        activeEdgeIds.add(id);
      }
    }
  }
  const result = layoutStoryChart(inputs, chapterEdges);
  const gridById = new Map(result.nodes.map((node) => [node.id, node]));
  const groupedNodes = result.nodes.map((node): Node<NodeData> => {
    const successors = new Set(chapterEdges
      .filter((edge) => edge.source === node.id)
      .map((edge) => edge.target));
    return {
      id: node.id,
      type: 'story',
      targetPosition: Position.Left,
      sourcePosition: Position.Right,
      // Grid coordinates are already top-left box positions for Vue Flow.
      position: { x: node.x, y: node.y },
      data: {
        label: node.label,
        type: successors.size >= 2 ? 'star' : 'square',
        status: readStatus(node.id),
      },
    };
  });
  const mappedEdges = chapterEdges.map((edge) => {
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
        path: gridEdgePath(source as GridNode, target as GridNode, result.nodes),
        active,
      },
    };
  });
  // Active route edges paint last so their gold glow stays on top of muted lines.
  mappedEdges.sort((left, right) => (
    Number(Boolean(left.data?.active)) - Number(Boolean(right.data?.active))
  ));
  return {
    nodes: groupedNodes,
    edges: mappedEdges,
    bounds: result.bounds,
  };
}

function updateChart(chapter: string) {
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
@media (max-width: 900px), (pointer: coarse) {
  .story-chart {
    /* Leave room for the modal header and compact padding in landscape. */
    height: clamp(220px, 60dvh, 520px);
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
