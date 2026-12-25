<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import { youtubeEmbedUrl } from '../../story/eventMedia';
import { settings } from '../../story/settings';
import { STORY_VIDEO_DEFINITIONS } from '../../story/pvCues';
import {
  isStoryVideoSkippable, storyVideoSrc,
  type StoryVideoFinishReason, type StoryVideoRequest, type StoryVideoRuntimeHandle,
} from '../../story/storyVideoRuntime';

const props = defineProps<{
  /** Shared runtime: native StoryTeller cues and event PV/ED routes. */
  runtime: StoryVideoRuntimeHandle;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  /** Native movie reached its first frame: StoryTeller queues prefab audio. */
  (event: 'native-start', request: StoryVideoRequest): void,
  /** Overlay closed through this layer (ended, error, skip or click). */
  (event: 'finish', reason: StoryVideoFinishReason): void,
}>();

const embedded = computed(() => props.runtime.embedded);
const native = computed(() => props.runtime.active);
const overlayMedia = computed(() => props.runtime.media);
const skipVisible = computed(() => {
  if (embedded.value) {
    return true;
  }
  return isStoryVideoSkippable(native.value?.video, STORY_VIDEO_DEFINITIONS);
});

const embedUrl = computed(() => {
  const url = embedded.value?.url;
  if (!url) {
    return undefined;
  }
  const base = youtubeEmbedUrl(url);
  if (!base) {
    return undefined;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return origin ? `${base}&origin=${encodeURIComponent(origin)}` : base;
});
const iframeAllow = [
  'autoplay', 'encrypted-media',
].join('; ');

const iframeEl = ref<HTMLIFrameElement | null>(null);
const videoEl = ref<HTMLVideoElement | null>(null);
const skipButtonEl = ref<HTMLButtonElement>();
const skipOutline = ref('');
const skipBoxWidth = ref(0);
const skipBoxHeight = ref(0);
const skipViewBox = computed(() => `0 0 ${skipBoxWidth.value || 1} ${skipBoxHeight.value || 1}`);
let skipOutlineObserver: ResizeObserver | undefined;
let embeddedFinished = false;

function syncVolume() {
  const win = iframeEl.value?.contentWindow;
  if (!win) {
    return;
  }
  const volume = Math.round(Math.min(1, Math.max(0, settings.volume)) * 100);
  win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [volume] }), '*');
  win.postMessage(JSON.stringify({ event: 'command', func: settings.volume > 0 ? 'unMute' : 'mute' }), '*');
}

function measureSkipOutline() {
  const element = skipButtonEl.value;
  if (!element) {
    return;
  }
  const width = element.clientWidth;
  const height = element.clientHeight;
  const chamfer = parseFloat(
    getComputedStyle(element).getPropertyValue('--timeline-chamfer'),
  ) || 7;
  if (width <= 0 || height <= 0) {
    return;
  }
  skipBoxWidth.value = width;
  skipBoxHeight.value = height;
  const inset = 0.5;
  skipOutline.value = `M ${inset} ${inset} H ${(width - chamfer + inset).toFixed(2)} `
    + `L ${(width - inset).toFixed(2)} ${(chamfer - inset).toFixed(2)} `
    + `V ${(height - inset).toFixed(2)} H ${inset} Z`;
}

function observeSkipButton() {
  skipOutlineObserver?.disconnect();
  skipOutlineObserver = undefined;
  const element = skipButtonEl.value;
  if (!element || !skipVisible.value) {
    return;
  }
  nextTick(measureSkipOutline);
  if (typeof ResizeObserver !== 'undefined') {
    skipOutlineObserver = new ResizeObserver(measureSkipOutline);
    skipOutlineObserver.observe(element);
  }
}

watch(skipVisible, observeSkipButton, { flush: 'post' });

function finish(reason: StoryVideoFinishReason) {
  if (!props.runtime.media) {
    return;
  }
  props.runtime.finish();
  emit('finish', reason);
}

function onOverlayClick() {
  // Native movies keep the established click-to-dismiss behaviour. A hosted
  // iframe owns its own clicks; only its Skip control (or natural end) closes it.
  if (native.value) {
    finish('dismissed');
  }
}

function listenToPlayer() {
  iframeEl.value?.contentWindow?.postMessage(JSON.stringify({
    event: 'listening',
    id: 'event-media-player',
    channel: 'widget',
  }), '*');
}

function onPlayerLoaded() {
  embeddedFinished = false;
  listenToPlayer();
  window.setTimeout(syncVolume, 300);
}

function handlePlayerMessage(event: MessageEvent) {
  if (!iframeEl.value || event.source !== iframeEl.value.contentWindow) {
    return;
  }
  if (!event.origin.includes('youtube')) {
    return;
  }
  let payload: {
    event?: string;
    info?: number | { playerState?: number };
  };
  try {
    payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
  } catch {
    return;
  }
  if (!payload) {
    return;
  }
  if (payload.event === 'onReady') {
    syncVolume();
  }
  let state: number | undefined;
  if (payload.event === 'onStateChange' && typeof payload.info === 'number') {
    state = payload.info;
  } else if (
    payload.event === 'infoDelivery'
    && payload.info !== null
    && typeof payload.info === 'object'
  ) {
    state = payload.info.playerState;
  }
  if (state === 0 && !embeddedFinished && embedded.value) {
    embeddedFinished = true;
    finish('ended');
  }
}

watch(() => embedded.value?.key, () => {
  embeddedFinished = false;
});

watch(() => settings.volume, () => {
  syncVolume();
});

async function startNativeVideo() {
  const request = props.runtime.active;
  const video = videoEl.value;
  if (!request || !video) {
    return;
  }
  const requested = request.video;
  emit('native-start', request);
  video.muted = request.kind !== 'transition';
  try {
    await video.play();
  } catch {
    // Unmuted ink playback can be blocked without a fresh user activation.
    // Never leave the opaque video stage stuck covering the reader.
    try {
      video.muted = true;
      await video.play();
    } catch {
      if (props.runtime.active?.video === requested) {
        finish('error');
      }
    }
  }
}

onMounted(() => {
  window.addEventListener('message', handlePlayerMessage);
  observeSkipButton();
});

onUnmounted(() => {
  skipOutlineObserver?.disconnect();
  skipOutlineObserver = undefined;
  window.removeEventListener('message', handlePlayerMessage);
  // Route changes unmounting the host must never leave a movie gate behind.
  props.runtime.finish();
});
</script>

<template>
  <div v-if="overlayMedia" class="pv-overlay" :class="{ 'event-media-overlay': embedded }"
    @click.stop="onOverlayClick" @mousedown.stop>
    <template v-if="embedded">
      <div v-if="embedUrl" class="pv-video event-media-embed">
        <iframe :key="embedded.key" id="event-media-player" ref="iframeEl" :src="embedUrl"
          :title="embedded.title"
          loading="eager"
          :allow="iframeAllow"
          referrerpolicy="strict-origin-when-cross-origin"
          tabindex="-1" aria-hidden="true"
          @load="onPlayerLoaded"></iframe>
      </div>
      <a v-else class="event-media-fallback" :href="embedded.url" target="_blank"
        rel="noopener noreferrer">
        Open media on YouTube (opens in a new tab)
      </a>
    </template>
    <video v-else-if="native" :key="native.video" ref="videoEl" class="pv-video"
      :src="storyVideoSrc(native.video)" autoplay
      :muted="native.kind !== 'transition'" playsinline
      @loadeddata="startNativeVideo" @canplay="startNativeVideo"
      @ended="finish('ended')" @error="finish('error')" />
  </div>

  <div v-if="skipVisible" class="timeline-widget video-skip-mode">
    <button ref="skipButtonEl" type="button" class="timeline-toggle video-skip"
      :aria-label="embedded ? 'Skip media' : 'Skip video'" @click="finish('skip')">
      <svg class="timeline-frame" aria-hidden="true" :viewBox="skipViewBox"
        preserveAspectRatio="none">
        <path :d="skipOutline" stroke-width="1"
          vector-effect="non-scaling-stroke" />
      </svg>
      <span class="timeline-skip-label">Skip</span>
      <span class="timeline-skip-chevron" aria-hidden="true">»</span>
    </button>
  </div>
</template>

<style>
.pv-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
}
.pv-video {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
}
.event-media-embed {
  display: flex;
  align-items: center;
  justify-content: center;
}
.event-media-embed iframe {
  display: block;
  width: min(100vw, calc(100vh * 1.77778));
  height: min(100vh, calc(100vw * 0.5625));
  border: 0;
  background: #000;
  pointer-events: none;
}
.event-media-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #fdb300;
  text-decoration: underline;
}
</style>
