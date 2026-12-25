<script setup lang="ts">
import {
  onUnmounted, reactive, watch,
} from 'vue';

import type { EventMediaLink } from '../../story/eventMedia';
import { markMediaPlayed } from '../../story/progress';
import {
  StoryVideoRuntime, type StoryVideoFinishReason,
} from '../../story/storyVideoRuntime';
import StoryVideoLayer from './StoryVideoLayer.vue';

interface MediaJump {
  key: string;
  title: string;
  label: string;
}

const props = defineProps<{
  media: EventMediaLink;
  next?: MediaJump;
  /** Chapter-start playback continues into the chapter; dedicated PV buttons do not. */
  autoContinue?: boolean;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'home'): void,
  (event: 'navigate', key: string): void,
}>();

/**
 * Event PV/ED routes reuse the same runtime, overlay, Skip control and cleanup
 * as native in-chapter AVG movies. The node is a chapter-boundary media item:
 * it never touches story lines or the native wait=1 gate.
 */
const mediaRuntime = reactive(new StoryVideoRuntime());

function playMedia() {
  mediaRuntime.finish();
  mediaRuntime.startEmbeddedMedia(props.media);
}

function advanceAfterMedia(reason: StoryVideoFinishReason) {
  if (reason !== 'ended' && reason !== 'skip') {
    return;
  }
  // Mark the media as played so it is skipped on re-visit.
  markMediaPlayed(props.media.key);
  if (props.autoContinue !== false && props.next) {
    emit('navigate', props.next.key);
  } else {
    emit('home');
  }
}

watch(() => props.media.key, playMedia, { immediate: true });

onUnmounted(() => {
  mediaRuntime.finish();
});
</script>

<template>
  <div class="event-media-view">
    <story-video-layer :runtime="mediaRuntime" @finish="advanceAfterMedia" />
  </div>
</template>

<style scoped>
.event-media-view {
  position: relative;
  height: 100vh;
  overflow: hidden;
  background: #000;
  font-family: 'Noto Sans SC', sans-serif;
}
</style>
