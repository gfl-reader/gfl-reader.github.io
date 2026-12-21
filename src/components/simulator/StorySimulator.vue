<script setup lang="ts">
import { micromark } from 'micromark';
import { directive, directiveHtml } from 'micromark-extension-directive';
import {
  NConfigProvider,
  NDrawer, NDrawerContent,
  NModal, NModalProvider,
  darkTheme, zhCN,
  type MenuInst,
} from 'naive-ui';
import {
  computed, onMounted, ref, watch,
} from 'vue';

import StoryList from './StoryList.vue';
import { parseReaderRoute, storyHash } from '../../story/links';
import ReadingOrderView from './ReadingOrderView.vue';
import StoryTeller from '../viewer/StoryTeller.vue';
import { compileMarkdown } from '../../story/compiler';
import {
  STORY_PATH_PREFIX,
} from '../../types/assets';
import { navigation } from '../../story/navigation';
import {
  isStoryRead, loadProgress, progress, setStoriesRead,
} from '../../story/progress';
import { exportBackupData, importBackupData } from '../../story/backup';
import { loadSettings, settings } from '../../story/settings';
import type { StorySection } from './chapterLabels';

const chunk = ref('');
const html = ref('');
const loading = ref(false);
const showHome = ref(true);
const loadedLanguage = ref<'en' | 'zh'>(settings.language);
const resumePromptAllowed = ref(true);
const value = ref('');
const suppressReadReset = ref(false);
const storyBase = computed(() => (
  settings.language === 'zh' ? '/stories-cn/' : STORY_PATH_PREFIX
));
async function fetchStory(path: string): Promise<string | undefined> {
  const res = await fetch(path);
  return res.ok ? res.text() : undefined;
}
async function switchStory(path: string) {
  loading.value = true;
  try {
    let markdown = await fetchStory(path);
    let usedBase = storyBase.value;
    if (markdown === undefined) {
      // Fall back to the other language when this story was not unpacked here.
      const otherBase = storyBase.value === STORY_PATH_PREFIX ? '/stories-cn/' : STORY_PATH_PREFIX;
      markdown = await fetchStory(`${otherBase}${value.value}`);
      if (markdown !== undefined) {
        usedBase = otherBase;
      }
    }
    if (markdown === undefined) {
      throw new Error(`story not found: ${path}`);
    }
    loadedLanguage.value = usedBase === '/stories-cn/' ? 'zh' : 'en';
    chunk.value = await compileMarkdown(markdown);
    html.value = micromark(markdown, {
      allowDangerousHtml: true,
      extensions: [directive()],
      htmlExtensions: [directiveHtml({
        // eslint-disable-next-line func-names
        '*': function (d) {
          this.tag('<span');
          this.tag(` class="${d.name} directive"`);
          this.tag('>');
          this.raw(d.label ?? '');
          this.tag('</span>');
          return true;
        },
      })],
    });
    loading.value = false;
  } catch (e) {
    loading.value = false;
  }
}

const showMenu = ref(false);
const homeTab = ref<StorySection>('reading');

const menu = ref<MenuInst>();
const storyList = ref<InstanceType<typeof StoryList>>();
watch(() => value.value, (file) => {
  if (file === '') {
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  const target = prepareStoryKey(file);
  if (target !== file) {
    value.value = target;
    return;
  }
  menu.value?.showOption(target);
  showMenu.value = false;
  showHome.value = false;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  syncUrl(target);
  switchStory(`${storyBase.value}${target}`);
});

function prepareStoryKey(key: string): string {
  const entry = navigation.getEntry(key);
  if (!entry) {
    return key;
  }
  const keys = navigation.chapterKeys(entry.chapter);
  if (keys.length > 0 && keys.every((part) => isStoryRead(part))) {
    setStoriesRead(keys, false);
    return navigation.flowOrderForChapter(entry.chapter)[0]?.key ?? keys[0];
  }
  return key;
}

function syncUrl(key: string | null, replace = false) {
  const url = new URL(window.location.href);
  if (key === null) {
    url.search = '';
    url.hash = '';
  } else {
    url.search = '';
    url.hash = storyHash(key);
  }
  if (url.href === window.location.href) {
    return;
  }
  if (replace) {
    window.history.replaceState({ story: key }, '', url);
  } else {
    window.history.pushState({ story: key }, '', url);
  }
}

watch(() => settings.language, () => {
  if (value.value !== '') {
    switchStory(`${storyBase.value}${value.value}`);
  }
});

function openStory(key: string) {
  if (key === '') {
    return;
  }
  const target = prepareStoryKey(key);
  resumePromptAllowed.value = true;
  showHome.value = false;
  if (value.value === target) {
    switchStory(`${storyBase.value}${target}`);
    syncUrl(target);
    return;
  }
  value.value = target;
  syncUrl(target);
}

function openMapForEp(ep: string) {
  if (ep === '') {
    return;
  }
  storyList.value?.openMap(ep);
}

function openMap() {
  const entry = value.value !== '' ? navigation.getEntry(value.value) : undefined;
  const ep = entry ? navigation.epForChapter(entry.chapter) ?? '' : '';
  openMapForEp(ep);
}

const currentEntry = computed(() => (
  value.value !== '' ? navigation.getEntry(value.value) : undefined
));
const chapterComplete = computed(() => {
  const entry = currentEntry.value;
  return entry
    ? navigation.unreadInChapter(entry.chapter, isStoryRead).length === 0
    : false;
});
const nextSuggestion = computed(() => {
  const current = currentEntry.value;
  if (!current) {
    return undefined;
  }
  const flow = navigation.flowOrderForChapter(current.chapter);
  const index = flow.findIndex((entry) => entry.key === current.key);
  const next = index >= 0 ? flow[index + 1] : undefined;
  if (!next) {
    return undefined;
  }
  return {
    key: next.key,
    title: next.title,
    kind: 'continue' as const,
    sameChapter: true,
  };
});
const currentReadingIndex = computed(() => {
  const current = currentEntry.value;
  if (!current) {
    return -1;
  }
  const reading = navigation.readingEntryForChapter(current.chapter);
  return reading ? navigation.readingOrder.indexOf(reading) : -1;
});
function suggestionFor(key: string, kind: 'continue' | 'chapter') {
  const next = navigation.getEntry(key);
  return next ? {
    key, title: next.title, kind, sameChapter: false,
  } : undefined;
}
const nextChapterSuggestion = computed(() => {
  const index = currentReadingIndex.value;
  if (index < 0 || index + 1 >= navigation.readingOrder.length) {
    return undefined;
  }
  const next = navigation.readingOrder[index + 1];
  const key = next.keys[0];
  return key ? suggestionFor(key, 'chapter') : undefined;
});
const nextUnreadSuggestion = computed(() => {
  const index = currentReadingIndex.value;
  if (index < 0) {
    return undefined;
  }
  for (let i = index + 1; i < navigation.readingOrder.length; i += 1) {
    const unread = navigation.readingOrder[i].keys.find((key) => !isStoryRead(key));
    if (unread) {
      return suggestionFor(unread, 'chapter');
    }
  }
  return undefined;
});
const canOpenMap = computed(() => !!currentEntry.value
  && navigation.epForChapter(currentEntry.value.chapter) !== undefined);
const branchChoices = computed(() => {
  if (value.value === '') {
    return [];
  }
  return navigation.graphSuccessors(value.value)
    .filter((entry) => !isStoryRead(entry.key))
    .map((entry) => ({ key: entry.key, title: entry.title }));
});
const storyTitle = computed(() => currentEntry.value?.title ?? value.value);

const isFinalPart = computed(() => {
  const last = navigation.readingOrder[navigation.readingOrder.length - 1];
  return last !== undefined && value.value !== ''
    && last.keys[last.keys.length - 1] === value.value;
});

function timelineSelect(key: string) {
  const current = value.value;
  const entry = navigation.getEntry(current);
  const target = navigation.getEntry(key);
  if (entry && target && entry.chapter === target.chapter) {
    const entries = navigation.flowOrderForChapter(entry.chapter);
    const from = entries.findIndex((e) => e.key === current);
    const to = entries.findIndex((e) => e.key === key);
    if (to > from) {
      setStoriesRead(entries.slice(0, to).map((e) => e.key), true);
    } else if (to < from) {
      setStoriesRead(entries.slice(to).map((e) => e.key), false);
    }
  }
  suppressReadReset.value = true;
  openStory(key);
  suppressReadReset.value = false;
}

const chapterTimeline = computed(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return [];
  }
  return navigation.flowOrderForChapter(entry.chapter).map((part) => {
    const record = progress.stories[part.key];
    let status: 'unread' | 'reading' | 'read' = 'unread';
    if (record?.status === 'read') {
      status = 'read';
    } else if (record) {
      status = 'reading';
    }
    return { key: part.key, title: part.title, status };
  });
});

function updateFromLocation() {
  const route = parseReaderRoute(window.location.search, window.location.hash);
  if (route.name === 'story') {
    if (value.value === route.key && !showHome.value) {
      return;
    }
    resumePromptAllowed.value = false;
    showHome.value = false;
    if (value.value === route.key) {
      switchStory(`${storyBase.value}${route.key}`);
    } else {
      value.value = route.key;
    }
    syncUrl(route.key, true);
  } else {
    showHome.value = true;
    showMenu.value = false;
    homeTab.value = 'reading';
    syncUrl(null, true);
  }
}

// StorySimulator should never get unmounted, so not registering unmount hooks to remove listeners.
const width = ref(window.innerWidth);
onMounted(() => {
  loadProgress();
  loadSettings();
  updateFromLocation();
  window.addEventListener('popstate', () => {
    updateFromLocation();
  });
  window.addEventListener('hashchange', () => {
    updateFromLocation();
  });
  window.addEventListener('resize', () => {
    width.value = window.innerWidth;
  });
});

const showText = ref(false);

function goHome() {
  showMenu.value = false;
  showHome.value = true;
  homeTab.value = 'reading';
  syncUrl(null);
}

const importInput = ref<HTMLInputElement>();
const backupMessage = ref('');

function exportBackup() {
  exportBackupData();
  backupMessage.value = 'Backup exported.';
}

async function importBackup(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) {
    return;
  }
  const result = await importBackupData(file);
  backupMessage.value = result.message;
  input.value = '';
}
</script>

<template>
  <n-config-provider :theme="darkTheme" :locale="zhCN">
    <n-modal-provider>
      <n-drawer
        v-model:show="showMenu" :width="Math.min(width * 0.8, 400)"
        placement="left" display-directive="show"
      >
        <n-drawer-content title="Story Selection" :native-scrollbar="false">
          <button class="drawer-home" @click="goHome">Home / Reading order</button>
          <div class="drawer-setting">
            <span>Text speed</span>
            <input type="range" min="50" max="500" step="10" v-model.number="settings.textSpeed" />
            <span class="drawer-setting-value">{{ settings.textSpeed }}%</span>
          </div>
          <div class="drawer-setting">
            <span>Auto delay</span>
            <input type="range" min="0.2" max="4" step="0.1" v-model.number="settings.autoDelay" />
            <span class="drawer-setting-value">{{ settings.autoDelay.toFixed(1) }}s</span>
          </div>
          <div class="drawer-setting drawer-language">
            <span>Language</span>
            <div class="language-toggle">
              <button :class="{ active: settings.language === 'en' }"
                @click="settings.language = 'en'">English</button>
              <button :class="{ active: settings.language === 'zh' }"
                @click="settings.language = 'zh'">中文</button>
            </div>
          </div>
          <div class="drawer-data">
            <button class="drawer-secondary" @click="exportBackup">Export data</button>
            <button class="drawer-secondary" @click="importInput?.click()">Import data</button>
            <input ref="importInput" class="drawer-file" type="file"
              accept="application/json,.json" @change="importBackup" />
          </div>
          <p v-if="backupMessage" class="drawer-message">{{ backupMessage }}</p>
          <story-list ref="storyList" v-model:value="value" set-title-when-selected
            :section="homeTab" />
          <button class="script-button" @click="showText = true">View script</button>
        </n-drawer-content>
      </n-drawer>
      <reading-order-view v-if="showHome"
        v-model:active-tab="homeTab"
        @select="openStory" @open-menu="showMenu = true" @open-map="openMapForEp">
      </reading-order-view>
      <story-teller v-else
        menu-button navigation-enabled
        :story-key="value"
        :story-title="storyTitle"
        :next-suggestion="nextSuggestion"
        :next-chapter="nextChapterSuggestion"
        :next-unread-chapter="nextUnreadSuggestion"
        :branch-choices="branchChoices"
        :chapter-complete="chapterComplete"
        :timeline="chapterTimeline"
        :allow-resume="resumePromptAllowed"
        :story-language="loadedLanguage"
        :show-next-game="isFinalPart"
        :can-open-map="canOpenMap"
        @resume-checked="resumePromptAllowed = false"
        @timeline-select="timelineSelect"
        @menu="showMenu = true" @home="goHome"
        @navigate="openStory" @open-map="openMap"
        :chunk="chunk"
        :loading="loading"
      >
      </story-teller>
      <n-modal
        v-model:show="showText" preset="card" size="huge"
        style="max-width: 90vw; max-height: 90vh; overflow-y: auto"
      >
        <div class="plain-text" v-html="html"></div>
      </n-modal>
    </n-modal-provider>
  </n-config-provider>
</template>

<style>
#app,
.story-background {
  height: 100vh;
}

.n-drawer {
  background-color: #0b0b0d !important;
}

.n-drawer .n-drawer-content,
.n-drawer .n-drawer-body-content-wrapper {
  background-color: #0b0b0d !important;
}

.n-drawer .n-drawer-header {
  border-bottom: 1px solid #ffffff12;
}

.n-drawer .n-drawer-header__main {
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 0.9em;
  color: #fdb300;
}

.story-heading {
  font-weight: bold;
  margin-right: 1em;
}

.n-drawer a {
  color: #63e2b7;
}

.plain-text {
  max-width: 90vw;
}

.script-button {
  margin-top: 0.5em;
  background: none;
  border: 1px solid #ffffff33;
  color: #ddd;
  padding: 0.3em 0.6em;
  font-size: 0.85em;
  cursor: pointer;
}

.script-button:hover {
  border-color: #63e2b7;
  color: #63e2b7;
}

.drawer-home {
  width: 100%;
  margin-bottom: 0.8em;
  padding: 0.5em 0.7em;
  text-align: left;
  background: none;
  border: 1px solid #fdb30066;
  color: #fdb300;
  font-size: 0.85em;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
}

.drawer-home:hover {
  background: #fdb3001a;
}

.drawer-setting {
  display: flex;
  align-items: center;
  gap: 0.6em;
  margin-bottom: 0.8em;
  font-size: 0.78em;
  color: #ffffffaa;
}

.drawer-setting input {
  flex: 1;
  accent-color: #fdb300;
}

.drawer-setting-value {
  flex: none;
  min-width: 3.4em;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: #fdb300;
}
.drawer-language .language-toggle {
  margin-left: auto;
}
.drawer-data {
  display: flex;
  gap: 0.6em;
  margin: 0.2em 0 0.8em;
}
.drawer-secondary {
  flex: 1;
  padding: 0.45em 0.6em;
  background: #ffffff0a;
  border: 1px solid #ffffff2a;
  color: #e8e8ea;
  font-size: 0.78em;
  cursor: pointer;
}
.drawer-secondary:hover {
  border-color: #fdb300aa;
  color: #fdb300;
}
.drawer-file {
  display: none;
}
.drawer-message {
  margin: -0.3em 0 0.8em;
  font-size: 0.75em;
  color: #fdb300;
}
.language-toggle {
  display: inline-flex;
  border: 1px solid #ffffff26;
}

.language-toggle button {
  background: none;
  border: none;
  color: #ffffff99;
  padding: 0.25em 0.6em;
  font-size: 0.9em;
  cursor: pointer;
}

.language-toggle button.active {
  background: #fdb300;
  color: #111;
}

.plain-text .directive.audio::before {
  content: "BGM：";
}
.plain-text .directive.background::before {
  content: "Background: ";
}
.plain-text .directive.se::before {
  content: "SFX: ";
}
.plain-text .directive.audio::before,
.plain-text .directive.background::before,
.plain-text .directive.se::before {
  font-style: italic;
}

.plain-text .directive.classes,
.plain-text .directive.color,
.plain-text .directive.remote,
.plain-text .directive.sprites,
.plain-text pre code.language-lua {
  display: none;
}
.plain-text > p {
  margin-left: 2em;
}
.plain-text .directive.narrator:not(:empty) {
  font-size: 1.1em;
  font-weight: bold;
  margin-left: -2em;
  border-left: 2px solid orange;
  padding-left: 0.5em;
}

.plain-text > ul::before {
  content: "Settings：";
  font-weight: bold;
  font-style: italic;
  margin-left: -2em;
}

.plain-text p > code {
  font-size: 0.8em;
}
.plain-text p > code:last-child::before {
  content: "Jump to branch：";
  font-weight: bold;
  font-style: italic;
}
.plain-text p > code:first-child:not(:last-child)::before {
  content: "Branches：";
  font-weight: bold;
  font-style: italic;
  margin-left: -2em;
}
.plain-text p > code:first-child::after {
  display: block;
  content: "";
}
</style>
