<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';
import {
  CheckCircleFilled, CircleOutlined,
  ArticleFilled, MusicNoteFilled, PlayCircleFilled,
} from '@vicons/material';

import {
  backgroundDefaultCrop, defaultDollPlacement, dollFaceAnchorX, skinArtStyle,
  type CoverCrop, type ModDoll,
} from '../../story/covers';
import { resolveMediaUrl } from '../../story/remote';
import { resolveCoverGeometry } from '../../story/coverGeometry';
import OfflineButton from './OfflineButton.vue';
import { youtubeVideoId, type EventMediaLink } from '../../story/eventMedia';
import { offlineMode } from '../../story/onlineStatus';
import { showOfflineYoutubeNotice } from '../../story/offlineNotice';
import type { ChapterCreditsLink } from '../../story/storyCredits';

const props = defineProps<{
  kicker: string,
  title: string,
  subtitle?: string,
  cover?: string,
  coverCrop?: CoverCrop,
  doll?: ModDoll,
  /** Featured artwork for Skin Stories cards (transparent doll sprite). */
  art?: string,
  /** Target face width in cqw when sharing the Skin Stories bust alignment. */
  artFaceWidth?: number,
  /** Let wide anniversary/letters busts crop at the card edge instead of shrinking. */
  artOverflow?: boolean,
  badge?: string,
  percent: number,
  readCount: number,
  total: number,
  read: boolean,
  disabled?: boolean,
  /** True while offline mode hides this card because its content is not saved. */
  offlineDisabled?: boolean,
  showOffline?: boolean,
  offlineStatus?: 'saving' | 'saved' | 'error',
  offlineProgress?: string,
  offlineSize?: string,
  variant?: 'main' | 'side' | 'skin' | 'branch',
  /** Embedded PV / ED nodes for this event, shown as edge buttons. */
  media?: EventMediaLink[],
  /** In-chapter credits rolls offered after the event media buttons. */
  credits?: ChapterCreditsLink[],
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'open'): void,
  (event: 'toggle-read'): void,
  (event: 'toggle-offline'): void,
  (event: 'open-media', media: EventMediaLink): void,
  (event: 'open-credits', key: string): void,
}>();

const unavailable = computed(() => (
  props.disabled === true || props.offlineDisabled === true
));

function isOfflineYoutube(item: EventMediaLink): boolean {
  return offlineMode.value && youtubeVideoId(item.url) !== undefined;
}

function openMedia(item: EventMediaLink) {
  if (unavailable.value) {
    return;
  }
  if (isOfflineYoutube(item)) {
    showOfflineYoutubeNotice({ title: item.title, label: item.label, url: item.url });
    return;
  }
  emit('open-media', item);
}

function openCredits(key: string) {
  if (unavailable.value) {
    return;
  }
  emit('open-credits', key);
}

function mediaLabel(item: EventMediaLink): string {
  if (item.kind === 'song') {
    return 'ED';
  }
  const pvCount = (props.media ?? []).filter((link) => link.kind === 'pv').length;
  return pvCount > 1 ? `PV${item.kindIndex + 1}` : 'PV';
}

const variant = props.variant ?? 'main';

const cardEl = ref<HTMLElement | null>(null);
/**
 * Only cards near the scroll viewport keep their image elements mounted.
 * Removing an offscreen <img> drops its decoded bitmap (and GPU texture) from
 * the page; scrolling it back in re-mounts it from the browser HTTP cache.
 */
const nearViewport = ref(false);
let viewportObserver: IntersectionObserver | undefined;

function observeViewport() {
  viewportObserver?.disconnect();
  viewportObserver = undefined;
  const card = cardEl.value;
  if (!card) {
    return;
  }
  if (typeof IntersectionObserver === 'undefined') {
    nearViewport.value = true;
    return;
  }
  const root = card.closest('.reading-home');
  viewportObserver = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (entry) {
      nearViewport.value = entry.isIntersecting;
    }
  }, {
    root,
    rootMargin: '400px 0px',
  });
  viewportObserver.observe(card);
}

const coverEl = ref<HTMLImageElement | null>(null);
const coverBox = ref({ width: 0, height: 0 });
const coverNatural = ref({ width: 0, height: 0 });
let coverObserver: ResizeObserver | undefined;

function measureCover() {
  const image = coverEl.value;
  if (!image) {
    return;
  }
  const { clientWidth: width, clientHeight: height } = image;
  if (width !== coverBox.value.width || height !== coverBox.value.height) {
    coverBox.value = { width, height };
  }
  if (image.complete && image.naturalWidth > 0) {
    const { naturalWidth, naturalHeight } = image;
    if (naturalWidth !== coverNatural.value.width
      || naturalHeight !== coverNatural.value.height) {
      coverNatural.value = { width: naturalWidth, height: naturalHeight };
    }
  }
}

function observeCover() {
  coverObserver?.disconnect();
  const image = coverEl.value;
  if (!image) {
    return;
  }
  image.addEventListener('load', measureCover);
  if (typeof ResizeObserver !== 'undefined') {
    coverObserver = new ResizeObserver(measureCover);
    coverObserver.observe(image);
  }
  measureCover();
}

onMounted(() => {
  observeViewport();
  observeCover();
});
onUnmounted(() => {
  viewportObserver?.disconnect();
  viewportObserver = undefined;
  coverObserver?.disconnect();
  coverEl.value?.removeEventListener('load', measureCover);
});
watch([() => props.cover, nearViewport], async () => {
  coverObserver?.disconnect();
  coverEl.value?.removeEventListener('load', measureCover);
  await nextTick();
  observeCover();
});

const coverStyle = computed(() => {
  const crop = props.coverCrop;
  const defaults = backgroundDefaultCrop(props.cover);
  const x = crop?.x ?? defaults.x ?? 50;
  const y = crop?.y ?? defaults.y ?? 50;
  const zoom = crop?.zoom ?? defaults.zoom ?? 1;
  const geometry = resolveCoverGeometry({
    url: props.cover,
    crop: { x, y, zoom },
    boxWidth: coverBox.value.width,
    boxHeight: coverBox.value.height,
    imageWidth: coverNatural.value.width,
    imageHeight: coverNatural.value.height,
  });
  return {
    objectPosition: `${geometry.x}% ${geometry.y}%`,
    transform: `scale(${geometry.zoom})`,
    transformOrigin: `${geometry.x}% ${geometry.y}%`,
  };
});

const dollSrc = computed(() => {
  const { doll } = props;
  if (!doll || doll.sprites.length === 0 || props.coverCrop?.dollHidden) {
    return undefined;
  }
  return props.coverCrop?.dollUrl ?? doll.sprites[0].url;
});

const dollStyle = computed(() => {
  const fallback = props.doll ? defaultDollPlacement(props.doll) : { x: 50, y: 0, scale: 400 };
  const top = props.coverCrop?.dollY ?? fallback.y;
  const height = props.coverCrop?.dollScale ?? fallback.scale;
  // Anchor the sprite by the detected face (eye midpoint) so the face lands on
  // `left` (dollX), regardless of how the sprite's hair, cape or weapon is drawn.
  const offsetX = dollFaceAnchorX(props.doll, dollSrc.value, top, height);
  return {
    left: `${props.coverCrop?.dollX ?? fallback.x}%`,
    top: `${top}%`,
    height: `${height}%`,
    transform: `translateX(-${Math.round(offsetX * 1000) / 10}%)`,
  };
});

// Skin Stories bust: scale from the detected face width and anchor the face
// at the same line/height on every skin card.
const artStyle = computed(() => (
  skinArtStyle(props.art, props.artFaceWidth, !props.artOverflow)
));
/** Native chapter ticker: CH. + display number + title flow on one baseline row. */
const isNightStage = /night/i.test(props.kicker);

const chapterBanner = computed<{
  prefix: string, number?: string, title: string, night?: boolean,
}>(() => {
  const chapter = /^Chapter\s+([0-9]+(?:\.[0-9]+)?)\b/i.exec(props.kicker);
  if (chapter) {
    return {
      prefix: 'CH.',
      number: chapter[1],
      night: isNightStage,
      title: props.title,
    };
  }
  if (isNightStage) {
    return { prefix: 'NIGHT', number: undefined, title: props.title };
  }
  return { prefix: props.kicker && props.kicker !== props.title ? props.kicker : '', title: props.title };
});
</script>

<template>
  <article ref="cardEl" class="story-card"
    :class="[`variant-${variant}`, { read, unavailable }]">
    <div class="card-inner">
      <div class="card-cover" :class="{ 'night-stage': isNightStage }">
        <img v-if="nearViewport && cover" ref="coverEl" class="card-image"
          :src="resolveMediaUrl(cover)" :style="coverStyle"
          loading="lazy" decoding="async" alt="" />
        <div class="card-shade"></div>
        <img v-if="nearViewport && art" class="card-art"
          :src="resolveMediaUrl(art)" :style="artStyle" alt=""
          loading="lazy" decoding="async" />
        <img v-if="nearViewport && dollSrc" class="card-doll"
          :src="resolveMediaUrl(dollSrc)" :style="dollStyle" alt=""
          loading="lazy" decoding="async" />
        <div class="card-content">
          <span v-if="badge" class="card-badge">{{ badge }}</span>
          <h3 class="card-title" :class="{ 'chapter-banner': chapterBanner.number }">
            <template v-if="chapterBanner.number">
              <span class="card-chapter-prefix">{{ chapterBanner.prefix }}</span>
              <span class="card-chapter-number">{{ chapterBanner.number }}</span>
              <span v-if="chapterBanner.night" class="card-chapter-night">NIGHT</span>
              <span class="card-chapter-name">{{ chapterBanner.title }}</span>
            </template>
            <template v-else>
              <span v-if="chapterBanner.prefix" class="card-kicker">
                {{ chapterBanner.prefix }}
              </span>
              <span class="card-chapter-name">{{ chapterBanner.title }}</span>
            </template>
          </h3>
          <p v-if="subtitle" class="card-meta">{{ subtitle }}</p>
          <div v-if="(media && media.length > 0) || (credits && credits.length > 0)"
            class="card-media-links">
            <button v-for="item in media" :key="item.key" type="button" class="card-media-link"
              :class="{ 'youtube-offline': isOfflineYoutube(item) }"
              :title="`${item.title} - open in reader`"
              :aria-label="`${item.title} - open in reader`"
              :aria-disabled="isOfflineYoutube(item) ? 'true' : undefined"
              :disabled="unavailable"
              @click.stop="openMedia(item)">
              <span class="card-media-icon" aria-hidden="true">
                <play-circle-filled v-if="item.kind === 'pv'" />
                <music-note-filled v-else />
              </span>
              <span class="card-media-label">{{ mediaLabel(item) }}</span>
            </button>
            <button v-for="item in credits" :key="item.key" type="button" class="card-media-link"
              :title="`${item.label} - open in reader`"
              :aria-label="`${item.label} - open in reader`"
              :disabled="unavailable"
              @click.stop="openCredits(item.key)">
              <span class="card-media-icon" aria-hidden="true">
                <article-filled />
              </span>
              <span class="card-media-label">{{ item.label }}</span>
            </button>
          </div>
        </div>
      </div>
      <!-- Footer stays outside .card-cover so a night cover's isolated blend
           context cannot trap its controls below .card-hit. -->
      <div class="card-footer">
        <span class="card-bar">
          <span :style="{ width: `${percent}%` }"></span>
        </span>
        <span class="card-count">{{ readCount }}/{{ total }}</span>
        <offline-button v-if="showOffline" compact
          :status="offlineStatus" :progress="offlineProgress" :size="offlineSize"
          @click="emit('toggle-offline')" />
        <button v-if="total > 0" class="mark-button"
          :title="read ? 'Mark as unread' : 'Mark as read'"
          @click.stop="emit('toggle-read')">
          <check-circle-filled v-if="read" />
          <circle-outlined v-else />
        </button>
      </div>
      <button class="card-hit" :disabled="unavailable"
        :aria-label="`Read ${title}`" @click="emit('open')">
      </button>
    </div>
  </article>
</template>

<style scoped>
.story-card {
  position: relative;
  margin-bottom: 0.8em;
}
.story-card::before {
  content: "";
  position: absolute;
  left: -2.12em;
  top: 50%;
  width: 9px;
  height: 9px;
  background: #ff7a0d;
  transform: translateY(-50%) rotate(45deg);
  z-index: 1;
}
.variant-side::before {
  background: #6fb3e0;
}
.variant-branch::before {
  background: #6fb3e0;
}
.variant-skin::before {
  background: #6fb3e0;
}
.card-inner {
  --card-cut: 24px;
  --card-outline: rgba(255, 255, 255, 0.4);
  position: relative;
  box-sizing: border-box;
  border: 0;
  background: #202530;
  overflow: hidden;
  clip-path: polygon(0 0, 100% 0, 100% 100%, var(--card-cut) 100%, 0 calc(100% - var(--card-cut)));
  transition: filter 0.15s;
}
.card-inner:hover {
  filter: brightness(1.08);
}
.card-inner::before {
  content: "";
  position: relative;
  /* Above the cover art (still z-index auto, so zoomed crops cannot spill
   * over the strip), but level with the later-painted portrait layer so MOD
   * character portraits keep crossing over the top of the cover. */
  z-index: 1;
  display: block;
  box-sizing: border-box;
  height: 10px;
  background: linear-gradient(90deg, #f2580a, #ff7a0d 55%, #f46a0c);
  pointer-events: none;
}
.variant-side .card-inner::before,
.variant-skin .card-inner::before,
.variant-branch .card-inner::before {
  background: #6fb3e0;
}
.card-cover {
  position: relative;
  /* Matches the pre-strip card's cover box: 118px content + 1em/2.6em padding. */
  min-height: calc(118px + 3.6em);
}
/* Same night-stage recipe as StoryScene: blue multiply over the cover.
 * Keep the blend group on the cover itself (restoring the original filter
 * strength); the footer is a sibling of the cover, not a child, so it stays
 * above .card-hit and remains clickable. */
.card-cover.night-stage {
  background-color: #58a0ff;
  isolation: isolate;
}
.card-cover.night-stage .card-image {
  mix-blend-mode: multiply;
}
.card-cover::after {
  content: "";
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3;
  background: var(--card-outline);
  /*
   * U-shaped 2px frame around the cover: left, bottom, right, and the
   * bottom-left diagonal cut. The top edge is deliberately omitted so the
   * colored strip above acts as the top border.
   */
  clip-path: polygon(
    0 0,
    2px 0,
    2px calc(100% - var(--card-cut) - 0.83px),
    calc(var(--card-cut) + 0.83px) calc(100% - 2px),
    calc(100% - 2px) calc(100% - 2px),
    calc(100% - 2px) 0,
    100% 0,
    100% 100%,
    var(--card-cut) 100%,
    0 calc(100% - var(--card-cut))
  );
  pointer-events: none;
}
.variant-branch {
  --branch-indent: clamp(2.5rem, 9vw, 6.5rem);
  margin-left: var(--branch-indent);
}
.variant-branch::before {
  /* Keep the blue diamond on the shared main spine while the card sits out on its own branch. */
  left: calc(-2.12em - var(--branch-indent));
}
.variant-branch::after {
  /* Dashed blue connector from the spine diamond to the indented side-story card. */
  content: "";
  position: absolute;
  top: 50%;
  left: calc(-1.81em - var(--branch-indent));
  width: calc(var(--branch-indent) + 1.81em);
  border-top: 2px dashed #6fb3e0aa;
  transform: translateY(-50%);
  pointer-events: none;
  z-index: 0;
}
.variant-branch .card-inner {
  background: linear-gradient(120deg, #101820 0%, #0f131a 55%, #121216 100%);
}
.read .card-inner {
  opacity: 0.82;
}
.card-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 1;
}
.card-shade {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(90deg,
    #0b0b0dae 0%,
    #0b0b0d6b 26%,
    #0b0b0d29 48%,
    transparent 68%);
  pointer-events: none;
}
.card-media-links {
  position: relative;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0.7em;
  margin-top: 1.8em;
  /* The layout row itself must stay click-through; only the media controls
   * should intercept clicks instead of locking out the title/card hit area. */
  pointer-events: none;
}
.card-media-link {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25em;
  width: 2.1em;
  padding: 0;
  border: none;
  background: none;
  color: #ff7a0d;
  font: inherit;
  cursor: pointer;
  pointer-events: auto;
  text-shadow: 0 1px 3px #000d, 0 0 6px #000a;
}
.card-media-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.1em;
  height: 2.1em;
  border: 1.5px solid #ff7a0d;
  border-radius: 50%;
  background: #0b0b0dc4;
  color: #ff7a0d;
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
  transition: border-color 0.15s, background 0.15s, color 0.15s;
}
.card-media-icon svg {
  width: 1.45em;
  height: 1.45em;
}
.card-media-label {
  color: #ff7a0d;
  font-size: 0.68em;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
.card-media-link:hover .card-media-icon,
.card-media-link:focus-visible .card-media-icon {
  border-color: #ffb066;
  background: #2a1608;
  color: #ffb066;
  box-shadow: 0 0 0 3px #ff7a0d33;
}
.card-media-link:hover .card-media-label,
.card-media-link:focus-visible .card-media-label {
  color: #ffb066;
}
.card-media-link:focus-visible {
  outline: none;
}
.card-media-link.youtube-offline {
  filter: grayscale(1);
  opacity: 0.45;
  cursor: not-allowed;
}
.card-media-link.youtube-offline:hover .card-media-icon,
.card-media-link.youtube-offline:focus-visible .card-media-icon {
  border-color: #ff7a0d;
  background: #0b0b0dc4;
  color: #ff7a0d;
  box-shadow: none;
}
.card-media-link.youtube-offline:hover .card-media-label,
.card-media-link.youtube-offline:focus-visible .card-media-label {
  color: #ff7a0d;
}
.variant-side .card-media-link,
.variant-branch .card-media-link {
  color: #6fb3e0;
}
.variant-side .card-media-icon,
.variant-branch .card-media-icon {
  border-color: #6fb3e0;
  color: #6fb3e0;
}
.variant-side .card-media-label,
.variant-branch .card-media-label {
  color: #6fb3e0;
}
.variant-side .card-media-link:hover .card-media-icon,
.variant-side .card-media-link:focus-visible .card-media-icon,
.variant-branch .card-media-link:hover .card-media-icon,
.variant-branch .card-media-link:focus-visible .card-media-icon {
  border-color: #d4ecff;
  background: #12212c;
  color: #d4ecff;
  box-shadow: 0 0 0 3px #6fb3e033;
}
.variant-side .card-media-link:hover .card-media-label,
.variant-side .card-media-link:focus-visible .card-media-label,
.variant-branch .card-media-link:hover .card-media-label,
.variant-branch .card-media-link:focus-visible .card-media-label {
  color: #d4ecff;
}
.card-content {
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  /* Title typography scales with the card's own width at every viewport. */
  container-type: inline-size;
  min-height: calc(118px + 3.6em);
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  padding: 33px 18px 38px 20px;
  text-shadow: 0 1px 3px #000d, 0 0 8px #0008;
  pointer-events: none;
}
.card-doll {
  position: absolute;
  z-index: 1;
  width: auto;
  max-width: none;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  filter: url(#portrait-glow-cleanup) drop-shadow(0 4px 8px #000a);
  opacity: 1;
}
.card-kicker {
  color: #cbd1dc;
  font-size: 0.72em;
  font-weight: 500;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
.card-badge {
  position: absolute;
  top: 13px;
  right: 10px;
  margin: 0;
  padding: 0.3em 0.72em;
  border: 0;
  border-radius: 0;
  isolation: isolate;
  background: #ffb066;
  clip-path: polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 0 100%);
  color: #0b0b0d;
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 0.74em;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  text-shadow: none;
}
.card-badge::before {
  content: '';
  position: absolute;
  inset: 1px;
  z-index: -1;
  background: #ff7a0d;
  clip-path: polygon(0 0, calc(100% - 6px + 0.586px) 0,
    100% calc(6px - 0.586px), 100% 100%, 0 100%);
}
.variant-side .card-kicker,
.variant-branch .card-kicker {
  color: #cbd1dc;
}
.variant-skin .card-inner {
  background: radial-gradient(circle at 78% 30%, #3a2c1b 0%, #19150f 45%, #121216 100%);
  /* cqw units used by .card-art are relative to this card's width. */
  container-type: inline-size;
}
.card-art {
  position: absolute;
  right: 3%;
  top: -12%;
  /* Keep the featured Doll above the card background at full brightness. */
  z-index: 1;
  height: 124%;
  width: auto;
  max-width: none;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  filter: url(#portrait-glow-cleanup) drop-shadow(0 4px 10px #000a);
}
.card-title {
  margin: 0;
  font-size: inherit;
  font-weight: 400;
  line-height: 1;
}
.card-title.chapter-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.2em;
  row-gap: 0.03em;
  font-family: var(--font-body);
  text-transform: uppercase;
}
.card-chapter-prefix {
  color: #cdd1d8;
  font-size: 1.08em;
  font-weight: 400;
  letter-spacing: 0.01em;
  line-height: 0.94;
}
.card-chapter-night {
  color: #cdd1d8;
  font-size: 1.08em;
  font-weight: 500;
  letter-spacing: 0.08em;
  line-height: 0.94;
  /* Pull NIGHT closer to the big number; the matching right margin keeps the
   * chapter title at the same distance from the number as before. */
  margin-left: -0.18em;
  margin-right: 0.18em;
}
.card-chapter-number {
  color: #eef1f5;
  font-size: 3.28em;
  font-weight: 200;
  letter-spacing: -0.045em;
  line-height: 0.74;
  margin-right: 0.23em;
}
.card-chapter-name {
  color: #f5f6f8;
  font-size: 2.1em;
  font-weight: 900;
  letter-spacing: 0.005em;
  line-height: 0.88;
  min-width: 0;
  overflow-wrap: anywhere;
}
.card-title:not(.chapter-banner) {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.45em;
  row-gap: 0.12em;
}
.card-title:not(.chapter-banner) .card-chapter-name {
  font-size: 2.1em;
  font-weight: 900;
  letter-spacing: 0.005em;
  line-height: 0.88;
  text-transform: uppercase;
}
.card-meta {
  margin: 0;
  color: #cfd5dfb3;
  font-size: 0.78em;
}
.card-footer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 0.45em;
  padding: 0.35em 0.8em 0.42em 1.25em;
  text-shadow: 0 1px 3px #000d, 0 0 6px #000a;
}
.card-bar {
  flex: 1;
  height: 3px;
  background: #ffffff24;
  overflow: hidden;
}
.card-bar > span {
  display: block;
  height: 100%;
  background: #ff7a0d;
}
.variant-side .card-bar > span,
.variant-skin .card-bar > span,
.variant-branch .card-bar > span {
  background: #6fb3e0;
}
.card-count {
  font-size: 0.72em;
  color: #ffffff88;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.mark-button {
  position: relative;
  z-index: 3;
  flex: none;
  width: 1.7em;
  height: 1.7em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #0b0b0dc4;
  border: 1.5px solid #ffffff44;
  border-radius: 50%;
  color: #cbcecc;
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
  cursor: pointer;
}
.story-card.read .mark-button {
  border-color: #ff7a0d;
  color: #ff7a0d;
}
.mark-button:hover {
  border-color: #ffb066;
  color: #ffb066;
}
.mark-button svg {
  width: 1em;
  height: 1em;
}
.card-hit {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: none;
  border: none;
  cursor: pointer;
}
.card-hit:disabled {
  cursor: default;
}
.story-card.unavailable .card-hit {
  cursor: not-allowed;
}
.story-card.unavailable .card-inner,
.story-card.unavailable .card-inner:hover {
  filter: grayscale(1) brightness(0.78);
}
.card-media-link:disabled {
  filter: grayscale(1);
  opacity: 0.45;
  cursor: not-allowed;
}
.story-card .card-media-link:disabled:hover .card-media-icon,
.story-card .card-media-link:disabled:focus-visible .card-media-icon {
  border-color: #ff7a0d;
  background: #0b0b0dc4;
  color: #ff7a0d;
  box-shadow: none;
}
.story-card .card-media-link:disabled:hover .card-media-label,
.story-card .card-media-link:disabled:focus-visible .card-media-label {
  color: #ff7a0d;
}
.story-card.variant-side .card-media-link:disabled:hover .card-media-icon,
.story-card.variant-side .card-media-link:disabled:focus-visible .card-media-icon,
.story-card.variant-branch .card-media-link:disabled:hover .card-media-icon,
.story-card.variant-branch .card-media-link:disabled:focus-visible .card-media-icon {
  border-color: #6fb3e0;
  background: #0b0b0dc4;
  color: #6fb3e0;
}
.story-card.variant-side .card-media-link:disabled:hover .card-media-label,
.story-card.variant-side .card-media-link:disabled:focus-visible .card-media-label,
.story-card.variant-branch .card-media-link:disabled:hover .card-media-label,
.story-card.variant-branch .card-media-link:disabled:focus-visible .card-media-label {
  color: #6fb3e0;
}

@media (max-width: 700px), (max-height: 540px) {
  /* Compact cards (portrait and horizontal phones) ease down from the
   * desktop default without heavy shrinking; desktop is the max size. */
  .card-title {
    font-size: clamp(0.7em, 1.8vw, 1em);
    font-size: clamp(0.7em, 1.8cqw, 1em);
  }
  .story-card::before {
    left: -1.25em;
  }
  .variant-branch {
    --branch-indent: clamp(1rem, 4vw, 2.25rem);
  }
  .variant-branch::before {
    left: calc(-1.25em - var(--branch-indent));
  }
  .variant-branch::after {
    left: calc(-.94em - var(--branch-indent));
    width: calc(var(--branch-indent) + .94em);
  }
  .card-inner {
    --card-cut: clamp(14px, 4vw, 20px);
  }
  .card-cover {
    min-height: clamp(78px, 22vw, 108px);
  }
  .card-content {
    min-height: 0;
    padding: 0.6em 0.75em 2.05em;
  }
  .card-kicker {
    font-size: 0.56em;
  }
  .card-badge {
    font-size: 0.62em;
    margin-bottom: 0.2em;
  }
  .card-footer {
    padding: 0.3em 0.7em;
  }
  .variant-side .card-cover {
    min-height: clamp(68px, 19vw, 96px);
  }
  .card-media-links {
    gap: 0.5em;
    margin-top: 1.25em;
  }
  .card-media-link {
    width: 1.85em;
  }
  .card-media-icon {
    width: 1.85em;
    height: 1.85em;
  }
  .card-media-icon svg {
    width: 1.3em;
    height: 1.3em;
  }
  .card-media-label {
    font-size: 0.6em;
  }
}
</style>
