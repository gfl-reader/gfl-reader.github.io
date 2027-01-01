<script setup lang="ts">
import {
  NButton, NFlex, NIcon,
  NInput, NMenu, NModal, NSpin,
  type MenuOption, type TreeSelectOption,
} from 'naive-ui';
import { SearchFilled } from '@vicons/material';
import {
  computed, h, ref, onMounted, nextTick, watch,
} from 'vue';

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
import { settings } from '../../story/settings';
import {
  fullTextEntryUrl, fullTextModuleUrl, fullTextIndexLanguage,
  prepareFullTextQuery, SEARCH_LOAD_TIMEOUT_MS, SEARCH_PAGE_SIZE,
} from '../../story/fullTextSearch';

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
}>();

const filter = ref('');
const preventAutofocus = ref(true);
onMounted(() => nextTick(() => {
  preventAutofocus.value = false;
}));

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

const showSearch = ref(false);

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
      showSearch.value = false;
      emit('update:value', unfinished.key);
      return;
    }
    const start = startMedia && (untouched || wasAllRead) ? startMedia.key : undefined;
    const key = start
      ?? (chapter ? navigation.chapterStartKey(chapter) : undefined)
      ?? navigation.storyStartKey(keys[0]);
    if (!key) return;
    showSearch.value = false;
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
  showSearch.value = false;
  emit('update:value', v);
}

interface PageFindResult {
  url: string;
  raw_url: string;
  content: string;
  excerpt: string;
  meta?: { title?: string };
  locations?: number[];
}
interface PageFindHit {
  id: string;
  score: number;
  words: number[];
  data: () => Promise<PageFindResult>;
}
interface PageFindSearchResponse {
  results: PageFindHit[];
  unfilteredResultCount?: number;
}
interface PageFindModule {
  init: () => Promise<void>;
  destroy?: () => Promise<void>;
  search: (text: string) => Promise<PageFindSearchResponse>;
}
const pagefind = ref<PageFindModule>();
const searchResults = ref<PageFindResult[]>([]);
const reverseTitleIndex = computed<Record<string, string>>(() => Object.fromEntries(
  navigation.entries.map((entry) => [
    entry.key,
    [entry.chapter.name, entry.story.name, entry.partLabel]
      .filter(Boolean).join(' - '),
  ]),
));
const loadedSearchLanguage = ref<'en' | 'zh'>();
let pagefindLoad: Promise<PageFindModule> | null = null;
let pagefindGeneration = 0;
const searchLoading = ref(false);
const searchLoadingMore = ref(false);
const searchError = ref('');
const searchedQuery = ref('');
const searchTotal = ref(0);
let resultHandles: PageFindHit[] = [];
let searchSequence = 0;

function resetPagefindLoader() {
  pagefindGeneration += 1;
  const current = pagefind.value;
  pagefind.value = undefined;
  loadedSearchLanguage.value = undefined;
  pagefindLoad = null;
  if (current?.destroy) {
    current.destroy().catch(() => undefined);
  }
}

watch(() => settings.language, () => {
  searchSequence += 1;
  searchLoading.value = false;
  searchLoadingMore.value = false;
  searchError.value = '';
  searchedQuery.value = '';
  searchTotal.value = 0;
  searchResults.value = [];
  resultHandles = [];
  resetPagefindLoader();
});

async function ensurePagefind(): Promise<PageFindModule> {
  const language = fullTextIndexLanguage(settings.language);
  if (pagefind.value && loadedSearchLanguage.value === language) {
    return pagefind.value;
  }
  if (pagefind.value && loadedSearchLanguage.value !== language) {
    resetPagefindLoader();
  }
  if (!pagefindLoad) {
    const generation = pagefindGeneration;
    const loading = (async () => {
      // Resolve against the page (not origin root) so deployments under a
      // sub-path load their own search index.
      const base = document.baseURI || window.location.href;
      let module: PageFindModule | undefined;
      try {
        const entryResponse = await fetch(fullTextEntryUrl(base, language), {
          cache: 'no-store',
        });
        if (!entryResponse.ok) {
          throw new Error(`Search index entry HTTP ${entryResponse.status}`);
        }
        try {
          await entryResponse.json();
        } catch {
          throw new Error('Search index entry is not valid JSON');
        }
        const moduleUrl = fullTextModuleUrl(base, language);
        module = await import(/* @vite-ignore */ moduleUrl) as PageFindModule;
        await module.init();
        // The generated Pagefind module starts initialising in its
        // constructor; an empty search awaits that initialization and fails
        // through the timeout if the wasm/chunks cannot be loaded.
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            module.search(''),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => {
                reject(new Error('Search index loading timed out'));
              }, SEARCH_LOAD_TIMEOUT_MS);
            }),
          ]);
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }
        if (generation === pagefindGeneration) {
          pagefind.value = module;
          loadedSearchLanguage.value = language;
        } else {
          await module.destroy?.().catch(() => undefined);
        }
        return module;
      } catch (error) {
        await module?.destroy?.().catch(() => undefined);
        throw error;
      }
    })();
    pagefindLoad = loading;
    loading.finally(() => {
      if (pagefindLoad === loading) {
        pagefindLoad = null;
      }
    }).catch(() => undefined);
  }
  const module = await pagefindLoad;
  if (pagefind.value === module && loadedSearchLanguage.value === language) {
    return module;
  }
  return ensurePagefind();
}

async function loadNextSearchPage(sequence: number) {
  const start = searchResults.value.length;
  if (start >= resultHandles.length) {
    return;
  }
  const page = resultHandles.slice(start, start + SEARCH_PAGE_SIZE);
  const results = await Promise.all(page.map((handle) => handle.data()));
  if (sequence !== searchSequence) {
    return;
  }
  searchResults.value = [...searchResults.value, ...results];
}

async function loadMoreResults() {
  const sequence = searchSequence;
  searchLoadingMore.value = true;
  try {
    await loadNextSearchPage(sequence);
  } catch {
    if (sequence === searchSequence) {
      searchError.value = 'Could not load more search results.';
    }
  } finally {
    if (sequence === searchSequence) {
      searchLoadingMore.value = false;
    }
  }
}

async function search() {
  const query = prepareFullTextQuery(filter.value);
  searchSequence += 1;
  const sequence = searchSequence;
  showSearch.value = true;
  searchError.value = '';
  searchedQuery.value = query;
  searchResults.value = [];
  resultHandles = [];
  searchTotal.value = 0;
  searchLoadingMore.value = false;
  if (!query) {
    searchLoading.value = false;
    return;
  }
  searchLoading.value = true;
  try {
    const module = await ensurePagefind();
    if (sequence !== searchSequence) return;
    const response = await module.search(query);
    if (sequence !== searchSequence) return;
    resultHandles = response.results;
    // Quoted/exact queries can report a larger unfiltered count than the
    // handles actually returned; paginate by the handles we can display.
    searchTotal.value = response.results.length;
    await loadNextSearchPage(sequence);
  } catch {
    if (sequence === searchSequence) {
      searchError.value = 'Full-text search index is unavailable. Run `pnpm build-index` and reload.';
    }
  } finally {
    if (sequence === searchSequence) {
      searchLoading.value = false;
    }
  }
}
</script>

<template>
  <n-flex class="story-search" align="center">
    <n-input v-model:value="filter" placeholder="Search" clearable autosize
      :disabled="preventAutofocus" style="flex: 1" @keyup.enter="search()">
      <template #prefix>
        <n-icon :component="SearchFilled" />
      </template>
    </n-input>
    <n-button class="story-search-submit" :loading="searchLoading" @click="search()">
      Full-text Search
    </n-button>
  </n-flex>
  <n-menu ref="menu" :options="data" :value="selectedKey" @update-value="selectItem"
    :accordion="filter === '' || expandedKeys === undefined"
    :expanded-keys="expandedKeys" :root-indent="24"
    @update:expanded-keys="updateExpandedKeys"
    :indent="12" :render-label="(v) => renderLabel(v as StoryMenuOption)">
  </n-menu>
  <n-modal v-model:show="showSearch" preset="card" size="huge" title="Full-text Search"
    to="#app"
    style="max-width: calc(var(--viewport-width, 100vw) * 0.9
        - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px));
      max-height: calc(var(--viewport-height, 100vh) * 0.9
        - var(--stage-safe-top, 0px) - var(--stage-safe-bottom, 0px)); overflow-y: auto;">
    <n-spin v-if="searchLoading" />
    <p v-else-if="searchError" class="search-error">{{ searchError }}</p>
    <p v-else-if="!searchedQuery" class="search-hint">
      Type a word or phrase in the search box, then press Enter or click Full-text Search.
    </p>
    <template v-else>
      <p v-if="searchTotal > 0" class="search-summary">
        Showing {{ searchResults.length }} of {{ searchTotal }}
        result{{ searchTotal === 1 ? '' : 's' }}
      </p>
      <p v-if="searchResults.length === 0" class="search-empty">
        No results for "{{ searchedQuery }}".
      </p>
      <ul v-else class="search-results">
        <li v-for="result in searchResults" :key="result.raw_url"
          @click="selectItem(result.raw_url)">
          <span class="title">
            {{ result.meta?.title ?? reverseTitleIndex[result.raw_url] ?? result.raw_url }}
          </span>
          <p class="excerpt" v-html="result.excerpt" />
        </li>
      </ul>
      <div v-if="searchResults.length < searchTotal" class="search-more">
        <n-button :loading="searchLoadingMore" @click="loadMoreResults()">
          Show more results
        </n-button>
      </div>
    </template>
  </n-modal>
</template>
<style scoped>
.story-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  vertical-align: middle;
}

.progress-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.progress-dot.done {
  background: #63e2b7;
}

.progress-dot.partial {
  background: #fdb300;
}

.story-search {
  align-items: center;
  margin-bottom: 0.45em;
}

.story-search :deep(.n-input) {
  --n-color: #171a1d !important;
  --n-color-focus: #171a1d !important;
  --n-text-color: #e8e8ea !important;
  --n-placeholder-color: #8a8f8d !important;
  --n-border: 1px solid #c7cbc9 !important;
  --n-border-hover: 1px solid #f2f4f3 !important;
  --n-border-focus: 1px solid #fdb300 !important;
  --n-border-radius: 0 !important;
  --n-box-shadow-focus: 0 0 0 1px #fdb30055 !important;
  height: 28px;
  box-sizing: border-box;
  font-size: 0.82em;
}

.story-search :deep(.n-input .n-input-wrapper) {
  height: 100%;
  min-height: 0;
  padding: 0 10px;
}

.story-search :deep(.n-input__input-el) {
  height: 100%;
  line-height: normal;
}

.story-search :deep(.n-input__prefix),
.story-search :deep(.n-base-clear) {
  color: #cbcecc;
}

.story-search :deep(.n-input:focus-within .n-input__prefix) {
  color: #fdb300;
}

.story-search-submit.n-button {
  --n-color: #171a1d !important;
  --n-color-hover: #272c31 !important;
  --n-color-pressed: #33270c !important;
  --n-color-focus: #272c31 !important;
  --n-border: 1px solid #c7cbc9 !important;
  --n-border-hover: 1px solid #f2f4f3 !important;
  --n-border-pressed: 1px solid #f0b53b !important;
  --n-border-focus: 1px solid #fdb300 !important;
  --n-text-color: #d5d8d6 !important;
  --n-text-color-hover: #f2f4f3 !important;
  --n-text-color-pressed: #fdb300 !important;
  --n-text-color-focus: #fdb300 !important;
  --n-border-radius: 0 !important;
  --n-height: 28px !important;
  box-sizing: border-box;
  height: 28px;
  padding: 0 10px;
  box-shadow: none !important;
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 0.78em;
  font-weight: 600;
  letter-spacing: 0.055em;
  text-transform: uppercase;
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

.search-results li {
  margin-bottom: 0.35em;
  padding: 0.4em 0.55em;
  border-left: 2px solid transparent;
  background: #171a1d;
  cursor: pointer;
}

.search-results li:hover {
  border-left-color: #fdb300;
  background-color: #272c31;
}

.search-results li span.title {
  font-size: 1.4em;
}

.search-results li p.excerpt {
  font-size: 0.9em;
}

.search-results li p.excerpt mark {
  text-decoration: underline;
}

.search-summary,
.search-empty,
.search-hint {
  color: #cbcecc;
  margin: 0 0 0.75em;
}

.search-error {
  color: #ff8a80;
  margin: 0;
}

.search-more {
  display: flex;
  justify-content: center;
  padding: 0.75em 0 0.25em;
}
</style>
