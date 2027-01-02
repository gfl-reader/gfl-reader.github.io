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
import { readingEntryIsSideBranch } from '../../story/display';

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

const menuTheme = {
  color: 'transparent',
  borderRadius: '0',
  groupTextColor: 'var(--menu-accent, #fdb300)',
  itemColorHover: 'var(--menu-fill-hover, #272c31)',
  itemColorActive: 'var(--menu-fill-active, #33270c)',
  itemColorActiveHover: '#3a2d0e',
  itemTextColor: '#cbcecc',
  itemTextColorHover: '#f2f4f3',
  itemTextColorActive: 'var(--menu-accent, #fdb300)',
  itemTextColorActiveHover: 'var(--menu-accent, #fdb300)',
  itemTextColorChildActive: 'var(--menu-accent, #fdb300)',
  itemTextColorChildActiveHover: 'var(--menu-accent, #fdb300)',
  itemIconColor: '#cbcecc',
  itemIconColorHover: '#f2f4f3',
  itemIconColorActive: 'var(--menu-accent, #fdb300)',
  itemIconColorActiveHover: 'var(--menu-accent, #fdb300)',
  itemIconColorChildActive: 'var(--menu-accent, #fdb300)',
  itemIconColorChildActiveHover: 'var(--menu-accent, #fdb300)',
  arrowColor: '#8a8f8d',
  arrowColorHover: '#f2f4f3',
  arrowColorActive: 'var(--menu-accent, #fdb300)',
  arrowColorActiveHover: 'var(--menu-accent, #fdb300)',
  arrowColorChildActive: 'var(--menu-accent, #fdb300)',
  arrowColorChildActiveHover: 'var(--menu-accent, #fdb300)',
};

function menuItemIsSide(option: StoryMenuOption): boolean {
  const key = String(option.key);
  if (key.startsWith('reading|')) {
    const entry = navigation.readingOrder[Number(key.split('|')[1])];
    return entry ? readingEntryIsSideBranch(entry) : false;
  }
  if (key.startsWith('reading-saga|') || key === 'reading-order-group') {
    return false;
  }
  if (key.startsWith('home-section|')) {
    return key !== 'home-section|main';
  }
  if (key.startsWith('home-chapter|')) {
    const [, section] = key.split('|');
    return section !== 'main';
  }
  const entry = navigation.getEntry(key);
  return entry ? entry.chapterType !== 'main' : false;
}

function menuNodeProps(option: StoryMenuOption) {
  const key = String(option.key);
  if (option.type === 'group') {
    if (key === 'reading-order-group') {
      return { class: 'sidebar-group-reading' };
    }
    if (key.startsWith('home-section|') && key !== 'home-section|main') {
      return { class: 'sidebar-group-side' };
    }
    return {};
  }
  return menuItemIsSide(option) ? { class: 'sidebar-item-side' } : {};
}

function renderLabel(option: StoryMenuOption) {
  const isSaga = Boolean(option.children?.length);
  const label = h('span', {
    className: ['story-heading', { 'story-heading-saga': isSaga }],
  }, { default: () => option.label });
  return h('span', { className: 'story-label' }, [label]);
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
  <div class="sidebar-menu">
    <n-menu ref="menu" :options="data" :value="selectedKey" @update-value="selectItem"
      :theme-overrides="menuTheme"
      :accordion="filter === '' || expandedKeys === undefined"
      :expanded-keys="expandedKeys" :root-indent="24"
      @update:expanded-keys="updateExpandedKeys"
      :node-props="(v) => menuNodeProps(v as StoryMenuOption)"
      :indent="12" :render-label="(v) => renderLabel(v as StoryMenuOption)">
    </n-menu>
  </div>
</template>

<style scoped>
.sidebar-search {
  margin-bottom:.6em;
}

:deep(.n-menu) {
  background: transparent;
  padding-bottom: 0;
  font-family: var(--font-body);
}

:deep(.n-menu-item-group-title) {
  display: flex;
  align-items: center;
  gap: .5em;
  height: auto;
  margin: 0 0 .2em;
  padding: .7em 0 .45em;
  color: var(--menu-accent, #fdb300) !important;
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 0.74em;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

:deep(.n-menu-item-group-title.sidebar-group-side) {
  color: #6fb3e0 !important;
}

:deep(.n-menu-item-group-title.sidebar-group-side::after) {
  background: linear-gradient(90deg, #6fb3e033, transparent);
}

:deep(.sidebar-group-reading::before) {
  content: '\25C6';
  flex: none;
  font-size: 0.78em;
  opacity: 0.85;
}

:deep(.n-menu-item-group-title::after) {
  content: '';
  flex: 1 1 auto;
  height: 1px;
  margin-left: 0.2em;
  background: linear-gradient(90deg, #ffffff26, transparent);
}

:deep(.n-menu-item-content) {
  --sidebar-accent: var(--menu-accent, #fdb300);
  --sidebar-glow: #fdb30044;
  --sidebar-rail-idle: transparent;
  --sidebar-rail-hover: var(--menu-accent, #fdb300);
  --sidebar-hover-fill: #fdb3001f;
  --sidebar-active-fill: var(--menu-fill-active, #33270c);
  --sidebar-active-hover-fill: #3a2d0e;
  border-left: 2px solid var(--sidebar-rail-idle);
  border-radius: 0;
  padding-right: 12px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

:deep(.sidebar-item-side .n-menu-item-content) {
  --sidebar-accent: #6fb3e0;
  --sidebar-glow: #6fb3e044;
  --sidebar-rail-idle: #6fb3e066;
  --sidebar-rail-hover: #6fb3e0;
  --sidebar-hover-fill: #6fb3e021;
  --sidebar-active-fill: #6fb3e033;
  --sidebar-active-hover-fill: #6fb3e042;
}

:deep(.n-menu-item-content::before) {
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  border-radius: 0;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
  transition: background-color 0.15s ease;
}

:deep(.n-menu-item-content:not(.n-menu-item-content--disabled):hover) {
  border-left-color: var(--sidebar-rail-hover);
}

:deep(.sidebar-item-side .n-menu-item-content-header) {
  color: #6fb3e0 !important;
}

:deep(.n-menu-item-content--selected),
:deep(.n-menu-item-content--child-active) {
  border-left-color: var(--sidebar-accent);
}

:deep(.n-menu-item-content--selected .n-menu-item-content-header),
:deep(.n-menu-item-content--child-active .n-menu-item-content-header) {
  color: var(--sidebar-accent);
  text-shadow: 0 0 6px var(--sidebar-glow);
}

:deep(.n-menu-item-content:not(.n-menu-item-content--disabled):hover::before) {
  background-color: var(--sidebar-hover-fill);
}

:deep(.n-menu-item-content.n-menu-item-content--selected::before) {
  background-color: var(--sidebar-active-fill);
}

:deep(.n-menu-item-content.n-menu-item-content--selected:hover::before) {
  background-color: var(--sidebar-active-hover-fill);
}

:deep(.story-label) {
  display: flex;
  align-items: center;
  gap: .5em;
  min-width: 0;
}

:deep(.story-heading) {
  min-width: 0;
  margin-right: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-body);
  font-weight: 500;
  letter-spacing: 0.01em;
}

:deep(.story-heading-saga) {
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 0.86em;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
</style>
