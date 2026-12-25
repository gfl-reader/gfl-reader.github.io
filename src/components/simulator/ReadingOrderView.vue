<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch,
} from 'vue';
import { PlayCircleFilled } from '@vicons/material';

import type { Chapter, ChapterType } from '../../types/assets';
import { chapterNodes, navigation } from '../../story/navigation';
import {
  READING_ORDER_BONUS_SAGA, READING_ORDER_SAGAS, mandatoryReadingKeys, mangaBundleKeys,
  nextUnfinishedReadingEntry, type ResolvedReadingEntry,
} from '../../story/readingOrder';
import { weightedReadingProgress } from '../../story/readingProgress';
import {
  isMediaPlayed, isStoryRead, nodeStatsFor, progress, setStoriesRead, statsFor,
} from '../../story/progress';
import { unfinishedReadingTarget } from '../../story/readingCheckpoint';
import { settings } from '../../story/settings';
import { useInstallPrompt } from '../../story/pwa';
import {
  chapterCardKicker, chapterCardTitle, readingEntryKicker, readingEntryTitle,
  readingEntryIsSideBranch,
} from '../../story/display';
import {
  COLLECTION_FACE_WIDTH_CQW, collectionCoverForStory, collectionPortraitForStory,
  coverForChapter, coverForChapters, cropForChapter, modDollForChapter,
} from '../../story/covers';
import StoryCard from './StoryCard.vue';
import {
  eventMediaForChapter, eventStartLinks, finaleMediaLinks, type EventMediaLink,
} from '../../story/eventMedia';
import type { StorySection } from './chapterLabels';
import {
  HOME_SKIN_CARDS, HOME_TABS, homeLibraryChapters,
} from '../../story/homeCatalog';
import { exportBackupData, importBackupData } from '../../story/backup';
import {
  offlineChapters, preloadChapter, preloadChapters, removeOfflineChapters,
} from '../../story/offline';

const props = defineProps<{
  activeTab: StorySection,
}>();
const {
  canPrompt, ios, standalone, dismissed, installed, install, dismiss,
} = useInstallPrompt();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'select', key: string): void,
  /** Dedicated PV/ED button: play the media without continuing into the chapter. */
  (event: 'open-media', key: string): void,
  (event: 'resume', key: string): void,
  (event: 'open-menu'): void,
  (event: 'open-map', ep: string): void,
  (event: 'update:activeTab', tab: StorySection): void,
}>();

const TABS = HOME_TABS;

const activeTab = computed({
  get: () => props.activeTab,
  set: (tab: StorySection) => emit('update:activeTab', tab),
});
const COLLECTION_TABS: StorySection[] = [
  'anniversary', 'anniversary3', 'anniversary4', 'anniversary5', 'help',
];
const expandedChapter = shallowRef<Chapter>();
const isCollectionTab = computed(() => COLLECTION_TABS.includes(activeTab.value as StorySection));
const expandedEntries = computed(() => {
  if (!expandedChapter.value) {
    return [];
  }
  const entries = navigation.entriesForChapter(expandedChapter.value);
  if (!isCollectionTab.value) {
    return entries;
  }
  return [...entries].sort((left, right) => (
    left.story.name.localeCompare(right.story.name, 'en', {
      sensitivity: 'base',
      numeric: true,
    })
  ));
});
watch(activeTab, () => { expandedChapter.value = undefined; });

const skinCards = computed(() => {
  if (activeTab.value !== 'skin') {
    return [];
  }
  return HOME_SKIN_CARDS;
});

const sagas = computed(() => READING_ORDER_SAGAS.map((name, index) => ({
  name,
  index,
  entries: navigation.readingOrder.filter((entry) => entry.saga === name),
})).filter((saga) => saga.entries.length > 0));
const arcSagas = computed(() => sagas.value.filter((saga) => (
  saga.name !== READING_ORDER_BONUS_SAGA
)));
const bonusSaga = computed(() => sagas.value.find((saga) => (
  saga.name === READING_ORDER_BONUS_SAGA
)));

const mangaArcKeys = computed(() => mangaBundleKeys(navigation.readingOrder));
const mangaArcRead = computed(() => (
  mangaArcKeys.value.length > 0 && mangaArcKeys.value.every((key) => isStoryRead(key))
));
function markMangaArcRead() {
  if (mangaArcKeys.value.length > 0) {
    setStoriesRead(mangaArcKeys.value, true);
  }
}

const libraryChapters = computed(() => {
  if (activeTab.value === 'reading') {
    return [];
  }
  return homeLibraryChapters(activeTab.value);
});

const activeTabLabel = computed(() => (
  TABS.find((tab) => tab.key === activeTab.value)?.label ?? ''
));

const overallProgress = computed(() => weightedReadingProgress(
  mandatoryReadingKeys(navigation.readingOrder),
  isStoryRead,
  settings.language,
));
const readingPercent = computed(() => overallProgress.value.percent);
const homeImportInput = ref<HTMLInputElement>();
const homeBackupMessage = ref('');

function exportData() {
  exportBackupData();
  homeBackupMessage.value = 'Backup exported.';
}

async function importData(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) {
    return;
  }
  const result = await importBackupData(file);
  homeBackupMessage.value = result.message;
  input.value = '';
}

const resumeKey = computed(() => {
  if (progress.lastStory) {
    return progress.lastStory;
  }
  const latest = Object.entries(progress.stories)
    .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))[0];
  return latest?.[0];
});
const resumeRecord = computed(() => (
  resumeKey.value ? progress.stories[resumeKey.value] : undefined
));
const resumeEntry = computed(() => (
  resumeKey.value ? navigation.getEntry(resumeKey.value) : undefined
));
const canResume = computed(() => !!resumeKey.value && !!resumeEntry.value);
const resumeTitle = computed(() => resumeEntry.value?.title ?? resumeKey.value ?? '');
const resumeTarget = computed(() => {
  const entry = resumeEntry.value;
  if (!entry) {
    return undefined;
  }
  const flowKeys = navigation.flowOrderForChapter(entry.chapter)
    .map((item) => item.key);
  return unfinishedReadingTarget(flowKeys, progress.stories);
});
const resumeReadingEntry = computed(() => (
  resumeEntry.value
    ? navigation.readingEntryForChapter(resumeEntry.value.chapter)
    : undefined
));
const nextUnfinishedChapter = computed(() => {
  // The chapter offered as Resume is already represented by that button;
  // Next chapter targets the next unfinished mandatory chapter in reading order.
  const skip = resumeTarget.value ? resumeReadingEntry.value : undefined;
  const entry = nextUnfinishedReadingEntry(navigation.readingOrder, isStoryRead, skip);
  if (!entry) {
    return undefined;
  }
  const unread = navigation.firstKeyOfReadingEntry(entry, isStoryRead)
    ?? entry.keys[0];
  const chapter = entry.chapters[0];
  const startMedia = chapter
    ? eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))
    : undefined;
  const untouched = !entry.keys.some((key) => isStoryRead(key));
  const useStart = untouched && startMedia !== undefined;
  return {
    key: useStart ? startMedia.key : unread,
    title: useStart ? startMedia.title : navigation.getEntry(unread)?.title ?? unread,
    index: entry.index,
  };
});

function stripHtml(html: string) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent ?? '';
}

const resumePreview = computed(() => {
  const text = resumeRecord.value?.snapshot?.text;
  return text ? stripHtml(text) : '';
});

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function percent(keys: string[]) {
  return weightedReadingProgress(keys, isStoryRead, settings.language).percent;
}

/** Card stage counter: visible story nodes rather than individual script files. */
function nodeStats(chapters: Chapter[]) {
  return nodeStatsFor(chapters.flatMap((chapter) => (
    chapterNodes(chapter).map((node) => node.files)
  )));
}

function chapterPercent(chapter: Chapter) {
  if (isCollectionTab.value) {
    const stats = nodeStats([chapter]);
    return stats.total > 0 ? Math.round((stats.read / stats.total) * 100) : 0;
  }
  return percent(navigation.chapterKeys(chapter));
}

function allRead(keys: string[]) {
  const stats = statsFor(keys);
  return stats.total > 0 && stats.read === stats.total;
}

function toggleRead(keys: string[]) {
  if (keys.length > 0) {
    setStoriesRead(keys, !allRead(keys));
  }
}

function openKeys(keys: string[], chapter?: Chapter) {
  if (keys.length === 0) {
    return;
  }
  const wasAllRead = allRead(keys);
  const startMedia = chapter
    ? eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))
    : undefined;
  const untouched = !keys.some((key) => isStoryRead(key));
  if (wasAllRead) {
    setStoriesRead(keys, false);
  }
  // Reopening an unfinished chapter continues where it was left: the latest
  // unfinished node with a saved cursor is restored by the reader, or the
  // first unread node starts when only completed nodes exist. A fresh/reset
  // event starts with its first unplayed PV; once watched, the PV is skipped
  // and the chapter opens straight at its first stage node.
  const flowKeys = chapter
    ? navigation.flowOrderForChapter(chapter).map((entry) => entry.key)
    : keys;
  const unfinished = unfinishedReadingTarget(flowKeys, progress.stories);
  if (unfinished) {
    emit('select', unfinished.key);
    return;
  }
  const start = startMedia && (untouched || wasAllRead) ? startMedia.key : undefined;
  let firstNode: string | undefined;
  if (chapter) {
    firstNode = navigation.chapterStartKey(chapter);
  } else if (keys.length > 0) {
    firstNode = navigation.storyStartKey(keys[0]);
  }
  const key = start ?? firstNode;
  if (key) {
    emit('select', key);
  }
}

function entryKicker(entry: ResolvedReadingEntry): string {
  return entry.chapters.length > 0 ? readingEntryKicker(entry) : 'Not available yet';
}

function entryMedia(entry: ResolvedReadingEntry): EventMediaLink[] {
  const chapter = entry.chapters[0];
  if (!chapter) {
    return [];
  }
  const media = eventMediaForChapter(chapter.name);
  return [...media.start, ...media.end];
}

function chapterMedia(chapter: Chapter): EventMediaLink[] {
  const media = eventMediaForChapter(chapter.name);
  return [...media.start, ...media.end];
}

const finaleLinks = computed(() => finaleMediaLinks());

function finaleButtonLabel(media: EventMediaLink): string {
  return media.kind === 'pv' ? 'Bonus: Finale PV' : media.title;
}

function openEntry(entry: ResolvedReadingEntry) {
  openKeys(entry.keys, entry.chapters[0]);
}

function openChapter(chapter: Chapter) {
  if (isCollectionTab.value) {
    expandedChapter.value = chapter;
    return;
  }
  const entries = navigation.entriesForChapter(chapter);
  openKeys(entries.map((e) => e.key), chapter);
}

function chapterBadge(chapter: Chapter) {
  return resumeKey.value && navigation.chapterKeys(chapter).includes(resumeKey.value)
    ? 'Last read'
    : undefined;
}
function offlineSlot(chapter: Chapter) {
  return `${activeTab.value}:${chapter.name}`;
}
function offlineStatus(chapter: Chapter) {
  return offlineChapters[offlineSlot(chapter)]?.status;
}
function offlineProgress(chapter: Chapter) {
  const state = offlineChapters[offlineSlot(chapter)];
  return state ? `${state.done}/${state.total}` : undefined;
}
function toggleOffline(chapter: Chapter) {
  const slotKey = offlineSlot(chapter);
  if (offlineChapters[slotKey]?.status === 'saved') {
    removeOfflineChapters(slotKey, [chapter], navigation.chapterKeys(chapter));
    return;
  }
  preloadChapter(slotKey, chapter, navigation.chapterKeys(chapter));
}
function entryOfflineSlot(entry: ResolvedReadingEntry) {
  return `reading:${entry.index}`;
}
function entryOfflineStatus(entry: ResolvedReadingEntry) {
  return offlineChapters[entryOfflineSlot(entry)]?.status;
}
function entryOfflineProgress(entry: ResolvedReadingEntry) {
  const state = offlineChapters[entryOfflineSlot(entry)];
  return state ? `${state.done}/${state.total}` : undefined;
}
function toggleEntryOffline(entry: ResolvedReadingEntry) {
  const slotKey = entryOfflineSlot(entry);
  if (offlineChapters[slotKey]?.status === 'saved') {
    removeOfflineChapters(slotKey, entry.chapters, entry.keys);
    return;
  }
  preloadChapters(slotKey, entry.chapters, entry.keys);
}

function coverOfChapters(chapters: Chapter[]) {
  return coverForChapters(chapters);
}

function coverOfChapter(chapter: Chapter) {
  return coverForChapter(chapter);
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function scrollToNextUnread(index: number) {
  const element = document.getElementById(`reading-entry-${index}`);
  const container = document.querySelector('.reading-home');
  if (!element || !(container instanceof HTMLElement)) {
    return;
  }
  const header = document.querySelector('.reading-topbar')?.getBoundingClientRect().height ?? 0;
  const offset = element.getBoundingClientRect().top - container.getBoundingClientRect().top;
  const top = container.scrollTop + offset - header - 150;
  container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

const resumeNextButton = ref<HTMLElement>();
const topNextButtonVisible = ref(false);
let homeScrollContainer: HTMLElement | null = null;
let stopInitialPosition: (() => void) | undefined;

/** Bring the last-read card near the top of the home viewport (below sticky chrome). */
function positionHomeAtLastRead() {
  const container = homeScrollContainer;
  if (!container || !resumeKey.value) {
    return;
  }
  const target = container.querySelector<HTMLElement>('[data-last-read="true"]');
  if (!target) {
    return;
  }
  const topbar = container.querySelector<HTMLElement>('.reading-topbar');
  const stickyHeader = topbar && getComputedStyle(topbar).position === 'sticky'
    ? topbar.getBoundingClientRect().height
    : 0;
  const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
  container.scrollTop = Math.max(0, container.scrollTop + offset - stickyHeader - 140);
}

const showFloatingNext = computed(() => !!nextUnfinishedChapter.value && !(
  canResume.value && topNextButtonVisible.value
));
const floatingNext = computed(() => (
  showFloatingNext.value ? nextUnfinishedChapter.value : undefined
));

function updateTopNextVisibility() {
  const element = resumeNextButton.value;
  if (!element) {
    topNextButtonVisible.value = false;
    return;
  }
  const rect = element.getBoundingClientRect();
  topNextButtonVisible.value = rect.bottom > 8 && rect.top < window.innerHeight - 8;
}

function bindHomeScroll() {
  homeScrollContainer = document.querySelector('.reading-home');
  homeScrollContainer?.addEventListener('scroll', updateTopNextVisibility, { passive: true });
  window.addEventListener('resize', updateTopNextVisibility);
  nextTick(() => {
    updateTopNextVisibility();
    positionHomeAtLastRead();
    const container = homeScrollContainer;
    const content = container?.querySelector<HTMLElement>('.reading-body, .library-body');
    if (!container || !content || !resumeKey.value) {
      return;
    }
    // Keep the card anchored if the install banner or lazy cover images settle
    // just after mount; stop as soon as the reader starts scrolling themselves.
    let active = true;
    const reposition = () => {
      if (active) {
        positionHomeAtLastRead();
        updateTopNextVisibility();
      }
    };
    let observer: ResizeObserver | undefined;
    const stop = () => {
      active = false;
      observer?.disconnect();
      container.removeEventListener('wheel', stop);
      container.removeEventListener('touchstart', stop);
      container.removeEventListener('pointerdown', stop);
      stopInitialPosition = undefined;
    };
    observer = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(reposition);
    observer?.observe(content);
    container.addEventListener('wheel', stop, { passive: true });
    container.addEventListener('touchstart', stop, { passive: true });
    container.addEventListener('pointerdown', stop, { passive: true });
    stopInitialPosition = stop;
    requestAnimationFrame(reposition);
    window.setTimeout(reposition, 150);
  });
}

onMounted(bindHomeScroll);
onUnmounted(() => {
  stopInitialPosition?.();
  homeScrollContainer?.removeEventListener('scroll', updateTopNextVisibility);
  window.removeEventListener('resize', updateTopNextVisibility);
});
watch([canResume, resumeTarget, nextUnfinishedChapter], () => {
  nextTick(updateTopNextVisibility);
}, { flush: 'post' });

function resume() {
  if (resumeTarget.value) {
    emit('resume', resumeTarget.value.key);
  }
}
</script>

<template>
  <div class="reading-home">
    <header class="reading-topbar">
      <div class="topbar-row">
        <div class="brand">
          <div>
            <div class="brand-title">
              <img class="brand-wordmark" src="/covers/gfl1-logo.png"
                alt="Girls' Frontline" />
              <span>READER</span>
            </div>
            <p>Tololo best girl &middot; {{ readingPercent }}% read</p>
          </div>
        </div>
        <div class="topbar-actions">
          <div class="topbar-stores">
            <span class="home-store-label">Play the game on:</span>
            <a class="home-data-button home-store-link"
              href="https://store.steampowered.com/app/3887700/Girls_Frontline/"
              target="_blank" rel="noopener" title="Girls' Frontline on Steam">Steam</a>
            <a class="home-data-button home-store-link"
              href="https://play.google.com/store/apps/details?id=com.sunborn.girlsfrontline.en"
              target="_blank" rel="noopener" title="Girls' Frontline on Google Play">Google Play</a>
            <a class="home-data-button home-store-link"
              href="https://apps.apple.com/us/app/girls-frontline/id1313126006"
              target="_blank" rel="noopener" title="Girls' Frontline on the App Store">App Store</a>
          </div>
          <button class="home-data-button" @click="exportData">Export data</button>
          <button class="home-data-button" @click="homeImportInput?.click()">Import data</button>
          <input ref="homeImportInput" class="home-file" type="file"
            accept="application/json,.json" @change="importData" />
          <span v-if="homeBackupMessage" class="home-data-message">{{ homeBackupMessage }}</span>
          <div class="language-toggle compact">
            <button :class="{ active: settings.language === 'en' }"
              @click="settings.language = 'en'">EN</button>
            <button :class="{ active: settings.language === 'zh' }"
              @click="settings.language = 'zh'">中</button>
          </div>
        </div>
      </div>
      <nav class="topbar-tabs">
        <button v-for="tab in TABS" :key="tab.key" class="tab"
          :class="{ active: activeTab === tab.key }" @click="activeTab = tab.key">
          {{ tab.label }}
        </button>
      </nav>
    </header>

    <div v-if="activeTab === 'reading'" class="reading-body">
      <nav class="reading-nav">
        <button v-if="canResume" class="nav-item" @click="scrollTo('reading-continue')">
          00 Continue
        </button>
        <button v-for="saga in sagas" :key="saga.name" class="nav-item"
          @click="scrollTo(`reading-saga-${saga.index}`)">
          {{ pad(saga.index + 1) }} {{ saga.name }}
        </button>
      </nav>

      <main class="reading-main">
        <section v-if="!dismissed && !installed && !standalone && (canPrompt || ios)"
          class="install-banner">
          <div class="install-info">
            <span class="install-kicker">Progressive web app</span>
            <h3>Install GFL1 Reader on your device</h3>
            <p v-if="canPrompt">
              Add the reader to your home screen or desktop for a full-screen,
              app-like experience that also works offline for chapters you have downloaded.
            </p>
            <p v-else>
              On iPhone or iPad, open this page in Safari, tap the Share button,
              then choose <strong>Add to Home Screen</strong>.
            </p>
          </div>
          <div class="install-actions">
            <button v-if="canPrompt" class="primary" @click="install">Install app</button>
            <button class="secondary" @click="dismiss">Not now</button>
          </div>
        </section>

        <section v-if="canResume" id="reading-continue" class="reading-resume">
          <div class="resume-info">
            <span class="resume-label">
              {{ resumeTarget ? 'Continue reading' : 'Last read' }}
            </span>
            <h3>{{ resumeTitle }}</h3>
            <p v-if="resumePreview" class="resume-text">{{ resumePreview }}</p>
          </div>
          <div class="resume-actions">
            <button v-if="resumeTarget" class="primary" @click="resume">
              <play-circle-filled class="resume-icon" />
              Resume
            </button>
            <button v-if="nextUnfinishedChapter" ref="resumeNextButton"
              :class="resumeTarget ? 'secondary' : 'primary'"
              @click="scrollToNextUnread(nextUnfinishedChapter.index)">
              <span>Next chapter</span>
              <span class="resume-arrow chapter-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7" /></svg>
              </span>
            </button>
          </div>
        </section>

        <section v-for="saga in arcSagas" :key="saga.name" class="reading-saga">
          <header :id="`reading-saga-${saga.index}`" class="saga-heading">
            <span class="saga-index">{{ pad(saga.index + 1) }}</span>
            <div class="saga-titles">
              <h2>{{ saga.name }}</h2>
            </div>
            <span class="saga-count">{{ saga.entries.length }} entries</span>
          </header>
          <aside v-if="saga.name === 'Sangvis Ferri Arc'" class="manga-notice">
            <img class="manga-cover" src="/covers/manga-sangvis-ferri.jpg"
              alt="Girls' Frontline manga cover" loading="lazy" />
            <div class="manga-info">
              <h3>Sangvis Ferri Arc is available as an official manga</h3>
              <p>
                You can read the official Girls' Frontline manga on MangaDex for an
              alternative way to experience the Sangvis Ferri Arc.
              </p>
              <div class="manga-actions">
                <a class="manga-link"
                  href="https://mangadex.org/title/f677ba49-3348-4922-a772-f402a8aa0fb7/girls-frontline"
                  target="_blank" rel="noopener">Read on MangaDex</a>
                <button v-if="!mangaArcRead" class="manga-read-button" @click="markMangaArcRead">
                  I read the manga
                </button>
              </div>
            </div>
          </aside>
          <div class="timeline">
            <story-card v-for="entry in saga.entries" :key="entry.index"
              :id="`reading-entry-${entry.index}`"
              :variant="readingEntryIsSideBranch(entry) ? 'branch' : 'main'"
              :data-last-read="resumeKey && entry.keys.includes(resumeKey) ? 'true' : undefined"
              :badge="resumeKey && entry.keys.includes(resumeKey) ? 'Last read' : undefined"
              :kicker="entryKicker(entry)"
              :title="readingEntryTitle(entry)"
              :cover="coverOfChapters(entry.chapters)"
              :cover-crop="entry.chapters[0] ? cropForChapter(entry.chapters[0]) : undefined"
              :doll="entry.chapters[0] ? modDollForChapter(entry.chapters[0]) : undefined"
              :media="entryMedia(entry)"
              :percent="percent(entry.keys)"
              :read-count="nodeStats(entry.chapters).read"
              :total="nodeStats(entry.chapters).total"
              :read="allRead(entry.keys)"
              :disabled="entry.chapters.length === 0"
              :show-offline="entry.chapters.length > 0"
              :offline-status="entryOfflineStatus(entry)"
              :offline-progress="entryOfflineProgress(entry)"
              @open="openEntry(entry)"
              @open-media="emit('open-media', $event.key)"
              @toggle-offline="toggleEntryOffline(entry)"
              @toggle-read="toggleRead(entry.keys)">
            </story-card>
          </div>
        </section>

        <section v-if="finaleLinks.length > 0" class="reading-finale">
          <button v-for="media in finaleLinks" :key="media.key" type="button"
            class="finale-media-button" @click="emit('open-media', media.key)">
            <play-circle-filled aria-hidden="true" />
            <span>{{ finaleButtonLabel(media) }}</span>
          </button>
        </section>

        <footer class="reading-next-game">
          <img class="next-game-art" src="/covers/gfl2-exilium.jpg"
            alt="Girls' Frontline 2: Exilium key art" loading="lazy" />
          <div>
            <span class="reading-next-kicker">Sequel</span>
            <h2>Girls' Frontline 2: Exilium</h2>
            <p>The story continues in Girls' Frontline 2.</p>
          </div>
          <a href="https://ogas.app/gf2/story/" target="_blank" rel="noopener">
            Open the GFL2 reader
          </a>
        </footer>

        <section v-if="bonusSaga" class="reading-saga reading-bonus-saga">
          <header :id="`reading-saga-${bonusSaga.index}`" class="saga-heading">
            <span class="saga-index">{{ pad(bonusSaga.index + 1) }}</span>
            <div class="saga-titles">
              <span class="saga-kicker">Bonus</span>
              <h2>{{ bonusSaga.name }}</h2>
            </div>
            <span class="saga-count">{{ bonusSaga.entries.length }} entries</span>
          </header>
          <div class="timeline">
            <story-card v-for="entry in bonusSaga.entries" :key="entry.index"
              :id="`reading-entry-${entry.index}`"
              :variant="readingEntryIsSideBranch(entry) ? 'branch' : 'main'"
              :data-last-read="resumeKey && entry.keys.includes(resumeKey) ? 'true' : undefined"
              :badge="resumeKey && entry.keys.includes(resumeKey) ? 'Last read' : undefined"
              :kicker="entryKicker(entry)"
              :title="readingEntryTitle(entry)"
              :cover="coverOfChapters(entry.chapters)"
              :cover-crop="entry.chapters[0] ? cropForChapter(entry.chapters[0]) : undefined"
              :doll="entry.chapters[0] ? modDollForChapter(entry.chapters[0]) : undefined"
              :media="entryMedia(entry)"
              :percent="percent(entry.keys)"
              :read-count="nodeStats(entry.chapters).read"
              :total="nodeStats(entry.chapters).total"
              :read="allRead(entry.keys)"
              :disabled="entry.chapters.length === 0"
              :show-offline="entry.chapters.length > 0"
              :offline-status="entryOfflineStatus(entry)"
              :offline-progress="entryOfflineProgress(entry)"
              @open="openEntry(entry)"
              @open-media="emit('open-media', $event.key)"
              @toggle-offline="toggleEntryOffline(entry)"
              @toggle-read="toggleRead(entry.keys)">
            </story-card>
          </div>
        </section>

        <section class="reading-about">
          <h2>About</h2>
          <p>
            An unofficial story reader for
            <a href="https://gf.sunborngame.com/" target="_blank" rel="noopener">Girls' Frontline</a>
            (also known as Dolls' Frontline), developed by MICA Team. It is not
            affiliated with MICA Team or Sunborn.
          </p>
          <p>
            The reader is built on top of
            <a href="https://github.com/gudzpoz/gfStory" target="_blank" rel="noopener">gfStory</a>
            by gudzpoz with
            <a href="https://github.com/shiropantsu/gfStory-en" target="_blank" rel="noopener">shiropantsu's</a>,
            <a href="https://github.com/yutsuku/gfStory-en" target="_blank" rel="noopener">moh's</a>
            and
            <a href="https://github.com/mnpqraven/gfStory-en" target="_blank" rel="noopener">mnpqraven's</a>
            forks works. This project additionally replicates the original reading
            experience with all of its' effects, transitions and such and targets
            to provide the ideal and faithful reading experience.
          </p>
          <p>
            The story scripts, backgrounds, audio, effects and other assets are
            sourced from the game (the sources include
            <a href="https://gfl.amaryllisworks.pw/" target="_blank" rel="noopener">Cutscene Interpreter</a>,
            <a href="https://elmolibrary.com/" target="_blank" rel="noopener">Elmo Library</a>
            and <a href="https://iopwiki.com/wiki" target="_blank" rel="noopener">IOP Wiki</a>).
            The reading order is a community
            recommendation and is based on release order and contextual
            relevance, not an official order - things like 8.5 being placed after
            9 are on purpose.
          </p>
          <p class="reading-about-links">
            <a href="https://iopwiki.com/wiki" target="_blank" rel="noopener">IOP Wiki</a>
            <a href="https://gf2-bbs.sunborngame.com/threadInfo?id=4511"
              target="_blank" rel="noopener">Forum thread (CN)</a>
            <a href="https://nga.178.com/read.php?tid=37662006&rand=406"
              target="_blank" rel="noopener">NGA reading guide (CN)</a>
            <a href="./covers.html" target="_blank" rel="noopener">Cover audit &amp; editor</a>
          </p>
        </section>
      </main>
      <button v-if="floatingNext"
        class="next-unread-fab" :title="`Next unread: ${floatingNext.title}`"
        :aria-label="`Next unread: ${floatingNext.title}`"
        @click="scrollToNextUnread(floatingNext.index)">
        <span class="next-unread-label">Next chapter</span>
        <span class="next-unread-arrow chapter-arrow" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 4v15m0 0l-6-6m6 6l6-6" /></svg>
        </span>
      </button>
    </div>

    <div v-else class="library-body">
      <header class="library-heading">
        <span class="library-kicker">Library</span>
        <h2>{{ activeTabLabel }}</h2>
        <p v-if="activeTab === 'skin'">{{ skinCards.length }} skins</p>
      </header>
      <div v-if="activeTab === 'skin'" class="timeline side-timeline library-timeline">
        <story-card v-for="skin in skinCards" :key="skin.key"
          :data-last-read="resumeKey === skin.key ? 'true' : undefined"
          :badge="resumeKey === skin.key ? 'Last read' : undefined"
          variant="skin"
          :kicker="skin.chapter"
          :title="skin.title"
          :art="skin.url"
          :percent="isStoryRead(skin.key) ? 100 : 0"
          :read-count="isStoryRead(skin.key) ? 1 : 0"
          :total="1"
          :read="isStoryRead(skin.key)"
          @open="emit('select', skin.key)"
          @toggle-read="toggleRead([skin.key])">
        </story-card>
      </div>
      <div v-else-if="expandedChapter && isCollectionTab"
        class="timeline side-timeline library-timeline">
        <button class="collection-back" @click="expandedChapter = undefined">
          &larr; {{ chapterCardTitle(expandedChapter, activeTab as ChapterType) }}
        </button>
        <story-card v-for="entry in expandedEntries" :key="entry.key"
          :data-last-read="resumeKey === entry.key ? 'true' : undefined"
          variant="skin"
          :kicker="chapterCardTitle(expandedChapter, activeTab as ChapterType)"
          :title="entry.story.name"
          :cover="collectionCoverForStory(entry.key) ?? coverOfChapter(expandedChapter)"
          :art="collectionPortraitForStory(entry.key)"
          :art-face-width="COLLECTION_FACE_WIDTH_CQW"
          art-overflow
          :percent="isStoryRead(entry.key) ? 100 : 0"
          :read-count="isStoryRead(entry.key) ? 1 : 0"
          :total="1"
          :read="isStoryRead(entry.key)"
          @open="emit('select', entry.key)"
          @toggle-read="toggleRead([entry.key])">
        </story-card>
      </div>
      <div v-else class="timeline side-timeline library-timeline">
        <story-card v-for="chapter in libraryChapters" :key="chapter.name"
          :data-last-read="chapterBadge(chapter) ? 'true' : undefined"
          :badge="chapterBadge(chapter)"
          variant="side"
          :kicker="chapterCardKicker(chapter, activeTab as ChapterType)"
          :title="chapterCardTitle(chapter, activeTab as ChapterType)"
          :cover="coverOfChapter(chapter)"
          :cover-crop="cropForChapter(chapter)"
          :doll="modDollForChapter(chapter)"
          :media="chapterMedia(chapter)"
          :percent="chapterPercent(chapter)"
          :read-count="nodeStats([chapter]).read"
          :total="nodeStats([chapter]).total"
          :read="allRead(navigation.chapterKeys(chapter))"
          show-offline
          :offline-status="offlineStatus(chapter)"
          :offline-progress="offlineProgress(chapter)"
          @open="openChapter(chapter)"
          @open-media="emit('open-media', $event.key)"
          @toggle-offline="toggleOffline(chapter)"
          @toggle-read="toggleRead(navigation.chapterKeys(chapter))">
        </story-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reading-home {
  height: 100vh;
  overflow-y: auto;
  background: #0b0b0d;
  color: #e8e8ea;
  font-family: 'Noto Sans SC', sans-serif;
}
.reading-topbar {
  position: sticky;
  top: 0;
  z-index: 4;
  padding: 0.8em clamp(1em, 4vw, 3em) 0;
  background: #0b0b0dee;
  backdrop-filter: blur(6px);
  border-bottom: 1px solid #ffffff12;
}
.topbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1em;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.7em;
}
.brand-title {
  display: flex;
  align-items: center;
  gap: 0.5em;
}
.brand-wordmark {
  height: 1.65em;
  width: auto;
  display: block;
}
.brand-title span {
  color: #f4f4f5;
  font-size: 1.7em;
  font-weight: 800;
  letter-spacing: 0.1em;
  line-height: 1;
}
.reading-topbar h1 {
  margin: 0;
  font-size: 1.2em;
  font-weight: 500;
  letter-spacing: 0.02em;
}
.reading-topbar p {
  margin: 0.1em 0 0;
  font-size: 0.76em;
  color: #ffffffaa;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}
.reading-library {
  background: none;
  color: #e8e8ea;
  border: 1px solid #ff7a0dc0;
  padding: 0.45em 0.8em;
  font-size: 0.85em;
  cursor: pointer;
  white-space: nowrap;
}
.reading-library:hover {
  background: #ff7a0d22;
}
.topbar-actions {
  display: flex;
  align-items: center;
  gap: 0.6em;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.topbar-stores {
  display: flex;
  align-items: center;
  gap: 0.6em;
  flex-wrap: wrap;
  justify-content: flex-end;
  margin-right: 1.1em;
}
.home-data-button {
  background: #ffffff0a;
  color: #e8e8ea;
  border: 1px solid #ffffff2a;
  padding: 0.35em 0.65em;
  font-size: 0.76em;
  font-family: inherit;
  line-height: normal;
  cursor: pointer;
}
.home-store-link {
  display: block;
  text-decoration: none;
}
.home-store-label {
  color: #ffffff99;
  font-size: 0.76em;
  white-space: nowrap;
}
.collection-back {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  margin: 0 0 0.9em 0.2em;
  padding: 0.35em 0.65em;
  background: #ffffff0a;
  color: #e8e8ea;
  border: 1px solid #ffffff2a;
  font-family: inherit;
  font-size: 0.76em;
  cursor: pointer;
}
.collection-back:hover {
  border-color: #ff7a0daa;
  color: #ff7a0d;
}
.home-data-button:hover {
  border-color: #ff7a0daa;
  color: #ff7a0d;
}
.home-file {
  display: none;
}
.home-data-message {
  font-size: 0.72em;
  color: #ff7a0d;
}
.language-toggle {
  display: inline-flex;
  border: 1px solid #ffffff26;
}
.language-toggle button {
  background: none;
  border: none;
  color: #ffffff99;
  padding: 0.25em 0.5em;
  font-size: 0.8em;
  cursor: pointer;
}
.language-toggle button.active {
  background: #ff7a0d;
  color: #111;
}
.topbar-tabs {
  display: flex;
  gap: 1.3em;
  margin-top: 0.8em;
  overflow-x: auto;
  scrollbar-width: none;
}
.topbar-tabs::-webkit-scrollbar {
  display: none;
}
.tab {
  flex: none;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  color: #ffffff88;
  padding: 0.35em 0;
  font-size: 0.8em;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  white-space: nowrap;
}
.tab:hover {
  color: #fff;
}
.tab.active {
  color: #ff7a0d;
  border-bottom-color: #ff7a0d;
}
.reading-body {
  display: flex;
  gap: 2em;
  max-width: 1400px;
  margin: 0 auto;
  padding: 1.5em clamp(1em, 3vw, 2em) 5em;
}
.reading-nav {
  position: sticky;
  top: 130px;
  align-self: flex-start;
  width: 220px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 0.15em;
}
.nav-item {
  text-align: left;
  background: none;
  border: none;
  border-left: 2px solid transparent;
  color: #ffffff99;
  padding: 0.45em 0.7em;
  font-size: 0.78em;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}
.nav-item:hover {
  color: #fff;
  background: #ffffff08;
  border-left-color: #ff7a0d;
}
.reading-main {
  flex: 1;
  min-width: 0;
}
.reading-resume {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1em;
  padding: 1em 1.2em;
  margin-bottom: 2em;
  border: 1px solid #ff7a0d80;
  background: linear-gradient(90deg, #ff7a0d12, transparent 60%);
  scroll-margin-top: 118px;
}
.install-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1em;
  flex-wrap: wrap;
  margin-bottom: 1.2em;
  padding: 0.9em 1.1em;
  border: 1px solid #6fb3e066;
  background: linear-gradient(90deg, #6fb3e014, transparent 65%);
}
.install-info h3 {
  margin: 0.1em 0 0.2em;
  font-size: 1em;
  font-weight: 600;
}
.install-info p {
  margin: 0;
  color: #ffffff8c;
  font-size: 0.82em;
  line-height: 1.5;
}
.install-kicker {
  color: #6fb3e0;
  font-size: 0.68em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.install-actions {
  display: flex;
  gap: 0.5em;
  flex: none;
}
.install-actions .primary {
  background: #6fb3e0;
  color: #0b0b0d;
  border: none;
  padding: 0.5em 0.9em;
  font-size: 0.82em;
  cursor: pointer;
}
.install-actions .secondary {
  background: none;
  border: 1px solid #ffffff33;
  color: #ffffff99;
  padding: 0.5em 0.9em;
  font-size: 0.82em;
  cursor: pointer;
}
.reading-resume h3 {
  margin: 0.1em 0 0.2em;
  font-weight: 500;
}
.resume-label {
  font-size: 0.75em;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #ff7a0d;
}
.resume-text {
  margin: 0;
  opacity: 0.7;
  font-size: 0.88em;
  max-height: 3em;
  overflow: hidden;
}
.reading-resume .primary {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  background: #ff7a0d;
  color: #111;
  border: none;
  padding: 0.55em 1em;
  cursor: pointer;
  white-space: nowrap;
}
.resume-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.6em;
  flex: none;
  flex-wrap: wrap;
}
.reading-resume .secondary {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  background: none;
  color: #e8e8ea;
  border: 1px solid #ffffff40;
  padding: 0.53em 0.98em;
  cursor: pointer;
  white-space: nowrap;
}
.reading-resume .secondary:hover {
  color: #fff;
  border-color: #ff7a0d;
}
.resume-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.05em;
  height: 1.05em;
  margin-left: 0.05em;
  color: inherit;
  line-height: 0;
}
.chapter-arrow svg {
  display: block;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.15s ease;
}
.reading-resume .primary:hover .chapter-arrow svg,
.reading-resume .secondary:hover .chapter-arrow svg {
  transform: translateY(2px);
}
.next-unread-fab {
  position: fixed;
  right: 1.4rem;
  bottom: 1.4rem;
  z-index: 20;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.42rem 0.5rem 0.42rem 1rem;
  border-radius: 0;
  border: 1px solid #ff7a0db8;
  background: linear-gradient(135deg, #17140def, #0b0b0df2);
  color: #f4f4f5;
  font-family: 'Noto Sans SC', sans-serif;
  font-size: 0.82rem;
  letter-spacing: 0.02em;
  cursor: pointer;
  box-shadow: none;
  backdrop-filter: blur(6px);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}
.next-unread-fab:hover {
  border-color: #ff7a0d;
  transform: translateY(-2px);
}
.next-unread-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 50%;
  background: #ffad25;
  color: #0b0b0d;
  font-size: 1rem;
  line-height: 1;
  box-shadow: none;
}
.next-unread-arrow svg {
  width: 1em;
  height: 1em;
  stroke-width: 2.6;
}
.resume-icon {
  width: 1.1em;
  height: 1.1em;
}
.saga-heading {
  display: flex;
  align-items: flex-end;
  gap: 0.9em;
  margin: 3em 0 1.2em;
  padding-top: 1em;
  border-top: 1px solid #ffffff22;
  scroll-margin-top: 130px;
}
.manga-notice {
  display: flex;
  gap: 1em;
  align-items: center;
  margin: 1em 0 1.1em 2.1em;
  padding: 0.8em;
  border: 1px solid #ff7a0d55;
  background: linear-gradient(100deg, #17130b, #121216 70%);
}
.manga-info {
  flex: 1;
  min-width: 0;
}
.manga-cover {
  width: 82px;
  height: 116px;
  object-fit: cover;
  object-position: top center;
  flex: none;
  border: 1px solid #ffffff22;
}
.manga-kicker {
  color: #ff7a0d;
  font-size: 0.66em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.manga-info h3 {
  margin: 0.15em 0 0.3em;
  font-size: 1.05em;
  font-weight: 600;
}
.manga-info p {
  margin: 0 0 0.6em;
  font-size: 0.8em;
  color: #ffffffaa;
  line-height: 1.55;
}
.manga-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55em;
}
.manga-link,
.manga-read-button {
  display: inline-block;
  color: #ff7a0d;
  border: 1px solid #ff7a0daa;
  padding: 0.3em 0.75em;
  background: transparent;
  font-family: inherit;
  font-size: 0.78em;
  line-height: 1.35;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}
.manga-link:hover,
.manga-read-button:hover {
  background: #ff7a0d22;
}
.next-game-art {
  width: 148px;
  height: 84px;
  object-fit: cover;
  flex: none;
  border: 1px solid #ffffff22;
}
.reading-next-game > div {
  flex: 1;
}
.reading-next-game {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1em;
  margin-top: 3em;
  padding: 1.2em 0 0;
  border-top: 1px solid #ffffff22;
}
.reading-next-kicker {
  color: #ff7a0d;
  font-size: 0.7em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.reading-next-game h2 {
  margin: 0.15em 0;
  font-size: 1.2em;
  font-weight: 600;
}
.reading-next-game p {
  margin: 0;
  color: #ffffff66;
  font-size: 0.85em;
}
.reading-next-game a {
  flex: none;
  color: #ff7a0d;
  border: 1px solid #ff7a0dc0;
  padding: 0.5em 0.9em;
  text-decoration: none;
  white-space: nowrap;
}
.reading-next-game a:hover {
  background: #ff7a0d22;
}
.reading-finale {
  display: flex;
  justify-content: center;
  margin-top: 2em;
}
.finale-media-button {
  display: inline-flex;
  align-items: center;
  gap: 0.6em;
  padding: 0.7em 1.25em;
  border: 1px solid #ff7a0daa;
  background: #1b1209;
  color: #ff7a0d;
  font: inherit;
  font-size: 0.95em;
  cursor: pointer;
}
.finale-media-button svg {
  width: 1.4em;
  height: 1.4em;
}
.finale-media-button:hover,
.finale-media-button:focus-visible {
  border-color: #ff7a0d;
  background: #331908;
  color: #ffb066;
  outline: 2px solid #ff7a0daa;
  outline-offset: 2px;
}
.reading-about {
  margin-top: 2.5em;
  padding-top: 1.2em;
  border-top: 1px solid #ffffff14;
  color: #ffffff99;
  font-size: 0.88em;
  max-width: 52em;
}
.reading-about h2 {
  margin: 0 0 0.5em;
  font-size: 0.85em;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ffffffcc;
}
.reading-about p {
  margin: 0 0 0.7em;
  line-height: 1.6;
}
.reading-about a {
  color: #63e2b7;
  text-decoration: none;
}
.reading-about a:hover {
  text-decoration: underline;
}
.reading-about-links {
  display: flex;
  flex-wrap: wrap;
  gap: 1em;
}
.reading-saga:first-of-type .saga-heading {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}
.saga-index {
  font-size: 2.6em;
  line-height: 0.85;
  color: #ffffff2e;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.saga-titles {
  flex: 1;
}
.saga-kicker {
  display: block;
  color: #ff7a0d;
  font-size: 0.7em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  margin-bottom: 0.2em;
}
.saga-heading h2 {
  margin: 0;
  font-size: 1.4em;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
.saga-count {
  color: #ffffff55;
  font-size: 0.75em;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding-bottom: 0.2em;
}
.timeline {
  position: relative;
  padding: 0.4em 0 0.4em 2.4em;
}
.timeline::before {
  content: "";
  position: absolute;
  left: 0.55em;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #ff7a0d;
  opacity: 0.75;
}
.side-timeline::before {
  background: repeating-linear-gradient(to bottom, #6fb3e0 0 6px, transparent 6px 12px);
  opacity: 0.6;
}
.library-body {
  max-width: 1000px;
  margin: 0 auto;
  padding: 2em clamp(1em, 4vw, 3em) 5em;
}
.library-heading {
  margin-bottom: 1.2em;
}
.library-kicker {
  color: #6fb3e0;
  font-size: 0.7em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.library-heading h2 {
  margin: 0.1em 0;
  font-size: 1.6em;
  font-weight: 600;
  text-transform: uppercase;
}
.library-heading p {
  margin: 0;
  color: #ffffff66;
  font-size: 0.8em;
}
@media (max-width: 900px) {
  .reading-body {
    display: block;
  }
  .reading-nav {
    position: static;
    width: auto;
    flex-direction: row;
    flex-wrap: wrap;
    margin-bottom: 1em;
  }
  .nav-item {
    border-left: none;
    border-bottom: 2px solid transparent;
    font-size: 0.72em;
  }
  .reading-topbar p {
    display: none;
  }
  .saga-count {
    display: none;
  }
}

:global(html), :global(body) {
  max-width: 100%;
  overflow-x: hidden;
}
@media (max-width: 700px) {
  .reading-home {
    max-width: 100vw;
    overflow-x: hidden;
  }
  .reading-topbar {
    position: static;
    padding: 0.6em 0.75em 0;
  }
  .topbar-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.45em;
  }
  .brand-title {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.18em;
  }
  .brand-wordmark {
    height: 1.28em;
  }
  .brand-title span {
    font-size: 1.02em;
    letter-spacing: 0.16em;
    line-height: 1;
  }
  .reading-topbar p {
    display: none;
  }
  .topbar-actions {
    width: 100%;
    justify-content: flex-start;
    gap: 0.4em;
  }
  .topbar-stores {
    width: 100%;
    justify-content: flex-start;
    gap: 0.35em;
    margin-right: 0;
  }
  .home-store-label {
    font-size: 0.66em;
  }
  .home-data-button {
    font-size: 0.68em;
    padding: 0.28em 0.45em;
  }
  .language-toggle.compact {
    margin-left: auto;
  }
  .topbar-tabs {
    margin-top: 0.45em;
    gap: 0.9em;
    max-width: 100%;
    overflow-x: auto;
  }
  .tab {
    font-size: 0.72em;
    padding: 0.35em 0;
    white-space: nowrap;
  }
  .reading-body {
    padding: 0.9em 0.8em 4em;
    overflow-x: hidden;
  }
  .reading-nav {
    gap: 0.1em 0.7em;
    margin-bottom: 0.8em;
  }
  .reading-nav .nav-item {
    padding: 0.3em 0.45em;
    font-size: 0.68em;
  }
  .reading-resume {
    flex-wrap: wrap;
    padding: 0.8em;
    gap: 0.6em;
  }
  .reading-resume h3 {
    font-size: 1em;
  }
  .resume-text {
    display: none;
  }
  .install-banner {
    padding: 0.8em;
  }
  .saga-heading {
    margin: 2em 0 0.8em;
  }
  .saga-heading h2 {
    font-size: 1.15em;
  }
  .saga-index {
    font-size: 2em;
  }
  .manga-notice {
    padding: 0.7em;
    gap: 0.6em;
    flex-wrap: wrap;
  }
  .manga-notice img {
    width: 64px;
  }
  .next-unread-fab {
    right: 0.7rem;
    bottom: 0.7rem;
  }
}
</style>
