<script setup lang="ts">
import {
  nextTick, onUnmounted, reactive, ref, watch,
} from 'vue';

import type { EventMediaLink } from '../../story/eventMedia';
import { markMediaPlayed } from '../../story/progress';
import {
  StoryVideoRuntime, type StoryVideoFinishReason,
} from '../../story/storyVideoRuntime';
import ChapterEndCard from './ChapterEndCard.vue';
import type { ChapterEndCardProps } from './chapterEnd';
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
  /** Standalone home-screen viewing must not mark the media played in saved progress. */
  trackProgress?: boolean;
  /**
   * End-of-chapter card to show after an ED reached from the finished
   * chapter. When present it replaces automatic chapter navigation.
   */
  endMenu?: ChapterEndCardProps;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'home'): void,
  (event: 'navigate', key: string): void,
  (event: 'open-map'): void,
}>();

/**
 * Event PV/ED routes reuse the same runtime, overlay, Skip control and cleanup
 * as native in-chapter AVG movies. The node is a chapter-boundary media item:
 * it never touches story lines or the native wait=1 gate.
 */
const mediaRuntime = reactive(new StoryVideoRuntime());
const showEndMenu = ref(false);

function playMedia() {
  mediaRuntime.finish();
  mediaRuntime.startEmbeddedMedia(props.media);
}

function replayMedia() {
  showEndMenu.value = false;
  mediaRuntime.finish();
  nextTick(() => {
    playMedia();
  });
}

function advanceAfterMedia(reason: StoryVideoFinishReason) {
  if (reason !== 'ended' && reason !== 'skip') {
    return;
  }
  // Mark the media as played so it is skipped on re-visit, except for
  // standalone home-screen viewing which never touches reading progress.
  if (props.trackProgress !== false) {
    markMediaPlayed(props.media.key);
  }
  if (props.endMenu) {
    showEndMenu.value = true;
    return;
  }
  if (props.autoContinue !== false && props.next) {
    emit('navigate', props.next.key);
  } else {
    emit('home');
  }
}

function navigateFromEndMenu(key: string) {
  if (key === props.media.key) {
    replayMedia();
    return;
  }
  showEndMenu.value = false;
  emit('navigate', key);
}

function homeFromEndMenu() {
  showEndMenu.value = false;
  emit('home');
}

watch(() => props.media.key, () => {
  showEndMenu.value = false;
  playMedia();
}, { immediate: true });

onUnmounted(() => {
  mediaRuntime.finish();
});
</script>

<template>
  <div class="event-media-view">
    <story-video-layer :runtime="mediaRuntime" @finish="advanceAfterMedia" />
    <chapter-end-card v-if="showEndMenu && endMenu"
      v-bind="endMenu"
      @navigate="navigateFromEndMenu"
      @home="homeFromEndMenu"
      @open-map="emit('open-map')"
      @stay="showEndMenu = false" />
  </div>
</template>

<style scoped>
.event-media-view {
  position: relative;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: #000;
  font-family: var(--font-body);
}
</style>
