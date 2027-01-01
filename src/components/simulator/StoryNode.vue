<script setup lang="ts">
import { NIcon } from 'naive-ui';
import { Handle, Position } from '@vue-flow/core';
import { computed } from 'vue';
import {
  ArticleFilled, MapFilled, MusicNoteFilled, PlayCircleFilled,
} from '@vicons/material';

// eslint-disable-next-line import/no-unresolved
import circSvg from '../../assets/map-circ.svg?raw';
// eslint-disable-next-line import/no-unresolved
import starSvg from '../../assets/map-star.svg?raw';
// eslint-disable-next-line import/no-unresolved
import squareSvg from '../../assets/map-square.svg?raw';

const props = defineProps<{
  data: {
    type?: 'circ' | 'star' | 'square',
    label: string,
    group?: number;
    status?: 'unread' | 'reading' | 'read';
    current?: boolean;
    media?: 'pv' | 'song' | 'credits' | 'gameplay';
  },
}>();
const svg = computed(() => {
  switch (props.data.type) {
    case 'circ':
      return circSvg;
    case 'star':
      return starSvg;
    default:
      return squareSvg;
  }
});
</script>
<template>
  <div class="story-node"
    :class="[`status-${data.status ?? 'unread'}`, data.media ? `media-${data.media}` : '',
      data.current ? 'current' : '']">
    <handle type="target" :position="Position.Left" />
    <n-icon size="20">
      <play-circle-filled v-if="data.media === 'pv'" />
      <music-note-filled v-else-if="data.media === 'song'" />
      <article-filled v-else-if="data.media === 'credits'" />
      <map-filled v-else-if="data.media === 'gameplay'" />
      <span v-else v-html="svg"></span>
    </n-icon>
    <span class="label">{{ data.label }}</span>
    <span v-if="data.status === 'read'" class="status-mark">✓</span>
    <span v-else-if="data.status === 'reading'" class="status-mark">•</span>
    <handle type="source" :position="Position.Right" />
  </div>
</template>
<style>
.story-node {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  min-width: 110px;
  padding: 4px 8px;
  background: #101014;
  border: 1px solid #ffffff26;
  border-radius: 2px;
  color: #e8e8ea;
  font-size: 12px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.story-node:hover {
  border-color: #fdb300;
  box-shadow: 0 0 8px #fdb30033;
}
.story-node.status-read {
  border-color: #63e2b766;
}
.story-node.status-reading {
  border-color: #fdb30099;
}
.story-node.current {
  border-color: #fdb300;
  background: #211a0a;
  color: #fff;
}
.story-node.media-pv {
  border-color: #64b5f6aa;
}
.story-node.media-pv > .label {
  color: #90caf9;
  font-weight: 600;
}
.story-node.media-song {
  border-color: #ff8a65aa;
}
.story-node.media-song > .label {
  color: #ffab91;
  font-weight: 600;
}
.story-node.media-credits {
  border-color: #ff8a65aa;
}
.story-node.media-credits > .label {
  color: #ffab91;
  font-weight: 600;
}
.story-node.media-gameplay {
  border-color: #4dd0e1aa;
}
.story-node.media-gameplay > .label {
  color: #80deea;
  font-weight: 600;
}
.story-node > .label {
  margin-left: 2px;
  white-space: nowrap;
}
.story-node > .status-mark {
  margin-left: auto;
  color: #63e2b7;
  font-size: 0.9em;
}
.story-node.status-reading > .status-mark {
  color: #fdb300;
}
.story-node .vue-flow__handle {
  width: 6px;
  height: 6px;
  background: #fdb300;
  border: none;
}
</style>
