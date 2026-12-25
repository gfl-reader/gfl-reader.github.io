<script setup lang="ts">
import initJieba, { cut as cutJieba } from 'jieba-wasm';
import {
  NButton, NFlex, NIcon,
  NInput, NMenu, NModal, NPopover, NSpin,
  type MenuOption, type TreeSelectOption,
} from 'naive-ui';
import { SearchFilled } from '@vicons/material';
import {
  computed, h, ref, onMounted, nextTick, watch,
} from 'vue';

// eslint-disable-next-line import/no-unresolved
import jiebaUrl from '@/../node_modules/jieba-wasm/pkg/web/jieba_rs_wasm_bg.wasm?url';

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
  locations: number[];
}
interface PageFind {
  init: () => Promise<void>;
  options: (options: {
    ranking: {
      pageLength?: number;
      termFrequency?: number;
      termSimilarity?: number;
      termSaturation?: number;
    },
  }) => Promise<void>;
  search: (text: string) => Promise<{
    results: {
      id: string,
      data: () => Promise<PageFindResult>,
      score: number,
      words: number[],
    }[],
  }>;
}
const pagefind = ref<PageFind>();
const searchResults = ref<PageFindResult[]>([]);
const reverseTitleIndex = ref<Record<string, string>>({});
async function search() {
  showSearch.value = true;
  if (!pagefind.value) {
    const base = window.location.href;
    await initJieba(jiebaUrl);
    const pf: PageFind = await import(/* @vite-ignore */ new URL('/search/pagefind.js', base).href);
    await pf.options({
      ranking: {
        pageLength: 0,
        termFrequency: 0,
      },
    });
    await pf.init();
    pagefind.value = pf;
    reverseTitleIndex.value = Object.fromEntries(
      navigation.entries.map((entry) => [
        entry.key,
        [entry.chapter.name, entry.story.name, entry.partLabel]
          .filter(Boolean).join(' - '),
      ]),
    );
  }
  const index = await pagefind.value!.search(cutJieba(filter.value, false).join(' '));
  const results = await Promise.all(index.results.map((result) => result.data()));
  searchResults.value = results.sort((a, b) => {
    const aRank = a.content.includes(filter.value) ? 1 : 0;
    const bRank = b.content.includes(filter.value) ? 1 : 0;
    return bRank - aRank;
  });
}
</script>

<template>
  <n-flex>
    <n-input v-model:value="filter" placeholder="Search" clearable autosize
      :disabled="preventAutofocus" style="flex: 1">
      <template #prefix>
        <n-icon :component="SearchFilled" />
      </template>
    </n-input>
    <n-popover trigger="hover">
      <template #trigger>
        <n-button @click="search()">Full-text Search</n-button>
      </template>
      <span>May take some time</span>
    </n-popover>
  </n-flex>
  <n-menu ref="menu" :options="data" :value="selectedKey" @update-value="selectItem"
    :accordion="filter === '' || expandedKeys === undefined"
    :expanded-keys="expandedKeys" :root-indent="24"
    @update:expanded-keys="updateExpandedKeys"
    :indent="12" :render-label="(v) => renderLabel(v as StoryMenuOption)">
  </n-menu>
  <n-modal v-model:show="showSearch" preset="card" size="huge"
    style="max-width: 90vw; max-height: 90vh; overflow-y: auto;">
    <n-spin v-if="!pagefind" />
    <ul class="search-results">
      <li v-for="result in searchResults" :key="result.raw_url" @click="selectItem(result.raw_url)">
        <span class="title">{{ reverseTitleIndex[result.raw_url] ?? result.raw_url }}</span>
        <p class="excerpt" v-html="result.excerpt" />
      </li>
    </ul>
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
</style>
