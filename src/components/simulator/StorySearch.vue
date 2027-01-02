<script setup lang="ts">
import { NIcon } from 'naive-ui';
import { SearchFilled } from '@vicons/material';
import {
  computed, nextTick, onBeforeUnmount, onMounted, ref, watch,
} from 'vue';

import { navigation } from '../../story/navigation';
import { offlineMode } from '../../story/onlineStatus';
import { storyKeySavedOffline } from '../../story/offlineAvailability';
import { settings } from '../../story/settings';
import {
  fullTextEntryUrl, fullTextModuleUrl, fullTextIndexLanguage,
  prepareFullTextQuery, SEARCH_LOAD_TIMEOUT_MS, SEARCH_PAGE_SIZE,
  type FullTextSearchSelection,
} from '../../story/fullTextSearch';

const props = defineProps<{
  modelValue: string,
  /** Smaller titlebar variant that blends into the homepage row. */
  compact?: boolean,
}>();
const emit = defineEmits<{
  'update:modelValue': [value: string],
  select: [selection: FullTextSearchSelection],
}>();

const query = computed({
  get: () => props.modelValue,
  set: (value: string) => emit('update:modelValue', value),
});

const input = ref<HTMLInputElement>();
const inputBlocked = ref(true);
onMounted(() => nextTick(() => {
  inputBlocked.value = false;
}));

function clearQuery() {
  query.value = '';
  input.value?.focus();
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

const showSearch = ref(false);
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
  const preparedQuery = prepareFullTextQuery(query.value);
  searchSequence += 1;
  const sequence = searchSequence;
  showSearch.value = true;
  searchError.value = '';
  searchedQuery.value = preparedQuery;
  searchResults.value = [];
  resultHandles = [];
  searchTotal.value = 0;
  searchLoadingMore.value = false;
  if (!preparedQuery) {
    searchLoading.value = false;
    return;
  }
  searchLoading.value = true;
  try {
    const module = await ensurePagefind();
    if (sequence !== searchSequence) return;
    const response = await module.search(preparedQuery);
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

function closeSearch() {
  showSearch.value = false;
}

function selectResult(result: PageFindResult) {
  const key = result.raw_url;
  if (offlineMode.value && !storyKeySavedOffline(key)) {
    return;
  }
  showSearch.value = false;
  emit('select', {
    key,
    locations: result.locations,
    excerpt: result.excerpt,
    content: result.content,
  });
}

function onGlobalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && showSearch.value) {
    closeSearch();
  }
}
onMounted(() => window.addEventListener('keydown', onGlobalKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKeydown));
</script>

<template>
  <div class="story-search" :class="{ 'is-compact': compact }">
    <label class="story-search-field">
      <n-icon class="story-search-icon" :component="SearchFilled" aria-hidden="true" />
      <input ref="input" v-model="query" class="story-search-input" type="search"
        placeholder="Search" autocomplete="off" spellcheck="false"
        :disabled="inputBlocked" aria-label="Search"
        @keyup.enter="search()" />
      <button v-if="query" type="button" class="story-search-clear"
        aria-label="Clear search" @click="clearQuery">
        <span aria-hidden="true">&times;</span>
      </button>
    </label>
    <button type="button" class="menu-button story-search-submit"
      :disabled="searchLoading" @click="search()">
      <span v-if="searchLoading" class="story-search-spinner" aria-hidden="true"></span>
      <span>Full-text Search</span>
    </button>
  </div>
  <teleport to="#app">
    <div v-if="showSearch" class="story-search-overlay" @click.self="closeSearch">
      <section class="story-search-dialog menu-frame" role="dialog" aria-modal="true"
        aria-labelledby="story-search-title" tabindex="-1">
        <header class="story-search-header">
          <div class="story-search-heading">
            <span class="story-search-kicker">Archive index</span>
            <h2 id="story-search-title">Full-text Search</h2>
          </div>
          <button type="button" class="menu-button story-search-close"
            @click="closeSearch">Close</button>
        </header>
        <div class="story-search-body">
          <p v-if="searchedQuery" class="story-search-query">
            <span class="story-search-query-label">Query</span>
            <span class="story-search-query-text">{{ searchedQuery }}</span>
          </p>
          <div v-if="searchLoading" class="story-search-state story-search-loading">
            <span class="story-search-spinner" aria-hidden="true"></span>
            <span>Searching archive</span>
          </div>
          <p v-else-if="searchError" class="story-search-state story-search-error">
            {{ searchError }}
          </p>
          <p v-else-if="!searchedQuery" class="story-search-state story-search-hint">
            Type a word or phrase in the search box, then press Enter or click
            Full-text Search.
          </p>
          <template v-else>
            <p v-if="searchTotal > 0" class="story-search-summary">
              Showing {{ searchResults.length }} of {{ searchTotal }}
              result{{ searchTotal === 1 ? '' : 's' }}
            </p>
            <p v-if="searchResults.length === 0" class="story-search-empty">
              No results for "{{ searchedQuery }}".
            </p>
            <ul v-else class="story-search-results">
              <li v-for="result in searchResults" :key="result.raw_url">
                <button type="button" class="story-search-result"
                  @click="selectResult(result)">
                  <span class="story-search-result-title">
                    <span class="story-search-result-mark" aria-hidden="true">&#9670;</span>
                    {{ result.meta?.title ?? reverseTitleIndex[result.raw_url] ?? result.raw_url }}
                  </span>
                  <p class="story-search-result-excerpt" v-html="result.excerpt" />
                </button>
              </li>
            </ul>
            <div v-if="searchResults.length < searchTotal" class="story-search-more">
              <button type="button" class="menu-button story-search-more-button"
                :disabled="searchLoadingMore" @click="loadMoreResults()">
                {{ searchLoadingMore ? 'Loading' : 'Show more results' }}
              </button>
            </div>
          </template>
        </div>
      </section>
    </div>
  </teleport>
</template>

<style scoped>
.story-search {
  display:flex;
  align-items:center;
  gap:.4em;
  min-width:0;
}
.story-search-field {
  display:flex;
  align-items:center;
  gap:.4em;
  flex:1 1 0;
  min-width:0;
  height:28px;
  box-sizing:border-box;
  padding:0 8px 0 9px;
  border:1px solid var(--menu-border);
  background:var(--menu-fill);
  transition:border-color .15s ease, background-color .15s ease;
  cursor:text;
}
.story-search-field:focus-within {
  border-color:var(--menu-accent);
  background:var(--menu-fill-active);
}
.story-search-icon {
  flex:none;
  font-size:.95em;
  color:#8a8f8d;
  transition:color .15s ease;
}
.story-search-field:focus-within .story-search-icon {
  color:var(--menu-accent);
}
.story-search-input {
  flex:1 1 0;
  width:0;
  min-width:0;
  height:100%;
  padding:0;
  border:0;
  background:transparent;
  color:#e8e8ea;
  font-family:var(--font-body);
  font-size:.82em;
  line-height:1;
  outline:none;
}
.story-search-input::placeholder {
  color:#8a8f8d;
}
.story-search-input::-webkit-search-cancel-button,
.story-search-input::-webkit-search-decoration {
  display:none;
}
.story-search-input:disabled {
  opacity:.5;
}
.story-search-clear {
  flex:none;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:1.1em;
  height:100%;
  padding:0;
  border:0;
  background:none;
  color:#cbcecc;
  font-family:var(--font-ui);
  font-size:.95em;
  line-height:1;
  cursor:pointer;
}
.story-search-clear:hover {
  color:var(--menu-accent);
}
.story-search-submit.menu-button {
  --button-height:28px;
  --button-border:var(--menu-accent-border);
  --button-fill:var(--menu-fill-active);
  flex:none;
  gap:.35em;
  padding:0 10px;
  color:var(--menu-accent);
  font-size:.78em;
  font-weight:600;
  white-space:nowrap;
}
.story-search-submit.menu-button:hover {
  --button-border:var(--menu-accent);
  --button-fill:#3a2d0e;
  color:#ffb066;
}
.story-search-submit.menu-button:disabled {
  opacity:.6;
  cursor:default;
}
.story-search-spinner {
  flex:none;
  width:.85em;
  height:.85em;
  border:1.5px solid #fdb30040;
  border-top-color:var(--menu-accent);
  border-radius:50%;
  animation:story-search-spin .7s linear infinite;
}
@keyframes story-search-spin {
  to { transform:rotate(360deg); }
}
.story-search-overlay {
  position:fixed;
  inset:0;
  z-index:3000;
  display:flex;
  align-items:center;
  justify-content:center;
  box-sizing:border-box;
  padding:12px;
  background:#000a;
  -webkit-backdrop-filter:blur(4px);
  backdrop-filter:blur(4px);
}
.story-search-dialog {
  --frame-chamfer:24px;
  --frame-border:var(--menu-accent-border);
  --frame-fill:#0b0b0d;
  display:flex;
  flex-direction:column;
  width:min(44rem, calc(var(--viewport-width, 100vw)
    - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px) - 2em));
  max-width:calc(var(--viewport-width, 100vw) * 0.9
        - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px));
  max-height:calc(var(--viewport-height, 100vh) * 0.9
        - var(--stage-safe-top, 0px) - var(--stage-safe-bottom, 0px));
  box-sizing:border-box;
  overflow:hidden;
  color:#e8e8ea;
  font-family:var(--font-body);
  outline:none;
}
.story-search-header {
  flex:none;
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:1em;
  padding:1em 1.15em .85em;
  border-bottom:1px solid #ffffff18;
}
.story-search-heading {
  min-width:0;
}
.story-search-kicker {
  display:block;
  margin-bottom:.25em;
  color:var(--menu-accent);
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:.68em;
  font-weight:700;
  letter-spacing:.16em;
  line-height:1;
  text-transform:uppercase;
}
.story-search-header h2 {
  margin:0;
  color:#f4f4f5;
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:1.25em;
  font-weight:700;
  letter-spacing:.1em;
  line-height:1.05;
  text-transform:uppercase;
}
.story-search-close.menu-button {
  --button-height:26px;
  flex:none;
  padding:0 10px;
  font-size:.72em;
}
.story-search-body {
  min-height:0;
  overflow-y:auto;
  padding:1em 1.15em 1.15em;
  scrollbar-width:thin;
  scrollbar-color:#555a58 transparent;
}
.story-search-query {
  display:flex;
  align-items:baseline;
  flex-wrap:wrap;
  gap:.5em;
  margin:0 0 .8em;
  font-size:.86em;
}
.story-search-query-label {
  color:#cbcecc99;
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:.78em;
  font-weight:700;
  letter-spacing:.14em;
  text-transform:uppercase;
}
.story-search-query-text {
  color:var(--menu-accent);
  font-weight:600;
  overflow-wrap:anywhere;
}
.story-search-state {
  display:flex;
  align-items:center;
  gap:.55em;
  margin:0;
  padding:.85em .95em;
  border:1px solid #ffffff14;
  background:var(--menu-fill);
  color:#cbcecc;
  font-size:.84em;
  line-height:1.5;
}
.story-search-loading,
.story-search-hint {
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:.78em;
  font-weight:600;
  letter-spacing:.08em;
  text-transform:uppercase;
}
.story-search-error {
  border-color:#ff8a8040;
  background:#2a1414;
  color:#ff8a80;
  font-size:.82em;
}
.story-search-summary,
.story-search-empty {
  margin:0 0 .8em;
  color:#cbcecc99;
  font-family:var(--font-ui);
  font-stretch:condensed;
  font-size:.74em;
  font-weight:600;
  letter-spacing:.1em;
  text-transform:uppercase;
}
.story-search-results {
  list-style:none;
  display:flex;
  flex-direction:column;
  gap:.5em;
  margin:0;
  padding:0;
}
.story-search-result {
  display:block;
  width:100%;
  box-sizing:border-box;
  padding:.62em .8em .64em .85em;
  border:0;
  border-left:2px solid transparent;
  background:var(--menu-fill);
  color:inherit;
  font:inherit;
  text-align:left;
  cursor:pointer;
  clip-path:polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%);
  transition:background-color .15s ease, border-color .15s ease;
}
.story-search-result:hover,
.story-search-result:focus-visible {
  border-left-color:var(--menu-accent);
  background:var(--menu-fill-hover);
  outline:none;
}
.story-search-result-title {
  display:block;
  color:#f4f4f5;
  font-family:var(--font-body);
  font-size:.96em;
  font-weight:700;
  line-height:1.35;
  overflow-wrap:anywhere;
}
.story-search-result:hover .story-search-result-title {
  color:#fff;
}
.story-search-result-mark {
  margin-right:.5em;
  color:var(--menu-accent);
  font-size:.58em;
  vertical-align:.25em;
}
.story-search-result-excerpt {
  margin:.35em 0 0;
  color:#cbcecc;
  font-size:.82em;
  line-height:1.55;
  overflow-wrap:anywhere;
}
.story-search-result-excerpt :deep(mark) {
  padding:0 .15em;
  background:var(--menu-fill-active);
  color:var(--menu-accent);
  font-weight:600;
  text-decoration:none;
}
.story-search-more {
  display:flex;
  justify-content:center;
  padding:.85em 0 .1em;
}
.story-search-more-button.menu-button {
  --button-height:30px;
  --button-border:var(--menu-accent-border);
  --button-fill:var(--menu-fill-active);
  padding:0 14px;
  color:var(--menu-accent);
  font-size:.78em;
  font-weight:600;
}
.story-search-more-button.menu-button:hover {
  --button-border:var(--menu-accent);
  --button-fill:#3a2d0e;
  color:#ffb066;
}
.story-search-more-button.menu-button:disabled {
  opacity:.6;
  cursor:default;
}
/* Homepage titlebar variant stays closer to the tab row's scale. */
.story-search.is-compact {
  gap:.3em;
}
.story-search.is-compact .story-search-field {
  height:24px;
  padding:0 7px 0 8px;
}
.story-search.is-compact .story-search-icon {
  font-size:.82em;
}
.story-search.is-compact .story-search-input {
  font-size:.76em;
}
.story-search.is-compact .story-search-submit.menu-button {
  --button-height:24px;
  padding:0 9px;
  font-size:.7em;
}
.story-search.is-compact .story-search-spinner {
  width:.75em;
  height:.75em;
}

@media (max-width: 700px), (max-height: 540px) {
  .story-search {
    gap:.3em;
  }
  .story-search-field {
    height:24px;
    padding:0 6px 0 7px;
  }
  .story-search-input {
    font-size:.76em;
  }
  .story-search-submit.menu-button {
    --button-height:24px;
    padding:0 8px;
    font-size:.7em;
  }
  .story-search-overlay {
    padding:6px;
  }
  .story-search-dialog {
    --frame-chamfer:16px;
  }
  .story-search-header {
    padding:.8em .8em .65em;
  }
  .story-search-header h2 {
    font-size:1.05em;
  }
  .story-search-close.menu-button {
    --button-height:22px;
    padding:0 8px;
    font-size:.66em;
  }
  .story-search-body {
    padding:.8em;
  }
  .story-search-result {
    padding:.55em .65em .55em .7em;
    clip-path:polygon(0 0, calc(100% - 9px) 0, 100% 9px, 100% 100%, 0 100%);
  }
  .story-search-result-title {
    font-size:.86em;
  }
  .story-search-result-excerpt {
    font-size:.76em;
  }
}
</style>
