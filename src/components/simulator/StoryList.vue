<script setup lang="ts">
import initJieba, { cut as cutJieba } from 'jieba-wasm';
import {
  NButton, NEllipsis, NFlex, NIcon,
  NInput, NMenu, NModal, NPopover, NSpin,
  type MenuOption, type TreeSelectOption,
} from 'naive-ui';
import { SearchFilled } from '@vicons/material';
import {
  computed, h, ref, onMounted, nextTick, watch,
} from 'vue';

// eslint-disable-next-line import/no-unresolved
import jiebaUrl from '@/../node_modules/jieba-wasm/pkg/web/jieba_rs_wasm_bg.wasm?url';

import {
  type Chapter, type ChapterType, type GfChaptersInfo,
} from '../../types/assets';
import { MAPPED_CHAPTERS } from './edges';
import StoryChart from './StoryChart.vue';
import CHAPTER_TYPE_LABELS, { type StorySection } from './chapterLabels';
import { navigation } from '../../story/navigation';
import { READING_ORDER_SAGAS } from '../../story/readingOrder';
import { isStoryRead, statsFor } from '../../story/progress';
import { chapterLabel, readingEntryLabel } from '../../story/display';

import jsonChapterPresets from '../../assets/chapters.json';

const chapterPresets: GfChaptersInfo = jsonChapterPresets;

type StoryMenuOption = MenuOption & TreeSelectOption & {
  /** Story file keys whose progress is shown next to this entry. */
  progressKeys?: string[];
};

const props = defineProps<{
  value: string,
  setTitleWhenSelected?: boolean,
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
const showMap = ref(false);

function generateLeafOption(
  pair: string | string[],
  i: number,
): StoryMenuOption {
  const description = '';
  if (typeof pair === 'string') {
    return {
      key: pair, label: `Part ${i + 1}`, description, progressKeys: [pair],
    };
  }
  return {
    key: pair[0], label: pair[1], description, progressKeys: [pair[0]],
  };
}

function generateStoryOptions(chapter: Chapter) {
  const stories: StoryMenuOption[] = chapter.stories.map((story) => {
    const key = typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
    const keys = story.files.map((file) => (typeof file === 'string' ? file : file[0]));
    if (story.files.length === 0) {
      return {
        key, label: story.name, disabled: true, progressKeys: [],
      };
    }
    if (story.files.length === 1) {
      return {
        key, label: story.name, description: story.description, progressKeys: keys,
      };
    }
    return {
      key: `:${key}`,
      label: story.name,
      description: story.description,
      progressKeys: keys,
      children: story.files.map((file, k) => generateLeafOption(file, k)),
    };
  });
  const ep = MAPPED_CHAPTERS.find((s) => chapter.name.startsWith(`${s} `));
  if (ep) {
    stories.unshift(generateLeafOption([`map|${ep}`, 'Stage selection interface'], 0));
  }
  return stories;
}
function generateChapterOption(label: ChapterType, name: string): StoryMenuOption {
  const chapters = chapterPresets[label];
  return {
    key: label,
    label: name,
    children: chapters.map((chapter, i) => ({
      key: `${label}-${i}`,
      label: chapterLabel(chapter.name),
      description: chapter.description,
      progressKeys: navigation.chapterKeys(chapter),
      children: generateStoryOptions(chapter),
    })),
  };
}

function generateReadingOrderOption(): StoryMenuOption {
  return {
    type: 'group',
    key: 'reading-order-group',
    label: 'Reading Order',
    children: READING_ORDER_SAGAS.map((saga, sagaIndex) => {
      const entries = navigation.readingOrder.filter((entry) => entry.saga === saga);
      return {
        key: `reading-saga|${sagaIndex}`,
        label: saga,
        progressKeys: [...new Set(entries.flatMap((entry) => entry.keys))],
        children: entries.map((entry) => ({
          key: `reading|${entry.index}`,
          label: readingEntryLabel(entry),
          progressKeys: entry.keys,
          disabled: entry.chapters.length === 0,
        })),
      };
    }),
  };
}

const rawData = computed<StoryMenuOption[]>(() => {
  const section = props.section ?? 'all';
  if (section === 'reading') {
    return [generateReadingOrderOption()];
  }
  if (section === 'all') {
    return [
      generateReadingOrderOption(),
      {
        type: 'group',
        key: 'all-stories-group',
        label: 'All Stories',
        children: (
          [
            'main', 'event', 'colab', 'upgrading', 'bonding',
            'anniversary', 'anniversary5', 'anniversary4', 'anniversary3', 'help', 'skin',
          ] as ChapterType[]
        ).map((type) => generateChapterOption(type, CHAPTER_TYPE_LABELS[type])),
      },
    ];
  }
  return [generateChapterOption(section, CHAPTER_TYPE_LABELS[section])];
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
  if (props.section === 'reading') {
    const entry = navigation.readingEntryForKey(props.value);
    return entry ? `reading|${entry.index}` : undefined;
  }
  return props.value;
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
  const content = [progressMarker(option.progressKeys), label];
  if (!option.description || (option.description as string).trim() === '') {
    return h('span', { className: 'story-label' }, content);
  }
  return h(NEllipsis, { trigger: 'hover' }, {
    default: () => [...content, option.description as string],
  });
}

function setTitle(key: string) {
  if (!props.setTitleWhenSelected) {
    return;
  }
  function find(
    children: StoryMenuOption[],
  ): StoryMenuOption[] | null {
    return children.map((child) => {
      if (child.key === key) {
        return [child];
      }
      if (child.children) {
        const found = find(child.children);
        if (found) {
          found.unshift(child);
          return found;
        }
      }
      return null;
    }).filter((x): x is StoryMenuOption[] => x !== null)[0];
  }
  const found = find(data.value);
  if (found) {
    const label = found.slice(1).map((x) => x.label).join(' > ');
    document.title = label;
  } else {
    document.title = key;
  }
}
const chapterEp = ref('');
const chartSelected = ref('');
const showSearch = ref(false);

function openMap(ep: string) {
  chapterEp.value = ep;
  showMap.value = true;
}
defineExpose({ openMap });

function selectItem(v: string) {
  if (v.startsWith('reading|')) {
    const index = Number(v.split('|')[1]);
    const entry = navigation.readingOrder[index];
    if (entry) {
      const chapter = entry.chapters[0];
      const ep = chapter ? navigation.epForChapter(chapter) : undefined;
      if (ep) {
        openMap(ep);
        return;
      }
      const key = navigation.firstKeyOfReadingEntry(entry, isStoryRead);
      if (key) {
        selectItem(key);
      }
    }
    return;
  }
  if (v.startsWith('reading-saga|')) {
    const saga = READING_ORDER_SAGAS[Number(v.split('|')[1])];
    const entries = navigation.readingOrder.filter((entry) => entry.saga === saga);
    for (let i = 0; i < entries.length; i += 1) {
      const chapter = entries[i].chapters[0];
      const ep = chapter ? navigation.epForChapter(chapter) : undefined;
      if (ep) {
        openMap(ep);
        return;
      }
      const key = navigation.firstKeyOfReadingEntry(entries[i], isStoryRead);
      if (key && !isStoryRead(key)) {
        selectItem(key);
        return;
      }
    }
    const first = entries.flatMap((entry) => entry.keys)[0];
    if (first) {
      selectItem(first);
    }
    return;
  }
  if (v.startsWith('map|')) {
    const chapter = v.split('|')[1];
    showMap.value = true;
    chapterEp.value = chapter;
    return;
  }
  showSearch.value = false;
  showMap.value = false;
  setTitle(v);
  emit('update:value', v);
}
watch(chartSelected, (v) => {
  selectItem(v);
});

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
      Object.values(chapterPresets)
        .flat()
        .flatMap((chapter) => chapter.stories.flatMap((story) => story.files.map((f) => {
          if (typeof f === 'string') {
            return [f, `${chapter.name} - ${story.name}`];
          }
          return [f[0], `${chapter.name} - ${story.name} - ${f[1]}`];
        }))),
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
  <n-modal v-model:show="showMap" preset="card" size="huge" class="story-map-modal">
    <template #header>
      <span>Storyline Connections</span>
    </template>
    <story-chart :ep-name="chapterEp" v-model:value="chartSelected" />
  </n-modal>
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

<style>
.story-map-modal.n-card {
  background: #0b0b0d;
  border: 1px solid #ffffff14;
}
.story-map-modal .n-card-header {
  border-bottom: 1px solid #ffffff12;
}
.story-map-modal .n-card-header__main {
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 0.9em;
  color: #fdb300;
}
</style>
