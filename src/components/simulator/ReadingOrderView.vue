<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch,
} from 'vue';
import { PlayCircleFilled } from '@vicons/material';

import type { Chapter, ChapterType } from '../../types/assets';
import { chapterNodes, navigation, type StoryEntry } from '../../story/navigation';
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
  chapterCardKicker, chapterCardTitle, chapterShortTitle, storyNodeTitle,
  readingEntryKicker, readingEntryTitle, readingEntryIsSideBranch,
} from '../../story/display';
import {
  COLLECTION_FACE_WIDTH_CQW, collectionCoverForStory, collectionPortraitForStory,
  coverForChapter, coverForChapters, cropForChapter, loadCollectionMedia,
  loadFaceAnchors, modDollForChapter,
} from '../../story/covers';
import StoryCard from './StoryCard.vue';
import StorySearch from './StorySearch.vue';
import type { FullTextSearchSelection } from '../../story/fullTextSearch';
import OfflineButton from './OfflineButton.vue';
import DeleteDownloadedButton from './DeleteDownloadedButton.vue';
import TololoLikeButton from './TololoLikeButton.vue';
import PortraitGlowFilterDefs from '../common/PortraitGlowFilterDefs.vue';
import {
  eventMediaForChapter, eventStartLinks, finaleMediaLinks, youtubeVideoId,
  type EventMediaLink,
} from '../../story/eventMedia';
import { offlineMode } from '../../story/onlineStatus';
import { forceLandscapeActive, logicalViewportSize } from '../../story/viewport';
import { showOfflineYoutubeNotice } from '../../story/offlineNotice';
import { chapterCreditsLinks } from '../../story/storyCredits';
import type { StorySection } from './chapterLabels';
import {
  HOME_SKIN_CARDS, HOME_TABS, homeLibraryChapters, type HomeSkinCard,
} from '../../story/homeCatalog';
import { exportBackupData, importBackupData } from '../../story/backup';
import {
  slotHasSavedUnits, slotOfflineProgress, slotOfflineStatus,
} from '../../story/offlineStatus';
import {
  collectionChapterSavedOffline, readingEntrySavedOffline, slotSavedOffline,
  storyKeySavedOffline,
} from '../../story/offlineAvailability';
import {
  slotRemainingSizeLabel, slotSavedSizeLabel,
} from '../../story/offlineSizes';
import {
  COLLECTION_TABS, arcSlot, arcSlotKey, chapterSlot, chapterSlotKey, collectionEntrySlot,
  collectionEntrySlotKey, entrySlot, entrySlotKey, skinSlot, skinSlotKey, tabSlot,
  tabSlotKey, type OfflineSlot,
} from '../../story/offlineSlots';
import { stripHtml } from '../../story/storyTextLines';

const props = defineProps<{
  activeTab: StorySection,
  autoPositionLastRead?: boolean,
}>();
const {
  canPrompt, ios, standalone, dismissed, installed, install, dismiss,
} = useInstallPrompt();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'select', key: string): void,
  (event: 'search-select', selection: FullTextSearchSelection): void,
  /** Dedicated PV/ED button: play the media without continuing into the chapter. */
  (event: 'open-media', key: string): void,
  (event: 'resume', key: string): void,
  /** The initial homepage mount consumed its one-shot last-read auto-scroll. */
  (event: 'initial-positioned'): void,
  (event: 'open-menu'): void,
  (event: 'open-map', ep: string): void,
  (event: 'update:activeTab', tab: StorySection): void,
}>();

const TABS = HOME_TABS;
const homeSearch = ref('');

function openSearchResult(selection: FullTextSearchSelection) {
  emit('search-select', selection);
}

const activeTab = computed({
  get: () => props.activeTab,
  set: (tab: StorySection) => emit('update:activeTab', tab),
});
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
watch([activeTab, expandedChapter], ([tab, expanded]) => {
  if (tab === 'skin' || (isCollectionTab.value && expanded)) {
    loadFaceAnchors();
  }
  if (isCollectionTab.value && expanded) {
    loadCollectionMedia();
  }
}, { immediate: true });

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

/** Script parts of every visible stage-map node in the given chapters. */
function nodeFilesForChapters(chapters: readonly Chapter[]): string[][] {
  return chapters.flatMap((chapter) => (
    chapterNodes(chapter).map((node) => node.files)
  ));
}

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
const resumeTitle = computed(() => {
  const entry = resumeEntry.value;
  if (!entry) return resumeKey.value ?? '';
  const chapter = chapterCardKicker(entry.chapter, entry.chapterType)
    || chapterShortTitle(entry.chapter.name);
  return `${chapter} - ${storyNodeTitle(entry.chapter.name, entry.story)}`;
});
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
  const entries = offlineMode.value
    ? navigation.readingOrder.filter((item) => readingEntrySavedOffline(item))
    : navigation.readingOrder;
  const entry = nextUnfinishedReadingEntry(entries, isStoryRead, skip);
  if (!entry) {
    return undefined;
  }
  const unread = navigation.firstKeyOfReadingEntry(entry, isStoryRead)
    ?? entry.keys[0];
  const chapter = entry.chapters[0];
  const startMedia = !offlineMode.value && chapter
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

const resumePreview = computed(() => {
  const text = resumeRecord.value?.snapshot?.text;
  return text ? stripHtml(text) : '';
});
const resumeOfflineUnavailable = computed(() => {
  if (!offlineMode.value) {
    return false;
  }
  const key = resumeTarget.value?.key ?? resumeKey.value;
  return key && navigation.getEntry(key) ? !storyKeySavedOffline(key) : false;
});

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** Card progress bar: displayed prose lines read over the total lines. */
function percent(keys: string[]) {
  return weightedReadingProgress(keys, isStoryRead, settings.language).percent;
}

/** Card stage counter: visible story nodes rather than individual script files. */
function nodeStats(chapters: Chapter[]) {
  return nodeStatsFor(nodeFilesForChapters(chapters));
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
  const startMedia = !offlineMode.value && chapter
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
  // and the chapter opens straight at its first stage node. Offline mode skips
  // the online PV outright and starts at the stage node.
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

function entryCredits(entry: ResolvedReadingEntry) {
  return entry.chapters.flatMap((chapter) => chapterCreditsLinks(chapter));
}

function chapterCredits(chapter: Chapter) {
  return chapterCreditsLinks(chapter);
}

const finaleLinks = computed(() => finaleMediaLinks());

function finaleButtonLabel(media: EventMediaLink): string {
  return media.kind === 'pv' ? 'Bonus: Finale PV' : media.title;
}

function isOfflineYoutube(media: EventMediaLink): boolean {
  return offlineMode.value && youtubeVideoId(media.url) !== undefined;
}

function openFinaleMedia(media: EventMediaLink) {
  if (isOfflineYoutube(media)) {
    showOfflineYoutubeNotice({ title: media.title, label: media.label, url: media.url });
    return;
  }
  emit('open-media', media.key);
}

function offlineUnavailable(
  status: ReturnType<typeof slotOfflineStatus>,
  slotKey?: string,
): boolean {
  return offlineMode.value && status !== 'saved'
    && !(slotKey && slotSavedOffline(slotKey));
}

function collectionChapterHasSavedEntry(chapter: Chapter): boolean {
  return collectionChapterSavedOffline(activeTab.value, chapter);
}

function collectionChapterOfflineBlocked(chapter: Chapter): boolean {
  return offlineMode.value && !collectionChapterHasSavedEntry(chapter);
}

function chapterCardOfflineDisabled(chapter: Chapter): boolean {
  if (isCollectionTab.value) {
    return collectionChapterOfflineBlocked(chapter);
  }
  const key = chapterSlotKey(activeTab.value, chapter);
  return offlineUnavailable(slotOfflineStatus(key), key);
}

function openEntry(entry: ResolvedReadingEntry) {
  const key = entrySlotKey(entry);
  if (offlineUnavailable(slotOfflineStatus(key), key)) {
    return;
  }
  openKeys(entry.keys, entry.chapters[0]);
}

function openChapter(chapter: Chapter) {
  if (isCollectionTab.value) {
    if (collectionChapterOfflineBlocked(chapter)) {
      return;
    }
    expandedChapter.value = chapter;
    return;
  }
  const key = chapterSlotKey(activeTab.value, chapter);
  if (offlineUnavailable(slotOfflineStatus(key), key)) {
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
function slotStatus(slotKey: string) {
  return slotOfflineStatus(slotKey);
}
function slotProgress(slotKey: string) {
  return slotOfflineProgress(slotKey);
}
function slotSize(slotKey: string) {
  if (slotOfflineStatus(slotKey) === 'saved') {
    return slotSavedSizeLabel(slotKey, settings.language);
  }
  return slotRemainingSizeLabel(slotKey, settings.language);
}
function slotShowsDeleteDownloaded(slotKey: string) {
  const status = slotOfflineStatus(slotKey);
  return status !== 'saved' && status !== 'saving' && slotHasSavedUnits(slotKey);
}
async function deleteDownloadedSlot(slot: OfflineSlot) {
  const { removeSlot } = await import('../../story/offline');
  await removeSlot(slot);
}
function deleteActiveTabDownloaded() {
  return deleteDownloadedSlot(tabSlot(activeTab.value));
}
function deleteArcDownloaded(sagaName: string) {
  return deleteDownloadedSlot(arcSlot(sagaName));
}
async function toggleOfflineSlot(slot: OfflineSlot) {
  const { cancelSlotDownload, preloadSlot, removeSlot } = await import('../../story/offline');
  const status = slotOfflineStatus(slot.key);
  if (status === 'saved') {
    await removeSlot(slot);
    return;
  }
  if (status === 'saving') {
    await cancelSlotDownload(slot);
    return;
  }
  await preloadSlot(slot);
}
function chapterOfflineKey(chapter: Chapter) {
  return chapterSlotKey(activeTab.value, chapter);
}
function offlineStatus(chapter: Chapter) {
  return slotStatus(chapterOfflineKey(chapter));
}
function offlineProgress(chapter: Chapter) {
  return slotProgress(chapterOfflineKey(chapter));
}
function offlineSize(chapter: Chapter) {
  return slotSize(chapterOfflineKey(chapter));
}
function toggleOffline(chapter: Chapter) {
  return toggleOfflineSlot(chapterSlot(activeTab.value, chapter));
}
function entryOfflineKey(entry: ResolvedReadingEntry) {
  return entrySlotKey(entry);
}
function entryOfflineStatus(entry: ResolvedReadingEntry) {
  return slotStatus(entryOfflineKey(entry));
}
function entryOfflineProgress(entry: ResolvedReadingEntry) {
  return slotProgress(entryOfflineKey(entry));
}
function entryOfflineSize(entry: ResolvedReadingEntry) {
  return slotSize(entryOfflineKey(entry));
}
function toggleEntryOffline(entry: ResolvedReadingEntry) {
  return toggleOfflineSlot(entrySlot(entry));
}
function arcOfflineStatus(sagaName: string) {
  return slotStatus(arcSlotKey(sagaName));
}
function arcOfflineProgress(sagaName: string) {
  return slotProgress(arcSlotKey(sagaName));
}
function arcOfflineSize(sagaName: string) {
  return slotSize(arcSlotKey(sagaName));
}
function arcShowsDeleteDownloaded(sagaName: string) {
  return slotShowsDeleteDownloaded(arcSlotKey(sagaName));
}
function toggleArcOffline(sagaName: string) {
  return toggleOfflineSlot(arcSlot(sagaName));
}
const activeTabOfflineKey = computed(() => tabSlotKey(activeTab.value));
const activeTabOfflineStatus = computed(() => slotStatus(activeTabOfflineKey.value));
const activeTabOfflineProgress = computed(() => slotProgress(activeTabOfflineKey.value));
const activeTabOfflineSize = computed(() => slotSize(activeTabOfflineKey.value));
const activeTabShowsDeleteDownloaded = computed(() => (
  slotShowsDeleteDownloaded(activeTabOfflineKey.value)
));
function toggleActiveTabOffline() {
  return toggleOfflineSlot(tabSlot(activeTab.value));
}
function skinOfflineKey(skin: HomeSkinCard) {
  return skinSlotKey(skin);
}
function skinOfflineStatus(skin: HomeSkinCard) {
  return slotStatus(skinOfflineKey(skin));
}
function skinOfflineProgress(skin: HomeSkinCard) {
  return slotProgress(skinOfflineKey(skin));
}
function skinOfflineSize(skin: HomeSkinCard) {
  return slotSize(skinOfflineKey(skin));
}
function toggleSkinOffline(skin: HomeSkinCard) {
  return toggleOfflineSlot(skinSlot(skin));
}
function openSkin(skin: HomeSkinCard) {
  const key = skinOfflineKey(skin);
  if (offlineUnavailable(skinOfflineStatus(skin), key)) {
    return;
  }
  emit('select', skin.key);
}
function collectionEntryOfflineKey(entry: StoryEntry) {
  const chapter = expandedChapter.value;
  return chapter ? collectionEntrySlotKey(activeTab.value, chapter, entry.key) : '';
}
function collectionEntryOfflineStatus(entry: StoryEntry) {
  return slotStatus(collectionEntryOfflineKey(entry));
}
function collectionEntryOfflineProgress(entry: StoryEntry) {
  return slotProgress(collectionEntryOfflineKey(entry));
}
function collectionEntryOfflineSize(entry: StoryEntry) {
  return slotSize(collectionEntryOfflineKey(entry));
}
function toggleCollectionEntryOffline(entry: StoryEntry) {
  const chapter = expandedChapter.value;
  if (!chapter) {
    return;
  }
  toggleOfflineSlot(collectionEntrySlot(activeTab.value, chapter, entry));
}
function openCollectionEntry(entry: StoryEntry) {
  const key = collectionEntryOfflineKey(entry);
  if (offlineUnavailable(collectionEntryOfflineStatus(entry), key)) {
    return;
  }
  emit('select', entry.key);
}

function entryCardOfflineDisabled(entry: ResolvedReadingEntry): boolean {
  const key = entryOfflineKey(entry);
  return offlineUnavailable(entryOfflineStatus(entry), key);
}

function skinCardOfflineDisabled(skin: HomeSkinCard): boolean {
  const key = skinOfflineKey(skin);
  return offlineUnavailable(skinOfflineStatus(skin), key);
}

function collectionEntryCardOfflineDisabled(entry: StoryEntry): boolean {
  const key = collectionEntryOfflineKey(entry);
  return offlineUnavailable(collectionEntryOfflineStatus(entry), key);
}

function coverOfChapters(chapters: Chapter[]) {
  return coverForChapters(chapters);
}

function coverOfChapter(chapter: Chapter) {
  return coverForChapter(chapter);
}

const activeSection = ref('');
let homeScrollContainer: HTMLElement | null = null;

function scrollTo(target: string) {
  activeSection.value = target;
  document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function logicalTopOffset(container: HTMLElement, element: Element): number {
  const containerRect = container.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();
  return forceLandscapeActive()
    ? containerRect.right - elementRect.right
    : elementRect.top - containerRect.top;
}

function logicalTopbarHeight(): number {
  const rect = document.querySelector('.reading-topbar')?.getBoundingClientRect();
  if (!rect) {
    return 0;
  }
  return forceLandscapeActive() ? rect.width : rect.height;
}

function updateActiveSection() {
  if (!homeScrollContainer || activeTab.value !== 'reading') {
    return;
  }
  const container = homeScrollContainer;
  const headings = Array.from(container
    .querySelectorAll('[id^="reading-continue"], [id^="reading-saga-"]'));
  if (headings.length === 0) {
    return;
  }
  const threshold = logicalTopbarHeight() + 140;
  let current = headings[0].id;
  headings.forEach((heading) => {
    if (logicalTopOffset(container, heading) <= threshold) {
      current = heading.id;
    }
  });
  activeSection.value = current;
}

function scrollToNextUnread(index: number) {
  const entry = document.getElementById(`reading-entry-${index}`);
  const container = document.querySelector('.reading-home');
  if (!entry || !(container instanceof HTMLElement)) {
    return;
  }
  const topbar = logicalTopbarHeight();
  const offset = logicalTopOffset(container, entry);
  container.scrollTo({
    top: Math.max(0, container.scrollTop + offset - topbar - 150),
    behavior: 'smooth',
  });
}

let stopInitialPosition: (() => void) | undefined;

/** Bring the last-read card near the top of the home viewport (below sticky chrome). */
function positionHomeAtLastRead() {
  const container = homeScrollContainer;
  if (!container || !resumeKey.value) {
    return;
  }
  const last = container.querySelector<HTMLElement>('[data-last-read="true"]');
  if (!last) {
    return;
  }
  const topbar = container.querySelector<HTMLElement>('.reading-topbar');
  const topbarHeight = topbar && getComputedStyle(topbar).position === 'sticky'
    ? logicalTopbarHeight()
    : 0;
  const offset = logicalTopOffset(container, last);
  container.scrollTop = Math.max(0, container.scrollTop + offset - topbarHeight - 140);
}

const resumeNextButton = ref<HTMLButtonElement>();
const nextButtonInView = ref(false);

const showFloatingNext = computed(() => !!nextUnfinishedChapter.value && !(
  canResume.value && nextButtonInView.value
));
const floatingNext = computed(() => (
  showFloatingNext.value ? nextUnfinishedChapter.value : undefined
));

function updateTopNextVisibility() {
  updateActiveSection();
  const button = resumeNextButton.value;
  const container = homeScrollContainer;
  if (!button || !container) {
    nextButtonInView.value = false;
    return;
  }
  const top = logicalTopOffset(container, button);
  const rect = button.getBoundingClientRect();
  const height = forceLandscapeActive() ? rect.width : rect.height;
  const viewportHeight = forceLandscapeActive()
    ? logicalViewportSize().height
    : window.innerHeight;
  nextButtonInView.value = top + height > 8 && top < viewportHeight - 8;
}

function bindHomeScroll() {
  homeScrollContainer = document.querySelector('.reading-home');
  homeScrollContainer?.addEventListener('scroll', updateTopNextVisibility, { passive: true });
  window.addEventListener('resize', updateTopNextVisibility);
  const shouldPosition = props.autoPositionLastRead === true;
  if (shouldPosition) {
    emit('initial-positioned');
  }
  nextTick(() => {
    updateTopNextVisibility();
    if (shouldPosition) {
      positionHomeAtLastRead();
    }
    const container = homeScrollContainer;
    const content = container?.querySelector<HTMLElement>('.reading-body, .library-body');
    if (!shouldPosition || !container || !content || !resumeKey.value) {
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
watch([canResume, resumeTarget, nextUnfinishedChapter, activeTab], () => {
  nextTick(updateTopNextVisibility);
}, { flush: 'post' });

function resume() {
  if (resumeTarget.value && !resumeOfflineUnavailable.value) {
    emit('resume', resumeTarget.value.key);
  }
}
</script>

<template>
  <div class="reading-home">
    <portrait-glow-filter-defs />
    <header class="reading-topbar">
      <div class="topbar-row">
        <div class="brand">
          <img class="brand-tololo" src="/covers/good-girl-tololo-titlebar.png"
            srcset="/covers/good-girl-tololo-titlebar.png 192w,
              /covers/good-girl-tololo.png 1500w"
            sizes="3.9em" alt="" aria-hidden="true" />
          <div>
            <div class="brand-title">
              <img class="brand-wordmark" src="/covers/gfl1-logo.png"
                alt="Girls' Frontline" />
              <span>READER</span>
            </div>
            <p>Tololo best girl &middot; {{ readingPercent }}% read</p>
          </div>
          <tololo-like-button />
        </div>
        <div class="topbar-actions">
          <div class="topbar-stores">
            <span class="home-store-label">Play the game on:</span>
            <a class="home-data-button home-store-link menu-button menu-button-chamfer-left"
              href="https://store.steampowered.com/app/3887700/Girls_Frontline/"
              target="_blank" rel="noopener" title="Girls' Frontline on Steam">Steam</a>
            <a class="home-data-button home-store-link menu-button menu-button-square"
              href="https://play.google.com/store/apps/details?id=com.sunborn.girlsfrontline.en"
              target="_blank" rel="noopener" title="Girls' Frontline on Google Play">Google Play</a>
            <a class="home-data-button home-store-link menu-button"
              href="https://apps.apple.com/us/app/girls-frontline/id1313126006"
              target="_blank" rel="noopener" title="Girls' Frontline on the App Store">App Store</a>
          </div>
          <div class="topbar-data">
            <button class="home-data-button menu-button menu-button-chamfer-left"
              @click="exportData">Export data</button>
            <button class="home-data-button menu-button"
              @click="homeImportInput?.click()">Import data</button>
            <input ref="homeImportInput" class="home-file" type="file"
              accept="application/json,.json" @change="importData" />
            <span v-if="homeBackupMessage" class="home-data-message">{{ homeBackupMessage }}</span>
          </div>
          <div class="language-toggle compact">
            <button class="menu-button menu-button-chamfer-left"
              :class="{ active: settings.language === 'en' }"
              @click="settings.language = 'en'">EN</button>
            <button class="menu-button"
              :class="{ active: settings.language === 'zh' }"
              @click="settings.language = 'zh'">中</button>
          </div>
        </div>
      </div>
      <div class="topbar-bar">
        <nav class="topbar-tabs">
          <button v-for="tab in TABS" :key="tab.key" class="tab"
            :class="{ active: activeTab === tab.key }" @click="activeTab = tab.key">
            {{ tab.label }}
          </button>
        </nav>
        <div class="topbar-search">
          <story-search v-model="homeSearch" compact @select="openSearchResult" />
        </div>
      </div>
    </header>

    <div v-if="activeTab === 'reading'" class="reading-body">
      <nav class="reading-nav">
        <button v-if="canResume" class="nav-item"
          :class="{ active: activeSection === 'reading-continue' }"
          @click="scrollTo('reading-continue')">
          <span class="nav-index">00</span>
          <span class="nav-divider" aria-hidden="true"></span>
          <span class="nav-name">Continue</span>
        </button>
        <button v-for="saga in sagas" :key="saga.name" class="nav-item"
          :class="{ active: activeSection === `reading-saga-${saga.index}` }"
          @click="scrollTo(`reading-saga-${saga.index}`)">
          <span class="nav-index">{{ pad(saga.index + 1) }}</span>
          <span class="nav-divider" aria-hidden="true"></span>
          <span class="nav-name">{{ saga.name }}</span>
        </button>
      </nav>

      <main class="reading-main">
        <div class="tab-download-bar">
          <delete-downloaded-button v-if="activeTabShowsDeleteDownloaded"
            :slot-key="activeTabOfflineKey" @click="deleteActiveTabDownloaded" />
          <offline-button
            :status="activeTabOfflineStatus"
            :progress="activeTabOfflineProgress"
            :size="activeTabOfflineSize"
            label="Download all"
            action-name="Download all stories"
            @click="toggleActiveTabOffline" />
        </div>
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
            <button v-if="canPrompt" class="primary menu-button menu-button-chamfer-left"
              @click="install">Install app</button>
            <button class="secondary menu-button" @click="dismiss">Not now</button>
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
            <button v-if="resumeTarget"
              class="primary menu-button menu-button-chamfer-left"
              :disabled="resumeOfflineUnavailable" @click="resume">
              <play-circle-filled class="resume-icon" />
              Resume
            </button>
            <button v-if="nextUnfinishedChapter" ref="resumeNextButton"
              :class="resumeTarget ? 'secondary menu-button'
                : 'primary menu-button menu-button-chamfer-left'"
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
            <div class="arc-download-actions">
              <delete-downloaded-button v-if="arcShowsDeleteDownloaded(saga.name)"
                :slot-key="arcSlotKey(saga.name)" @click="deleteArcDownloaded(saga.name)" />
              <offline-button
                :status="arcOfflineStatus(saga.name)"
                :progress="arcOfflineProgress(saga.name)"
                :size="arcOfflineSize(saga.name)"
                label="Download full arc"
                action-name="Download full arc"
                @click="toggleArcOffline(saga.name)" />
            </div>
          </header>
          <aside v-if="saga.name === 'Sangvis Ferri Arc'" class="manga-notice menu-frame">
            <img class="manga-cover" src="/covers/manga-sangvis-ferri.jpg"
              alt="Girls' Frontline manga cover" loading="lazy" />
            <div class="manga-info">
              <h3>Sangvis Ferri Arc is available as an official manga</h3>
              <p>
                You can read the official Girls' Frontline manga on MangaDex for an
              alternative way to experience the Sangvis Ferri Arc.
              </p>
              <div class="manga-actions">
                <a class="manga-link menu-button menu-button-chamfer-left"
                  href="https://mangadex.org/title/f677ba49-3348-4922-a772-f402a8aa0fb7/girls-frontline"
                  target="_blank" rel="noopener">Read on MangaDex</a>
                <button v-if="!mangaArcRead" class="manga-read-button menu-button"
                    @click="markMangaArcRead">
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
              :credits="entryCredits(entry)"
              :percent="percent(entry.keys)"
              :read-count="nodeStats(entry.chapters).read"
              :total="nodeStats(entry.chapters).total"
              :read="allRead(entry.keys)"
              :disabled="entry.chapters.length === 0"
              :show-offline="entry.chapters.length > 0"
              :offline-status="entryOfflineStatus(entry)"
              :offline-disabled="entryCardOfflineDisabled(entry)"
              :offline-progress="entryOfflineProgress(entry)"
              :offline-size="entryOfflineSize(entry)"
              @open="openEntry(entry)"
              @open-media="emit('open-media', $event.key)"
              @open-credits="emit('open-media', $event)"
              @toggle-offline="toggleEntryOffline(entry)"
              @toggle-read="toggleRead(entry.keys)">
            </story-card>
          </div>
        </section>

        <section v-if="finaleLinks.length > 0" class="reading-finale">
          <button v-for="media in finaleLinks" :key="media.key" type="button"
            class="finale-media-button menu-button"
            :class="{ 'youtube-offline': isOfflineYoutube(media) }"
            :aria-disabled="isOfflineYoutube(media) ? 'true' : undefined"
            @click="openFinaleMedia(media)">
            <play-circle-filled aria-hidden="true" />
            <span>{{ finaleButtonLabel(media) }}</span>
          </button>
        </section>

        <footer class="reading-next-game menu-frame">
          <img class="next-game-art" src="/covers/gfl2-exilium.jpg"
            alt="Girls' Frontline 2: Exilium key art" loading="lazy" />
          <div>
            <span class="reading-next-kicker">Sequel</span>
            <h2>Girls' Frontline 2: Exilium</h2>
            <p>The story continues in Girls' Frontline 2.</p>
          </div>
          <a class="menu-button" href="https://ogas.app/gf2/story/" target="_blank" rel="noopener">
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
            <div class="arc-download-actions">
              <delete-downloaded-button v-if="arcShowsDeleteDownloaded(bonusSaga.name)"
                :slot-key="arcSlotKey(bonusSaga.name)"
                @click="deleteArcDownloaded(bonusSaga.name)" />
              <offline-button
                :status="arcOfflineStatus(bonusSaga.name)"
                :progress="arcOfflineProgress(bonusSaga.name)"
                :size="arcOfflineSize(bonusSaga.name)"
                label="Download full arc"
                action-name="Download full arc"
                @click="toggleArcOffline(bonusSaga.name)" />
            </div>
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
              :credits="entryCredits(entry)"
              :percent="percent(entry.keys)"
              :read-count="nodeStats(entry.chapters).read"
              :total="nodeStats(entry.chapters).total"
              :read="allRead(entry.keys)"
              :disabled="entry.chapters.length === 0"
              :show-offline="entry.chapters.length > 0"
              :offline-status="entryOfflineStatus(entry)"
              :offline-disabled="entryCardOfflineDisabled(entry)"
              :offline-progress="entryOfflineProgress(entry)"
              :offline-size="entryOfflineSize(entry)"
              @open="openEntry(entry)"
              @open-media="emit('open-media', $event.key)"
              @open-credits="emit('open-media', $event)"
              @toggle-offline="toggleEntryOffline(entry)"
              @toggle-read="toggleRead(entry.keys)">
            </story-card>
          </div>
        </section>

        <section class="reading-about">
          <h2>About</h2>
          <p>
            An unofficial story reader for Girls' Frontline (also known as Dolls' Frontline),
            an actual game developed by MICA Team. It is not affiliated with MICA Team or Sunborn.
            You are encouraged to try out the original game though!
          </p>
          <p>
            The reader is built on top of
            <a href="https://github.com/gudzpoz/gfStory" target="_blank" rel="noopener">gfStory</a>
            by gudzpoz with
            <a href="https://github.com/shiropantsu/gfStory-en" target="_blank" rel="noopener">shiropantsu's</a>,
            <a href="https://github.com/yutsuku/gfStory-en" target="_blank" rel="noopener">moh's</a>
            and
            <a href="https://github.com/mnpqraven/gfStory-en" target="_blank" rel="noopener">mnpqraven's</a>
            forks works. This project additionally replicates the original reading experience with
            all of its' effects, transitions and such and targets to provide the ideal and faithful
            reading experience.
          </p>
          <p>
            The story scripts, backgrounds, audio, effects and other assets are sourced from the
            game (additional sources include
            <a href="https://gfl.amaryllisworks.pw/" target="_blank" rel="noopener">Cutscene Interpreter</a>,
            <a href="https://elmolibrary.com/" target="_blank" rel="noopener">Elmo Library</a>
            and
            <a href="https://iopwiki.com/wiki" target="_blank" rel="noopener">IOP Wiki</a>).
            The reading order is a community recommendation and is based on release order and
            contextual relevance, not an official order - things like 8.5 being placed after 9
            are on purpose.
          </p>
          <p class="reading-about-links">
            <a href="https://iopwiki.com/wiki" target="_blank" rel="noopener">IOP Wiki</a>
            <a href="https://github.com/gfl-reader/gfl-reader.github.io" target="_blank" rel="noopener">GitHub repository</a>
            <a href="https://docs.google.com/document/d/1AZCd6vYkJpxLKJd7kV3WTjI3cqoRPSHv-mW8NwwbV9E/edit?pli=1&amp;tab=t.0"
              target="_blank" rel="noopener">Ferrari's lore documents</a>
          </p>
        </section>
      </main>

      <button v-if="floatingNext" class="next-unread-fab menu-button menu-button-chamfer-left"
        :title="`Next unread: ${floatingNext.title}`"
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
        <div class="library-heading-text">
          <span class="library-kicker">Library</span>
          <h2>{{ activeTabLabel }}</h2>
          <p v-if="activeTab === 'skin'">{{ skinCards.length }} skins</p>
        </div>
        <div class="library-download-actions">
          <delete-downloaded-button v-if="activeTabShowsDeleteDownloaded"
            :slot-key="activeTabOfflineKey" @click="deleteActiveTabDownloaded" />
          <offline-button
            :status="activeTabOfflineStatus"
            :progress="activeTabOfflineProgress"
            :size="activeTabOfflineSize"
            label="Download all"
            :action-name="`Download all ${activeTabLabel}`"
            @click="toggleActiveTabOffline" />
        </div>
      </header>
      <div v-if="activeTab === 'skin'" class="timeline side-timeline library-timeline">
        <story-card v-for="skin in skinCards" :key="skin.key"
          :data-last-read="resumeKey === skin.key ? 'true' : undefined"
          :badge="resumeKey === skin.key ? 'Last read' : undefined"
          variant="skin"
          :kicker="skin.chapter"
          :title="skin.title"
          :cover="skin.cover"
          :art="skin.url"
          :percent="isStoryRead(skin.key) ? 100 : 0"
          :read-count="isStoryRead(skin.key) ? 1 : 0"
          :total="1"
          :read="isStoryRead(skin.key)"
          show-offline
          :offline-status="skinOfflineStatus(skin)"
          :offline-disabled="skinCardOfflineDisabled(skin)"
          :offline-progress="skinOfflineProgress(skin)"
          :offline-size="skinOfflineSize(skin)"
          @open="openSkin(skin)"
          @toggle-offline="toggleSkinOffline(skin)"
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
          show-offline
          :offline-status="collectionEntryOfflineStatus(entry)"
          :offline-disabled="collectionEntryCardOfflineDisabled(entry)"
          :offline-progress="collectionEntryOfflineProgress(entry)"
          :offline-size="collectionEntryOfflineSize(entry)"
          @open="openCollectionEntry(entry)"
          @toggle-offline="toggleCollectionEntryOffline(entry)"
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
          :credits="chapterCredits(chapter)"
          :percent="chapterPercent(chapter)"
          :read-count="nodeStats([chapter]).read"
          :total="nodeStats([chapter]).total"
          :read="allRead(navigation.chapterKeys(chapter))"
          show-offline
          :offline-status="offlineStatus(chapter)"
          :offline-disabled="chapterCardOfflineDisabled(chapter)"
          :offline-progress="offlineProgress(chapter)"
          :offline-size="offlineSize(chapter)"
          @open="openChapter(chapter)"
          @open-media="emit('open-media', $event.key)"
          @open-credits="emit('open-media', $event)"
          @toggle-offline="toggleOffline(chapter)"
          @toggle-read="toggleRead(navigation.chapterKeys(chapter))">
        </story-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reading-home {
  height:100vh;
  height:var(--viewport-height, 100dvh);
  overflow-y:auto;
  background:#0b0b0d;
  color:#e8e8ea;
  font-family:var(--font-body);
}
.reading-topbar {
  position:sticky;
  top:0;
  z-index:4;
  padding:.8em clamp(1em,4vw,3em) 0;
  background:#0b0b0dee;
  -webkit-backdrop-filter:blur(6px);
  backdrop-filter:blur(6px);
  border-bottom:1px solid #ffffff12;
}
.topbar-row {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:1em;
}
.brand {
  display:flex;
  align-items:center;
  gap:.7em;
  padding-left:4.1em;
}
.brand-title {
  display:flex;
  align-items:center;
  gap:.5em;
}
.brand-wordmark {
  height:1.65em;
  width:auto;
  display:block;
}
.brand-tololo {
  position:absolute;
  top:0;
  left:clamp(1em,4vw,3em);
  height:3.9em;
  width:auto;
  display:block;
  image-rendering:-webkit-optimize-contrast;
  filter:drop-shadow(0 2px 6px rgba(0,0,0,.6));
  pointer-events:none;
}
.brand-title span {
  color:var(--menu-accent);
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:1.75em;
  font-weight:700;
  letter-spacing:.18em;
  line-height:1;
  transform:translateY(-1px);
}
.reading-topbar h1 {
  margin:0;
  font-size:1.2em;
  font-weight:500;
  letter-spacing:.02em;
}
.reading-topbar p {
  margin:.1em 0 0;
  font-size:.76em;
  color:#fffa;
  text-transform:uppercase;
  letter-spacing:.12em;
}
.reading-library {
  background:none;
  color:#e8e8ea;
  border:1px solid #ff7a0dc0;
  padding:.45em .8em;
  font-size:.85em;
  cursor:pointer;
  white-space:nowrap;
}
.reading-library:hover {
  background:#ff7a0d22;
}
.topbar-actions {
  display:flex;
  align-items:center;
  gap:.45em;
  flex-wrap:wrap;
  justify-content:flex-end;
}
.topbar-stores {
  display:flex;
  align-items:center;
  gap:.45em;
  flex-wrap:wrap;
  justify-content:flex-end;
  margin-right:.6em;
}
.topbar-data {
  display:flex;
  align-items:center;
  gap:.45em;
  flex-wrap:wrap;
  justify-content:flex-end;
}
.home-data-button {
  --button-height: 24px;
  padding:0 10px;
  font-size:.8em;
}
.home-store-link {
  display:inline-flex;
}
.home-store-label {
  color:#fff9;
  font-size:.76em;
  white-space:nowrap;
}
.collection-back {
  display:inline-flex;
  align-items:center;
  align-self:flex-start;
  margin:0 0 .9em .2em;
  padding:.35em .65em;
  background:#ffffff0a;
  color:#e8e8ea;
  border:1px solid #ffffff2a;
  font-family:inherit;
  font-size:.76em;
  cursor:pointer;
}
.collection-back:hover {
  border-color:#ff7a0daa;
  color:#ff7a0d;
}
.home-file {
  display:none;
}
.home-data-message {
  font-size:.72em;
  color:#ff7a0d;
}
.language-toggle {
  display:inline-flex;
  gap:3px;
  margin-left:.6em;
  border:0;
}
.language-toggle button {
  --button-height: 24px;
  padding:0 10px;
  font-size:.8em;
}
.topbar-bar {
  display:flex;
  align-items:flex-end;
  gap:1em;
  margin-top:.6em;
  border-bottom:1px solid #ffffff18;
}
.topbar-tabs {
  flex:1 1 auto;
  min-width:0;
  display:flex;
  align-items:center;
  gap:.55em;
}
.topbar-search {
  flex:0 1 19em;
  min-width:12em;
  margin-bottom:.15em;
}
.topbar-search :deep(.story-search) {
  width:100%;
}
.tab {
  position:relative;
  flex:0 1 auto;
  min-width:0;
  padding:.45em .3em;
  background:none;
  border:0;
  color:#cbcecc99;
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:clamp(.62em,.82vw,.82em);
  font-weight:600;
  letter-spacing:.14em;
  text-align:center;
  text-transform:uppercase;
  white-space:nowrap;
  cursor:pointer;
  transition:color .15s ease;
}
.tab:after {
  content:"";
  position:absolute;
  left:.25em;
  right:.25em;
  bottom:-1px;
  height:2px;
  background:#cbcecc55;
  clip-path:polygon(4px 0,100% 0,calc(100% - 4px) 100%,0 100%);
  opacity:0;
  transition:opacity .15s ease;
}
.tab:hover {
  color:#e8e8ea;
}
.tab:hover:after {
  opacity:.55;
}
.tab.active {
  color:var(--menu-accent);
  text-shadow:0 0 6px #fdb30044;
}
.tab.active:after {
  background:var(--menu-accent);
  opacity:1;
}
.tab:first-child:before {
  content:"◆";
  margin-right:.4em;
  color:var(--menu-accent);
  font-size:.7em;
  opacity:.75;
}
.reading-body {
  display:flex;
  gap:2em;
  max-width:1400px;
  margin:0 auto;
  padding:1.5em clamp(1em,3vw,2em) 5em;
}
.reading-nav {
  position:sticky;
  top:130px;
  align-self:flex-start;
  width:220px;
  flex:none;
  display:flex;
  flex-direction:column;
  gap:.2em;
  padding-left:.35em;
  border-left:1px solid #ffffff14;
}
.nav-item {
  position:relative;
  display:flex;
  align-items:center;
  gap:.55em;
  text-align:left;
  background:none;
  border:0;
  color:#fff9;
  padding:.45em .65em;
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:.8em;
  font-weight:600;
  line-height:1.3;
  letter-spacing:.08em;
  text-transform:uppercase;
  cursor:pointer;
  transition:color .15s ease,border-color .15s ease,background-color .15s ease;
}
.nav-item:before {
  content:"";
  position:absolute;
  left:calc(-.35em - 1px);
  top:0;
  bottom:0;
  width:2px;
  background:var(--menu-accent);
  clip-path:polygon(0 4px,100% 0,100% 100%,0 calc(100% - 4px));
  opacity:0;
  transition:opacity .15s ease;
}
.nav-item:hover {
  color:#fff;
  background:#ffffff08;
}
.nav-item:hover:before {
  opacity:.35;
}
.nav-item.active {
  color:var(--menu-accent);
  background:linear-gradient(90deg,#fdb30016,transparent 80%);
}
.nav-index {
  flex:none;
  font-variant-numeric:tabular-nums;
}
.nav-divider {
  flex:none;
  width:1px;
  height:1em;
  background:#ffffff2e;
}
.nav-name {
  min-width:0;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.nav-item.active:before {
  opacity:1;
}
.reading-main {
  flex:1;
  min-width:0;
}
.reading-resume {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:1em;
  padding:1em 1.2em;
  margin-bottom:2em;
  border:1px solid #ff7a0d80;
  background:linear-gradient(90deg,#ff7a0d12,transparent 60%);
  scroll-margin-top:118px;
}
.install-banner {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:1em;
  flex-wrap:wrap;
  margin-bottom:1.2em;
  padding:.9em 1.1em;
  border:1px solid #6fb3e066;
  background:linear-gradient(90deg,#6fb3e014,transparent 65%);
}
.install-info h3 {
  margin:.1em 0 .2em;
  font-size:1em;
  font-weight:600;
}
.install-info p {
  margin:0;
  color:#ffffff8c;
  font-size:.82em;
  line-height:1.5;
}
.install-kicker, .reading-next-kicker, .resume-label {
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:.8em;
  font-weight:700;
  letter-spacing:.12em;
  text-transform:uppercase;
}
.install-kicker {
  color:#6fb3e0;
}
.install-actions {
  display:flex;
  gap:.5em;
  flex:none;
}
.menu-button.primary {
  --button-border: var(--menu-accent-border);
  --button-fill: var(--menu-fill-active);
  color:var(--menu-accent);
}
.menu-button.primary:hover {
  --button-border: var(--menu-accent);
  --button-fill: #3a2d0e;
}
.menu-button.secondary {
  --button-border: var(--menu-border);
  --button-fill: var(--menu-fill);
}
.install-actions .menu-button, .reading-resume .menu-button {
  --button-height: 30px;
  padding:0 14px;
  gap:.35em;
  white-space:nowrap;
  font-size:.86em;
}
.reading-resume .menu-button:disabled {
  opacity:.5;
  filter:grayscale(1);
  cursor:not-allowed;
}
.reading-resume h3 {
  margin:.1em 0 .2em;
  font-weight:500;
}
.resume-label {
  color:var(--menu-accent);
}
.resume-text {
  margin:0;
  opacity:.7;
  font-size:.88em;
  max-height:3em;
  overflow:hidden;
}
.resume-actions {
  display:flex;
  align-items:center;
  justify-content:flex-end;
  gap:.6em;
  flex:none;
  flex-wrap:wrap;
}
.resume-arrow {
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:1.05em;
  height:1.05em;
  margin-left:.05em;
  color:inherit;
  line-height:0;
}
.chapter-arrow svg {
  display:block;
  width:100%;
  height:100%;
  fill:none;
  stroke:currentColor;
  stroke-width:3;
  stroke-linecap:round;
  stroke-linejoin:round;
  transition:transform .15s ease;
}
.reading-resume .primary:hover .chapter-arrow svg,
.reading-resume .secondary:hover .chapter-arrow svg {
  transform:translateY(2px);
}
.next-unread-fab {
  --button-height: 36px;
  --button-border: var(--menu-accent-border);
  --button-fill: #17140d;
  position:fixed;
  right:1.4rem;
  bottom:1.4rem;
  z-index:20;
  gap:.65rem;
  height:auto;
  min-height:36px;
  padding:.42rem .5rem .42rem 1rem;
  color:#f4f4f5;
  font-size:.8em;
  -webkit-backdrop-filter:blur(6px);
  backdrop-filter:blur(6px);
  transition:background-color .15s ease,transform .15s ease;
}
.next-unread-fab:hover {
  --button-border: var(--menu-accent);
  --button-fill: #2c2109;
  transform:translateY(-2px);
}
.next-unread-arrow {
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:1.85rem;
  height:1.85rem;
  border-radius:50%;
  background:#ffad25;
  color:#0b0b0d;
  font-size:1rem;
  line-height:1;
  box-shadow:none;
}
.next-unread-arrow svg {
  width:1em;
  height:1em;
  stroke-width:2.6;
}
.resume-icon {
  width:1.1em;
  height:1.1em;
}
.saga-heading {
  display:flex;
  align-items:flex-end;
  flex-wrap:wrap;
  gap:.9em;
  margin:3em 0 1.2em;
  padding-top:1em;
  border-top:1px solid #ffffff22;
  scroll-margin-top:130px;
}
.arc-download-actions,
.library-download-actions {
  display:flex;
  align-items:center;
  gap:.5em;
  margin-left:auto;
  flex-wrap:wrap;
}
.tab-download-bar {
  display:flex;
  align-items:center;
  justify-content:flex-end;
  gap:.5em;
  margin:0 0 .8em;
}
.manga-notice {
  --frame-chamfer: 24px;
  --frame-border: var(--menu-accent-border);
  --frame-fill: #17130b;
  display:flex;
  gap:.8em;
  align-items:center;
  margin:.9em 0 1em 2.1em;
  padding:.7em;
}
.manga-info {
  flex:1;
  min-width:0;
}
.manga-cover {
  width:68px;
  height:96px;
  object-fit:cover;
  object-position:top center;
  flex:none;
  border:1px solid #ffffff22;
}
.manga-kicker {
  color:#ff7a0d;
  font-size:.66em;
  letter-spacing:.14em;
  text-transform:uppercase;
}
.manga-info h3 {
  margin:.15em 0 .3em;
  font-size:.98em;
  font-weight:600;
}
.manga-info p {
  margin:0 0 .5em;
  font-size:.76em;
  color:#fffa;
  line-height:1.55;
}
.manga-actions {
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:.55em;
}
.manga-link, .manga-read-button {
  --button-border: var(--menu-accent-border);
  --button-fill: var(--menu-fill-active);
  color:var(--menu-accent);
  height:26px;
  padding:0 12px;
  font-size:.82em;
}
.manga-link:hover, .manga-read-button:hover {
  --button-border: var(--menu-accent);
  --button-fill: #3a2d0e;
  color:#ffb066;
}
.next-game-art {
  width:148px;
  height:84px;
  object-fit:cover;
  flex:none;
  border:1px solid #ffffff22;
}
.reading-next-game>div {
  flex:1;
}
.reading-next-game {
  --frame-chamfer: 24px;
  --frame-border: var(--menu-border);
  --frame-fill: var(--menu-fill);
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:1em;
  margin-top:3em;
  padding:1.2em 1.4em;
}
.reading-next-kicker {
  color:#ff7a0d;
}
.reading-next-game h2 {
  margin:.15em 0;
  font-size:1.2em;
  font-weight:600;
}
.reading-next-game p {
  margin:0;
  color:#fff6;
  font-size:.85em;
}
.reading-next-game a {
  --button-height: 30px;
  --button-border: var(--menu-accent-border);
  --button-fill: var(--menu-fill-active);
  flex:none;
  height:30px;
  padding:0 14px;
  font-size:.86em;
}
.reading-next-game a:hover {
  --button-border: var(--menu-accent);
  --button-fill: #3a2d0e;
  color:#ffb066;
}
.reading-finale {
  display:flex;
  justify-content:center;
  margin-top:2em;
}
.finale-media-button {
  --button-height: 34px;
  --button-border: var(--menu-accent-border);
  --button-fill: var(--menu-fill-active);
  gap:.6em;
  height:34px;
  padding:0 16px;
  font-size:.9em;
}
.finale-media-button svg {
  width:1.4em;
  height:1.4em;
}
.finale-media-button.youtube-offline {
  filter: grayscale(1);
  opacity: .45;
  cursor: not-allowed;
}
.finale-media-button:hover, .finale-media-button:focus-visible {
  --button-border: var(--menu-accent);
  --button-fill: #3a2d0e;
  color:#ffb066;
  outline:none;
}
.reading-about {
  margin-top:2.5em;
  padding-top:1.2em;
  border-top:1px solid #ffffff14;
  color:#fff9;
  font-size:.88em;
  max-width:52em;
}
.reading-about h2 {
  margin:0 0 .5em;
  font-size:.85em;
  font-weight:500;
  letter-spacing:.14em;
  text-transform:uppercase;
  color:#fffc;
}
.reading-about p {
  margin:0 0 .7em;
  line-height:1.6;
}
.reading-about a {
  color:#63e2b7;
  text-decoration:none;
}
.reading-about a:hover {
  text-decoration:underline;
}
.reading-about-links {
  display:flex;
  flex-wrap:wrap;
  gap:1em;
}
.reading-saga:first-of-type .saga-heading {
  margin-top:0;
  padding-top:0;
  border-top:none;
}
.saga-index {
  font-size:2.6em;
  line-height:.85;
  color:#ffffff2e;
  font-weight:700;
  font-variant-numeric:tabular-nums;
}
.saga-titles {
  flex:1;
}
.saga-kicker {
  display:block;
  color:#ff7a0d;
  font-size:.7em;
  letter-spacing:.14em;
  text-transform:uppercase;
  margin-bottom:.2em;
}
.saga-heading h2 {
  margin:0;
  font-size:1.4em;
  font-weight:600;
  letter-spacing:.02em;
  text-transform:uppercase;
}
.saga-count {
  color:#fff5;
  font-size:.75em;
  text-transform:uppercase;
  letter-spacing:.08em;
  padding-bottom:.2em;
}
.timeline {
  position:relative;
  padding:.4em 0 .4em 2.4em;
}
.timeline:before {
  content:"";
  position:absolute;
  left:.55em;
  top:0;
  bottom:0;
  width:2px;
  background:#ff7a0d;
  opacity:.75;
}
.side-timeline:before {
  background:repeating-linear-gradient(to bottom,#6fb3e0 0 6px,transparent 6px 12px);
  opacity:.6;
}
.library-body {
  max-width:1000px;
  margin:0 auto;
  padding:2em clamp(1em,4vw,3em) 5em;
}
.library-heading {
  display:flex;
  align-items:flex-end;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:.9em;
  margin-bottom:1.2em;
}
.library-heading-text {
  min-width:0;
}

.library-kicker {
  color:#6fb3e0;
  font-size:.7em;
  letter-spacing:.14em;
  text-transform:uppercase;
}
.library-heading h2 {
  margin:.1em 0;
  font-size:1.6em;
  font-weight:600;
  text-transform:uppercase;
}
.library-heading p {
  margin:0;
  color:#fff6;
  font-size:.8em;
}
@media (max-width: 900px) {
  .reading-body {
    display:block;
  }
  .reading-nav {
    position: static;
    width: auto;
    max-width: 100%;
    flex-direction:row;
    flex-wrap:wrap;
    margin-bottom:1em;
    overflow-x: hidden;
  }
  .nav-item {
    min-width:0;
    max-width:100%;
    white-space:normal;
    overflow-wrap:anywhere;
    border-left:none;
    border-bottom:2px solid transparent;
    font-size:.72em;
  }
  .nav-item:before {
    display:none;
  }
  .nav-item.active {
    border-bottom-color:var(--menu-accent);
  }
  .reading-topbar p, .saga-count {
    display:none;
  }
}
html, body {
  max-width:100%;
  overflow-x: clip;
  scrollbar-width: none;
}
html::-webkit-scrollbar,
body::-webkit-scrollbar {
  display: none;
}
@media (max-width: 700px), (max-height: 540px) {
  .reading-home {
    max-width:100%;
    height:100vh;
    height:var(--viewport-height, 100dvh);
    font-size: clamp(11px, min(3.2vw, 3.6vh), 15px);
    overflow-x: hidden;
  }
  .reading-topbar {
    position:relative;
    padding:.6em max(.75em,var(--stage-safe-right, 0px)) 0 max(.75em,var(--stage-safe-left, 0px));
  }
  .topbar-row {
    display:grid;
    grid-template-columns:minmax(0,1fr) auto;
    grid-template-areas:
      "brand lang"
      "stores data";
    align-items:center;
    gap:.45em .5em;
  }
  .brand-title {
    flex-direction:row;
    align-items:center;
    gap:.5em;
  }
  .brand {
    position:relative;
    padding-left:2.6em;
    min-height:2.4em;
  }
  .brand-wordmark {
    height:1.15em;
    max-height:20px;
  }
  .brand-tololo {
    display:block;
    top:-.15em;
    left:0;
    height:2.4em;
  }
  .brand-title span {
    font-size:.92em;
    letter-spacing:.14em;
    line-height:1;
    transform:translateY(-1px);
  }
  .reading-topbar p {
    display:none;
  }
  .topbar-actions {
    display:contents;
  }
  .topbar-stores {
    grid-area:stores;
    width:auto;
    justify-content:flex-start;
    gap:.3em;
    margin-right:0;
  }
  .topbar-data {
    grid-area: data;
    justify-content:flex-end;
    gap:.3em;
  }
  .home-data-message {
    grid-column:1 / -1;
  }
  .home-store-label {
    font-size:.62em;
  }
  .home-data-button, .language-toggle button {
    --button-height: 20px;
    padding:0 7px;
    font-size:.7em;
  }
  .brand .tololo-like {
    --button-height: 24px;
    padding:0 .5em 0 .3em;
    font-size:.68em;
  }
  .language-toggle.compact {
    grid-area:lang;
    justify-self:end;
    margin-left:0;
  }
  .topbar-bar {
    flex-direction:column-reverse;
    align-items:stretch;
    gap:0;
    margin-top:.45em;
  }
  .topbar-tabs {
    margin-top:.45em;
    flex-wrap:wrap;
    gap:.3em .55em;
    overflow-x:clip;
    scrollbar-width:none;
  }
  .topbar-search {
    flex:none;
    width:100%;
    min-width:0;
    margin-bottom:0;
  }
  .topbar-tabs::-webkit-scrollbar {
    display:none;
  }
  .tab {
    flex:0 0 auto;
    padding:.4em .5em;
    font-size:.68em;
  }
  .reading-body {
    padding:.9em max(.8em,var(--stage-safe-right, 0px)) calc(4em + var(--stage-safe-bottom, 0px))
      max(1.6em,var(--stage-safe-left, 0px));
    overflow-x: clip;
    scrollbar-width: none;
  }
  .reading-body::-webkit-scrollbar,
  .reading-nav::-webkit-scrollbar {
    display: none;
  }
  .reading-nav {
    gap:.25em .45em;
    margin-bottom:.8em;
    overflow-x: clip;
    scrollbar-width: none;
  }
  .reading-nav .nav-item {
    padding:.3em .45em;
    font-size:.68em;
  }
  .nav-name {
    white-space:normal;
    overflow-wrap:anywhere;
  }
  .reading-resume {
    flex-wrap:wrap;
    padding:.8em;
    gap:.6em;
  }
  .reading-resume h3 {
    font-size:1em;
  }
  .resume-text {
    display:none;
  }
  .install-banner {
    padding:.8em;
  }
  .saga-heading {
    margin:2em 0 .8em;
  }
  .saga-heading h2 {
    font-size:1.15em;
  }
  .saga-index {
    font-size:2em;
  }
  .manga-notice {
    padding:.7em;
    gap:.6em;
    flex-wrap:wrap;
  }
  .manga-notice img {
    width:64px;
  }
  .next-unread-fab {
    right:max(.7rem,var(--stage-safe-right, 0px));
    bottom:max(.7rem,var(--stage-safe-bottom, 0px));
  }
  .reading-next-game {
    flex-wrap:wrap;
  }
  .reading-next-game a {
    flex:none;
  }
}
@media (min-width: 701px) and (max-height: 540px) {
  .reading-home {
    font-size: 16px;
  }
}
</style>
