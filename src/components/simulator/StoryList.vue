<script setup lang="ts">
import {
  NMenu,
  type MenuOption, type TreeSelectOption,
} from 'naive-ui';
import {
  computed, h, ref, watch,
} from 'vue';

import StorySearch from './StorySearch.vue';
import type { FullTextSearchSelection } from '../../story/fullTextSearch';

import { type StorySection } from './chapterLabels';
import type { Chapter } from '../../types/assets';
import { navigation } from '../../story/navigation';
import {
  isMediaPlayed, isStoryRead, progress, setStoriesRead, statsFor,
} from '../../story/progress';
import { eventStartLinks } from '../../story/eventMedia';
import { offlineMode } from '../../story/onlineStatus';
import {
  chapterSavedOffline, readingEntrySavedOffline, storyKeySavedOffline,
} from '../../story/offlineAvailability';
import { READING_ORDER_SAGAS } from '../../story/readingOrder';
import { unfinishedReadingTarget } from '../../story/readingCheckpoint';
import {
  homeLibraryChapters, homeMenu,
} from '../../story/homeCatalog';

type StoryMenuOption = MenuOption & TreeSelectOption & {
  /** Story file keys whose progress is shown next to this entry. */
  progressKeys?: string[];
};

const props = defineProps<{
  value: string,
  /** Which section of the archive to show. Defaults to everything. */
  section?: StorySection | 'all',
}>();
const emit = defineEmits<{
  'update:value': [value: string],
  'search-select': [selection: FullTextSearchSelection],
}>();

const filter = ref('');

function offlineMenuDisabled(option: StoryMenuOption): boolean {
  const key = String(option.key);
  if (key.startsWith('reading|')) {
    const entry = navigation.readingOrder[Number(key.split('|')[1])];
    return entry ? !readingEntrySavedOffline(entry) : false;
  }
  if (key.startsWith('reading-saga|')) {
    const saga = READING_ORDER_SAGAS[Number(key.split('|')[1])];
    const entries = navigation.readingOrder.filter((entry) => entry.saga === saga);
    return !entries.some((entry) => readingEntrySavedOffline(entry));
  }
  if (key.startsWith('home-chapter|')) {
    const [, section, index] = key.split('|');
    const chapter = homeLibraryChapters(section as StorySection)[Number(index)];
    return chapter ? !chapterSavedOffline(section as StorySection, chapter) : false;
  }
  if (key.startsWith('home-section|') || key === 'reading-order-group') {
    return false;
  }
  return !storyKeySavedOffline(key);
}

function applyOfflineAvailability(options: StoryMenuOption[]): StoryMenuOption[] {
  return options.map((option) => {
    const children = option.children
      ? applyOfflineAvailability(option.children as StoryMenuOption[])
      : undefined;
    let disabled = Boolean(option.disabled) || offlineMenuDisabled(option);
    if (children && children.length > 0 && children.every((child) => child.disabled)) {
      disabled = true;
    }
    return {
      ...option,
      ...(children ? { children } : {}),
      disabled,
    };
  });
}

const rawData = computed<StoryMenuOption[]>(() => {
  const options = homeMenu(props.section ?? 'all') as StoryMenuOption[];
  return offlineMode.value ? applyOfflineAvailability(options) : options;
});
function filterOptions(
  options: StoryMenuOption[],
): StoryMenuOption[] {
  return options.map((option) => {
    if (option.label?.includes(filter.value)) {
      return option;
    }
    if (option.children) {
      const filtered = filterOptions(option.children);
      if (filtered.length > 0) {
        return { ...option, children: filtered };
      }
    }
    return null;
  }).filter((x): x is StoryMenuOption => x !== null);
}
const data = computed(() => {
  if (filter.value === '') {
    return rawData.value;
  }
  return filterOptions(rawData.value);
});

const selectedKey = computed(() => {
  if (props.value === '') {
    return undefined;
  }
  const section = props.section ?? 'all';
  if (section === 'reading') {
    const entry = navigation.readingEntryForKey(props.value);
    return entry ? `reading|${entry.index}` : undefined;
  }
  const entry = navigation.getEntry(props.value);
  if (!entry) {
    return undefined;
  }
  if (entry.chapterType === 'skin') {
    return section === 'skin' || section === 'all' ? props.value : undefined;
  }
  const chapterType = section === 'all' ? entry.chapterType : section;
  if (entry.chapterType !== chapterType) {
    return undefined;
  }
  const index = homeLibraryChapters(chapterType).indexOf(entry.chapter);
  return index >= 0 ? `home-chapter|${chapterType}|${index}` : undefined;
});

function findPath(
  options: StoryMenuOption[],
  key: string,
  path: string[] = [],
): string[] | undefined {
  for (let i = 0; i < options.length; i += 1) {
    const option = options[i];
    const optionKey = String(option.key);
    if (optionKey === key) {
      return path;
    }
    if (option.children) {
      const found = findPath(option.children, key, [...path, optionKey]);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

const expandedOverride = ref<string[] | null>(null);
watch(() => [props.value, props.section], () => {
  expandedOverride.value = null;
});

const autoExpandedKeys = computed(() => (
  selectedKey.value ? findPath(rawData.value, selectedKey.value) ?? [] : []
));

function updateExpandedKeys(keys: string[]) {
  expandedOverride.value = keys;
}

function getKeys(options: StoryMenuOption[]): string[] {
  return options.flatMap((option) => {
    if (option.children) {
      return [option.key as string, ...getKeys(option.children)];
    }
    return [option.key as string];
  });
}
const expandedKeys = computed(() => {
  if (filter.value !== '') {
    const keys = getKeys(data.value);
    return keys.length > 16 ? undefined : keys;
  }
  return expandedOverride.value ?? autoExpandedKeys.value;
});

function progressMarker(keys?: string[]) {
  if (!keys || keys.length === 0) {
    return null;
  }
  const stats = statsFor(keys);
  if (stats.total === 0 || (stats.read === 0 && stats.reading === 0)) {
    return null;
  }
  return h('span', {
    class: ['progress-dot', stats.read === stats.total ? 'done' : 'partial'],
    title: `${stats.read}/${stats.total} read`,
  });
}

function renderLabel(option: StoryMenuOption) {
  const label = h('span', { className: 'story-heading' }, { default: () => option.label });
  return h('span', { className: 'story-label' }, [
    progressMarker(option.progressKeys),
    label,
  ]);
}

function offlineSelectionBlocked(v: string): boolean {
  if (!offlineMode.value) {
    return false;
  }
  if (v.startsWith('reading|') || v.startsWith('reading-saga|')
    || v.startsWith('home-chapter|')) {
    return offlineMenuDisabled({ key: v } as StoryMenuOption);
  }
  return navigation.getEntry(v) ? !storyKeySavedOffline(v) : false;
}

function selectSearchResult(selection: FullTextSearchSelection) {
  if (offlineSelectionBlocked(selection.key)) {
    return;
  }
  emit('search-select', selection);
}

function selectItem(v: string) {
  if (offlineSelectionBlocked(v)) {
    return;
  }
  // Keep selector opens on the same target path as home chapter/entry cards:
  // unfinished reading opens on its last node and lets the reader choose
  // Resume or Start over, instead of silently restoring the saved line.
  const openChapterKeys = (keys: string[], chapter?: Chapter) => {
    if (keys.length === 0) return;
    const stats = statsFor(keys);
    const wasAllRead = stats.total > 0 && stats.read === stats.total;
    const startMedia = chapter && !offlineMode.value
      ? eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))
      : undefined;
    const untouched = !keys.some((key) => isStoryRead(key));
    if (wasAllRead) {
      setStoriesRead(keys, false);
    }
    const flowKeys = chapter
      ? navigation.flowOrderForChapter(chapter).map((entry) => entry.key)
      : keys;
    const unfinished = unfinishedReadingTarget(flowKeys, progress.stories);
    if (unfinished) {
      emit('update:value', unfinished.key);
      return;
    }
    const start = startMedia && (untouched || wasAllRead) ? startMedia.key : undefined;
    const key = start
      ?? (chapter ? navigation.chapterStartKey(chapter) : undefined)
      ?? navigation.storyStartKey(keys[0]);
    if (!key) return;
    emit('update:value', key);
  };
  if (v.startsWith('reading|')) {
    const index = Number(v.split('|')[1]);
    const entry = navigation.readingOrder[index];
    if (entry) {
      openChapterKeys(entry.keys, entry.chapters[0]);
    }
    return;
  }
  if (v.startsWith('reading-saga|')) {
    const saga = READING_ORDER_SAGAS[Number(v.split('|')[1])];
    const entries = navigation.readingOrder.filter((entry) => entry.saga === saga);
    const first = entries.find((entry) => entry.keys.length > 0);
    if (first) openChapterKeys(first.keys, first.chapters[0]);
    return;
  }
  if (v.startsWith('home-chapter|')) {
    const [, section, index] = v.split('|');
    const chapter = homeLibraryChapters(section as StorySection)[Number(index)];
    if (chapter) openChapterKeys(navigation.chapterKeys(chapter), chapter);
    return;
  }
  emit('update:value', v);
}

</script>
<template>
  <div class="sidebar-search">
    <story-search v-model="filter" @select="selectSearchResult" />
  </div>
  <n-menu ref="menu" :options="data" :value="selectedKey" @update-value="selectItem"
    :accordion="filter === '' || expandedKeys === undefined"
    :expanded-keys="expandedKeys" :root-indent="24"
    @update:expanded-keys="updateExpandedKeys"
    :indent="12" :render-label="(v) => renderLabel(v as StoryMenuOption)">
  </n-menu>
</template>

<style scoped>
.sidebar-search {
  margin-bottom:.45em;
}

:deep(.n-menu) {
  --n-item-text-color: #cbcecc;
  --n-item-text-color-hover: #f2f4f3;
  --n-item-text-color-active: #fdb300;
  --n-item-text-color-active-hover: #fdb300;
  --n-item-icon-color: #cbcecc;
  --n-item-icon-color-hover: #f2f4f3;
  --n-item-icon-color-active: #fdb300;
  --n-item-color-hover: #272c31;
  --n-item-color-active: #33270c;
  --n-item-color-active-hover: #3a2d0e;
  --n-item-height: 28px;
  --n-item-font-size: 0.82em;
  --n-arrow-color: #8a8f8d;
  --n-arrow-color-hover: #f2f4f3;
  --n-arrow-color-active: #fdb300;
}

:deep(.n-menu-item-group-title) {
  padding-top: 0.9em;
  padding-bottom: 0.25em;
  color: #fdb300 !important;
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 0.74em;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

:deep(.n-menu-item-content) {
  border-left: 2px solid transparent;
  border-radius: 0;
}

:deep(.n-menu-item-content::before) {
  border-radius: 0;
}

:deep(.n-menu-item-content:hover) {
  border-left-color: #c7cbc9;
}

:deep(.n-menu-item-content--selected) {
  border-left-color: #fdb300;
}
</style>
