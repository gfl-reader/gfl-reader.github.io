<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import { youtubeEmbedUrl, youtubeVideoId } from '../../story/eventMedia';
import { offlineMode } from '../../story/onlineStatus';
import { effectivePvVolume, settings } from '../../story/settings';
import { STORY_VIDEO_DEFINITIONS, findStoryVideoDefinition } from '../../story/pvCues';
import { preloadedVideoUrl } from '../../story/assetCache';
import { requestScreenWake, type ScreenWakeLock } from '../../story/screenWake';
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
  /** Background key used to force a fresh WebKit backdrop snapshot on swaps. */
  backgroundUrl?: string;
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
const offlineYoutube = computed(() => Boolean(
  embedded.value && youtubeVideoId(embedded.value.url) && offlineMode.value,
));
const skipVisible = computed(() => {
  if (offlineYoutube.value) {
    return false;
  }
  if (embedded.value || credits.value || endingMarker.value
    || slowShock.value || nativeOldEd.value) {
    return true;
  }
  if (native.value?.skippable !== undefined) {
    return native.value.skippable;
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

// WebKit and Gecko have far smaller composited layer/texture limits than
// Chromium; an oversized 128x YouTube iframe can blank or crash their tabs.
const eventPlayerScale = typeof navigator !== 'undefined'
  && /WebKit|Firefox/i.test(navigator.userAgent)
  && !/Chrome|Chromium|Edg\/|OPR\//i.test(navigator.userAgent) ? 8 : 128;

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
/** True after unmuted native autoplay was refused and muted fallback succeeded. */
let autoplayMutedFallback = false;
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
  const effective = effectivePvVolume();
  const volume = Math.round(effective * 100);
  postPlayerCommand('setVolume', [volume]);
  postPlayerCommand(effective > 0 ? 'unMute' : 'mute');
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
  ) || 10.5;
  const controlScale = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--reader-control-scale'),
  ) || 1;
  const chamferPx = chamfer * controlScale;
  if (width <= 0 || height <= 0) {
    return;
  }
  skipBoxWidth.value = width;
  skipBoxHeight.value = height;
  const inset = 0.5;
  skipOutline.value = `M ${inset} ${inset} H ${(width - chamferPx + inset).toFixed(2)} `
    + `L ${(width - inset).toFixed(2)} ${(chamferPx - inset).toFixed(2)} `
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

/** Bounded retries keep transient media/AbortError hiccups from closing credits. */
const NATIVE_PLAY_RETRIES = 2;
const NATIVE_LOAD_RETRIES = 2;
const NATIVE_RETRY_DELAY_MS = 250;
const NATIVE_READY_TIMEOUT_MS = 4000;

let nativeGeneration = 0;
let nativePlayInFlight: Promise<void> | null = null;
let nativePlayClaimed = false;
let nativeLoadRetries = 0;
let nativePlayRetryTimer: ReturnType<typeof setTimeout> | undefined;
let nativeReadyTimer: ReturnType<typeof setTimeout> | undefined;
let nativeLoadRetryTimer: ReturnType<typeof setTimeout> | undefined;
type NativeReadyResult = 'ready' | 'error' | 'stale';
type NativePlayOutcome = 'played' | 'waiting-for-media' | 'exhausted';

function clearNativeTimers() {
  if (nativePlayRetryTimer !== undefined) {
    clearTimeout(nativePlayRetryTimer);
    nativePlayRetryTimer = undefined;
  }
  if (nativeReadyTimer !== undefined) {
    clearTimeout(nativeReadyTimer);
    nativeReadyTimer = undefined;
  }
  if (nativeLoadRetryTimer !== undefined) {
    clearTimeout(nativeLoadRetryTimer);
    nativeLoadRetryTimer = undefined;
  }
}

function resetNativePlaybackState() {
  nativeGeneration += 1;
  clearNativeTimers();
  nativePlayInFlight = null;
  nativePlayClaimed = false;
  nativeLoadRetries = 0;
  autoplayMutedFallback = false;
}

// A new active request supersedes any in-flight play/reload retry sequence.
watch(() => props.runtime.active, resetNativePlaybackState);

let screenWake: ScreenWakeLock | null = null;

function releaseScreenWake() {
  screenWake?.release();
  screenWake = null;
}

/** Hide the pointer during video playback after a short idle period. */
const VIDEO_CURSOR_IDLE_MS = 2500;
const VIDEO_CURSOR_HIDDEN_CLASS = 'video-cursor-hidden';
let cursorIdleTimer: ReturnType<typeof setTimeout> | undefined;
let cursorHiddenOnVideo = false;

function setVideoCursorHidden(hidden: boolean) {
  if (typeof document === 'undefined' || hidden === cursorHiddenOnVideo) {
    return;
  }
  cursorHiddenOnVideo = hidden;
  document.documentElement.classList.toggle(VIDEO_CURSOR_HIDDEN_CLASS, hidden);
}

function clearVideoCursorIdleTimer() {
  if (cursorIdleTimer !== undefined) {
    clearTimeout(cursorIdleTimer);
    cursorIdleTimer = undefined;
  }
}

function onVideoCursorActivity() {
  if (!overlayMedia.value) {
    return;
  }
  clearVideoCursorIdleTimer();
  setVideoCursorHidden(false);
  cursorIdleTimer = setTimeout(() => {
    cursorIdleTimer = undefined;
    setVideoCursorHidden(true);
  }, VIDEO_CURSOR_IDLE_MS);
}

function onVideoWindowBlur() {
  clearVideoCursorIdleTimer();
  setVideoCursorHidden(false);
}

function startVideoCursorIdle() {
  if (typeof window === 'undefined') {
    return;
  }
  window.addEventListener('pointermove', onVideoCursorActivity, { passive: true });
  window.addEventListener('pointerdown', onVideoCursorActivity, { passive: true });
  window.addEventListener('keydown', onVideoCursorActivity);
  window.addEventListener('blur', onVideoWindowBlur);
  onVideoCursorActivity();
}

function stopVideoCursorIdle() {
  clearVideoCursorIdleTimer();
  setVideoCursorHidden(false);
  if (typeof window === 'undefined') {
    return;
  }
  window.removeEventListener('pointermove', onVideoCursorActivity);
  window.removeEventListener('pointerdown', onVideoCursorActivity);
  window.removeEventListener('keydown', onVideoCursorActivity);
  window.removeEventListener('blur', onVideoWindowBlur);
}

// Keep the screen awake while any overlay media is shown (native videos,
// embedded PV/ED, credits, ending markers, slowShock and nativeOldEd).
watch(overlayMedia, (active) => {
  releaseScreenWake();
  if (active) {
    screenWake = requestScreenWake();
    startVideoCursorIdle();
  } else {
    stopVideoCursorIdle();
  }
}, { immediate: true });

function finish(reason: StoryVideoFinishReason) {
  if (!props.runtime.media && !props.runtime.slowShock) {
    return;
  }
  resetNativePlaybackState();
  props.runtime.finish();
  emit('finish', reason);
}

function isCurrentNativeAttempt(
  generation: number,
  requested: string,
  video: HTMLVideoElement,
): boolean {
  return nativeGeneration === generation
    && props.runtime.active?.video === requested
    && videoEl.value === video;
}

function waitForNativeReady(
  generation: number,
  requested: string,
  video: HTMLVideoElement,
): Promise<NativeReadyResult> {
  if (video.readyState >= 2) {
    return Promise.resolve(
      isCurrentNativeAttempt(generation, requested, video) ? 'ready' : 'stale',
    );
  }
  return new Promise((resolve) => {
    let onReady: () => void = () => undefined;
    let onMediaError: () => void = () => undefined;
    function done(result: NativeReadyResult) {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onMediaError);
      if (nativeReadyTimer !== undefined) {
        clearTimeout(nativeReadyTimer);
        nativeReadyTimer = undefined;
      }
      resolve(result);
    }
    onReady = () => done(
      isCurrentNativeAttempt(generation, requested, video) ? 'ready' : 'stale',
    );
    onMediaError = () => done('error');
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('error', onMediaError);
    nativeReadyTimer = setTimeout(() => done('ready'), NATIVE_READY_TIMEOUT_MS);
  });
}

function delayNativeRetry(): Promise<void> {
  return new Promise((resolve) => {
    nativePlayRetryTimer = setTimeout(() => {
      nativePlayRetryTimer = undefined;
      resolve();
    }, NATIVE_RETRY_DELAY_MS);
  });
}

async function startNativeVideo() {
  const request = props.runtime.active;
  const video = videoEl.value;
  if (!request || !video) {
    return;
  }
  const requested = request.video;
  const generation = nativeGeneration;
  // @loadeddata and @canplay both fire for one load: guard against concurrent
  // play() calls, whose AbortError previously closed the overlay.
  if (nativePlayInFlight || nativePlayClaimed || !video.paused) {
    return;
  }
  nativePlayClaimed = true;
  emit('native-start', request);
  video.volume = effectivePvVolume();
  const wantsMuted = !findStoryVideoDefinition(requested)?.embeddedAudio;
  const attempt = (async () => {
    async function playWithRetry(retry: number): Promise<NativePlayOutcome> {
      if (!video) {
        return 'played';
      }
      if (retry > NATIVE_PLAY_RETRIES) {
        return 'exhausted';
      }
      if (!isCurrentNativeAttempt(generation, requested, video)) {
        return 'played';
      }
      if (retry > 0) {
        await delayNativeRetry();
        if (!isCurrentNativeAttempt(generation, requested, video)) {
          return 'played';
        }
        const readiness = await waitForNativeReady(generation, requested, video);
        if (readiness !== 'ready' || !isCurrentNativeAttempt(generation, requested, video)) {
          // Media errors are recovered by onNativeVideoError's bounded reloads.
          return 'waiting-for-media';
        }
      }
      video.muted = wantsMuted;
      try {
        await video.play();
        autoplayMutedFallback = false;
        return 'played';
      } catch {
        if (!isCurrentNativeAttempt(generation, requested, video)) {
          return 'played';
        }
        try {
          // Unmuted ink playback can be blocked without a fresh user activation.
          // Never leave the opaque video stage stuck covering the reader.
          video.muted = true;
          await video.play();
          autoplayMutedFallback = true;
          return 'played';
        } catch {
          // Transient AbortError/media failure: retry before giving up.
        }
      }
      return playWithRetry(retry + 1);
    }
    const outcome = await playWithRetry(0);
    if (outcome === 'exhausted' && isCurrentNativeAttempt(generation, requested, video)) {
      finish('error');
    }
  })();
  nativePlayInFlight = attempt.finally(() => {
    if (nativeGeneration === generation) {
      nativePlayInFlight = null;
    }
  });
  await nativePlayInFlight.catch(() => undefined);
}

/** Retry transient media errors with a bounded video.load() before closing. */
function onNativeVideoError() {
  const request = props.runtime.active;
  const video = videoEl.value;
  if (!request || !video || nativeLoadRetryTimer !== undefined) {
    return;
  }
  const requested = request.video;
  const generation = nativeGeneration;
  if (nativeLoadRetries >= NATIVE_LOAD_RETRIES) {
    finish('error');
    return;
  }
  nativeLoadRetries += 1;
  nativeLoadRetryTimer = setTimeout(() => {
    nativeLoadRetryTimer = undefined;
    if (!isCurrentNativeAttempt(generation, requested, video)) {
      return;
    }
    // A revoked preload blob URL cannot recover via load() alone; stream the
    // canonical /pv/<video>.mp4 URL on retry instead.
    if (video.src.startsWith('blob:')) {
      video.src = storyVideoSrc(requested);
    }
    nativePlayClaimed = false;
    video.load();
  }, NATIVE_RETRY_DELAY_MS);
}

function onCreditsHold() {
  if (!credits.value) return;
  props.runtime.markCreditsAtEnd();
  // Scrolling credits auto-advance when the roll ends; Skip is the only manual
  // way to dismiss them early.
  emit('credits-dismiss');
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
  deferHotUpdates(!!url && !!key && !offlineYoutube.value);
}, { immediate: true });
watch(offlineYoutube, () => {
  deferHotUpdates(!!embedUrl.value && !!embedded.value?.key && !offlineYoutube.value);
});

function applyNativeVolume() {
  if (videoEl.value) videoEl.value.volume = effectivePvVolume();
}

function onVolumeInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) {
    settings.pvVolume = Math.min(1, Math.max(0, value / 100));
  }
}

function onVolumeChange(event: Event) {
  // Release focus after a drag/click so the widget fades back once unhovered.
  (event.target as HTMLInputElement).blur();
}

/** A volume increase or user gesture can restore audio after muted autoplay. */
function retryUnmutedNativePlayback() {
  const video = videoEl.value;
  if (!autoplayMutedFallback || !video || video.paused || !native.value) {
    return;
  }
  if (effectivePvVolume() <= 0) {
    return;
  }
  video.muted = nativeMuted.value;
  video.play().then(() => {
    autoplayMutedFallback = false;
  }).catch(() => {
    video.muted = true;
  });
}

watch([() => settings.volume, () => settings.pvVolume], () => {
  syncVolume();
  applyNativeVolume();
  retryUnmutedNativePlayback();
});

onMounted(() => {
  window.addEventListener('message', handlePlayerMessage);
  observeSkipButton();
});

onUnmounted(() => {
  skipOutlineObserver?.disconnect();
  skipOutlineObserver = undefined;
  window.removeEventListener('message', handlePlayerMessage);
  stopVideoCursorIdle();
  releaseScreenWake();
  resetNativePlaybackState();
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
    @click.stop @mousedown.stop>
    <story-credits-layer v-if="credits" :key="credits.key" :credits="credits.credits"
      :duration-seconds="credits.durationSeconds"
      :song-ends-at="credits.songEndsAt"
      @hold="onCreditsHold" />
    <template v-else-if="embedded">
      <div v-if="offlineYoutube" class="offline-youtube-notice" role="dialog"
        aria-modal="true" aria-labelledby="offline-youtube-title">
        <span class="offline-youtube-kicker">Offline mode</span>
        <h2 id="offline-youtube-title">{{ embedded.title }}</h2>
        <p v-if="embedded.label" class="offline-youtube-label">{{ embedded.label }}</p>
        <p class="offline-youtube-message">
          We're sorry, but YouTube videos are not available in offline mode and
          this player does not offer an offline copy of this video.
        </p>
        <a class="offline-youtube-link" :href="embedded.url" target="_blank"
          rel="noopener noreferrer">
          Open on YouTube to watch or save for later
        </a>
        <button type="button" class="offline-youtube-continue" @click="finish('skip')">
          Continue without watching
        </button>
      </div>
      <div v-else-if="embedUrl" class="pv-video event-media-embed">
        <div class="event-media-stage" :style="{ '--event-player-scale': eventPlayerScale }">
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
      :song-ends-at="nativeOldEd.songEndsAt ?? null"
      :spark-carried="nativeOldEd.sparkCarried === true"
      @complete="finish('ended')" />
  <video v-else-if="native" :key="native.video" ref="videoEl" class="pv-video"
    :src="nativeSrc" autoplay
    :muted="nativeMuted" playsinline
    :controls="false" :disable-picture-in-picture="true"
    :disable-remote-playback="true"
    controlslist="nodownload noplaybackrate noremoteplayback nofullscreen"
    @contextmenu.prevent
      @loadeddata="startNativeVideo" @canplay="startNativeVideo"
      @ended="finish('ended')" @error="onNativeVideoError" />
  </div>
  </transition>

  <div :key="`volume:${backgroundUrl}`" v-if="overlayMedia && !offlineYoutube"
    class="video-volume-widget" @click.stop @mousedown.stop>
    <span class="video-volume-label">Volume</span>
    <input type="range" min="0" max="100" step="1" aria-label="Volume" title="Volume"
      :value="Math.round(settings.pvVolume * 100)" @input="onVolumeInput"
      @change="onVolumeChange" />
  </div>

  <div :key="`timeline:${backgroundUrl}`" v-if="skipVisible"
    class="timeline-widget video-skip-mode">
    <button ref="skipButtonEl" type="button" class="timeline-toggle video-skip"
      :aria-label="credits ? 'Skip credits'
        : slowShock ? 'Skip ending credits'
        : nativeOldEd ? 'Skip ending credits'
        : endingMarker ? 'Continue past ED marker'
          : embedded ? 'Skip media' : 'Skip video'"
      @click="onSkipClick">
      <span class="timeline-toggle-backdrop" aria-hidden="true"></span>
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
.timeline-widget {
  --timeline-node-width: 132px;
  position: absolute;
  /* Align the timeline row (and its pop-up) with the toolbox button row. */
  top: calc(calc(18px * var(--reader-control-scale,
      var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))))
    + var(--stage-safe-top, 0px));
  right: calc(calc(18px * var(--reader-control-scale,
      var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))))
    + var(--stage-safe-right, 0px));
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-family: var(--font-body);
}
.timeline-widget.video-skip-mode {
  z-index: 21;
  opacity: 0.18;
  transition: opacity 0.15s ease;
}
.timeline-widget.video-skip-mode:hover,
.timeline-widget.video-skip-mode:focus-within {
  opacity: 1;
}
.timeline-toggle.video-skip {
  gap: 0.28em;
  font-weight: 500;
  /* Match the timeline toggle's font parameters exactly. */
  letter-spacing: 0.025em;
}
.timeline-skip-chevron {
  color: #fdb300;
  font-size: 0.88em;
  letter-spacing: -0.12em;
  line-height: 1;
}
.timeline-toggle {
  /* Native 1920x1080 metrics scaled by the unified UI unit. */
  --timeline-scale: var(
    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))
  );
  --timeline-chamfer: 10.5px;
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  height: calc(37.5px * var(--timeline-scale));
  box-sizing: border-box;
  /* Keep the right counter clear of the chamfer at every font/zoom. */
  padding: 0 max(calc(18px * var(--timeline-scale)),
    calc(calc(var(--timeline-chamfer) + 6px) * var(--timeline-scale)))
    0 calc(18px * var(--timeline-scale));
  color: #cbcecc;
  background: transparent;
  border: 0;
  border-radius: 0;
  font: inherit;
  font-family: 'Barlow', sans-serif;
  font-stretch: condensed;
  font-weight: 500;
  font-size: calc(33px * var(--timeline-scale));
  line-height: 1;
  letter-spacing: 0.025em;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: none;
  text-shadow: 0 0 3px rgba(0, 0, 0, 0.8), 0 0 6px rgba(0, 0, 0, 0.45);
  outline: none;
  transition: color 0.15s ease;
}
/* Real vector stroke: complete at any DPR/zoom, unlike clipped CSS borders. */
.timeline-toggle svg.timeline-frame {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  fill: transparent;
  stroke: #c0c4c2;
  stroke-width: 1.5px;
  overflow: visible;
  pointer-events: none;
  transition: stroke 0.15s ease;
}
.timeline-toggle svg.timeline-frame path.timeline-frame-shadow {
  fill: #000;
  stroke: none;
}
/* Firefox clips backdrop-filter when a clipped pseudo also carries a negative
 * z-index; keep the clipped backdrop in normal stacking order at z-index 0. */
.timeline-toggle > .timeline-toggle-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: rgba(30, 33, 35, 0.24);
  clip-path: polygon(0 0,
    calc(100% - calc(var(--timeline-chamfer) * var(--timeline-scale)) + 1.05px) 0,
    100% calc(calc(var(--timeline-chamfer) * var(--timeline-scale)) - 1.05px),
    100% 100%, 0 100%);
  backdrop-filter: blur(calc(3px + var(--backdrop-nudge, 0px))) saturate(0.88);
  -webkit-backdrop-filter: blur(calc(3px + var(--backdrop-nudge, 0px))) saturate(0.88);
  transition: background-color 0.15s ease;
}
.timeline-toggle::after {
  content: none;
}
.timeline-toggle:hover {
  color: #d8dbd9;
}
.timeline-toggle:hover > .timeline-toggle-backdrop {
  background: rgba(48, 52, 54, 0.32);
}
.timeline-toggle:hover svg.timeline-frame {
  stroke: #d2d5d3;
}
.timeline-toggle:active > .timeline-toggle-backdrop {
  background: rgba(18, 20, 22, 0.4);
}
.timeline-toggle:active svg.timeline-frame {
  stroke: #d2d5d3;
}
.timeline-toggle.open {
  color: #fdb300;
}
.timeline-toggle.open > .timeline-toggle-backdrop {
  background: rgba(48, 38, 14, 0.26);
}
.timeline-toggle.open svg.timeline-frame {
  stroke: #e8b548;
}
/* iOS/macOS Safari renders text-shadow and SVG drop-shadow markedly darker
 * on the larger bold timeline label than on the lighter toolbox labels inside
 * a backdrop-filter layer; soften them to the same perceived weight. */
@supports (background: -webkit-named-image(i)) {
  .timeline-toggle {
    text-shadow: 0 0 1.5px rgba(0, 0, 0, 0.55), 0 0 3px rgba(0, 0, 0, 0.35);
  }
  .timeline-toggle > svg:not(.timeline-frame) {
    filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.55))
      drop-shadow(0 0 3px rgba(0, 0, 0, 0.35));
  }
}
.timeline-toggle > svg:not(.timeline-frame) {
  width: 1.7em;
  height: calc(30px * var(--timeline-scale));
  fill: #cbcecc;
  stroke: none;
  filter: drop-shadow(0 0 2.25px rgba(0, 0, 0, 0.75)) drop-shadow(0 0 4.5px rgba(0, 0, 0, 0.45));
  transition: fill 0.15s ease;
}
.timeline-toggle > svg:not(.timeline-frame),
.timeline-toggle > span:not(.timeline-toggle-backdrop) {
  position: relative;
  z-index: 2;
}
.timeline-toggle > svg:not(.timeline-frame) {
  top: calc(2.25px * var(--timeline-scale));
}
.timeline-position {
  padding-left: 0.4em;
  border-left: 1px solid #ffffff4d;
  color: #fdb300;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.timeline-toggle:hover > svg:not(.timeline-frame) {
  fill: #d8dbd9;
}
.timeline-toggle.open > svg:not(.timeline-frame) {
  fill: #fdb300;
}
@media (max-width: 900px), (max-height: 540px) {
  html:not([data-timeline-compact="false"]) .timeline-widget {
    top: calc(calc(8px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)))
      + var(--stage-safe-top, 0px));
    right: calc(calc(8px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)))
      + var(--stage-safe-right, 0px));
  }
}
@media (max-width: 560px) {
  /* Both controls keep their fixed desktop size; on a narrow portrait phone
   * the timeline toggle moves to its own row below the five-button toolbar. */
  html:not([data-timeline-compact="false"]) .timeline-widget {
    top: calc(calc(72px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)))
      + var(--stage-safe-top, 0px));
  }
}
/* In Safari's rotated landscape fallback the logical viewport is landscape,
 * so keep the timeline toggle on the native landscape row. Placed last so the
 * narrow-screen row offset cannot win on the physical portrait width. */
@media (orientation: portrait) {
  html.force-landscape .timeline-widget {
    top: calc(calc(18px * var(--reader-control-scale,
        var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))))
      + var(--stage-safe-top, 0px));
  }
}
.video-volume-widget {
  --volume-chamfer: 7px;
  --volume-border: #c0c4c2;
  --volume-fill: rgba(30, 33, 35, 0.24);
  position: absolute;
  top: calc(18px + var(--stage-safe-top, 0px));
  left: calc(18px + var(--stage-safe-left, 0px));
  z-index: 21;
  isolation: isolate;
  opacity: 0.18;
  backdrop-filter: blur(calc(2px + var(--backdrop-nudge, 0px))) saturate(0.88);
  -webkit-backdrop-filter: blur(calc(2px + var(--backdrop-nudge, 0px))) saturate(0.88);
  display: flex;
  align-items: center;
  gap: 8px;
  height: 25px;
  box-sizing: border-box;
  padding: 0 max(12px, calc(var(--volume-chamfer) + 4px)) 0 12px;
  color: #cbcecc;
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  white-space: nowrap;
  background-color: var(--volume-fill);
  box-shadow: inset 0 0 0 1px var(--volume-border);
  clip-path: polygon(100% 0, calc(var(--volume-chamfer) - 0.7px) 0,
    0 calc(var(--volume-chamfer) - 0.7px), 0 100%, 100% 100%);
  transition: opacity 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
/* Draw the clipped top-left chamfer stroke that the inset border cannot. */
.video-volume-widget::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  width: var(--volume-chamfer);
  height: var(--volume-chamfer);
  pointer-events: none;
  background: linear-gradient(135deg,
    transparent calc(50% - 0.5px),
    var(--volume-border) calc(50% - 0.5px),
    var(--volume-border) calc(50% + 0.5px),
    transparent calc(50% + 0.5px));
}
.video-volume-widget:hover,
.video-volume-widget:focus-within {
  opacity: 1;
}
.video-volume-widget:hover {
  --volume-border: #d2d5d3;
  --volume-fill: rgba(48, 52, 54, 0.32);
}
.video-volume-widget:hover .video-volume-label {
  color: #d8dbd9;
}
.video-volume-widget:focus-within {
  --volume-border: #e8b548;
  --volume-fill: rgba(48, 38, 14, 0.26);
}
.video-volume-widget:focus-within .video-volume-label {
  color: #fdb300;
}
.video-volume-label {
  position: relative;
  top: 1px;
  color: #cbcecc;
  text-shadow: 0 0 2px rgba(0, 0, 0, 0.8), 0 0 4px rgba(0, 0, 0, 0.45);
  transition: color 0.15s ease;
}
.video-volume-widget input {
  width: 120px;
  height: 16px;
  margin: 0;
  padding: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  accent-color: #fdb300;
  cursor: pointer;
}
.video-volume-widget input::-webkit-slider-runnable-track {
  height: 4px;
  box-sizing: border-box;
  border: 1px solid rgba(192, 196, 194, 0.55);
  border-radius: 1px;
  background: rgba(30, 33, 35, 0.55);
}
.video-volume-widget input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 8px;
  height: 14px;
  margin-top: -5px;
  box-sizing: border-box;
  border: 1px solid #c0c4c2;
  border-radius: 1px;
  background: #fdb300;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.55);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.video-volume-widget input::-moz-range-track {
  height: 4px;
  box-sizing: border-box;
  border: 1px solid rgba(192, 196, 194, 0.55);
  border-radius: 1px;
  background: rgba(30, 33, 35, 0.55);
}
.video-volume-widget input::-moz-range-progress {
  height: 4px;
  border-radius: 1px;
  background: #fdb300;
}
.video-volume-widget input::-moz-range-thumb {
  width: 8px;
  height: 14px;
  box-sizing: border-box;
  border: 1px solid #c0c4c2;
  border-radius: 1px;
  background: #fdb300;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.55);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.video-volume-widget input:hover::-webkit-slider-thumb {
  border-color: #d8dbd9;
}
.video-volume-widget input:hover::-moz-range-thumb {
  border-color: #d8dbd9;
}
.video-volume-widget input:focus-visible {
  outline: 1px solid #fdb300;
  outline-offset: 2px;
  border-radius: 1px;
}
@media (max-width: 900px), (max-height: 540px) {
  html:not([data-timeline-compact="false"]) .video-volume-widget {
    display: none;
    top: calc(8px + var(--stage-safe-top, 0px));
    left: calc(8px + var(--stage-safe-left, 0px));
  }
  html:not([data-timeline-compact="false"]) .video-volume-widget input {
    width: 96px;
  }
}
/* Compact/mobile layouts hide the volume slider; desktop keeps it. */
html[data-logical-compact="true"] .video-volume-widget {
  display: none;
}
/* Hide the pointer during video playback after inactivity; movement restores it. */
html.video-cursor-hidden,
html.video-cursor-hidden * {
  cursor: none !important;
}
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
.pv-overlay-enter-active {
  transition: opacity 280ms ease;
}
.pv-overlay-enter-from {
  opacity: 0;
}
.story-background.motion-disabled .pv-overlay-leave-active {
  transition: none;
}
.story-background.motion-disabled .pv-overlay-enter-active {
  transition: none;
}
.pv-video {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
}
/* Strip any browser-rendered media controls/overlays from page videos. */
.pv-video::-webkit-media-controls,
.ss-film::-webkit-media-controls {
  display: none !important;
}
.pv-video::-webkit-media-controls-enclosure,
.ss-film::-webkit-media-controls-enclosure {
  display: none !important;
}
.event-media-embed {
  display: flex;
  align-items: center;
  justify-content: center;
}
.event-media-stage {
  position: relative;
  width: min(var(--viewport-width, 100vw), calc(var(--viewport-height, 100vh) * 1.77778));
  height: min(var(--viewport-height, 100vh), calc(var(--viewport-width, 100vw) * 0.5625));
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
  max-width: min(680px, calc(var(--viewport-width, 100vw) * 0.86));
  padding: clamp(24px, calc(var(--viewport-width, 100vw) * 0.04), 48px);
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
  font-size: clamp(1.45rem, calc(var(--viewport-width, 100vw) * 0.03), 2.15rem);
  line-height: 1.2;
}
.ending-marker-status {
  margin: 0;
  color: #f6c177;
  font-size: clamp(1rem, calc(var(--viewport-width, 100vw) * 0.018), 1.18rem);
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
.offline-youtube-notice {
  position: relative;
  z-index: 2;
  width: min(34em, 92vw);
  margin: auto;
  padding: 1.1em 1.3em;
  border: 1px solid #fdb300c0;
  background: #111d;
  color: #fff;
  font-family: var(--font-body);
  box-shadow: 0 0 12px #000a;
}
.offline-youtube-kicker {
  display: block;
  color: #f0b53b;
  font-family: var(--font-ui);
  font-size: 0.78em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.offline-youtube-notice h2 {
  margin: 0.25em 0 0.25em;
  font-size: 1.1em;
  font-weight: 500;
}
.offline-youtube-label {
  margin: 0 0 0.5em;
  color: #fffa;
  font-size: 0.82em;
}
.offline-youtube-message {
  margin: 0 0 0.85em;
  color: #dfe3e8;
  font-size: 0.86em;
  line-height: 1.55;
}
.offline-youtube-link {
  display: inline-block;
  margin: 0 0.8em 0.65em 0;
  color: #ffb066;
  font-size: 0.86em;
}
.offline-youtube-continue {
  display: inline-block;
  padding: 0.4em 0.85em;
  border: 1px solid #c7cbc9;
  background: #171a1d;
  color: #cbcecc;
  font-family: var(--font-ui);
  font-size: 0.82em;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  cursor: pointer;
}
.offline-youtube-continue:hover {
  border-color: #f2f4f3;
  color: #fff;
}
</style>
