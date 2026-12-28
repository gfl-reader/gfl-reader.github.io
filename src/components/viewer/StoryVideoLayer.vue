<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import { youtubeEmbedUrl } from '../../story/eventMedia';
import { settings } from '../../story/settings';
import { STORY_VIDEO_DEFINITIONS, findStoryVideoDefinition } from '../../story/pvCues';
import { preloadedVideoUrl } from '../../story/assetCache';
import {
  isStoryVideoSkippable, storyVideoSrc,
  type StoryVideoFinishReason, type StoryVideoRequest, type StoryVideoRuntimeHandle,
} from '../../story/storyVideoRuntime';
import StoryCreditsLayer from './StoryCreditsLayer.vue';
import SlowShockCreditsLayer from './SlowShockCreditsLayer.vue';
import NativeOldEdCreditsLayer from './NativeOldEdCreditsLayer.vue';

const props = defineProps<{
  /** Shared runtime: native StoryTeller cues and event PV/ED routes. */
  runtime: StoryVideoRuntimeHandle;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  /** Native movie reached its first frame: StoryTeller queues prefab audio. */
  (event: 'native-start', request: StoryVideoRequest): void,
  /** Credits finished holding / Skip pressed: StoryTeller fades them out. */
  (event: 'credits-dismiss'): void,
  /** Overlay closed through this layer (ended, error, skip or click). */
  (event: 'finish', reason: StoryVideoFinishReason): void,
}>();

const embedded = computed(() => props.runtime.embedded);
const native = computed(() => props.runtime.active);
const credits = computed(() => props.runtime.credits);
const slowShock = computed(() => props.runtime.slowShock);
const nativeOldEd = computed(() => props.runtime.nativeOldEd);
const endingMarker = computed(() => props.runtime.endingMarker);
const overlayMedia = computed(() => props.runtime.media);
const nativeSrc = computed(() => {
  const video = native.value?.video;
  return video ? preloadedVideoUrl(storyVideoSrc(video)) : undefined;
});
/**
 * Native AVG movies play with closeAudio=false: an embedded audio track
 * (ink transitions, Credits2 endings, activity epilogues) must be unmuted.
 * Movies without an embedded track rely on their separate prefab
 * AudioTriggers (AllSeeingEye/DoomsdayClock/NoiseVideo) and stay silent.
 */
const nativeMuted = computed(() => {
  if (!native.value) return true;
  return !findStoryVideoDefinition(native.value.video)?.embeddedAudio;
});
const skipVisible = computed(() => {
  if (embedded.value || credits.value || endingMarker.value
    || slowShock.value || nativeOldEd.value) {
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

/**
 * Hosted YouTube playback lives in a cross-origin iframe. A Vite hot update
 * during development remounts the reader component tree, which destroys and
 * recreates the iframe and makes YouTube start the video over. The dev-only
 * guard injected by vite.config.ts queues HMR messages while this flag is set;
 * release it only after playback/overlay closes so the queued updates apply
 * afterwards instead of interrupting the movie.
 */
interface VideoHmrWindow extends Window {
  gflVideoPlaying?: boolean;
  gflFlushHmr?: () => void;
}

function deferHotUpdates(active: boolean) {
  if (typeof window === 'undefined') {
    return;
  }
  const target = window as VideoHmrWindow;
  if (typeof target.gflFlushHmr !== 'function') {
    return;
  }
  target.gflVideoPlaying = active;
  if (active) {
    return;
  }
  // Defer to a macrotask: automatic PV/ED progression starts the following
  // media in the same tick and should keep updates queued until it finishes.
  window.setTimeout(() => {
    if (target.gflVideoPlaying !== true) {
      target.gflFlushHmr?.();
    }
  }, 0);
}

const iframeEl = ref<HTMLIFrameElement | null>(null);
const videoEl = ref<HTMLVideoElement | null>(null);
const skipButtonEl = ref<HTMLButtonElement>();
const skipOutline = ref('');
const skipBoxWidth = ref(0);
const skipBoxHeight = ref(0);
const skipViewBox = computed(() => `0 0 ${skipBoxWidth.value || 1} ${skipBoxHeight.value || 1}`);
let skipOutlineObserver: ResizeObserver | undefined;
let embeddedFinished = false;
let captionsDisabled = false;
/** Wait for real playback progress before one-shot caption unload. */
const CAPTION_UNLOAD_AT_SECONDS = 1;

function postPlayerCommand(func: string, args: unknown[] = []) {
  const win = iframeEl.value?.contentWindow;
  if (!win) {
    return;
  }
  win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
}

function syncVolume() {
  const volume = Math.round(Math.min(1, Math.max(0, settings.volume)) * 100);
  postPlayerCommand('setVolume', [volume]);
  postPlayerCommand(settings.volume > 0 ? 'unMute' : 'mute');
}

/**
 * YouTube keeps a caption track loaded by default even with cc_load_policy=0,
 * so subtitles must be actively disabled in the player. Commands sent before
 * the caption module initialises are dropped, and repeated commands can make
 * the player restart playback. Send it exactly once, after real playback
 * progress shows the module is live.
 */
function disableCaptions() {
  if (captionsDisabled) {
    return;
  }
  captionsDisabled = true;
  postPlayerCommand('unloadModule', ['captions']);
}

function resetEmbeddedPlayerState() {
  embeddedFinished = false;
  captionsDisabled = false;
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
  if (!props.runtime.media && !props.runtime.slowShock) {
    return;
  }
  props.runtime.finish();
  emit('finish', reason);
}

function onOverlayClick() {
  // Videos, ending films and ending markers are never skipped by clicking
  // their stage; only the Skip button (or natural completion) closes them.
  // A finished credits roll can still be dismissed on click.
  if (credits.value && props.runtime.creditsAtEnd) {
    // After the roll holds on the thank-you section, clicking the screen
    // returns to the story through StoryTeller's fade transition.
    emit('credits-dismiss');
  }
}

function onSkipClick() {
  if (credits.value) {
    // Credits dismiss through StoryTeller so they fade out before returning.
    emit('credits-dismiss');
    return;
  }
  finish('skip');
}

function listenToPlayer() {
  iframeEl.value?.contentWindow?.postMessage(JSON.stringify({
    event: 'listening',
    id: 'event-media-player',
    channel: 'widget',
  }), '*');
}

function onPlayerLoaded() {
  resetEmbeddedPlayerState();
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
    info?: number | { playerState?: number; currentTime?: number };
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
  const info = typeof payload.info === 'object' && payload.info !== null
    ? payload.info
    : undefined;
  if (
    !captionsDisabled
    && payload.event === 'infoDelivery'
    && typeof info?.currentTime === 'number'
    && info.currentTime >= CAPTION_UNLOAD_AT_SECONDS
  ) {
    disableCaptions();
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
  resetEmbeddedPlayerState();
});

watch([embedUrl, () => embedded.value?.key], ([url, key]) => {
  deferHotUpdates(!!url && !!key);
}, { immediate: true });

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
  video.muted = !findStoryVideoDefinition(requested)?.embeddedAudio;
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
  deferHotUpdates(false);
  // Route changes unmounting the host must never leave a movie gate behind.
  props.runtime.finish();
});
</script>

<template>
  <transition name="pv-overlay">
  <div v-if="overlayMedia" class="pv-overlay"
    :class="{ 'event-media-overlay': embedded, 'credits-overlay': credits,
      'ending-marker-overlay': endingMarker }"
    @click.stop="onOverlayClick" @mousedown.stop>
    <story-credits-layer v-if="credits" :key="credits.key" :credits="credits.credits"
      :duration-seconds="credits.durationSeconds"
      @hold="runtime.markCreditsAtEnd()" />
    <template v-else-if="embedded">
      <div v-if="embedUrl" class="pv-video event-media-embed">
        <div class="event-media-stage">
          <iframe :key="embedded.key" id="event-media-player" ref="iframeEl" :src="embedUrl"
            :title="embedded.title"
            loading="eager"
            :allow="iframeAllow"
            referrerpolicy="strict-origin-when-cross-origin"
            tabindex="-1" aria-hidden="true"
            @load="onPlayerLoaded"></iframe>
        </div>
      </div>
      <a v-else class="event-media-fallback" :href="embedded.url" target="_blank"
        rel="noopener noreferrer">
        Open media on YouTube (opens in a new tab)
      </a>
    </template>
    <div v-else-if="endingMarker" class="ending-marker-card" role="status" aria-live="polite">
      <span class="ending-marker-kicker">LOCAL ED MARKER</span>
      <h2 class="ending-marker-title">{{ endingMarker.title }}</h2>
      <p class="ending-marker-status">{{ endingMarker.reason }}</p>
      <p class="ending-marker-detail">
        The original in-game ending film is held at this point in the story.
        This local mirror has a marker for it, not a substitute video.
      </p>
      <span class="ending-marker-action">Press Skip to continue</span>
    </div>
    <slow-shock-credits-layer v-else-if="slowShock" :key="slowShock.key"
      :song-started-at="slowShock.songStartedAt"
      :credits-started-at="slowShock.creditsStartedAt"
      @complete="finish('ended')" />
    <native-old-ed-credits-layer v-else-if="nativeOldEd" :key="nativeOldEd.key"
      :ending-id="nativeOldEd.endingId"
      :song-started-at="nativeOldEd.songStartedAt"
      :credits-started-at="nativeOldEd.creditsStartedAt"
      @complete="finish('ended')" />
  <video v-else-if="native" :key="native.video" ref="videoEl" class="pv-video"
    :src="nativeSrc" autoplay
    :muted="nativeMuted" playsinline
      @loadeddata="startNativeVideo" @canplay="startNativeVideo"
      @ended="finish('ended')" @error="finish('error')" />
  </div>
  </transition>

  <div v-if="skipVisible" class="timeline-widget video-skip-mode">
    <button ref="skipButtonEl" type="button" class="timeline-toggle video-skip"
      :aria-label="credits ? 'Skip credits'
        : slowShock ? 'Skip ending credits'
        : nativeOldEd ? 'Skip ending credits'
        : endingMarker ? 'Continue past ED marker'
          : embedded ? 'Skip media' : 'Skip video'"
      @click="onSkipClick">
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
.pv-overlay-leave-active {
  transition: opacity 280ms ease;
}
.pv-overlay-leave-to {
  opacity: 0;
}
.story-background.motion-disabled .pv-overlay-leave-active {
  transition: none;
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
.event-media-stage {
  position: relative;
  width: min(100vw, calc(100vh * 1.77778));
  height: min(100vh, calc(100vw * 0.5625));
  overflow: hidden;
  background: #000;
}
/*
 * YouTube lays out its player chrome (title, channel, pause/rewind controls,
 * Copy link, Watch on YouTube, end screen) in CSS pixels, while the video
 * itself fills the iframe in percentages. Mounting the cross-origin iframe
 * 128x larger and scaling it back down by 1/128 keeps the video at stage size
 * but collapses every piece of YouTube chrome to sub-pixel size. The stage
 * clips the oversized mount; pointer-events:none also blocks player input.
 */
.event-media-stage iframe {
  --event-player-scale: 128;
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  width: calc(var(--event-player-scale) * 100%);
  height: calc(var(--event-player-scale) * 100%);
  border: 0;
  background: #000;
  pointer-events: none;
  transform: scale(calc(1 / var(--event-player-scale)));
  transform-origin: 0 0;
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
.ending-marker-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: min(680px, 86vw);
  padding: clamp(24px, 4vw, 48px);
  border: 1px dashed rgba(255, 214, 153, 0.55);
  background: rgba(17, 20, 28, 0.92);
  color: #fff;
  text-align: center;
  box-shadow: 0 0 48px rgba(0, 0, 0, 0.7);
}
.ending-marker-kicker {
  color: #f6c177;
  font: 600 0.76rem/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  letter-spacing: 0.2em;
}
.ending-marker-title {
  margin: 16px 0 8px;
  color: #fff;
  font-size: clamp(1.45rem, 3vw, 2.15rem);
  line-height: 1.2;
}
.ending-marker-status {
  margin: 0;
  color: #f6c177;
  font-size: clamp(1rem, 1.8vw, 1.18rem);
  font-weight: 600;
}
.ending-marker-detail {
  max-width: 54ch;
  margin: 14px 0 22px;
  color: rgba(236, 240, 248, 0.8);
  font-size: 0.94rem;
  line-height: 1.6;
}
.ending-marker-action {
  color: rgba(236, 240, 248, 0.62);
  font-size: 0.8rem;
  letter-spacing: 0.08em;
}
</style>
