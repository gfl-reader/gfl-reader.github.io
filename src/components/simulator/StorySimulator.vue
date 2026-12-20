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
import { isStoryRead } from '../../story/progress';

const chunk = ref('');
const html = ref('');
const loading = ref(false);
const showHome = ref(true);
async function switchStory(path: string) {
  loading.value = true;
  try {
    const markdown = await fetch(path).then((res) => res.text());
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

const value = ref('');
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
  switchStory(`${STORY_PATH_PREFIX}${file}`);
});

function openStory(key: string) {
  if (key === '') {
    return;
  }
  showHome.value = false;
  if (value.value === key) {
    switchStory(`${STORY_PATH_PREFIX}${key}`);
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
</script>

<template>
  <n-config-provider :theme="darkTheme" :locale="zhCN">
    <n-modal-provider>
      <n-drawer
        v-model:show="showMenu" :width="Math.min(width * 0.8, 400)"
        placement="left" display-directive="show"
      >
        <n-drawer-content title="Story Selection" :native-scrollbar="false">
          <story-list ref="storyList" v-model:value="value" set-title-when-selected />
          <button class="script-button" @click="showText = true">View script</button>
          <slot name="footer" id="footer">
            <p>
              Welcome to the story reader for a video game <a href="https://gf.sunborngame.com/" target="_blank">Girls' Frontline</a> (referred as Dolls' Frontline in some regions) developed by MICA Team. This is fanmade project, and is in no way affiliated with MICA Team.
            </p>
            <p>
              The project was started by <a href="https://github.com/gudzpoz/gfStory" target="_blank">gudzpoz</a>, then later modified and translated to English by <a href="https://github.com/shiropantsu/gfStory-en" target="_blank">shiropantsu</a> as a separate project. Current fork (based off shiropantsu's work) is mantained by <a href="https://github.com/yutsuku/gfStory-en" target="_blank">moh</a>
            </p>
            <p></p>
            <p>
              补剧情的顺序可以参考
              <a href="https://nga.178.com/read.php?tid=37662006&rand=406" target="_blank">
                [剧情] [整理] 少女前线云玩家补剧情指北
              </a>。
              剧情模拟器的代码可以在
              <a href="https://github.com/gudzpoz/gfStory" target="_blank">GitHub</a>
              上找到。
              如果遇到了什么问题，欢迎到 GitHub 上提问题或者直接到论坛里的
              <a href="https://gf2-bbs.sunborngame.com/threadInfo?id=4511" target="_blank">
                少女前线一代剧情模拟器发布！（再次）
              </a>
              这个发布贴里面评论提。
            </p>
            <p>
              目前还有部分剧情没有标好对应的标题（主要是一些局内的点位剧情），
              这个我正在慢慢对照着录屏视频以及常驻活动来手动汇总标注，但是进展速度有限……
              （我也会尽量删掉一些只是游玩提示的无剧情内容的点位事件。）
              如果有人知道某些未标注事件的具体关卡和位点，欢迎直接告诉我！
            </p>
          </slot>
        </n-drawer-content>
      </n-drawer>
      <reading-order-view v-if="showHome"
        @select="openStory" @open-menu="showMenu = true" @open-map="openMapForEp">
      </reading-order-view>
      <story-teller v-else
        menu-button home-button navigation-enabled
        :story-key="value"
        :story-title="storyTitle"
        :next-suggestion="nextSuggestion"
        :branch-choices="branchChoices"
        :chapter-complete="chapterComplete"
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
