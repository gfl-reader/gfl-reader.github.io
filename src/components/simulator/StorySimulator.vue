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
import ReadingOrderView from './ReadingOrderView.vue';
import StoryTeller from '../viewer/StoryTeller.vue';
import { compileMarkdown } from '../../story/compiler';
import {
  STORY_PATH_PREFIX,
} from '../../types/assets';
import { navigation } from '../../story/navigation';
import { isStoryRead, progress, setStoriesRead } from '../../story/progress';
import { settings } from '../../story/settings';
import type { StorySection } from './chapterLabels';

const chunk = ref('');
const html = ref('');
const loading = ref(false);
const showHome = ref(true);
const loadedLanguage = ref<'en' | 'zh'>(settings.language);
const resumePromptAllowed = ref(true);
const value = ref('');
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

const menu = ref<MenuInst>();
const storyList = ref<InstanceType<typeof StoryList>>();
watch(() => value.value, (file) => {
  menu.value?.showOption(file);
  const url = new URL(window.location.toString());
  if (url.searchParams.get('story') !== file) {
    url.searchParams.set('story', file);
    window.history.pushState({}, '', url);
  }
  showMenu.value = false;
  showHome.value = false;
  switchStory(`${storyBase.value}${file}`);
});

watch(() => settings.language, () => {
  if (value.value !== '') {
    switchStory(`${storyBase.value}${value.value}`);
  }
});

function openStory(key: string) {
  if (key === '') {
    return;
  }
  resumePromptAllowed.value = false;
  showHome.value = false;
  if (value.value === key) {
    switchStory(`${storyBase.value}${key}`);
    return;
  }
  value.value = key;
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
  if (value.value === '') {
    return undefined;
  }
  const next = navigation.findNextUnread(value.value, isStoryRead);
  if (!next) {
    return undefined;
  }
  return {
    key: next.key,
    title: next.title,
    kind: chapterComplete.value ? 'chapter' as const : 'continue' as const,
    sameChapter: currentEntry.value !== undefined && next.chapter === currentEntry.value.chapter,
  };
});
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
    const entries = navigation.entriesForChapter(entry.chapter);
    const from = entries.findIndex((e) => e.key === current);
    const to = entries.findIndex((e) => e.key === key);
    if (to > from) {
      setStoriesRead(entries.slice(0, to).map((e) => e.key), true);
    } else if (to < from) {
      setStoriesRead(entries.slice(to).map((e) => e.key), false);
    }
  }
  openStory(key);
}

const chapterTimeline = computed(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return [];
  }
  return navigation.entriesForChapter(entry.chapter).map((part) => {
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
  const search = new URLSearchParams(window.location.search);
  const story = search.get('story');
  if (story && story !== '') {
    value.value = story;
    showHome.value = false;
  }
}

// StorySimulator should never get unmounted, so not registering unmount hooks to remove listeners.
const width = ref(window.innerWidth);
onMounted(() => {
  updateFromLocation();
  window.addEventListener('popstate', () => {
    updateFromLocation();
  });
  window.addEventListener('resize', () => {
    width.value = window.innerWidth;
  });
});

const showText = ref(false);
const homeTab = ref<StorySection>('reading');

function goHome() {
  showMenu.value = false;
  showHome.value = true;
  homeTab.value = 'reading';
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
            <span>Auto speed</span>
            <input type="range" min="1" max="10" v-model.number="settings.autoSpeed" />
            <span class="drawer-setting-value">{{ settings.autoSpeed }}x</span>
          </div>
          <div class="drawer-setting">
            <span>Language</span>
            <div class="language-toggle">
              <button :class="{ active: settings.language === 'en' }"
                @click="settings.language = 'en'">English</button>
              <button :class="{ active: settings.language === 'zh' }"
                @click="settings.language = 'zh'">中文</button>
            </div>
          </div>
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
        :branch-choices="branchChoices"
        :chapter-complete="chapterComplete"
        :timeline="chapterTimeline"
        :allow-resume="resumePromptAllowed"
        :story-language="loadedLanguage"
        :show-next-game="isFinalPart"
        @resume-checked="resumePromptAllowed = false"
        @timeline-select="timelineSelect"
        @menu="showMenu = true" @home="showHome = true"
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
  width: 2em;
  text-align: right;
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
