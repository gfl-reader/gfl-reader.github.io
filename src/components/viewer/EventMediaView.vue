<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import { youtubeEmbedUrl, type EventMediaLink } from '../../story/eventMedia';

interface MediaJump {
  key: string;
  title: string;
  label: string;
}

const props = defineProps<{
  media: EventMediaLink;
  next?: MediaJump;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'home'): void,
  (event: 'navigate', key: string): void,
}>();

const embedUrl = computed(() => {
  const base = youtubeEmbedUrl(props.media.url);
  if (!base) {
    return undefined;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return origin ? `${base}&origin=${encodeURIComponent(origin)}` : base;
});
const iframeAllow = [
  'accelerometer', 'autoplay', 'clipboard-write', 'encrypted-media',
  'gyroscope', 'picture-in-picture', 'web-share',
].join('; ');

const iframeEl = ref<HTMLIFrameElement | null>(null);
const skipButtonEl = ref<HTMLButtonElement>();
const skipOutline = ref('');
const skipBoxWidth = ref(0);
const skipBoxHeight = ref(0);
const skipViewBox = computed(() => `0 0 ${skipBoxWidth.value || 1} ${skipBoxHeight.value || 1}`);
let skipOutlineObserver: ResizeObserver | undefined;
let mediaFinished = false;

function measureSkipOutline() {
  const element = skipButtonEl.value;
  if (!element) {
    return;
  }
  const width = element.clientWidth;
  const height = element.clientHeight;
  const vmin = Math.min(window.innerWidth, window.innerHeight) / 100;
  const chamferVmin = parseFloat(
    getComputedStyle(element).getPropertyValue('--timeline-chamfer'),
  ) || 0.984;
  const chamfer = chamferVmin * vmin;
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

function skipMedia() {
  if (props.next) {
    emit('navigate', props.next.key);
  } else {
    emit('home');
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
  mediaFinished = false;
  listenToPlayer();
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
  if (state === 0 && !mediaFinished) {
    mediaFinished = true;
    skipMedia();
  }
}

watch(() => props.media.key, () => {
  mediaFinished = false;
});

onMounted(() => {
  nextTick(measureSkipOutline);
  if (typeof ResizeObserver !== 'undefined' && skipButtonEl.value) {
    skipOutlineObserver = new ResizeObserver(measureSkipOutline);
    skipOutlineObserver.observe(skipButtonEl.value);
  }
  window.addEventListener('message', handlePlayerMessage);
});

onUnmounted(() => {
  skipOutlineObserver?.disconnect();
  window.removeEventListener('message', handlePlayerMessage);
});
</script>

<template>
  <div class="event-media-view">
    <div class="pv-overlay event-media-overlay" @click.stop>
      <div v-if="embedUrl" class="pv-video event-media-embed">
        <iframe id="event-media-player" ref="iframeEl" :src="embedUrl"
          :title="media.title"
          loading="eager"
          :allow="iframeAllow"
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen @load="onPlayerLoaded"></iframe>
      </div>
      <a v-else class="event-media-fallback" :href="media.url" target="_blank"
        rel="noopener noreferrer">
        Open media on YouTube (opens in a new tab)
      </a>
    </div>

    <div class="timeline-widget video-skip-mode">
      <button ref="skipButtonEl" class="timeline-toggle video-skip"
        type="button" aria-label="Skip media" @click="skipMedia">
        <svg class="timeline-frame" aria-hidden="true" :viewBox="skipViewBox"
          preserveAspectRatio="none">
          <path :d="skipOutline" stroke-width="1"
            vector-effect="non-scaling-stroke" />
        </svg>
        <span class="timeline-skip-label">Skip</span>
        <span class="timeline-skip-chevron" aria-hidden="true">»</span>
      </button>
    </div>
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
.event-media-overlay {
  z-index: 20;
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
