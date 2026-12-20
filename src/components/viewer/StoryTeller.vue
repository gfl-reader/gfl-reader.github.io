<script setup lang="ts">
import type { SelectLine, TextLine } from '@brocatel/mdc';
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';
import {
  HistoryFilled, HomeFilled, MenuFilled, PlayArrowFilled,
  ScreenLockLandscapeFilled,
  VisibilityFilled, VisibilityOffFilled,
} from '@vicons/material';

import StoryScene from './StoryScene.vue';
import {
  StoryInterpreter, type HistoryLine, type SpriteImage, type Tags,
} from '../../story/interpreter';
import { loadSettings, settings } from '../../story/settings';
import { getPreloadedAudio } from '../../story/audio';
import {
  flushProgress, getStoryProgress, loadProgress,
  recordStoryState, setLastStory,
  type StoryProgress, type StorySnapshot,
} from '../../story/progress';

interface NextSuggestion {
  key: string;
  title: string;
  kind: 'continue' | 'chapter';
}

interface BranchChoice {
  key: string;
  title: string;
}

const props = defineProps<{
  chunk?: string,

  loading?: boolean,
  menuButton?: boolean,
  homeButton?: boolean,
  /** Enables chapter/branch continuation and reading progress for this key. */
  navigationEnabled?: boolean,
  /** Stable key used to store progress. */
  storyKey?: string,
  /** Human readable title, shown in the resume and end panels. */
  storyTitle?: string,
  nextSuggestion?: NextSuggestion,
  branchChoices?: BranchChoice[],
  chapterComplete?: boolean,
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'menu'): void,
  (event: 'home'): void,
  (event: 'navigate', key: string): void,
  (event: 'open-map'): void,
}>();

const story = new StoryInterpreter();
let backgroundMusic: HTMLAudioElement | null = null;
const background = ref('');
const classes = ref<string[]>([]);
const style = ref<string>('cover');
const narrator = ref('');
const narratorColor = ref('');
const narratorHtml = computed(() => `<span style="color: ${narratorColor.value}">${narrator.value}</span>`);
const sprites = ref<SpriteImage[]>([]);
const remote = ref<Set<string>>(new Set<string>());
const text = ref('');
const ended = ref(false);
const auto = ref(false);
const options = ref<SelectLine['select']>([]);
const history: HistoryLine[] = [];
let startTime = 0;
let lastBGM = '';

const storyKey = computed(() => props.storyKey ?? '@viewer');
const loadedStoryKey = ref('');
const storyLoaded = ref(false);
const canPersist = ref(false);
const resumeRecord = ref<StoryProgress>();
const showResumePrompt = ref(false);
const endPanelDismissed = ref(false);
const scene = ref<InstanceType<typeof StoryScene>>();

const ready = Promise.all([loadSettings(), loadProgress()]);

function toText(s: string) {
  return s.trim().replace(/\\/g, '');
}

function stripHtml(html: string) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent ?? '';
}

const showingHistory = ref<HistoryLine[]>();
function showHistory() {
  showingHistory.value = history;
}

function updateClasses(classString: string) {
  const classUpdates = classString.split(' ').map((s) => s.trim()).filter((s) => s !== '');
  const newClasses = classes.value.concat(classUpdates.filter((s) => !s.startsWith('!')));
  classUpdates.filter((s) => s.startsWith('!')).forEach((s) => {
    const name = s.substring(1);
    let i = newClasses.indexOf(name);
    while (i !== -1) {
      newClasses.splice(i, 1);
      i = newClasses.indexOf(name);
    }
  });
  classes.value = newClasses;
}

function updateAudio(audio: string) {
  if (audio === '/audio/bgm/BGM_Pause.m4a' && backgroundMusic !== null) {
    startTime = backgroundMusic.currentTime;
  }
  if (audio !== '/audio/bgm/BGM_Pause.m4a' && audio !== '/audio/bgm/BGM_UnPause.m4a') {
    lastBGM = audio;
  }
  if (backgroundMusic !== null) {
    backgroundMusic.pause();
    backgroundMusic = null;
  }
  if (audio !== '') {
    if (audio === '/audio/bgm/BGM_UnPause.m4a') {
      backgroundMusic = getPreloadedAudio(lastBGM) ?? new Audio(lastBGM);
      backgroundMusic.currentTime = startTime;
    } else {
      // Reuse the preloaded element: the file is already buffered, so music
      // starts without the mobile stutter caused by loading it on demand.
      backgroundMusic = getPreloadedAudio(audio) ?? new Audio(audio);
      try {
        backgroundMusic.currentTime = 0;
      } catch (_) { /* not loaded yet */ }
    }
    backgroundMusic.loop = true;
    backgroundMusic.volume = 0.5;
    try {
      backgroundMusic.play();
    } catch (_) { /* empty */ }
  }
}

function playAudio(audio: string) {
  const cached = getPreloadedAudio(audio);
  // Clone so overlapping sound effects do not cut each other off; the source
  // file is already in the browser cache.
  const sePlayer = cached ? cached.cloneNode(true) as HTMLAudioElement : new Audio(audio);
  sePlayer.loop = false;
  sePlayer.volume = 0.5;
  try {
    sePlayer.play();
  } catch (_) { /* empty */ }
}

function updateLine(line: string, tags: Tags) {
  narrator.value = toText(tags.narrator ?? '');
  const color = (tags.color ?? '').replace('\\', '');
  narratorColor.value = color;
  if (tags.sprites !== undefined) {
    sprites.value = tags.sprites.split('|').map(toText)
      .map((s) => {
        const [name, n, effects] = s.split('/');
        const image = s === '' ? null : story.getImage(`${name}/${n}`);
        if (!effects || effects === '') {
          return image;
        }
        return {
          ...image,
          effects: effects.split(','),
        };
      })
      .filter((s) => s) as SpriteImage[];
  }
  if (tags.remote !== undefined) {
    remote.value = new Set(tags.remote.split('|').map(toText));
  }
  text.value = line;
  history.push({
    narrator: narrator.value,
    narratorColor: color,
    line,
  });
}

function makeSnapshot(): StorySnapshot {
  const bgm = backgroundMusic && lastBGM !== ''
    ? {
      src: lastBGM,
      time: backgroundMusic.currentTime,
      paused: backgroundMusic.paused,
    }
    : undefined;
  return {
    background: background.value,
    style: style.value,
    classes: [...classes.value],
    narrator: narrator.value,
    narratorColor: narratorColor.value,
    sprites: sprites.value.map((s) => ({ key: s.id, effects: s.effects })),
    remote: [...remote.value],
    text: text.value,
    options: options.value,
    ended: ended.value,
    bgm,
  };
}

let progressTimer: ReturnType<typeof setTimeout> | undefined;
function saveProgressNow() {
  if (!canPersist.value || loadedStoryKey.value === '' || !storyLoaded.value) {
    return;
  }
  try {
    recordStoryState(loadedStoryKey.value, {
      save: story.saveState(),
      snapshot: makeSnapshot(),
      history: history.map((line) => ({ ...line })),
    });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Unable to save story progress', e);
  }
}

function scheduleProgressSave() {
  if (progressTimer) {
    clearTimeout(progressTimer);
  }
  progressTimer = setTimeout(() => {
    progressTimer = undefined;
    saveProgressNow();
  }, 500);
}

function flushOnExit() {
  if (progressTimer) {
    clearTimeout(progressTimer);
    progressTimer = undefined;
    saveProgressNow();
  }
  flushProgress();
}

function afterAdvance() {
  if (canPersist.value) {
    scheduleProgressSave();
  }
}

function nextLine(option?: number) {
  if (showingHistory.value) {
    showingHistory.value = undefined;
    return;
  }
  if (option === undefined && options.value.length > 0) {
    return;
  }

  let l = story.next(option);
  while (l) {
    if ((l as SelectLine).select) {
      const line = l as SelectLine;
      options.value = line.select;
      afterAdvance();
      return;
    }
    options.value = [];

    const line = l as TextLine;
    const tags = line.tags as Tags;
    if (tags.classes) {
      updateClasses(tags.classes);
    }

    if (tags.background !== undefined) {
      background.value = toText(line.text);
      const display = tags.background.trim();
      style.value = display;
    } else if (tags.se !== undefined) {
      playAudio(toText(line.text));
    } else if (tags.audio !== undefined) {
      updateAudio(toText(line.text));
    } else {
      updateLine(line.text, tags);
      afterAdvance();
      return;
    }
    l = story.next();
  }
  options.value = [];
  text.value = '<i>End of story</i>';
  ended.value = true;
  afterAdvance();
}

async function getGlobalStory() {
  const script = document.head.querySelector('script[type="application/lua"]');
  return script?.innerHTML ?? await fetch('./sample.lua').then((res) => res.text()) ?? '';
}

const preloading = ref(false);
let loadGeneration = 0;

function resetScene() {
  background.value = '';
  style.value = 'cover';
  classes.value = [];
  sprites.value = [];
  remote.value = new Set();
  narrator.value = '';
  narratorColor.value = '';
  text.value = '';
  ended.value = false;
  options.value = [];
  backgroundMusic?.pause();
  backgroundMusic = null;
  history.splice(0);
}

async function updateStory(chunk?: string) {
  const generation = loadGeneration + 1;
  loadGeneration = generation;
  if (loadedStoryKey.value !== '') {
    saveProgressNow();
    flushProgress();
  }
  const s = chunk ?? await getGlobalStory();
  if (s.trim() === '') {
    return;
  }
  await ready;
  if (generation !== loadGeneration) {
    return;
  }
  preloading.value = true;
  canPersist.value = false;
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  endPanelDismissed.value = false;
  resetScene();
  await story.reload(s);
  if (generation !== loadGeneration) {
    return;
  }
  loadedStoryKey.value = storyKey.value;
  storyLoaded.value = true;
  preloading.value = false;
  auto.value = false;
  // autoSpeed is persisted in settings and intentionally not reset here.
  nextLine();

  const record = getStoryProgress(loadedStoryKey.value);
  if (record?.status === 'reading' && record.save && record.snapshot && !record.snapshot.ended) {
    resumeRecord.value = record;
    showResumePrompt.value = true;
  } else {
    canPersist.value = true;
    setLastStory(loadedStoryKey.value);
  }
}
updateStory(props.chunk);
watch(() => props.chunk, updateStory);

function applySnapshot(snapshot: StorySnapshot) {
  background.value = snapshot.background;
  style.value = snapshot.style;
  classes.value = [...snapshot.classes];
  narrator.value = snapshot.narrator;
  narratorColor.value = snapshot.narratorColor;
  remote.value = new Set(snapshot.remote);
  sprites.value = snapshot.sprites.flatMap((saved) => {
    const image = story.getImage(saved.key);
    if (!image) {
      return [];
    }
    return [saved.effects ? { ...image, effects: saved.effects } : image];
  });
  options.value = snapshot.options ?? [];
  ended.value = snapshot.ended;
  text.value = snapshot.text;
  scene.value?.showTextInstant(snapshot.text);

  if (snapshot.bgm?.src) {
    backgroundMusic?.pause();
    const audio = new Audio(snapshot.bgm.src);
    audio.loop = true;
    audio.volume = 0.5;
    lastBGM = snapshot.bgm.src;
    startTime = snapshot.bgm.time;
    audio.addEventListener('loadedmetadata', () => {
      audio.currentTime = snapshot.bgm?.time ?? 0;
      if (!snapshot.bgm?.paused) {
        audio.play().catch(() => { /* autoplay may be blocked */ });
      }
    }, { once: true });
    backgroundMusic = audio;
  }
}

function startOver() {
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  canPersist.value = true;
  setLastStory(loadedStoryKey.value);
}

function resumeStory() {
  const record = resumeRecord.value;
  if (!record?.save || !record.snapshot) {
    startOver();
    return;
  }
  try {
    story.loadState(record.save);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Unable to restore the saved position, starting over', e);
    startOver();
    return;
  }
  history.splice(0, history.length, ...(record.history ?? []));
  applySnapshot(record.snapshot);
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  canPersist.value = true;
  saveProgressNow();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let autoHandle: any = 0;
function scheduleAuto() {
  if (auto.value) {
    autoHandle = setTimeout(nextLine, (text.value.length / 20) * (5000 / settings.autoSpeed));
  } else if (autoHandle !== 0) {
    clearTimeout(autoHandle);
    autoHandle = 0;
  }
}
watch(auto, scheduleAuto);

const autoSpeed = computed({
  get: () => settings.autoSpeed,
  set: (value: number) => { settings.autoSpeed = value; },
});

const hideText = computed({
  get: () => settings.textboxHidden,
  set: (value: boolean) => { settings.textboxHidden = value; },
});

const viewport = ref({ width: window.innerWidth, height: window.innerHeight });
function updateViewport() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
}

function defaultTextHeight() {
  const { width, height } = viewport.value;
  if (width < 700) {
    return Math.round(Math.min(Math.max(height * 0.12, 88), 130));
  }
  return Math.round(Math.min(Math.max(height * 0.15, 112), 180));
}

const textHeight = computed(() => {
  if (showingHistory.value) {
    return 'calc(100vh - 6em - 24px)';
  }
  return `${settings.textHeight ?? defaultTextHeight()}px`;
});

function updateTextHeight(height: number) {
  const max = Math.max(viewport.value.height * 0.7, 120);
  settings.textHeight = Math.round(Math.min(Math.max(height, 72), max));
}

function resetTextHeight() {
  settings.textHeight = null;
}

const landscape = computed({
  get: () => settings.landscapeLock,
  set: (value: boolean) => { settings.landscapeLock = value; },
});

const touchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

async function toggleLandscape() {
  landscape.value = !landscape.value;
  if (landscape.value) {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' });
      }
      const orientation = window.screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      await orientation?.lock?.('landscape');
    } catch {
      // The CSS rotation fallback in StoryScene handles unsupported browsers.
    }
  } else {
    try {
      (window.screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore: nothing was locked.
    }
  }
}

watch(() => settings.landscapeLock, (locked) => {
  document.documentElement.classList.toggle('force-landscape', locked);
}, { immediate: true });

const currentTitle = computed(() => props.storyTitle ?? loadedStoryKey.value);

function navigateTo(key: string) {
  emit('navigate', key);
}

function handlePageHide() {
  flushOnExit();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    flushOnExit();
  }
}

onMounted(() => {
  window.addEventListener('resize', updateViewport);
  window.addEventListener('pagehide', handlePageHide);
  document.addEventListener('visibilitychange', handleVisibilityChange);
});

onUnmounted(() => {
  flushOnExit();
  window.removeEventListener('resize', updateViewport);
  window.removeEventListener('pagehide', handlePageHide);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  backgroundMusic?.pause();
  backgroundMusic = null;
});
</script>

<template>
  <story-scene
    ref="scene"
    :background-url="background"
    :background-style="style"
    :classes="classes"
    :narrator-html="narratorHtml"
    :sprites="sprites"
    :remote="remote"
    :text-html="text"
    :pop-char-animation-interval="auto ? 42 / autoSpeed : 42"
    :options="options"
    @click="() => { auto = false; nextLine(); }"
    @choose="(v) => nextLine(v)"
    @animation-finished="scheduleAuto"
    :loading="loading || preloading"
    :history="showingHistory"
    :hide-text="hideText"
    resizable
    :text-height="textHeight"
    @update:text-height="updateTextHeight"
    @reset:text-height="resetTextHeight"
  >
    <button v-if="menuButton" @click="emit('menu')">
      <menu-filled></menu-filled><span>Menu</span>
    </button>
    <button v-if="homeButton" @click="emit('home')">
      <home-filled></home-filled><span>Home</span>
    </button>
    <button @click="showHistory">
      <history-filled></history-filled><span>Log</span>
    </button>
    <button v-if="!ended" @click="auto = !auto" :class="{ toggled: auto }">
      <play-arrow-filled></play-arrow-filled><span>Auto</span>
    </button>
    <button @click="hideText = !hideText" :class="{ toggled: hideText }">
      <visibility-off-filled v-if="!hideText"></visibility-off-filled>
      <visibility-filled v-else></visibility-filled>
      <span>{{ hideText ? 'Show' : 'Hide' }}</span>
    </button>
    <button v-if="touchDevice" @click="toggleLandscape" :class="{ toggled: landscape }">
      <screen-lock-landscape-filled></screen-lock-landscape-filled><span>Landscape</span>
    </button>
    <div class="auto-speed" :class="{ active: auto }" title="Auto-play speed">
      <span>{{ autoSpeed }}x</span>
      <input type="range" min="1" max="10" v-model="autoSpeed" />
    </div>

    <template #overlay>
      <div v-if="showResumePrompt" class="viewer-overlay" @click.stop @mousedown.stop>
        <div class="overlay-card resume-card">
          <h3>Continue reading?</h3>
          <p class="overlay-subtitle">{{ currentTitle }}</p>
          <p v-if="resumeRecord?.snapshot" class="resume-preview">
            {{ stripHtml(resumeRecord.snapshot.text) }}
          </p>
          <div class="overlay-actions">
            <button @click="resumeStory">Resume</button>
            <button class="secondary" @click="startOver">Start over</button>
          </div>
        </div>
      </div>
      <div v-else-if="ended && !endPanelDismissed"
        class="viewer-overlay" @click.stop @mousedown.stop>
        <div class="overlay-card end-card">
          <h3>{{ chapterComplete ? 'Chapter complete' : 'End of story' }}</h3>
          <p class="overlay-subtitle">{{ currentTitle }}</p>
          <div v-if="nextSuggestion" class="overlay-actions">
            <button @click="navigateTo(nextSuggestion.key)">
              {{ nextSuggestion.kind === 'chapter' ? 'Next chapter' : 'Continue' }}:
              {{ nextSuggestion.title }}
            </button>
          </div>
          <div v-if="(branchChoices?.length ?? 0) > 0" class="overlay-branches">
            <p class="overlay-subtitle">Unread branches</p>
            <button v-for="branch in branchChoices ?? []" :key="branch.key"
              class="secondary" @click="navigateTo(branch.key)">
              {{ branch.title }}
            </button>
          </div>
          <div class="overlay-next-game">
            <p class="overlay-subtitle">
              The story continues in Girls' Frontline 2: Exilium.
            </p>
            <a href="https://ogas.app/gf2/story/" target="_blank" rel="noopener">
              Read Girls' Frontline 2 on ogas.app
            </a>
          </div>
          <div class="overlay-actions">
            <button v-if="navigationEnabled" class="secondary" @click="emit('open-map')">
              Stage selection
            </button>
            <button v-if="navigationEnabled" class="secondary" @click="emit('home')">
              Reading order
            </button>
            <button class="secondary" @click="endPanelDismissed = true">Stay here</button>
          </div>
        </div>
      </div>
    </template>
  </story-scene>
</template>

<style>
.auto-speed {
  margin-left: 1em;
  position: relative;
  height: 45px;
  width: 84px;
  color: white;
  display: flex;
  flex-direction: column;
  justify-content: center;
  opacity: 0.7;
  font-size: small;
}
.auto-speed.active {
  opacity: 1;
}
.auto-speed>span {
  line-height: 1;
  margin-bottom: 2px;
}
.auto-speed>input {
  margin: 0;
  width: 100%;
}

.viewer-overlay {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0007;
  padding: 1em;
}
.viewer-overlay .overlay-card {
  width: min(32em, 100%);
  max-height: 80%;
  overflow-y: auto;
  background: #111d;
  border: 1px solid #fdb300c0;
  box-shadow: 0 0 12px #000a;
  padding: 1em 1.2em;
  color: white;
  font-family: 'Noto Sans SC', sans-serif;
}
.viewer-overlay .overlay-card h3 {
  margin: 0 0 0.3em 0;
  font-weight: normal;
  font-size: 1.2em;
}
.viewer-overlay .overlay-subtitle {
  margin: 0 0 0.6em 0;
  opacity: 0.75;
  font-size: 0.9em;
}
.viewer-overlay .resume-preview {
  margin: 0 0 1em 0;
  padding: 0.4em 0.6em;
  border-left: 2px solid #fdb300c0;
  background: #0006;
  max-height: 6em;
  overflow: hidden;
}
.viewer-overlay .overlay-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  margin-top: 0.6em;
}
.viewer-overlay .overlay-actions button,
.viewer-overlay .overlay-branches button {
  background: #0006;
  color: white;
  border: 1px solid #fdb300c0;
  padding: 0.45em 0.8em;
  cursor: pointer;
  text-align: left;
}
.viewer-overlay .overlay-actions button:hover,
.viewer-overlay .overlay-branches button:hover {
  background: #000c;
}
.viewer-overlay .overlay-actions button.secondary,
.viewer-overlay .overlay-branches button {
  border-color: #fff6;
}
.viewer-overlay .overlay-branches {
  display: flex;
  flex-direction: column;
  gap: 0.35em;
  margin-top: 0.8em;
}
.viewer-overlay .overlay-next-game {
  margin-top: 1em;
  padding-top: 0.6em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .overlay-next-game a {
  display: inline-block;
  color: #fdb300;
  border: 1px solid #fdb300c0;
  padding: 0.35em 0.7em;
  text-decoration: none;
}
.viewer-overlay .overlay-next-game a:hover {
  background: #fdb30022;
}
</style>

<style scoped>
/* https://css-tricks.com/styling-cross-browser-compatible-range-inputs-css/ */
input[type=range] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  background: transparent;
}
input[type=range]::-webkit-slider-thumb {
  -webkit-appearance: none;
}
input[type=range]:focus {
  outline: none;
}
input[type=range]::-ms-track {
  width: 100%;
  cursor: pointer;
  background: transparent;
  border-color: transparent;
  color: transparent;
}
input[type=range]::-webkit-slider-thumb {
  -webkit-appearance: none;
  border: 1px solid #000000;
  height: 18px;
  width: 12px;
  border-radius: 2px;
  background: #ffffff;
  cursor: pointer;
  margin-top: -14px;
  box-shadow: 1px 1px 1px #000000, 0px 0px 1px #0d0d0d;
}
input[type=range]::-moz-range-thumb {
  box-shadow: 1px 1px 1px #000000, 0px 0px 1px #0d0d0d;
  border: 1px solid #000000;
  height: 18px;
  width: 12px;
  border-radius: 3px;
  background: #ffffff;
  cursor: pointer;
}
input[type=range]::-ms-thumb {
  box-shadow: 1px 1px 1px #000000, 0px 0px 1px #0d0d0d;
  border: 1px solid #000000;
  height: 18px;
  width: 12px;
  border-radius: 3px;
  background: #ffffff;
  cursor: pointer;
}
input[type=range]::-webkit-slider-runnable-track {
  width: 100%;
  height: 4px;
  cursor: pointer;
  border-radius: 1.3px;
  border: 0.2px solid white;
}
input[type=range]::-moz-range-track {
  width: 100%;
  height: 3px;
  cursor: pointer;
  border-radius: 1.3px;
  border: 0.2px solid white;
}
input[type=range]::-ms-track {
  width: 100%;
  height: 8.4px;
  cursor: pointer;
  background: transparent;
  border-color: transparent;
  border-width: 16px 0;
  color: transparent;
}
input[type=range]::-ms-fill-lower {
  border: 0.2px solid white;
  border-radius: 2.6px;
}
input[type=range]::-ms-fill-upper {
  border: 0.2px solid white;
  border-radius: 2.6px;
}
</style>
