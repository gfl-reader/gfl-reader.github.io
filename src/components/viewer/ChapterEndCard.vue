<script setup lang="ts">
import {
  ArrowForwardFilled, MusicNoteFilled, PlayCircleFilled,
} from '@vicons/material';

import {
  onMounted, onUnmounted, onUpdated, ref,
} from 'vue';

import { logicalViewportSize } from '../../story/viewport';
import { youtubeVideoId } from '../../story/eventMedia';
import { offlineMode } from '../../story/onlineStatus';
import { showOfflineYoutubeNotice } from '../../story/offlineNotice';

import type { ChapterEndCardProps } from './chapterEnd';

defineProps<ChapterEndCardProps>();

const cardRef = ref<HTMLElement | null>(null);
function fitCard() {
  const el = cardRef.value;
  if (!el) {
    return;
  }
  el.style.removeProperty('--end-card-scale');
  const { width, height } = logicalViewportSize();
  const availableHeight = Math.max(120, height - 32);
  const availableWidth = Math.max(120, width - 32);
  const scale = Math.min(
    1,
    availableHeight / Math.max(1, el.scrollHeight),
    availableWidth / Math.max(1, el.scrollWidth),
  );
  el.style.setProperty('--end-card-scale', String(scale));
}
onMounted(() => {
  fitCard();
  window.addEventListener('resize', fitCard);
  window.visualViewport?.addEventListener('resize', fitCard);
  document.fonts?.ready.then(fitCard);
});
onUpdated(fitCard);
onUnmounted(() => {
  window.removeEventListener('resize', fitCard);
  window.visualViewport?.removeEventListener('resize', fitCard);
});

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'navigate', key: string): void,
  (event: 'home'): void,
  (event: 'open-map'): void,
  (event: 'back-to-choice', key: string): void,
  (event: 'stay'): void,
}>();

function isOfflineYoutube(media: NonNullable<ChapterEndCardProps['eventEndMedia']>[number]) {
  return offlineMode.value && youtubeVideoId(media.url) !== undefined;
}

function openEndMedia(media: NonNullable<ChapterEndCardProps['eventEndMedia']>[number]) {
  if (isOfflineYoutube(media)) {
    showOfflineYoutubeNotice({ title: media.title, label: media.label, url: media.url });
    return;
  }
  emit('navigate', media.key);
}
</script>

<template>
  <div class="viewer-overlay" @click.stop @mousedown.stop>
    <div ref="cardRef" class="overlay-card end-card">
      <h3>{{ title }}</h3>
      <p v-if="chapterLabel" class="overlay-chapter">{{ chapterLabel }}</p>
      <p v-if="subtitle" class="overlay-subtitle">{{ subtitle }}</p>
      <div v-if="nextStoryline" class="end-action end-action-primary">
        <p class="end-action-label">Next storyline in this chapter</p>
        <button class="btn-primary" @click="emit('navigate', nextStoryline.key)">
          <span class="btn-title">Switch to next storyline</span>
          <span class="btn-sub">{{ nextStoryline.title }}</span>
        </button>
        <p v-if="nextStoryline.description" class="end-action-desc">
          {{ nextStoryline.description }}
        </p>
      </div>
      <div v-if="nextSuggestion" class="end-action end-action-primary">
        <p class="end-action-label">
          {{ nextSuggestion.alternativeLabel
            ?? (nextSuggestion.alternativeBranch
              ? ((nextSuggestion.alternativeBranches?.length ?? 0) > 1
                ? 'More branches to read'
                : 'Unread branch available')
              : 'Continue reading') }}
        </p>
        <template v-if="nextSuggestion.alternativeBranch">
          <p v-if="nextSuggestion.description" class="end-action-desc">
            {{ nextSuggestion.description }}
          </p>
          <div class="branch-options">
            <button v-for="(branch, index) in nextSuggestion.alternativeBranches ?? []"
              :key="branch.key"
              :class="['btn-branch', index === 0 ? 'is-main' : 'is-alternate']"
              @click="emit('navigate', branch.key)">
              <span class="btn-title">{{ branch.title }}</span>
              <span v-if="branch.label" class="btn-sub">{{ branch.label }}</span>
            </button>
          </div>
        </template>
        <template v-else>
          <button class="btn-primary" @click="emit('navigate', nextSuggestion.key)">
            <span class="btn-title">
              {{ nextSuggestion.actionLabel ?? (nextSuggestion.kind === 'chapter'
                ? 'Next chapter' : 'Continue to next section') }}
            </span>
            <span class="btn-sub">{{ nextSuggestion.title }}</span>
          </button>
          <p v-if="nextSuggestion.description" class="end-action-desc">
            {{ nextSuggestion.description }}
          </p>
        </template>
      </div>
      <div v-if="nextUnreadChapter || nextChapter" class="end-action-group">
        <div v-if="nextUnreadChapter" class="end-action end-action-primary">
          <p class="end-action-label">Next unread chapter</p>
          <button class="btn-primary" @click="emit('navigate', nextUnreadChapter.key)">
            <span class="btn-title">Next unread chapter</span>
            <span class="btn-sub">{{ nextUnreadChapter.title }}</span>
          </button>
          <p v-if="nextUnreadChapter.description" class="end-action-desc">
            {{ nextUnreadChapter.description }}
          </p>
        </div>
        <div v-if="nextChapter && nextChapter.key !== nextUnreadChapter?.key"
          class="end-action end-action-secondary">
          <p class="end-action-label">Next chapter in reading order</p>
          <button class="btn-muted" @click="emit('navigate', nextChapter.key)">
            <span class="btn-title">Next chapter</span>
            <span class="btn-sub">{{ nextChapter.title }}</span>
          </button>
          <p v-if="nextChapter.description" class="end-action-desc">
            {{ nextChapter.description }}
          </p>
        </div>
        <div v-if="nextNightStage" class="end-action end-action-night">
          <p class="end-action-label">
            {{
              nextNightStage.audioFiles
                ? 'Optional audio files'
                : nextNightStage.nightStage ? 'Optional night stage' : 'Optional side story'
            }}
          </p>
          <button class="btn-night" @click="emit('navigate', nextNightStage.key)">
            <span class="btn-title">
              {{
                nextNightStage.audioFiles
                  ? 'Audio Files'
                  : nextNightStage.nightStage ? 'Night stage' : 'Side story'
              }}
            </span>
            <span class="btn-sub">{{ nextNightStage.title }}</span>
          </button>
          <p v-if="nextNightStage.description" class="end-action-desc">
            {{ nextNightStage.description }}
          </p>
        </div>
      </div>
      <div v-if="(branchChoices?.length ?? 0) > 0" class="end-action end-action-branch">
        <p class="end-action-label">Choose a branch</p>
        <div class="branch-options">
          <button v-for="branch in branchChoices ?? []" :key="branch.key"
            :class="['btn-branch', branch.accent === 'primary' ? 'is-main' : 'is-alternate']"
            @click="emit('navigate', branch.key)">
            <span class="btn-title">{{ branch.title }}</span>
            <span v-if="branch.description" class="btn-sub">{{ branch.description }}</span>
          </button>
        </div>
      </div>
      <div v-if="backToChoice" class="end-action end-action-branch">
        <p class="end-action-label">Back to the branch split</p>
        <button class="btn-accent" @click="emit('back-to-choice', backToChoice.key)">
          <span class="btn-title">Back to the choice</span>
          <span class="btn-sub">{{ backToChoice.title }}</span>
        </button>
        <p v-if="backToChoice.description" class="end-action-desc">
          {{ backToChoice.description }}
        </p>
      </div>
      <div v-if="(eventEndMedia?.length ?? 0) > 0" class="end-action end-media">
        <button v-for="media in eventEndMedia ?? []" :key="media.key"
          type="button" class="end-media-link"
          :class="{ 'youtube-offline': isOfflineYoutube(media) }"
          :title="`${media.title} - open in reader`"
          :aria-label="`${media.title} - open in reader`"
          :aria-disabled="isOfflineYoutube(media) ? 'true' : undefined"
          @click="openEndMedia(media)">
          <span class="end-media-icon" aria-hidden="true">
            <play-circle-filled v-if="media.kind === 'pv'" />
            <music-note-filled v-else />
          </span>
          <span class="end-media-copy">
            <span class="btn-title">{{ media.title }}</span>
          </span>
          <arrow-forward-filled class="end-media-open" aria-hidden="true" />
        </button>
      </div>
      <div v-if="showNextGame" class="overlay-next-game">
        <img class="overlay-next-game-art" src="/covers/gfl2-exilium.jpg"
          @load="fitCard"
          alt="Girls' Frontline 2: Exilium" />
        <p class="overlay-subtitle">
          The story continues in Girls' Frontline 2: Exilium.
        </p>
        <a href="https://ogas.app/gf2/story/" target="_blank" rel="noopener">
          Read Girls' Frontline 2 on ogas.app
        </a>
      </div>
      <div class="overlay-actions end-footer-actions">
        <button v-if="navigationEnabled" class="btn-muted" @click="emit('home')">
          Home
        </button>
        <button v-if="navigationEnabled && canOpenMap" class="btn-muted"
          @click="emit('open-map')">
          Stage selection
        </button>
        <button class="btn-muted" @click="emit('stay')">Stay here</button>
      </div>
    </div>
  </div>
</template>

<style>
.viewer-overlay {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0007;
  padding: 1em;
}
.viewer-overlay .overlay-card {
  width: min(32em, 100%);
  max-height: none;
  overflow: visible;
  transform: scale(var(--end-card-scale, 1));
  transform-origin: center center;
  background: #111d;
  border: 1px solid #fdb300c0;
  box-shadow: 0 0 12px #000a;
  padding: 1em 1.2em;
  color: white;
  font-family: var(--font-body);
}
.viewer-overlay .overlay-card h3 {
  margin: 0 0 0.3em 0;
  font-weight: normal;
  font-size: 1.2em;
}
.viewer-overlay .overlay-subtitle {
  margin: 0 0 0.6em 0;
  opacity: 0.75;
  font-size: 0.9em;
}
.viewer-overlay .overlay-chapter {
  margin: 0 0 0.15em 0;
  color: #fdb300;
  font-size: 0.78em;
  font-weight: 600;
  letter-spacing: 0.07em;
}
.viewer-overlay .resume-preview {
  margin: 0 0 1em 0;
  padding: 0.4em 0.6em;
  border-left: 2px solid #fdb300c0;
  background: #0006;
  max-height: 6em;
  overflow: hidden;
}
.viewer-overlay .overlay-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  margin-top: 0.6em;
}
.viewer-overlay .overlay-actions button,
.viewer-overlay .overlay-branches button {
  background: #0006;
  color: white;
  border: 1px solid #fdb300c0;
  padding: 0.45em 0.8em;
  cursor: pointer;
  text-align: left;
}
.viewer-overlay .overlay-actions button:hover,
.viewer-overlay .overlay-branches button:hover {
  background: #000c;
}
.viewer-overlay .overlay-actions button.secondary,
.viewer-overlay .overlay-branches button {
  border-color: #fff6;
}
.viewer-overlay .overlay-branches {
  display: flex;
  flex-direction: column;
  gap: 0.35em;
  margin-top: 0.8em;
}
.viewer-overlay .end-action {
  display: flex;
  flex-direction: column;
  gap: 0.35em;
  margin-top: 0.7em;
  padding-top: 0.6em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .end-action-group {
  display: flex;
  flex-direction: column;
}
.viewer-overlay .end-action-label {
  margin: 0;
  color: #ffffffaa;
  font-size: 0.7em;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.viewer-overlay .end-action-desc {
  margin: 0;
  color: #ffffff99;
  font-size: 0.78em;
  line-height: 1.4;
}
.viewer-overlay .branch-options {
  display: flex;
  flex-direction: column;
  gap: 0.4em;
}
.viewer-overlay .end-card button {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.12em;
  width: 100%;
  padding: 0.55em 0.75em;
  border: 1px solid #fdb300c0;
  background: #0006;
  color: #fff;
  font: inherit;
  font-size: 0.88em;
  text-align: left;
  cursor: pointer;
}
.viewer-overlay .end-card button:hover {
  background: #000c;
}
.viewer-overlay .end-card button .btn-title {
  font-weight: 600;
}
.viewer-overlay .end-card button .btn-sub {
  font-size: 0.84em;
  opacity: 0.8;
}
.viewer-overlay .end-card button.btn-primary {
  border-color: #fdb300;
  background: #fdb300;
  color: #111;
}
.viewer-overlay .end-card button.btn-primary .btn-sub {
  opacity: 0.75;
}
.viewer-overlay .end-card button.btn-primary:hover {
  background: #ffd166;
  color: #111;
}
.viewer-overlay .end-card button.btn-muted {
  border-color: #fff6;
  color: #ddd;
}
.viewer-overlay .end-card button.btn-muted:hover {
  background: #000c;
  color: #fff;
}
.viewer-overlay .end-card button.btn-night {
  border-color: #6fb3e080;
  color: #9ecbff;
}
.viewer-overlay .end-card button.btn-night:hover {
  background: #12212c;
  color: #d4ecff;
  border-color: #6fb3e0;
}
.viewer-overlay .end-card button.btn-branch {
  border-color: #fff6;
  color: #ddd;
}
.viewer-overlay .end-card button.btn-branch.is-main {
  border-color: #fdb300c0;
  color: #fff;
}
.viewer-overlay .end-card button.btn-branch.is-alternate {
  border-color: #fff6;
  color: #ddd;
}
.viewer-overlay .end-card .end-footer-actions {
  margin-top: 1em;
  padding-top: 0.65em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .end-card .end-footer-actions button {
  width: auto;
  flex: 1 1 auto;
  padding: 0.4em 0.7em;
  font-size: 0.78em;
}
.viewer-overlay .end-media {
  display: flex;
  flex-direction: column;
  gap: 0.4em;
}
.viewer-overlay .end-card .end-media-link {
  display: flex;
  align-items: center;
  gap: 0.65em;
  width: 100%;
  padding: 0.5em 0.7em;
  border: 1px solid #fdb300aa;
  background: #1b170c;
  color: #fff;
  font: inherit;
  font-size: 0.88em;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.viewer-overlay .end-card .end-media-link.youtube-offline {
  filter: grayscale(1);
  opacity: 0.45;
  cursor: not-allowed;
}
.viewer-overlay .end-card .end-media-link:hover {
  background: #fdb3001f;
  border-color: #fdb300;
}
.viewer-overlay .end-card .end-media-link:focus-visible {
  outline: 2px solid #fdb300;
  outline-offset: 2px;
  border-color: #fdb300;
  background: #fdb3001f;
}
.viewer-overlay .end-media-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 1.8em;
  height: 1.8em;
  color: #fdb300;
}
.viewer-overlay .end-media-icon svg {
  width: 1.35em;
  height: 1.35em;
}
.viewer-overlay .end-media-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}
.viewer-overlay .end-media-copy .btn-sub {
  font-size: 0.8em;
  opacity: 0.75;
}
.viewer-overlay .end-media-open {
  flex: none;
  width: 1.05em;
  height: 1.05em;
  color: #fdb300;
}
.viewer-overlay .overlay-next-game {
  margin-top: 1em;
  padding-top: 0.6em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .overlay-next-game-art {
  display: block;
  width: 100%;
  max-height: 92px;
  object-fit: cover;
  margin-bottom: 0.6em;
  border: 1px solid #ffffff22;
}
.viewer-overlay .overlay-next-game a {
  display: inline-block;
  color: #fdb300;
  border: 1px solid #fdb300c0;
  padding: 0.35em 0.7em;
  text-decoration: none;
}
.viewer-overlay .overlay-next-game a:hover {
  background: #fdb30022;
}
</style>
