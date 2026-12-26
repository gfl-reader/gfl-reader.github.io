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
import { navigation } from '../../story/navigation';
import {
  isMediaPlayed, isStoryRead, progress, setStoriesRead, statsFor,
} from '../../story/progress';
import { eventStartLinks } from '../../story/eventMedia';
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

const rawData = computed<StoryMenuOption[]>(() => (
  homeMenu(props.section ?? 'all') as StoryMenuOption[]
));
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

function selectItem(v: string) {
  const openHomeChapter = (section: StorySection, index: number) => {
    const chapter = homeLibraryChapters(section)[index];
    if (!chapter) return;
    const keys = navigation.chapterKeys(chapter);
    if (keys.length === 0) return;
    const stats = statsFor(keys);
    const wasAllRead = stats.total > 0 && stats.read === stats.total;
    const startMedia = eventStartLinks(chapter.name)
      .find((link) => !isMediaPlayed(link.key));
    const untouched = !keys.some((key) => isStoryRead(key));
    if (wasAllRead) {
      setStoriesRead(keys, false);
    }
    // Same targets as home chapter cards: resume unfinished reading, or start
    // at the first unplayed PV / canonical node. Cards mirror the home tab.
    const flowKeys = navigation.flowOrderForChapter(chapter)
      .map((entry) => entry.key);
    const unfinished = unfinishedReadingTarget(flowKeys, progress.stories);
    if (unfinished) {
      showSearch.value = false;
      emit('update:value', unfinished.key);
      return;
    }
    const start = startMedia && (untouched || wasAllRead) ? startMedia.key : undefined;
    const key = start
      ?? navigation.chapterStartKey(chapter)
      ?? navigation.storyStartKey(keys[0]);
    if (!key) return;
    showSearch.value = false;
    emit('update:value', key);
  };
  const openStoryStart = (keys: string[]) => {
    const chapter = keys.length > 0 ? navigation.getEntry(keys[0])?.chapter : undefined;
    const flowKeys = chapter
      ? navigation.flowOrderForChapter(chapter).map((entry) => entry.key)
      : keys;
    const unfinished = unfinishedReadingTarget(flowKeys, progress.stories);
    const key = unfinished?.key
      ?? (chapter ? navigation.chapterStartKey(chapter) : undefined)
      ?? (keys.length > 0 ? navigation.storyStartKey(keys[0]) : undefined);
    if (!key) return;
    showSearch.value = false;
    emit('update:value', key);
  };
  if (v.startsWith('reading|')) {
    const index = Number(v.split('|')[1]);
    const entry = navigation.readingOrder[index];
    if (entry) {
      // Menu chapter selection jumps straight into its first node instead of
      // stopping at the Storyline Connections map.
      openStoryStart(entry.keys);
    }
    return;
  }
  if (v.startsWith('reading-saga|')) {
    const saga = READING_ORDER_SAGAS[Number(v.split('|')[1])];
    const entries = navigation.readingOrder.filter((entry) => entry.saga === saga);
    const first = entries.find((entry) => entry.keys.length > 0);
    if (first) openStoryStart(first.keys);
    return;
  }
  if (v.startsWith('home-chapter|')) {
    const [, section, index] = v.split('|');
    openHomeChapter(section as StorySection, Number(index));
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
  <n-flex>
    <n-input v-model:value="filter" placeholder="Search" clearable autosize
      :disabled="preventAutofocus" style="flex: 1" @keyup.enter="search()">
      <template #prefix>
        <n-icon :component="SearchFilled" />
      </template>
    </n-input>
    <n-button :loading="searchLoading" @click="search()">Full-text Search</n-button>
  </n-flex>
  <n-menu ref="menu" :options="data" :value="selectedKey" @update-value="selectItem"
    :accordion="filter === '' || expandedKeys === undefined"
    :expanded-keys="expandedKeys" :root-indent="24"
    @update:expanded-keys="updateExpandedKeys"
    :indent="12" :render-label="(v) => renderLabel(v as StoryMenuOption)">
  </n-menu>
  <n-modal v-model:show="showSearch" preset="card" size="huge" title="Full-text Search"
    style="max-width: 90vw; max-height: 90vh; overflow-y: auto;">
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

:deep(.n-menu-item-group-title) {
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 0.72em;
  color: #fdb300 !important;
  padding-top: 1em;
}

:deep(.n-menu-item-content) {
  border-left: 2px solid transparent;
}

:deep(.n-menu-item-content:hover) {
  border-left-color: #fdb300;
}

.search-results li {
  cursor: pointer;
}

.search-results li:hover {
  background-color: #222;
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
  color: #bbb;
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
