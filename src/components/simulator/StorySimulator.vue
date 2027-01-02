<script setup lang="ts">
import {
  NConfigProvider,
  NDrawer, NDrawerContent,
  NModal, NModalProvider,
  darkTheme, zhCN,
  type MenuInst,
} from 'naive-ui';
import {
  computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, shallowRef, watch,
} from 'vue';

import GamepadControls from './GamepadControls.vue';
import { parseReaderRoute, storyHash } from '../../story/links';
import { logicalViewportSize } from '../../story/viewport';
import ReadingOrderView from './ReadingOrderView.vue';
import OfflineYoutubeNotice from '../common/OfflineYoutubeNotice.vue';
import type StoryTellerComponent from '../viewer/StoryTeller.vue';
import type { ChapterEndCardProps } from '../viewer/chapterEnd';
import {
  STORY_PATH_PREFIX, type Chapter,
} from '../../types/assets';
import { navigation, type StoryEntry } from '../../story/navigation';
import { offlineMode } from '../../story/onlineStatus';
import { prioritizeBranchOptions, type RouteInfo } from '../../story/branches';
import {
  chapterPopupResumeAllowed, isResumableReadingRecord, sequentialCheckpointPlan,
} from '../../story/readingCheckpoint';
import {
  eventEndLinks, eventMediaByKey, eventMediaForChapter, eventStartLinks,
  finaleMediaLinks, type EventMediaLink,
} from '../../story/eventMedia';
import eventMediaEndsChapter from '../../story/eventMediaEnding';
import { relocatedEventEdForChapter } from '../../story/relocatedEventEd';
import {
  creditsTimelineKey, getStoryCreditsCues, parseCreditsTimelineKey,
} from '../../story/storyCredits';
import {
  READING_ORDER_BONUS_SAGA, readingEntryIsOptional, type ResolvedReadingEntry,
} from '../../story/readingOrder';
import {
  chapterCardKicker, chapterCardTitle, chapterDisplayName, readingEntryIsAudioFiles,
  readingEntryIsNightStage, readingEntryKicker, readingEntryTitle, storyNodeTitle,
} from '../../story/display';
import {
  hasMappedRouteChoice, resolveRouteChoice, type RouteChoiceDecision,
} from '../../story/routeChoices';
import {
  DUAL_RANDOMNESS_CREDITS_STORY_KEY,
  DUAL_RANDOMNESS_PARTS,
  DUAL_RANDOMNESS_POSTCREDITS_KEY,
  dualRandomnessEndingPart,
  dualRandomnessFirstUnreadInLane,
  dualRandomnessHubKey,
  dualRandomnessLaneCompletion,
  dualRandomnessLaneRead,
  dualRandomnessLocation,
  dualRandomnessPart,
  dualRandomnessPovChoice,
  dualRandomnessSelectorLabel,
  dualRandomnessShouldInjectCredits,
  isDualRandomnessChapterName,
  isDualRandomnessLaneEnd,
  parseDualRandomnessHubKey,
} from '../../story/dualRandomness';
import {
  ISOMER_PARTS,
  ISOMER_EPILOGUE_KEY,
  ISOMER_PROLOGUE_KEY,
  isIsomerChapterName,
  isIsomerLaneEnd,
  isomerFirstUnreadInLane,
  isomerHubKey,
  isomerLaneCompletion,
  isomerLaneRead,
  isomerLocation,
  isomerPart,
  isomerPovChoice,
  isomerSelectorLabel,
  parseIsomerHubKey,
} from '../../story/isomer';
import {
  LOVE_BAKERY_LEAD_INS,
  LOVE_BAKERY_PERSICA_KEY,
  LOVE_BAKERY_WHITE_CELEBRATION_KEY,
  isLoveBakeryChapterName,
  loveBakeryLaneCompletion,
  loveBakeryLocation,
  loveBakeryPovChoice,
  loveBakerySelectorLanes,
} from '../../story/loveBakery';
import { dualRandomnessCreditsKey } from './dualRandomnessChart';
import {
  LONGITUDINAL_STRAIN_CHAPTER,
} from '../../story/longitudinalStrain';
import {
  clearSavedPosition, isMediaPlayed, isStoryRead, loadProgress, progress, setStoriesRead,
} from '../../story/progress';
import {
  canonTrailForVisit, rememberCanonVisit, rememberedCanonRoute,
} from '../../story/canonRoute';
import { chapterHasDeadEnds } from './stageChartGraph';
import { exportBackupData, importBackupData } from '../../story/backup';
import {
  loadSettings, normalizeSettings, resolveAnimationControls, resolveMotion, settings,
} from '../../story/settings';
import { ANIMATION_EFFECTS, type AnimationEffectId } from '../../story/animationControls';
import { gamepadStatus } from '../../story/gamepadStatus';
import { READER_KEYBOARD_BINDS } from '../../story/keyboardBinds';
import {
  REMOTE_CHINESE_STORY_ORIGIN, REMOTE_MEDIA_ORIGIN, USE_REMOTE_MEDIA,
} from '../../story/remote';
import type { StorySection } from './chapterLabels';
import {
  resolveFullTextSearchTarget, type FullTextSearchSelection, type FullTextSearchTarget,
} from '../../story/fullTextSearch';
import {
  resolveLastVisibleLineTarget, resolveSourceLineTarget,
} from '../../story/lineNavigation';

// The home screen does not need the reader/compiler/chart implementation.
// Async component and dynamic-import chunks keep those megabytes out of the
// startup heap until the user opens a chapter, the story picker, or the map.
const StoryList = defineAsyncComponent(() => import('./StoryList.vue'));
const StoryChart = defineAsyncComponent(() => import('./StoryChart.vue'));
const PoincareGameplayMap = defineAsyncComponent(() => import('./PoincareGameplayMap.vue'));
const StoryTeller = defineAsyncComponent(() => import('../viewer/StoryTeller.vue'));
const EventMediaView = defineAsyncComponent(() => import('../viewer/EventMediaView.vue'));

// The Poincare gameplay map JSON (~250 KB) is only needed for its keys/chapter.
type PoincareGameplayModule = typeof import('../../story/poincareGameplay');
const poincareModule = shallowRef<PoincareGameplayModule>();
let poincareLoad: Promise<PoincareGameplayModule> | undefined;
function loadPoincareGameplay(): Promise<PoincareGameplayModule> {
  if (!poincareLoad) {
    poincareLoad = import('../../story/poincareGameplay').then((module) => {
      poincareModule.value = module;
      return module;
    });
  }
  return poincareLoad;
}
function isPoincareChapterName(name: string | undefined): boolean {
  return !!name && name.includes('Poincaré');
}
async function parsePoincareKey(key: string): Promise<string | undefined> {
  if (!key.startsWith('gameplay:')) {
    return undefined;
  }
  const { parsePoincareGameplayKey } = await loadPoincareGameplay();
  return parsePoincareGameplayKey(key);
}

interface MediaJump {
  key: string;
  title: string;
  label: string;
}

const chunk = ref('');
const teller = ref<InstanceType<typeof StoryTellerComponent>>();
const currentStoryMarkdown = ref('');
interface PendingSearchJump {
  key: string;
  selection: FullTextSearchSelection;
}
let pendingSearchJump: PendingSearchJump | null = null;
interface PendingDebugLineJump {
  key: string;
  line: number | 'last';
}
let pendingDebugLineJump: PendingDebugLineJump | null = null;
const searchJumpTarget = ref<FullTextSearchTarget>();
const debugMode = ref(false);
const currentLineNumber = ref<number | undefined>();
const shareMessage = ref('');
const loading = ref(false);
const showHome = ref(true);
const loadedLanguage = ref<'en' | 'zh'>(settings.language);
const resumePromptAllowed = ref(true);
const volumePercent = computed({
  get: () => Math.round(settings.volume * 100),
  set: (value: number) => { settings.volume = Math.min(1, Math.max(0, value / 100)); },
});
const bgmVolumePercent = computed({
  get: () => Math.round(settings.bgmVolume * 100),
  set: (value: number) => { settings.bgmVolume = Math.min(1, Math.max(0, value / 100)); },
});
const sfxVolumePercent = computed({
  get: () => Math.round(settings.sfxVolume * 100),
  set: (value: number) => { settings.sfxVolume = Math.min(1, Math.max(0, value / 100)); },
});
const pvVolumePercent = computed({
  get: () => Math.round(settings.pvVolume * 100),
  set: (value: number) => { settings.pvVolume = Math.min(1, Math.max(0, value / 100)); },
});
const width = ref(window.innerWidth);
const COMMON_READING_FONTS = [
  'Georgia', 'Cambria', 'Palatino Linotype', 'Book Antiqua', 'Garamond',
  'Times New Roman', 'Segoe UI', 'Arial', 'Verdana', 'Tahoma',
  'Trebuchet MS', 'Consolas', 'Courier New', 'Comic Sans MS',
  'Microsoft YaHei', 'SimSun', 'KaiTi', 'FangSong', 'DengXian',
  'PingFang SC', 'Songti SC', 'Hiragino Sans GB', 'Noto Serif SC',
];
// Shipped free fonts are always available; native system fonts are detected below.
const fontOptions = ref<string[]>([
  'D-DIN', 'Barlow', 'Liberation Sans Narrow', 'Nunito Sans Condensed',
  'Roboto Condensed', 'Tinos', 'Gelasio',
  'TeX Gyre Heros', 'TeX Gyre Heros Condensed',
]);
const availableReadingFonts = computed(() => {
  const families = new Set(fontOptions.value);
  if (settings.readingFont) {
    families.add(settings.readingFont);
  }
  return [...families].sort((a, b) => a.localeCompare(b));
});
let localFontsRequested = false;
function detectCommonFonts() {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) {
    return;
  }
  const sample = 'mmmmmmmmmmlliWQ@#';
  const baseline = ['monospace', 'serif', 'sans-serif'].map((fallback) => {
    probe.font = `72px ${fallback}`;
    return probe.measureText(sample).width;
  });
  const found = new Set(fontOptions.value);
  COMMON_READING_FONTS.forEach((family) => {
    const available = baseline.some((baselineWidth, index) => {
      probe.font = `72px "${family}", ${['monospace', 'serif', 'sans-serif'][index]}`;
      return probe.measureText(sample).width !== baselineWidth;
    });
    if (available) {
      found.add(family);
    }
  });
  fontOptions.value = [...found];
}
async function loadAvailableFonts() {
  detectCommonFonts();
  if (localFontsRequested) {
    return;
  }
  localFontsRequested = true;
  try {
    const query = (window as Window & {
      queryLocalFonts?: () => Promise<{ family: string }[]>;
    }).queryLocalFonts;
    if (query) {
      const fonts = await query();
      const found = new Set(fontOptions.value);
      fonts.forEach((font) => found.add(font.family));
      fontOptions.value = [...found];
    }
  } catch {
    // Permission denied or unsupported: common installed fonts still work.
  }
}
function resetAppearance() {
  Object.assign(settings, normalizeSettings(undefined));
}
/**
 * Effective motion controls: "Disable animations" is the master off switch.
 * While it is on, the per-effect checkboxes read as off and are disabled, but
 * their persisted preferences stay untouched for when it is switched off.
 */
const motionState = computed(() => resolveMotion(settings));
const effectControls = computed(() => resolveAnimationControls(settings).effects);
function effectEnabled(id: AnimationEffectId): boolean {
  return effectControls.value[id].enabled;
}
function updateEffectOverride(id: AnimationEffectId, enabled: boolean) {
  const current = settings.animationEffects[id] ?? {};
  settings.animationEffects = {
    ...settings.animationEffects,
    [id]: { ...current, enabled },
  };
}
function onEffectToggleChange(id: AnimationEffectId, event: Event) {
  const target = event.target as HTMLInputElement | null;
  if (target) updateEffectOverride(id, target.checked);
}
const value = ref('');
/** Whether a played event PV may continue into its chapter when it ends. */
const mediaAutoContinue = ref(true);
/** True while a PV/ED/credits launched from the home screen is playing. */
const standaloneMedia = ref(false);
/**
 * Chapter-end choices captured when an ED is opened from its finished
 * chapter. Only present for chapter-ending EDs reached through the reader.
 */
const mediaEndMenuContext = ref<ChapterEndCardProps | undefined>(undefined);
/** Carries an end-card resume decision across a chapter-start PV into its first story. */
let pendingPopupChapterResume: { chapter: string; resume: boolean } | undefined;
const pendingReset = ref<string[]>([]);
/**
 * Drop the last compiled story before leaving the reader UI. A remounted
 * StoryTeller must not render the previous chapter while the next chunk is
 * still being fetched/compiled.
 */
function clearCompiledStory() {
  chunk.value = '';
  currentStoryMarkdown.value = '';
}
const autoResumeNext = ref(false);
const resumeAtChoice = ref(false);
const resumeAtBranchEnd = ref(false);
const trackReadingProgress = ref(true);
const routeDecision = ref<RouteChoiceDecision>();
async function fetchStory(path: string): Promise<string | undefined> {
  try {
    const res = await fetch(path);
    return res.ok ? await res.text() : undefined;
  } catch {
    return undefined;
  }
}
function localStoryBase(language: 'en' | 'zh') {
  return language === 'zh' ? '/stories-cn/' : STORY_PATH_PREFIX;
}
function remoteStoryBase(language: 'en' | 'zh') {
  return language === 'zh'
    ? `${REMOTE_CHINESE_STORY_ORIGIN}/stories/`
    : `${REMOTE_MEDIA_ORIGIN}/stories/`;
}
async function fetchStoryForLanguage(key: string, language: 'en' | 'zh') {
  // Keep local text overrides (and the development mirror) first. In remote
  // deployments Chinese stories are not bundled, so go straight to upstream.
  if (!(USE_REMOTE_MEDIA && language === 'zh')) {
    const local = await fetchStory(`${localStoryBase(language)}${key}`);
    if (local !== undefined) {
      return local;
    }
  }
  return fetchStory(`${remoteStoryBase(language)}${key}`);
}
/** Hold the baked Bridge of Eternity credits cue until both endings are read. */
function withoutUnreadyCredits(markdown: string): string {
  return markdown.split('\n').map((line) => {
    let rest = line;
    const kept: string[] = [];
    while (rest.startsWith(':')) {
      const match = /^:(\w+)\[([^\]]*)\]\s?/.exec(rest);
      if (!match) break;
      if (match[1] === 'cg_effect') {
        const tokens = match[2].split(';').filter((token) => !token.startsWith('credits:'));
        if (tokens.length) kept.push(`:cg_effect[${tokens.join(';')}] `);
      } else {
        kept.push(match[0]);
      }
      rest = rest.slice(match[0].length);
    }
    return kept.join('') + rest;
  }).join('\n');
}

async function switchStory() {
  loading.value = true;
  try {
    const { compileMarkdown } = await import('../../story/compiler');
    const key = value.value;
    const languages: ('en' | 'zh')[] = settings.language === 'zh' ? ['zh', 'en'] : ['en', 'zh'];
    let markdown: string | undefined;
    let usedLanguage: 'en' | 'zh' = settings.language;
    for (let i = 0; i < languages.length && markdown === undefined; i += 1) {
      const language = languages[i];
      // eslint-disable-next-line no-await-in-loop
      const text = await fetchStoryForLanguage(key, language);
      if (text !== undefined) {
        markdown = text;
        usedLanguage = language;
      }
    }
    if (markdown === undefined) {
      throw new Error(`story not found: ${key}`);
    }
    loadedLanguage.value = usedLanguage;
    // Every filter and effect cue is already baked into the mirrored script.
    // Only the dual-randomness credits cue stays progress-dependent.
    const readableMarkdown = key === DUAL_RANDOMNESS_CREDITS_STORY_KEY
      && !dualRandomnessShouldInjectCredits(key, isStoryRead)
      ? withoutUnreadyCredits(markdown)
      : markdown;
    currentStoryMarkdown.value = readableMarkdown;
    const pendingJump = pendingSearchJump?.key === key ? pendingSearchJump : null;
    pendingSearchJump = null;
    const pendingDebug = pendingDebugLineJump?.key === key ? pendingDebugLineJump : null;
    pendingDebugLineJump = null;
    let debugTarget: FullTextSearchTarget | undefined;
    if (pendingDebug) {
      debugTarget = pendingDebug.line === 'last'
        ? resolveLastVisibleLineTarget(readableMarkdown)
        : resolveSourceLineTarget(readableMarkdown, pendingDebug.line);
    }
    searchJumpTarget.value = pendingJump
      ? resolveFullTextSearchTarget(readableMarkdown, pendingJump.selection)
      : debugTarget;
    chunk.value = await compileMarkdown(readableMarkdown);
    loading.value = false;
  } catch (e) {
    loading.value = false;
  }
}

const showMenu = ref(false);
watch(showMenu, (open) => {
  if (!open) {
    shareMessage.value = '';
  }
});
const homeTab = ref<StorySection>('reading');
const canCopyCurrentLine = computed(() => (
  !showHome.value && value.value !== '' && !eventMediaByKey(value.value)
  && currentLineNumber.value !== undefined
));
const debugPreviousPartKey = computed(() => {
  const key = value.value;
  if (!key || eventMediaByKey(key)) {
    return '';
  }
  const parts = navigation.storyPartEntries(key);
  const index = parts.findIndex((part) => part.key === key);
  return index > 0 ? parts[index - 1].key : '';
});
const canDebugPreviousPart = computed(() => debugPreviousPartKey.value !== '');
function onLineChange(line: number | undefined) {
  currentLineNumber.value = line;
}
async function copyCurrentLineLink() {
  const line = currentLineNumber.value;
  const key = value.value;
  if (!canCopyCurrentLine.value || line === undefined || key === '') {
    return;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = storyHash(key, { line });
  try {
    await navigator.clipboard.writeText(url.href);
    shareMessage.value = '';
  } catch {
    shareMessage.value = 'Could not copy link.';
  }
}
function openDebugPreviousPart() {
  const key = debugPreviousPartKey.value;
  if (!key) {
    return;
  }
  pendingDebugLineJump = { key, line: 'last' };
  // Debug navigation must not clear reading checkpoints or roll back progress.
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  openStory(key, false, true, false);
}
/** One-shot last-read auto-scroll: only when the app opens directly on the homepage. */
const initialHomeOpen = ref(
  parseReaderRoute(window.location.search, window.location.hash).name === 'home',
);
/** Home tab/scroll captured when a standalone home PV/ED/credits opens. */
let homeMediaReturn: { tab: StorySection; scrollTop: number } | undefined;

const menu = ref<MenuInst>();
const showStageMap = ref(false);
const stageMapEp = ref('');
const stageMapFocus = ref('');
const showGameplayMap = ref(false);
const gameplayMapMission = ref('');
const gameplayFadeActive = ref(false);
const instantStorySwap = ref(false);
const gameplayFadeMs = computed(() => (
  resolveAnimationControls(settings).effects.masks.enabled ? 220 : 0
));
let gameplayFadeSequence = 0;
let storyLoadedWaiters: (() => void)[] = [];
const showDualPartMenu = ref(false);
const dualPartMenuId = ref('');
const dualPartMenuNotice = ref('');
const showIsomerPartMenu = ref(false);
const isomerPartMenuId = ref('');
const isomerPartMenuNotice = ref('');
/** Credits roll requested from the stage selector, started after its story loads. */
let pendingCreditsFromMap: {
  storyKey: string;
  missionId: string;
  nativeEndingId?: string;
  nextKey?: string;
  returnHome?: boolean;
} | null = null;

function creditsNextStoryKey(cueStoryKey: string): string | undefined {
  const entry = navigation.getEntry(cueStoryKey);
  if (!entry) return undefined;
  if (isDualRandomnessChapterName(entry.chapter.name)) {
    // The shared Dual Randomness credits are followed by the event ED, not
    // by another story in the chapter.
    return navigation.getEntry(DUAL_RANDOMNESS_POSTCREDITS_KEY)?.key
      ?? eventMediaForChapter(entry.chapter.name).end[0]?.key;
  }
  const storyKey = navigation.storyStartKey(cueStoryKey);
  return navigation.edgesForChapter(entry.chapter)
    .find((edge) => edge.source === storyKey && navigation.getEntry(edge.target) !== undefined)
    ?.target;
}

function nativeCreditsNextKey(
  cue: { nativeEndingId?: string; cueStory?: string },
  fallback: string | undefined,
): string | undefined {
  if (cue.nativeEndingId && cue.cueStory) {
    const entry = navigation.getEntry(cue.cueStory);
    if (entry) return entry.key;
  }
  return fallback;
}

function playCreditsFromStageMap(key: string, returnHome = false): void {
  const target = parseCreditsTimelineKey(key);
  if (!target) return;
  const entry = navigation.getEntry(target.storyKey);
  if (!entry) return;
  const storyKey = navigation.storyStartKey(target.storyKey);
  const nextKey = returnHome
    ? undefined
    : nativeCreditsNextKey(target.cue, creditsNextStoryKey(target.storyKey));
  const pending = {
    storyKey,
    missionId: target.cue.missionId,
    nativeEndingId: target.cue.nativeEndingId,
    nextKey,
    returnHome,
  };
  if (value.value === storyKey && teller.value) {
    if (pending.nativeEndingId === '2023spring') {
      teller.value.playSlowShockCredits(pending.nextKey, pending.returnHome);
    } else if (pending.nativeEndingId) {
      teller.value.playNativeOldEd(
        pending.nativeEndingId,
        pending.nextKey,
        pending.returnHome,
      );
    } else {
      teller.value.playCredits(pending.missionId, pending.nextKey, pending.returnHome);
    }
    return;
  }
  pendingCreditsFromMap = pending;
  mediaAutoContinue.value = true;
  mediaEndMenuContext.value = undefined;
  // Preserve the reader's progress: the selector is only previewing the roll.
  // Home credits never touch progress or leave a chapter URL in history.
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  openStory(storyKey, false, true, returnHome);
}

async function selectStageFromMap(key: string) {
  if (key === '') {
    return;
  }
  showStageMap.value = false;
  const gameplayMissionId = await parsePoincareKey(key);
  if (gameplayMissionId) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    openGameplayMap(gameplayMissionId);
    return;
  }
  const hubPart = parseDualRandomnessHubKey(key);
  if (hubPart) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    openDualPartMenu(hubPart.id);
    return;
  }
  const isomerHubPart = parseIsomerHubKey(key);
  if (isomerHubPart) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    openIsomerPartMenu(isomerHubPart.id);
    return;
  }
  if (parseCreditsTimelineKey(key)) {
    playCreditsFromStageMap(key);
    return;
  }
  if (eventMediaByKey(key)) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    openMediaFromChapter(key);
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  openStoryKeyDirect(key);
}
watch(() => value.value, (file, previous) => {
  if (file === '') {
    return;
  }
  if (file !== previous) {
    currentLineNumber.value = undefined;
    shareMessage.value = '';
  }
  if (eventMediaByKey(file)) {
    showMenu.value = false;
    showHome.value = false;
    loading.value = false;
    pendingReset.value = [];
    clearCompiledStory();
    if (!standaloneMedia.value) {
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      syncUrl(file);
    }
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  const target = prepareStoryKey(file);
  if (target !== file) {
    value.value = target;
    return;
  }
  menu.value?.showOption(target);
  const visited = navigation.getEntry(target);
  if (visited) {
    const ep = navigation.epForChapter(visited.chapter);
    const graph = navigation.branchGraphForChapter(visited.chapter);
    if (ep && graph) {
      rememberCanonVisit(ep, graph, navigation.storyStartKey(target));
    }
  }
  showMenu.value = false;
  showHome.value = false;
  if (!standaloneMedia.value) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    syncUrl(target);
  }
  switchStory();
});

function prepareStoryKey(key: string): string {
  return key;
}

/**
 * A chapter timeline has one reading cursor, including POV and branched
 * chapters: explicitly choosing a node checks in everything before it and
 * clears that node plus every forward timeline node. Independent collection
 * tabs stay independent. Resuming a saved node never calls this.
 */
const INDEPENDENT_COLLECTION_TYPES = [
  'anniversary', 'anniversary3', 'anniversary4', 'anniversary5', 'help',
] as const;

function isIndependentCollectionChapter(chapter: Chapter): boolean {
  return INDEPENDENT_COLLECTION_TYPES.some((type) => (
    (navigation.chapters[type] ?? []).includes(chapter)
  ));
}

function expandTimelineNodeKeys(nodeKeys: readonly string[]): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];
  nodeKeys.forEach((nodeKey) => {
    const parts = navigation.storyPartEntries(nodeKey).map((entry) => entry.key);
    (parts.length > 0 ? parts : [nodeKey]).forEach((key) => {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    });
  });
  return keys;
}

/**
 * Story keys in the same order as the displayed chapter timeline for the
 * POV lane / branch containing the target. Reverting or skimming within one
 * POV lane must never touch other POV lanes or branches.
 */
function checkpointTimelineKeys(target: StoryEntry): string[] {
  const { chapter } = target;
  const current = value.value !== '' ? navigation.getEntry(value.value) : undefined;
  const currentSame = current && current.chapter === chapter ? current : undefined;
  if (isIsomerChapterName(chapter.name)) {
    const targetLocation = isomerLocation(target.key);
    const currentLocation = currentSame ? isomerLocation(currentSame.key) : undefined;
    // Part IV's single lane is shared by every POV route: keep the lane the
    // reader came from when ordering across Parts I-III.
    const laneId = targetLocation && targetLocation.part.lanes.length > 1
      ? targetLocation.lane.id
      : (currentLocation?.lane.id ?? targetLocation?.lane.id
        ?? ISOMER_PARTS[0].lanes[0].id);
    const nodes: string[] = [];
    if (navigation.getEntry(ISOMER_PROLOGUE_KEY)) nodes.push(ISOMER_PROLOGUE_KEY);
    ISOMER_PARTS.forEach((part) => {
      const lane = part.lanes.length === 1
        ? part.lanes[0]
        : part.lanes.find((item) => item.id === laneId);
      if (lane) nodes.push(...lane.nodes);
    });
    return expandTimelineNodeKeys(nodes);
  }
  if (isDualRandomnessChapterName(chapter.name)) {
    const targetLocation = dualRandomnessLocation(target.key);
    const currentLocation = currentSame ? dualRandomnessLocation(currentSame.key) : undefined;
    const pov = targetLocation?.lane.id ?? currentLocation?.lane.id ?? 'angelia';
    const nodes = DUAL_RANDOMNESS_PARTS.flatMap((part) => {
      const lane = part.lanes.find((item) => item.id === pov) ?? part.lanes[0];
      return lane ? [...lane.nodes] : [];
    });
    if (navigation.getEntry(DUAL_RANDOMNESS_POSTCREDITS_KEY)) {
      nodes.push(DUAL_RANDOMNESS_POSTCREDITS_KEY);
    }
    return expandTimelineNodeKeys(nodes);
  }
  if (isLoveBakeryChapterName(chapter.name)) {
    const targetLocation = loveBakeryLocation(target.key);
    const currentLocation = currentSame ? loveBakeryLocation(currentSame.key) : undefined;
    const lane = targetLocation?.lane ?? currentLocation?.lane;
    if (lane) {
      return expandTimelineNodeKeys([
        ...LOVE_BAKERY_LEAD_INS.map((item) => item.key),
        ...lane.nodes,
      ]);
    }
    return navigation.flowOrderForChapter(chapter).map((entry) => entry.key);
  }
  const branchGraph = navigation.branchGraphForChapter(chapter);
  if (chapterHasDeadEnds(branchGraph)) {
    const ep = navigation.epForChapter(chapter);
    const trail = canonTrailForVisit(ep, branchGraph, target.key)
      ?? rememberedCanonRoute(ep, branchGraph);
    if (trail && trail.length > 0) {
      return expandTimelineNodeKeys(trail);
    }
  }
  const route = navigation.routeForEntry(target.key);
  if (route && route.steps.length > 0) {
    return expandTimelineNodeKeys(route.steps.flatMap((step) => step.partKeys));
  }
  return navigation.flowOrderForChapter(chapter).map((entry) => entry.key);
}

function applySequentialReadingCheckpoint(targetKey: string) {
  const target = navigation.getEntry(targetKey);
  if (!target || isIndependentCollectionChapter(target.chapter)) {
    return;
  }
  const ordered = checkpointTimelineKeys(target);
  const plan = sequentialCheckpointPlan(ordered, target.key);
  if (!plan) return;
  if (plan.readBefore.length > 0) {
    setStoriesRead(plan.readBefore, true);
  }
  if (plan.clearFromTarget.length > 0) {
    setStoriesRead(plan.clearFromTarget, false);
  }
}

function syncUrl(key: string | null, replace = false) {
  const url = new URL(window.location.href);
  url.search = debugMode.value ? '?debug' : '';
  if (key === null) {
    url.hash = '';
  } else {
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
  if (value.value !== '' && !eventMediaByKey(value.value)) {
    switchStory();
  }
});

function openStory(
  key: string,
  preserveRouteContext = false,
  preserveProgress = false,
  homeMedia = false,
) {
  if (key === '') {
    return;
  }
  showGameplayMap.value = false;
  if (!preserveRouteContext) {
    routeDecision.value = undefined;
  }
  const target = eventMediaByKey(key) ? key : prepareStoryKey(key);
  standaloneMedia.value = homeMedia;
  trackReadingProgress.value = !homeMedia;
  if (!eventMediaByKey(target) && !preserveProgress) {
    applySequentialReadingCheckpoint(target);
  }
  resumePromptAllowed.value = !homeMedia;
  showHome.value = false;
  if (homeMedia) {
    mediaAutoContinue.value = false;
  }
  if (value.value === target) {
    if (!eventMediaByKey(target)) {
      switchStory();
    }
    if (!homeMedia) {
      syncUrl(target);
    }
    return;
  }
  value.value = target;
  if (!homeMedia) {
    syncUrl(target);
  }
}

/**
 * Homescreen/story-menu selection: an unfinished last-read node opens on that
 * node and lets the reader choose Resume or Start over. Fresh or finished
 * chapters start at the first node.
 */
function openStoryKeyDirect(key: string) {
  // Home/menu media links are standalone: never chain them into a chapter.
  mediaAutoContinue.value = !eventMediaByKey(key);
  mediaEndMenuContext.value = undefined;
  const resume = isResumableReadingRecord(progress.stories[key]);
  autoResumeNext.value = false;
  resumePromptAllowed.value = true;
  openStory(key, false, resume);
}

function openSearchResult(selection: FullTextSearchSelection) {
  if (selection.key === value.value && !eventMediaByKey(selection.key)
    && teller.value && currentStoryMarkdown.value !== '') {
    const target = resolveFullTextSearchTarget(currentStoryMarkdown.value, selection);
    if (target) {
      teller.value.jumpToSearchTarget(target);
      return;
    }
  }
  pendingSearchJump = { key: selection.key, selection };
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  openStoryFromMenu(selection.key);
}

function openStoryFromMenu(key: string) {
  const target = eventMediaByKey(key) ? undefined : navigation.getEntry(key);
  if (target && !eventMediaByKey(key)) {
    if (isDualRandomnessChapterName(target.chapter.name)
      && !isResumableReadingRecord(progress.stories[target.key])) {
      const location = dualRandomnessLocation(target.key);
      // Starting the chapter or reaching the first story of the next POV
      // lands on its POV selector instead of auto-opening that story.
      if (location && location.index === 0) {
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        openDualPartMenu(location.part.id);
        return;
      }
    }
    if (isIsomerChapterName(target.chapter.name)
      && !isResumableReadingRecord(progress.stories[target.key])) {
      const location = isomerLocation(target.key);
      if (location && location.index === 0) {
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        openIsomerPartMenu(location.part.id);
        return;
      }
    }
  }
  openStoryKeyDirect(key);
}

/** Dedicated home PV/ED/Credits button: standalone playback, no chapter or progress changes. */
function openMediaFromMenu(key: string) {
  const home = document.querySelector<HTMLElement>('.reading-home');
  homeMediaReturn = home
    ? { tab: homeTab.value, scrollTop: home.scrollTop }
    : undefined;
  if (parseCreditsTimelineKey(key)) {
    playCreditsFromStageMap(key, true);
    return;
  }
  mediaEndMenuContext.value = undefined;
  autoResumeNext.value = false;
  openStory(key, false, false, true);
}

function resumeStoryFromHome(key: string) {
  // Home's Resume action restores the saved line directly; only chapter-card
  // and menu opens keep the explicit Resume / Start over prompt.
  autoResumeNext.value = true;
  resumePromptAllowed.value = true;
  openStory(key, false, true);
}

function openAtChoice(key: string) {
  if (key === '') {
    return;
  }
  if (hasMappedRouteChoice(key)) {
    resumeAtChoice.value = true;
  } else {
    resumeAtBranchEnd.value = true;
  }
  autoResumeNext.value = true;
  routeDecision.value = undefined;
  openStory(key, false, true);
}

function handleOptionSelected(choice: { key: number; text: string }) {
  const decision = resolveRouteChoice(value.value, choice.text);
  if (decision) {
    routeDecision.value = decision;
    const entry = navigation.getEntry(value.value);
    if (decision.targetKey && entry) {
      const ep = navigation.epForChapter(entry.chapter);
      const graph = navigation.branchGraphForChapter(entry.chapter);
      if (ep && graph) {
        rememberCanonVisit(ep, graph, decision.targetKey);
      }
    }
  }
}

function onStoryLoaded() {
  const waiters = storyLoadedWaiters;
  storyLoadedWaiters = [];
  waiters.forEach((resolve) => resolve());
  pendingReset.value = [];
  autoResumeNext.value = false;
  resumeAtChoice.value = false;
  resumeAtBranchEnd.value = false;
  const pending = pendingCreditsFromMap;
  pendingCreditsFromMap = null;
  if (pending && value.value === pending.storyKey) {
    if (pending.nativeEndingId === '2023spring') {
      teller.value?.playSlowShockCredits(pending.nextKey, pending.returnHome);
    } else if (pending.nativeEndingId) {
      teller.value?.playNativeOldEd(
        pending.nativeEndingId,
        pending.nextKey,
        pending.returnHome,
      );
    } else if (pending.returnHome) {
      teller.value?.playCredits(pending.missionId, pending.nextKey, true);
    } else {
      teller.value?.playCredits(pending.missionId, pending.nextKey);
    }
  }
}

function openMapForEp(ep: string, focusKey = '') {
  if (ep === '') {
    return;
  }
  stageMapEp.value = ep;
  stageMapFocus.value = focusKey || value.value;
  showStageMap.value = true;
}

function openMap() {
  const entry = value.value !== '' ? navigation.getEntry(value.value) : undefined;
  const ep = entry ? navigation.epForChapter(entry.chapter) ?? '' : '';
  openMapForEp(ep);
}

function nextPaintFrames(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
  });
}

function waitForStoryLoaded(): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      resolve();
    };
    timer = setTimeout(finish, 2500);
    storyLoadedWaiters.push(finish);
  });
}

/** Fade through black around entry to, exit from, or swaps between maps. */
async function transitionGameplay(action: () => void, waitForStory = false) {
  const fadeMs = gameplayFadeMs.value;
  gameplayFadeSequence += 1;
  const sequence = gameplayFadeSequence;
  if (fadeMs <= 0) {
    action();
    return;
  }
  if (waitForStory) instantStorySwap.value = true;
  gameplayFadeActive.value = true;
  await new Promise<void>((resolve) => { setTimeout(resolve, fadeMs); });
  if (sequence !== gameplayFadeSequence) {
    if (waitForStory) instantStorySwap.value = false;
    return;
  }
  if (waitForStory) {
    const loaded = waitForStoryLoaded();
    action();
    await loaded;
    instantStorySwap.value = false;
    await nextTick();
    await nextPaintFrames();
  } else {
    action();
    await nextTick();
    await nextPaintFrames();
  }
  if (sequence !== gameplayFadeSequence) return;
  gameplayFadeActive.value = false;
}

async function openGameplayMap(missionId?: string) {
  const { POINCARE_DEFAULT_GAMEPLAY_MISSION } = await loadPoincareGameplay();
  transitionGameplay(() => {
    gameplayMapMission.value = missionId ?? POINCARE_DEFAULT_GAMEPLAY_MISSION;
    showStageMap.value = false;
    showGameplayMap.value = true;
  });
}

async function continueDetectiveStage(missionId: string) {
  const { poincareAfterDetective } = await loadPoincareGameplay();
  const next = poincareAfterDetective(missionId);
  if (!next) return;
  if (next.gameplay) {
    const nextMission = await parsePoincareKey(next.key);
    if (nextMission) openGameplayMap(nextMission);
    return;
  }
  transitionGameplay(() => {
    showGameplayMap.value = false;
    openStoryKeyDirect(next.key);
  }, true);
}

/** Timeline selection while a detective map overlays the reader. */
async function selectGameplayTimeline(key: string) {
  if (await parsePoincareKey(key)) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    timelineSelect(key);
    return;
  }
  transitionGameplay(() => {
    showGameplayMap.value = false;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    timelineSelect(key);
  }, navigation.getEntry(key) !== undefined);
}

function openDualPartMenu(partId: string, notice = '') {
  const part = dualRandomnessPart(partId);
  if (!part) return;
  if (part.lanes.length === 1 && part.id !== dualRandomnessEndingPart().id) {
    const lane = part.lanes[0];
    const targetKey = dualRandomnessFirstUnreadInLane(lane, isStoryRead) ?? lane.nodes[0];
    showDualPartMenu.value = false;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    openStoryKeyDirect(targetKey);
    return;
  }
  showStageMap.value = false;
  dualPartMenuId.value = part.id;
  dualPartMenuNotice.value = notice;
  showDualPartMenu.value = true;
}

const dualPartMenuPart = computed(() => dualRandomnessPart(dualPartMenuId.value));
const dualPartMenuChoices = computed(() => {
  const part = dualPartMenuPart.value;
  if (!part) return [];
  const lanes = part.lanes.map((lane) => {
    const read = dualRandomnessLaneRead(lane, isStoryRead);
    return {
      id: lane.id,
      read,
      ...dualRandomnessPovChoice(lane, isStoryRead),
    };
  });
  // Favor the unread POV, Commander first when both are unread (or both read).
  const preferred = lanes.find((lane) => !lane.read && lane.id === 'commander')
    ?? lanes.find((lane) => !lane.read)
    ?? lanes.find((lane) => lane.id === 'commander')
    ?? lanes[0];
  return lanes.map((lane) => ({
    key: lane.key,
    title: lane.title,
    accent: lane.id === preferred?.id ? 'primary' as const : 'branch' as const,
  }));
});

function chooseDualPartBranch(targetKey: string) {
  showDualPartMenu.value = false;
  dualPartMenuNotice.value = '';
  showStageMap.value = false;
  openStoryKeyDirect(targetKey);
}

function openIsomerPartMenu(partId: string, notice = '') {
  const part = isomerPart(partId);
  if (!part) return;
  if (part.lanes.length === 1) {
    const lane = part.lanes[0];
    const targetKey = isomerFirstUnreadInLane(lane, isStoryRead) ?? lane.nodes[0];
    showIsomerPartMenu.value = false;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    openStoryKeyDirect(targetKey);
    return;
  }
  showStageMap.value = false;
  showDualPartMenu.value = false;
  isomerPartMenuId.value = part.id;
  isomerPartMenuNotice.value = notice;
  showIsomerPartMenu.value = true;
}

const isomerPartMenuPart = computed(() => isomerPart(isomerPartMenuId.value));
const isomerPartMenuChoices = computed(() => {
  const part = isomerPartMenuPart.value;
  if (!part) return [];
  const lanes = part.lanes.map((lane) => {
    const read = isomerLaneRead(lane, isStoryRead);
    return {
      id: lane.id,
      read,
      ...isomerPovChoice(lane, isStoryRead),
    };
  });
  // Favor the first unread POV in visual route order; otherwise the first
  // POV route (Commander in Parts I-III).
  const preferred = lanes.find((lane) => !lane.read) ?? lanes[0];
  return lanes.map((lane) => ({
    key: lane.key,
    title: lane.title,
    accent: lane.id === preferred?.id ? 'primary' as const : 'branch' as const,
  }));
});

function chooseIsomerPartBranch(targetKey: string) {
  showIsomerPartMenu.value = false;
  isomerPartMenuNotice.value = '';
  showStageMap.value = false;
  openStoryKeyDirect(targetKey);
}

const currentEntry = computed(() => (
  value.value !== '' ? navigation.getEntry(value.value) : undefined
));
watch(currentEntry, (entry) => {
  if (entry && isPoincareChapterName(entry.chapter.name)) {
    loadPoincareGameplay().catch(() => undefined);
  }
});
const chapterComplete = computed(() => {
  const entry = currentEntry.value;
  return entry
    ? navigation.unreadInChapter(entry.chapter, isStoryRead).length === 0
    : false;
});
const inlineDeadEnd = computed(() => (
  routeDecision.value?.inlineDeadEnd === true
  && routeDecision.value.sourceKey === value.value
));
function formatChapterLabel(name: string) {
  return chapterDisplayName(name).replace(/ - /g, ' · ');
}
function formatSectionLabel(key: string, includePart = true) {
  const target = navigation.getEntry(key);
  if (!target) {
    return key;
  }
  const chapter = formatChapterLabel(target.chapter.name);
  const part = includePart && target.story.files.length > 1 && target.partLabel
    ? ` · ${target.partLabel}`
    : '';
  return `${chapter} — ${storyNodeTitle(target.chapter.name, target.story)}${part}`;
}
function syncPageTitle() {
  if (showHome.value || value.value === '') {
    document.title = 'GFL1 Reader';
    return;
  }
  const media = eventMediaByKey(value.value);
  if (media) {
    document.title = `${media.title} · ${formatChapterLabel(media.chapter)}`;
    return;
  }
  document.title = formatSectionLabel(value.value, false);
}
watch([showHome, value], syncPageTitle, { immediate: true });
function formatReadingLabel(reading: ResolvedReadingEntry) {
  return [readingEntryKicker(reading), readingEntryTitle(reading)]
    .filter(Boolean).join(' · ');
}
function readingEntryStartKey(reading: ResolvedReadingEntry): string | undefined {
  const chapter = reading.chapters[0];
  const start = chapter
    ? eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))
    : undefined;
  // An unplayed chapter-start PV runs before the chapter even when some of its
  // story nodes were already opened (e.g. a partially read chapter); only
  // played PVs are skipped. Offline mode skips chapter-start PVs and starts
  // on the first unread/first story key instead.
  const fallbackKey = navigation.firstKeyOfReadingEntry(reading, isStoryRead)
    ?? reading.keys[0];
  if (offlineMode.value) {
    return fallbackKey;
  }
  if (start) {
    return start.key;
  }
  return fallbackKey;
}
const currentMedia = computed(() => (
  value.value !== '' ? eventMediaByKey(value.value) : undefined
));
const currentMediaChapter = computed(() => {
  const media = currentMedia.value;
  return media
    ? navigation.chapterOrder.find((chapter) => chapter.name === media.chapter)
    : undefined;
});
const currentMediaNavigation = computed<{ previous?: MediaJump; next?: MediaJump }>(() => {
  const media = currentMedia.value;
  if (!media) {
    return {};
  }
  const group = media.start
    ? eventStartLinks(media.chapter)
    : eventEndLinks(media.chapter);
  const index = group.findIndex((link) => link.key === media.key);
  const previousLink = !(media.start && offlineMode.value) && index > 0
    ? group[index - 1]
    : undefined;
  const previous = previousLink ? {
    key: previousLink.key,
    title: previousLink.title,
    label: previousLink.kind === 'pv' ? 'Previous PV' : 'Previous ED',
  } : undefined;
  const nextLink = index >= 0 ? group[index + 1] : undefined;
  // Chapter-start PVs may be replayed manually, but automatic progression
  // never replays an already watched PV in a multi-PV event. Offline mode
  // never chains into another PV; it continues straight into the chapter.
  let nextUnplayedStart = nextLink;
  if (media.start) {
    nextUnplayedStart = offlineMode.value
      ? undefined
      : group.slice(index + 1).find((link) => !isMediaPlayed(link.key));
  }
  if (nextUnplayedStart) {
    return {
      previous,
      next: {
        key: nextUnplayedStart.key,
        title: nextUnplayedStart.title,
        label: nextUnplayedStart.kind === 'pv' ? 'Next PV' : 'Event ED',
      },
    };
  }
  const chapter = currentMediaChapter.value;
  if (!chapter) {
    return { previous };
  }
  const relocatedEd = relocatedEventEdForChapter(chapter.name);
  if (!media.start && relocatedEd) {
    // A relocated Event ED continues to its configured following story node
    // in the same chapter (Quantum -> Post-credits; Zero Charge -> Steppenwolf).
    const following = navigation.getEntry(relocatedEd.afterKey);
    if (following) {
      return {
        previous,
        next: {
          key: following.key,
          title: storyNodeTitle(following.chapter.name, following.story),
          label: `Continue to ${storyNodeTitle(following.chapter.name, following.story)}`,
        },
      };
    }
  }
  if (media.start) {
    if (isDualRandomnessChapterName(chapter.name)) {
      const firstPart = DUAL_RANDOMNESS_PARTS[0];
      return {
        previous,
        next: {
          key: dualRandomnessHubKey(firstPart.id),
          title: dualRandomnessSelectorLabel(firstPart),
          label: 'Choose a POV',
        },
      };
    }
    const first = navigation.flowOrderForChapter(chapter)[0]
      ?? navigation.entriesForChapter(chapter)[0];
    if (first) {
      return {
        previous,
        next: {
          key: first.key,
          title: formatSectionLabel(first.key, false),
          label: 'Continue to the story',
        },
      };
    }
    return { previous };
  }
  const reading = navigation.readingEntryForChapter(chapter);
  if (reading) {
    const startIndex = navigation.readingOrder.indexOf(reading);
    for (let i = startIndex + 1; i < navigation.readingOrder.length; i += 1) {
      const nextEntry = navigation.readingOrder[i];
      // Optional side entries (bonus night stages) are never the
      // automatic continuation of the previous chapter.
      if (!readingEntryIsOptional(nextEntry)) {
        const key = readingEntryStartKey(nextEntry);
        if (key) {
          const nextMedia = eventMediaByKey(key);
          let nextLabel = 'Next chapter';
          if (nextMedia) {
            nextLabel = nextMedia.kind === 'pv' ? 'Next event PV' : 'Next event ED';
          }
          return {
            previous,
            next: {
              key,
              title: nextMedia?.title ?? formatReadingLabel(nextEntry),
              label: nextLabel,
            },
          };
        }
      }
    }
    const finale = offlineMode.value ? undefined : finaleMediaLinks()[0];
    if (finale) {
      return {
        previous,
        next: {
          key: finale.key,
          title: finale.title,
          label: 'Bonus',
        },
      };
    }
    return { previous };
  }
  const chapterIndex = navigation.chapterOrder.indexOf(chapter);
  for (let i = chapterIndex + 1; i < navigation.chapterOrder.length; i += 1) {
    const nextChapter = navigation.chapterOrder[i];
    const start = offlineMode.value
      ? undefined
      : eventStartLinks(nextChapter.name)[0];
    const firstEntry = navigation.flowOrderForChapter(nextChapter)[0]
      ?? navigation.entriesForChapter(nextChapter)[0];
    const key = start?.key ?? firstEntry?.key;
    if (key) {
      return {
        previous,
        next: {
          key,
          title: start?.title
            ?? (firstEntry ? formatSectionLabel(firstEntry.key, false) : nextChapter.name),
          label: start ? 'Next event PV' : 'Next chapter',
        },
      };
    }
  }
  return { previous };
});
const currentMediaAtChapterEnd = computed(() => (
  eventMediaEndsChapter(currentMedia.value, currentMediaNavigation.value.next?.key)
));
/** Standalone home media and chapter-ending EDs never drop into the next chapter. */
const mediaAutoContinueForView = computed(() => {
  if (standaloneMedia.value) {
    return false;
  }
  if (currentMedia.value?.kind === 'song' && currentMediaAtChapterEnd.value) {
    return false;
  }
  return mediaAutoContinue.value;
});
const mediaEndMenu = computed<ChapterEndCardProps | undefined>(() => (
  currentMediaAtChapterEnd.value ? mediaEndMenuContext.value : undefined
));
const currentChapterLabel = computed(() => {
  const entry = currentEntry.value;
  return entry ? formatChapterLabel(entry.chapter.name) : '';
});
const currentSectionLabel = computed(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return '';
  }
  const part = entry.partLabel ? ` · ${entry.partLabel}` : '';
  return `${storyNodeTitle(entry.chapter.name, entry.story)}${part}`;
});
const activeRoute = computed<RouteInfo | undefined>(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return undefined;
  }
  // Dual Randomness is read one lane at a time; branch choices between trees
  // are offered in nextSuggestion rather than script-level route decisions.
  if (isDualRandomnessChapterName(entry.chapter.name)
    || isIsomerChapterName(entry.chapter.name)
    || isLoveBakeryChapterName(entry.chapter.name)) {
    return navigation.routeForEntry(entry.key);
  }
  const route = navigation.routeForEntry(entry.key);
  if (!route) {
    return undefined;
  }
  const decision = routeDecision.value;
  if (decision?.targetKey) {
    const targetRoute = navigation.routeForTransition(decision.sourceKey, decision.targetKey);
    if (targetRoute) {
      const targetStart = targetRoute.steps.findIndex((step) => (
        step.nodeKey === decision.targetKey
      ));
      // Once the chosen branch is open, keep following its route as the
      // reader advances through later parts and reconverging stories. The
      // source/target pair disambiguates a rejoin reachable from two splits.
      const onTargetRoute = targetStart >= 0
        ? targetRoute.steps.findIndex((step) => step.nodeKey === route.nodeKey)
        : -1;
      if (onTargetRoute >= targetStart) {
        return {
          ...targetRoute,
          currentStepIndex: onTargetRoute,
        };
      }
    }
  }
  if (decision && decision.sourceKey === entry.key) {
    if (decision.inlineDeadEnd) {
      const index = route.steps.findIndex((step) => step.nodeKey === route.nodeKey);
      const steps = route.steps.slice(0, index + 1);
      return {
        ...route,
        steps,
        currentStepIndex: steps.length - 1,
        deadEnd: true,
        splitNodeKey: route.nodeKey,
        splitTargetKey: undefined,
        sectionEnd: false,
        terminal: false,
        nextSectionIndex: undefined,
        nextSectionRootKey: undefined,
        nextSectionTitle: undefined,
      };
    }
    if (decision.targetKey) {
      const targetRoute = navigation.routeForTransition(decision.sourceKey, decision.targetKey);
      if (targetRoute) {
        const index = targetRoute.steps.findIndex((step) => step.nodeKey === route.nodeKey);
        return {
          ...targetRoute,
          currentStepIndex: index >= 0 ? index : targetRoute.currentStepIndex,
        };
      }
    }
  }
  return route;
});
const nextSuggestion = computed(() => {
  const current = currentEntry.value;
  const route = activeRoute.value;
  if (!current) {
    return undefined;
  }
  const detectiveNext = poincareModule.value?.nextPoincareDetectiveStage(current.key);
  if (detectiveNext) {
    return {
      key: detectiveNext.key,
      title: detectiveNext.label,
      description: 'Enter the detective stage and investigate its marked points',
      kind: 'continue' as const,
      sameChapter: true,
    };
  }
  if (isIsomerChapterName(current.chapter.name)) {
    if (isIsomerLaneEnd(current.key)) {
      const completion = isomerLaneCompletion(current.key, isStoryRead);
      if (!completion) return undefined;
      const { part, lane, nextPart } = completion;
      if (!completion.partComplete) {
        const choices = completion.unreadOtherLanes.map((other) => (
          isomerPovChoice(other, isStoryRead)
        ));
        const other = completion.unreadOtherLanes[0];
        const nextLabel = nextPart?.label ?? 'the next part';
        if (choices.length > 1) {
          return {
            key: choices[0].key,
            title: isomerSelectorLabel(part),
            description: `You finished ${lane.label}'s POV. Choose another unread POV before continuing to ${nextLabel}.`,
            kind: 'continue' as const,
            sameChapter: false,
            alternativeBranch: true,
            alternativeBranches: choices,
            alternativeLabel: 'Choose a POV',
          };
        }
        return {
          key: completion.otherUnreadKey ?? isomerHubKey(part.id),
          title: isomerSelectorLabel(part),
          description: `You finished ${lane.label}'s POV. Read ${other?.label ?? 'the other'}'s POV before continuing to ${nextLabel}.`,
          kind: 'continue' as const,
          sameChapter: false,
          actionLabel: `Read ${other?.label ?? 'the other'}'s POV`,
        };
      }
      if (!nextPart) return undefined;
      if (nextPart.lanes.length === 1) {
        const linearLane = nextPart.lanes[0];
        return {
          key: isomerFirstUnreadInLane(linearLane, isStoryRead) ?? linearLane.nodes[0],
          title: nextPart.label,
          description: `All ${part.label} POVs are read. Continue to ${nextPart.label}.`,
          kind: 'continue' as const,
          sameChapter: false,
          actionLabel: `Continue to ${nextPart.label}`,
        };
      }
      return {
        key: isomerHubKey(nextPart.id),
        title: isomerSelectorLabel(nextPart),
        description: `All ${part.label} POVs are read. Continue to ${nextPart.label}.`,
        kind: 'continue' as const,
        sameChapter: false,
        actionLabel: `Continue to ${nextPart.label}`,
      };
    }
  }
  if (isLoveBakeryChapterName(current.chapter.name)) {
    const location = loveBakeryLocation(current.key);
    if (location && location.index === location.lane.nodes.length - 1) {
      const completion = loveBakeryLaneCompletion(current.key, isStoryRead);
      if (completion && !completion.allComplete) {
        const choices = completion.unreadOtherLanes.map((other) => (
          loveBakeryPovChoice(other, isStoryRead)
        ));
        const other = completion.unreadOtherLanes[0];
        if (other) {
          if (choices.length > 1) {
            return {
              key: choices[0].key,
              title: 'White Celebration',
              description: `You finished ${completion.lane.label}'s POV. Choose another unread POV before finishing Love Bakery.`,
              kind: 'continue' as const,
              sameChapter: false,
              alternativeBranch: true,
              alternativeBranches: choices,
              alternativeLabel: 'Choose a POV',
            };
          }
          return {
            key: completion.otherUnreadKey ?? other.nodes[0],
            title: 'White Celebration',
            description: `You finished ${completion.lane.label}'s POV. Read ${other.label}'s POV before finishing Love Bakery.`,
            kind: 'continue' as const,
            sameChapter: false,
            actionLabel: `Read ${other.label}'s POV`,
          };
        }
      }
    }
  }
  if (isDualRandomnessChapterName(current.chapter.name)
    && isDualRandomnessLaneEnd(current.key)) {
    const completion = dualRandomnessLaneCompletion(current.key, isStoryRead);
    if (!completion) return undefined;
    const { part, lane } = completion;
    if (part.id === dualRandomnessEndingPart().id) {
      if (!completion.partComplete) {
        const choices = completion.unreadOtherLanes.map((other) => (
          dualRandomnessPovChoice(other, isStoryRead)
        ));
        const other = completion.unreadOtherLanes[0];
        if (choices.length > 1) {
          return {
            key: choices[0].key,
            title: part.label,
            description: `You finished ${lane.label}'s ending POV. Choose another unread ending POV before watching the credits.`,
            kind: 'continue' as const,
            sameChapter: false,
            alternativeBranch: true,
            alternativeBranches: choices,
            alternativeLabel: 'Choose a POV',
          };
        }
        return {
          key: completion.otherUnreadKey ?? dualRandomnessHubKey(part.id),
          title: part.label,
          description: `You finished ${lane.label}'s ending POV. Read ${other?.label ?? 'the other'}'s ending POV before watching the credits.`,
          kind: 'continue' as const,
          sameChapter: false,
          actionLabel: `Read ${other?.label ?? 'the other'}'s POV`,
        };
      }
      if (!completion.isBridgeLane) {
        return {
          key: dualRandomnessCreditsKey(),
          title: 'Credits',
          description: 'Both ending POVs are read. Watch the credits.',
          kind: 'continue' as const,
          sameChapter: false,
          actionLabel: 'Watch credits',
        };
      }
      const postCredits = navigation.getEntry(DUAL_RANDOMNESS_POSTCREDITS_KEY);
      if (postCredits && !isStoryRead(postCredits.key)) {
        return {
          key: postCredits.key,
          title: storyNodeTitle(postCredits.chapter.name, postCredits.story),
          description: 'Continue to the post-credits scene.',
          kind: 'continue' as const,
          sameChapter: true,
          actionLabel: 'Continue to Post-credits',
        };
      }
      return undefined;
    }
    if (!completion.partComplete) {
      const choices = completion.unreadOtherLanes.map((other) => (
        dualRandomnessPovChoice(other, isStoryRead)
      ));
      const other = completion.unreadOtherLanes[0];
      const nextPartLabel = completion.nextPart?.label ?? 'the next Part';
      if (choices.length > 1) {
        return {
          key: choices[0].key,
          title: part.label,
          description: `You finished ${lane.label}'s POV. Choose another unread POV before continuing to ${nextPartLabel}.`,
          kind: 'continue' as const,
          sameChapter: false,
          alternativeBranch: true,
          alternativeBranches: choices,
          alternativeLabel: 'Choose a POV',
        };
      }
      return {
        key: completion.otherUnreadKey ?? dualRandomnessHubKey(part.id),
        title: part.label,
        description: `You finished ${lane.label}'s POV. Read ${other?.label ?? 'the other'}'s POV before continuing to ${nextPartLabel}.`,
        kind: 'continue' as const,
        sameChapter: false,
        actionLabel: `Read ${other?.label ?? 'the other'}'s POV`,
      };
    }
    const { nextPart } = completion;
    if (!nextPart) return undefined;
    if (nextPart.lanes.length === 1) {
      const linearLane = nextPart.lanes[0];
      return {
        key: dualRandomnessFirstUnreadInLane(linearLane, isStoryRead) ?? linearLane.nodes[0],
        title: nextPart.label,
        description: `Both POVs are read. Continue to ${nextPart.label}.`,
        kind: 'continue' as const,
        sameChapter: false,
        actionLabel: `Continue to ${nextPart.label}`,
      };
    }
    return {
      key: dualRandomnessHubKey(nextPart.id),
      title: nextPart.label,
      description: `Both POVs are read. Continue to ${nextPart.label}.`,
      kind: 'continue' as const,
      sameChapter: false,
      actionLabel: `Continue to ${nextPart.label}`,
    };
  }
  const decision = route && routeDecision.value?.sourceKey === current.key
    ? routeDecision.value
    : undefined;
  if (decision) {
    if (decision.inlineDeadEnd) {
      return undefined;
    }
    if (decision.targetKey) {
      const target = navigation.getEntry(decision.targetKey);
      if (target) {
        return {
          key: target.key,
          title: formatSectionLabel(target.key),
          description: 'Branch you chose',
          kind: 'continue' as const,
          sameChapter: true,
          resolvedBranch: true,
        };
      }
    }
  }
  const parts = navigation.storyPartEntries(current.key);
  const partIndex = parts.findIndex((part) => part.key === current.key);
  if (partIndex >= 0 && partIndex < parts.length - 1) {
    const nextPart = parts[partIndex + 1];
    return {
      key: nextPart.key,
      title: formatSectionLabel(nextPart.key),
      description: 'Next part of this section',
      kind: 'continue' as const,
      sameChapter: true,
    };
  }
  if (!route) {
    return undefined;
  }
  // Before entering a node where branches converge, finish every unread
  // alternate branch that feeds that convergence. The jump target is the
  // topmost unread node on the map, so branches are read in visual order.
  const graph = navigation.branchGraphForChapter(current.chapter);
  const currentNodeKey = route.steps[route.currentStepIndex]?.nodeKey;
  if (graph && currentNodeKey) {
    const isNodeRead = (nodeKey: string) => (
      (graph.parts.get(nodeKey) ?? []).every((part) => isStoryRead(part.key))
    );
    const unreadMerge = graph.convergingUnreadBranches(currentNodeKey, isNodeRead);
    if (unreadMerge) {
      const alternatives = unreadMerge.branches.flatMap((branch) => {
        const branchParts = graph.parts.get(branch.targetKey) ?? [];
        const targetPart = branchParts.find((part) => !isStoryRead(part.key)) ?? branchParts[0];
        const namedPov = current.chapter.name === LONGITUDINAL_STRAIN_CHAPTER
          && branch.label !== undefined
          && !branch.label.startsWith('Branch ');
        return targetPart ? [{
          key: targetPart.key,
          title: namedPov
            ? `Read ${branch.label}'s POV`
            : formatSectionLabel(targetPart.key),
          label: namedPov ? undefined : branch.label ?? 'Unread branch',
        }] : [];
      });
      if (alternatives.length > 0) {
        return {
          key: alternatives[0].key,
          title: alternatives[0].title,
          description: alternatives.length > 1
            ? 'Choose another unread branch to read before continuing.'
            : 'You finished this branch. Read the remaining unread branch before continuing.',
          kind: 'continue' as const,
          sameChapter: true,
          alternativeBranch: true,
          alternativeBranches: alternatives,
        };
      }
    }
  }
  const choices = navigation.branchChoicesFor(current.key);
  if (choices && choices.options.length > 1) {
    // At a real branch the reader picks a branch (or the script choice does).
    return undefined;
  }
  const nextStep = route.steps[route.currentStepIndex + 1];
  if (nextStep) {
    const nextEntry = navigation.getEntry(nextStep.partKeys[0]);
    if (nextEntry) {
      return {
        key: nextEntry.key,
        title: formatSectionLabel(nextEntry.key),
        description: 'Continue along this storyline',
        kind: 'continue' as const,
        sameChapter: true,
      };
    }
  }
  return undefined;
});
const currentReadingIndex = computed(() => {
  const current = currentEntry.value;
  if (!current) {
    return -1;
  }
  const reading = navigation.readingEntryForChapter(current.chapter);
  return reading ? navigation.readingOrder.indexOf(reading) : -1;
});
/** Reached the terminal of a complete storyline lane, even if optional modes remain unread. */
const atStorylineEnd = computed(() => {
  const route = activeRoute.value;
  return !!route?.sectionEnd && route.terminal
    && route.currentStepIndex === route.steps.length - 1;
});
/** True only at the final part of the chapter's last storyline section. */
const atEventEnd = computed(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return false;
  }
  if (isDualRandomnessChapterName(entry.chapter.name)) {
    if (entry.key === DUAL_RANDOMNESS_POSTCREDITS_KEY) {
      return chapterComplete.value;
    }
    const location = dualRandomnessLocation(entry.key);
    const lastPart = dualRandomnessEndingPart();
    const lastLane = lastPart.lanes[lastPart.lanes.length - 1];
    return chapterComplete.value
      && location !== undefined
      && lastLane !== undefined
      && location.part.id === lastPart.id
      && location.lane.id === lastLane.id
      && location.index === lastLane.nodes.length - 1;
  }
  if (isIsomerChapterName(entry.chapter.name)) {
    return chapterComplete.value && entry.key === ISOMER_EPILOGUE_KEY;
  }
  if (isLoveBakeryChapterName(entry.chapter.name)) {
    return chapterComplete.value && entry.key === LOVE_BAKERY_PERSICA_KEY;
  }
  const route = activeRoute.value;
  if (route) {
    const lastStep = route.steps[route.steps.length - 1];
    const lastKey = lastStep?.partKeys[lastStep.partKeys.length - 1];
    return route.sectionEnd && route.terminal
      && route.sectionIndex === route.sectionCount - 1
      && route.currentStepIndex === route.steps.length - 1
      && entry.key === lastKey;
  }
  const flow = navigation.flowOrderForChapter(entry.chapter);
  return flow.length > 0 && flow[flow.length - 1].key === entry.key;
});
const nextChapterSuggestion = computed(() => {
  if (!chapterComplete.value && !atStorylineEnd.value) {
    return undefined;
  }
  const current = currentEntry.value;
  if (current && (isDualRandomnessChapterName(current.chapter.name)
    || isIsomerChapterName(current.chapter.name)
    || isLoveBakeryChapterName(current.chapter.name)) && !atEventEnd.value) {
    return undefined;
  }
  const index = currentReadingIndex.value;
  if (index < 0) {
    return undefined;
  }
  // Skip night stages: the main continuation is the next numbered chapter.
  let result: { key: string; title: string; description: string; kind: 'chapter'; sameChapter: boolean } | undefined;
  for (let i = index + 1; i < navigation.readingOrder.length && result === undefined; i += 1) {
    const next = navigation.readingOrder[i];
    if (!readingEntryIsOptional(next)) {
      const key = readingEntryStartKey(next);
      result = key ? {
        key,
        title: eventMediaByKey(key)?.title ?? formatReadingLabel(next),
        description: isStoryRead(key) ? 'Already read - open to reread' : 'Next in reading order',
        kind: 'chapter' as const,
        sameChapter: false,
      } : undefined;
    }
  }
  return result;
});

/** Optional side chapter right after the current one (night stages etc.). */
const nightStageSuggestion = computed(() => {
  if (!chapterComplete.value && !atStorylineEnd.value) {
    return undefined;
  }
  const currentEntryNow = currentEntry.value;
  if (currentEntryNow && (isDualRandomnessChapterName(currentEntryNow.chapter.name)
    || isIsomerChapterName(currentEntryNow.chapter.name)
    || isLoveBakeryChapterName(currentEntryNow.chapter.name))
    && !atEventEnd.value) {
    return undefined;
  }
  const index = currentReadingIndex.value;
  const nextInReading = index >= 0 ? navigation.readingOrder[index + 1] : undefined;
  if (nextInReading && readingEntryIsOptional(nextInReading) && !nextInReading.bonus) {
    const key = readingEntryStartKey(nextInReading);
    if (!key) {
      return undefined;
    }
    const isNight = readingEntryIsNightStage(nextInReading);
    const isAudioFiles = readingEntryIsAudioFiles(nextInReading);
    let description = 'Optional side story - can be skipped';
    if (isNight) {
      description = 'Optional night stage - can be skipped';
    } else if (isAudioFiles) {
      description = 'Optional audio files - can be skipped';
    }
    return {
      key,
      title: eventMediaByKey(key)?.title ?? formatReadingLabel(nextInReading),
      description,
      kind: 'chapter' as const,
      sameChapter: false,
      nightStage: isNight,
      audioFiles: isAudioFiles,
    };
  }
  const current = currentEntry.value;
  if (!current || /night stage$/i.test(current.chapter.name)) {
    return undefined;
  }
  const number = /^EP\.\s*(\d+(?:\.\d+)?)\s/i.exec(current.chapter.name)?.[1];
  if (!number) {
    return undefined;
  }
  const nightChapter = (navigation.chapters.main ?? []).find((chapter) => (
    chapter.name === `EP. ${number} Night Stage`
  ));
  if (!nightChapter) {
    return undefined;
  }
  // Curated night chapters are offered only through their reading-order
  // position (mandatory Night 4 or the optional/bonus entries). The fallback
  // below is just for unlisted night chapters still in the library.
  if (navigation.readingEntryForChapter(nightChapter)) {
    return undefined;
  }
  const first = navigation.flowOrderForChapter(nightChapter)[0]
    ?? navigation.entriesForChapter(nightChapter)[0];
  if (!first) {
    return undefined;
  }
  const nightKicker = chapterCardKicker(nightChapter, 'main');
  const nightName = chapterCardTitle(nightChapter, 'main');
  const nightTitle = `${nightKicker} · ${nightName}`;
  return {
    key: first.key,
    title: eventMediaByKey(first.key)?.title ?? nightTitle,
    description: 'Optional night stage - can be skipped',
    kind: 'chapter' as const,
    sameChapter: false,
    nightStage: true,
  };
});
const nextUnreadSuggestion = computed(() => {
  if (!chapterComplete.value) {
    return undefined;
  }
  const current = currentEntry.value;
  if (current && (isDualRandomnessChapterName(current.chapter.name)
    || isIsomerChapterName(current.chapter.name)
    || isLoveBakeryChapterName(current.chapter.name)) && !atEventEnd.value) {
    return undefined;
  }
  const index = currentReadingIndex.value;
  if (index < 0) {
    return undefined;
  }
  for (let i = index + 1; i < navigation.readingOrder.length; i += 1) {
    const entry = navigation.readingOrder[i];
    // Night stages are optional side content - never offered as "next unread".
    if (!readingEntryIsOptional(entry)) {
      const unread = entry.keys.find((key) => !isStoryRead(key));
      if (unread) {
        const key = readingEntryStartKey(entry) ?? unread;
        return {
          key,
          title: eventMediaByKey(key)?.title ?? formatReadingLabel(entry),
          description: 'Next unread chapter in reading order',
          kind: 'chapter' as const,
          sameChapter: false,
        };
      }
    }
  }
  return undefined;
});
const canOpenMap = computed(() => !!currentEntry.value
  && (navigation.canOpenStorylineConnections(currentEntry.value.chapter)
    || Boolean(poincareModule.value?.hasPoincareGameplayMap(currentEntry.value.chapter.name))));
const branchChoices = computed(() => {
  const current = currentEntry.value;
  if (!current || inlineDeadEnd.value) {
    return [];
  }
  const parts = navigation.storyPartEntries(current.key);
  if (parts[parts.length - 1]?.key !== current.key) {
    return [];
  }
  const decision = routeDecision.value;
  if (decision && decision.sourceKey === current.key && decision.targetKey) {
    return [];
  }
  const choices = navigation.branchChoicesFor(current.key);
  if (!choices || choices.options.length < 2) {
    return [];
  }
  const isLoveHub = isLoveBakeryChapterName(current.chapter.name)
    && current.key === LOVE_BAKERY_WHITE_CELEBRATION_KEY;
  const loveLanes = isLoveHub ? loveBakerySelectorLanes(isStoryRead) : [];
  const branchOptions = [...choices.options];
  if (isLoveHub && loveLanes.some((lane) => lane.secret)) {
    branchOptions.push({
      key: LOVE_BAKERY_PERSICA_KEY,
      label: 'Persica',
      length: 1,
      title: 'Persica',
      deadEnd: false,
      reconverges: false,
      canonical: false,
    });
  }
  const options = branchOptions.map((option) => {
    const isomerPovLane = isIsomerChapterName(current.chapter.name)
      && current.key === ISOMER_PROLOGUE_KEY
      ? ISOMER_PARTS[0].lanes.find((lane) => lane.nodes[0] === option.key)
      : undefined;
    const lovePovLane = isLoveHub
      ? loveLanes.find((lane) => lane.nodes[0] === option.key)
      : undefined;
    let povChoice: { key: string; title: string } | undefined;
    if (lovePovLane) {
      povChoice = loveBakeryPovChoice(lovePovLane, isStoryRead);
    } else if (isomerPovLane) {
      povChoice = isomerPovChoice(isomerPovLane, isStoryRead);
    }
    const targetKey = povChoice?.key ?? option.key;
    const unread = navigation.storyPartEntries(targetKey)
      .some((part) => !isStoryRead(part.key));
    const namedPov = (current.chapter.name === LONGITUDINAL_STRAIN_CHAPTER
      || isIsomerChapterName(current.chapter.name)
      || isLoveBakeryChapterName(current.chapter.name))
      && !option.label.startsWith('Branch ');
    return {
      key: targetKey,
      title: namedPov
        ? (povChoice?.title ?? `Read ${option.label}'s POV`)
        : formatSectionLabel(option.key, false),
      description: namedPov ? undefined : option.label,
      accent: 'branch' as 'primary' | 'branch',
      unread,
      length: option.length,
      canonical: option.canonical,
      deadEnd: option.deadEnd,
    };
  });
  // Named POV splits keep the stage selector's top-to-bottom lane order even
  // when some lanes are already read. Generic branches still put unread and
  // dead-end choices first.
  const namedPovSplit = isLoveHub
    || isIsomerChapterName(current.chapter.name)
    || current.chapter.name === LONGITUDINAL_STRAIN_CHAPTER;
  const orderedOptions = namedPovSplit ? options : prioritizeBranchOptions(options);
  const primaryIndex = orderedOptions.some((option) => option.unread)
    ? orderedOptions.findIndex((option) => option.unread)
    : orderedOptions.findIndex((option) => option.canonical);
  if (primaryIndex >= 0) {
    orderedOptions[primaryIndex].accent = 'primary';
  }
  return orderedOptions.map(({
    unread, length, canonical, deadEnd, ...choice
  }) => choice);
});
const backToChoice = computed(() => {
  const route = activeRoute.value;
  if (!route?.deadEnd || !route.splitNodeKey) {
    return undefined;
  }
  return {
    key: route.splitNodeKey,
    title: formatSectionLabel(route.splitNodeKey, false),
    description: 'Return to the split point and pick a different branch.',
  };
});
const nextStoryline = computed(() => {
  const route = activeRoute.value;
  if (!route?.sectionEnd || !route.terminal
    || route.currentStepIndex !== route.steps.length - 1
    || !route.nextSectionRootKey) {
    return undefined;
  }
  return {
    key: route.nextSectionRootKey,
    title: formatSectionLabel(route.nextSectionRootKey, false),
    description: 'Swap to the next storyline in this chapter.',
  };
});

async function handleNavigate(key: string) {
  const detectiveMission = await parsePoincareKey(key);
  if (detectiveMission) {
    openGameplayMap(detectiveMission);
    return;
  }
  const hubPart = parseDualRandomnessHubKey(key);
  if (hubPart) {
    openDualPartMenu(hubPart.id);
    return;
  }
  const isomerHubPart = parseIsomerHubKey(key);
  if (isomerHubPart) {
    openIsomerPartMenu(isomerHubPart.id);
    return;
  }
  if (parseCreditsTimelineKey(key)) {
    playCreditsFromStageMap(key);
    return;
  }
  const current = currentEntry.value;
  const targetEntry = navigation.getEntry(navigation.storyStartKey(key));
  const targetMedia = eventMediaByKey(key);
  const targetChapterName = targetMedia
    ? targetMedia.chapter
    : targetEntry?.chapter.name;
  const targetChapter = targetChapterName
    ? navigation.chapterOrder.find((chapter) => chapter.name === targetChapterName)
    : undefined;
  let preserveProgress = false;
  if (pendingPopupChapterResume) {
    if (pendingPopupChapterResume.chapter === targetChapterName) {
      preserveProgress = pendingPopupChapterResume.resume;
      if (!targetMedia) {
        pendingPopupChapterResume = undefined;
      }
    } else {
      pendingPopupChapterResume = undefined;
    }
  }
  let popupTargets: { unread?: string; next?: string } | undefined;
  if (currentMedia.value) {
    popupTargets = mediaEndMenuContext.value ? {
      unread: mediaEndMenuContext.value.nextUnreadChapter?.key,
      next: mediaEndMenuContext.value.nextChapter?.key,
    } : undefined;
  } else {
    popupTargets = {
      unread: nextUnreadSuggestion.value?.key,
      next: nextChapterSuggestion.value?.key,
    };
  }
  if (popupTargets && (key === popupTargets.unread || key === popupTargets.next)) {
    // End-card chapter buttons: resume only when the unread chapter is not the
    // immediate next chapter; otherwise start at line 0 and drop saved cursors.
    preserveProgress = chapterPopupResumeAllowed(popupTargets.unread, popupTargets.next);
    if (!preserveProgress) {
      pendingPopupChapterResume = undefined;
      const reading = targetChapter
        ? navigation.readingEntryForChapter(targetChapter)
        : undefined;
      const keys = new Set<string>();
      reading?.keys.forEach((entryKey) => keys.add(entryKey));
      if (targetChapter) {
        navigation.flowOrderForChapter(targetChapter)
          .forEach((entry) => keys.add(entry.key));
      }
      if (!targetMedia) {
        keys.add(key);
        const startKey = navigation.storyStartKey(key);
        if (startKey) keys.add(startKey);
      }
      keys.forEach((entryKey) => clearSavedPosition(entryKey));
    } else if (targetMedia && targetChapterName) {
      pendingPopupChapterResume = { chapter: targetChapterName, resume: true };
    } else {
      pendingPopupChapterResume = undefined;
    }
  }
  let preservesRoute = false;
  if (current && targetEntry && current.chapter === targetEntry.chapter) {
    const route = activeRoute.value;
    if (route) {
      const target = route.steps.findIndex(
        (step) => step.nodeKey === targetEntry.key || step.partKeys.includes(key),
      );
      preservesRoute = target >= 0;
    }
  }
  // Route decisions resolve to a branch target; keep that context while the
  // reader advances along the chosen route. Explicit menu/home navigation
  // calls openStory without this flag and starts a fresh context.
  if (targetMedia?.kind === 'song') {
    if (currentEntry.value) {
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      mediaEndMenuContext.value = captureChapterEndMenu();
    }
  } else {
    mediaEndMenuContext.value = undefined;
  }
  mediaAutoContinue.value = true;
  openStory(key, preservesRoute, preserveProgress);
}
const endTitleOverride = computed(() => {
  if (branchChoices.value.length > 0) {
    return 'Branch point';
  }
  const current = currentEntry.value;
  if (current && isDualRandomnessChapterName(current.chapter.name)) {
    const completion = dualRandomnessLaneCompletion(current.key, isStoryRead);
    if (completion) {
      if (completion.part.id === dualRandomnessEndingPart().id) {
        return completion.partComplete
          ? 'Ending complete'
          : `${completion.lane.label} ending POV complete`;
      }
      return completion.partComplete
        ? `${completion.part.label} complete`
        : `${completion.lane.label} POV complete`;
    }
  }
  if (current && isIsomerChapterName(current.chapter.name)) {
    const completion = isomerLaneCompletion(current.key, isStoryRead);
    if (completion) {
      return completion.partComplete
        ? `${completion.part.label} complete`
        : `${completion.lane.label} POV complete`;
    }
  }
  if (current && isLoveBakeryChapterName(current.chapter.name)) {
    const completion = loveBakeryLaneCompletion(current.key, isStoryRead);
    if (completion) {
      return completion.allComplete
        ? 'Love Bakery complete'
        : `${completion.lane.label} POV complete`;
    }
  }
  if (nextSuggestion.value?.alternativeBranch) {
    return 'More branches to read';
  }
  const route = activeRoute.value;
  if (!route) {
    return undefined;
  }
  if (route.deadEnd) {
    return 'Branch complete';
  }
  if (route.sectionEnd) {
    return 'Storyline complete';
  }
  return undefined;
});
const storyTitle = computed(() => currentEntry.value?.title ?? value.value);

const isFinalPart = computed(() => {
  // Pre-GFL2 bonus content lives after the sequel notice; the main story's
  // final chapter still closes with the "story continues in GFL2" prompt.
  const mainEntries = navigation.readingOrder.filter(
    (entry) => entry.saga !== READING_ORDER_BONUS_SAGA,
  );
  const last = mainEntries[mainEntries.length - 1];
  return last !== undefined && value.value !== ''
    && last.keys[last.keys.length - 1] === value.value;
});

/** Event ED / ending links offered once the event's story is finished. */
const chapterEndMedia = computed<EventMediaLink[]>(() => {
  const entry = currentEntry.value;
  if (!entry || !atEventEnd.value) {
    return [];
  }
  const relocatedEd = relocatedEventEdForChapter(entry.chapter.name);
  if (relocatedEd) {
    if (relocatedEd.endOffer === 'finale') {
      // Quantum Fluctuation's Event ED was already offered inside Perfect
      // World. Finishing Re; instead offers the bonus finale in this slot.
      return finaleMediaLinks().map((link) => ({
        ...link,
        title: `Bonus: ${link.title}`,
      }));
    }
    return [];
  }
  return eventMediaForChapter(entry.chapter.name).end;
});

/**
 * Snapshot the chapter-end card currently shown by the reader so an ED
 * opened from it returns to the exact same next-chapter choices afterwards.
 */
function captureChapterEndMenu(): ChapterEndCardProps | undefined {
  const entry = currentEntry.value;
  if (!entry || (!chapterComplete.value && !atStorylineEnd.value)) {
    return undefined;
  }
  return {
    title: endTitleOverride.value
      ?? (chapterComplete.value ? 'Chapter complete' : 'End of story'),
    chapterLabel: currentChapterLabel.value,
    subtitle: currentSectionLabel.value || storyTitle.value,
    nextUnreadChapter: nextUnreadSuggestion.value,
    nextChapter: nextChapterSuggestion.value,
    nextNightStage: nightStageSuggestion.value,
    eventEndMedia: [...chapterEndMedia.value],
    showNextGame: isFinalPart.value,
    navigationEnabled: true,
    canOpenMap: canOpenMap.value,
    mapFocusKey: entry.key,
  };
}

/** Open an event PV/ED from a chapter surface (timeline or stage selection). */
function openMediaFromChapter(key: string) {
  const media = eventMediaByKey(key);
  if (media?.kind === 'song') {
    if (currentEntry.value) {
      mediaEndMenuContext.value = captureChapterEndMenu();
    } else if (!currentMedia.value) {
      mediaEndMenuContext.value = undefined;
    }
  } else {
    mediaEndMenuContext.value = undefined;
  }
  mediaAutoContinue.value = media?.kind !== 'pv';
  autoResumeNext.value = false;
  openStory(key, false, false);
  resumePromptAllowed.value = false;
}

function openMediaMap() {
  const media = currentMedia.value;
  const chapter = currentMediaChapter.value;
  if (!media || !chapter) {
    return;
  }
  const ep = navigation.epForChapter(chapter) ?? '';
  const keys = navigation.chapterKeys(chapter);
  const focusKey = mediaEndMenuContext.value?.mapFocusKey ?? keys[keys.length - 1] ?? '';
  openMapForEp(ep, focusKey);
}

/**
 * Jumping ahead on a chapter timeline counts the nodes/parts before the
 * chosen target as read. Otherwise the completion logic sees them as missed
 * work, sends the reader back to the earliest one, and can cycle there.
 */
function markEarlierTimelineRead(targetKey: string) {
  const current = currentEntry.value;
  const target = navigation.getEntry(targetKey);
  if (!current || !target || current.chapter !== target.chapter
    || isIndependentCollectionChapter(current.chapter)) {
    return;
  }
  const route = activeRoute.value;
  const earlier: string[] = [];
  if (route && route.steps.length > 0) {
    const targetIndex = route.steps.findIndex((step) => step.partKeys.includes(targetKey));
    if (targetIndex < 0 || targetIndex < route.currentStepIndex) {
      return;
    }
    for (let i = 0; i < targetIndex; i += 1) {
      earlier.push(...(route.steps[i]?.partKeys ?? []));
    }
    const targetParts = route.steps[targetIndex].partKeys;
    earlier.push(...targetParts.slice(0, targetParts.indexOf(targetKey)));
  } else {
    const flow = navigation.flowOrderForChapter(current.chapter);
    const currentIndex = flow.findIndex((part) => part.key === current.key);
    const targetIndex = flow.findIndex((part) => part.key === targetKey);
    if (currentIndex < 0 || targetIndex <= currentIndex) {
      return;
    }
    earlier.push(...flow.slice(0, targetIndex).map((part) => part.key));
  }
  const unread = earlier.filter((partKey) => !isStoryRead(partKey));
  if (unread.length > 0) {
    setStoriesRead(unread, true);
  }
}

async function timelineSelect(key: string) {
  const gameplayMissionId = await parsePoincareKey(key);
  if (gameplayMissionId) {
    openGameplayMap(gameplayMissionId);
    return;
  }
  const hubPart = parseDualRandomnessHubKey(key);
  if (hubPart) {
    openDualPartMenu(hubPart.id);
    return;
  }
  const isomerHubPart = parseIsomerHubKey(key);
  if (isomerHubPart) {
    openIsomerPartMenu(isomerHubPart.id);
    return;
  }
  const creditsTarget = parseCreditsTimelineKey(key);
  if (creditsTarget) {
    // Like an ED node: play the roll from the timeline and, when it ends or
    // is skipped, continue to the next story node in this chapter timeline.
    // timelineSelect only runs after setup has initialised chapterTimeline.
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    const items = chapterTimeline.value;
    const index = items.findIndex((item) => item.key === key);
    let nextKey: string | undefined;
    if (index >= 0) {
      for (let i = index + 1; i < items.length; i += 1) {
        const item = items[i];
        if (item.status !== 'media' && navigation.getEntry(item.key)) {
          nextKey = item.key;
          break;
        }
      }
    }
    if (creditsTarget.cue.nativeEndingId === '2023spring') {
      teller.value?.playSlowShockCredits(nextKey);
    } else if (creditsTarget.cue.nativeEndingId) {
      teller.value?.playNativeOldEd(
        creditsTarget.cue.nativeEndingId,
        nativeCreditsNextKey(creditsTarget.cue, nextKey),
      );
    } else {
      teller.value?.playCredits(creditsTarget.cue.missionId, nextKey);
    }
    return;
  }
  const current = value.value;
  const entry = navigation.getEntry(current);
  // Timeline entries are already exact part keys (including each individual
  // file of a multi-file story such as Battle Voice Extras).
  const targetKey = navigation.getEntry(key)?.key ?? key;
  // Re-selecting the active timeline entry restarts that bit from line one.
  if (targetKey === current && entry) {
    teller.value?.restartStory();
    return;
  }
  const targetEntry = navigation.getEntry(targetKey);
  const sharedDualTail = targetEntry !== undefined
    && isDualRandomnessChapterName(targetEntry.chapter.name)
    && targetKey === DUAL_RANDOMNESS_POSTCREDITS_KEY;
  if (!sharedDualTail) {
    markEarlierTimelineRead(targetKey);
  }
  const targetMedia = eventMediaByKey(targetKey);
  if (targetMedia) {
    // Timeline PV/ED buttons are replays, not a chapter-start handoff.
    mediaAutoContinue.value = eventMediaByKey(targetKey)?.kind !== 'pv';
    if (targetMedia.kind === 'song') {
      mediaEndMenuContext.value = captureChapterEndMenu();
    } else {
      mediaEndMenuContext.value = undefined;
    }
  } else {
    mediaEndMenuContext.value = undefined;
  }
  openStory(targetKey);
}

const chapterTimeline = computed(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return [];
  }
  const route = activeRoute.value;
  const dual = isDualRandomnessChapterName(entry.chapter.name);
  const creditsParts = (partKeys: readonly string[]) => partKeys.flatMap((storyKey) => (
    getStoryCreditsCues(storyKey).map((cue, index) => ({
      key: creditsTimelineKey(storyKey, index),
      title: 'Credits',
      status: 'media' as const,
      kind: 'credits' as const,
    }))
  ));
  let items: {
    key: string;
    title: string;
    status: 'unread' | 'reading' | 'read' | 'media';
    current?: boolean;
    kind?: 'pv' | 'song' | 'credits' | 'hub' | 'gameplay';
  }[];
  if (route && route.steps.length > 0) {
    items = route.steps.flatMap((step, index) => {
      const records = step.partKeys.map((key) => progress.stories[key]);
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (step.partKeys.length > 0
        && records.every((record) => record?.status === 'read')) {
        status = 'read';
      } else if (records.some(Boolean)) {
        status = 'reading';
      }
      const item = {
        key: step.partKeys[0],
        title: step.title,
        status,
        current: index === route.currentStepIndex,
      };
      // Dual Randomness keeps its shared credits out of individual POV lanes.
      return dual ? [item] : [item, ...creditsParts(step.partKeys)];
    });
  } else {
    items = navigation.flowOrderForChapter(entry.chapter).flatMap((part) => {
      const record = progress.stories[part.key];
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (record?.status === 'read') {
        status = 'read';
      } else if (record) {
        status = 'reading';
      }
      return [
        {
          key: part.key,
          title: part.title,
          status,
          current: part.key === entry.key,
        },
        ...creditsParts([part.key]),
      ];
    });
  }
  const media = eventMediaForChapter(entry.chapter.name);
  const mediaPart = (link: EventMediaLink) => ({
    key: link.key,
    title: link.label,
    status: 'media' as const,
    kind: link.kind,
  });
  if (dual) {
    const location = dualRandomnessLocation(entry.key);
    if (!location && entry.key !== DUAL_RANDOMNESS_POSTCREDITS_KEY) return [];
    // The timeline follows the POV the reader is currently in: Part selector
    // nodes plus that POV's lane stories, in the same order as the stage map.
    const currentPov = location?.lane.id ?? 'angelia';
    const otherLaneStarted = location?.part.lanes.some((lane) => (
      lane.id !== location.lane.id
      && lane.nodes.some((key) => progress.stories[key] !== undefined)
    )) ?? false;
    // PV connects only into Part I's selector; hide it once the first branch
    // has been chosen and another POV is being read, or after Part I.
    const includePv = location?.part.index === 0 && !otherLaneStarted;
    const timelineItems: {
      key: string;
      title: string;
      status: 'unread' | 'reading' | 'read' | 'media';
      current?: boolean;
      kind?: 'pv' | 'song' | 'credits' | 'hub' | 'gameplay';
    }[] = [];
    DUAL_RANDOMNESS_PARTS.forEach((part) => {
      const hasSelector = part.lanes.length > 1 || part.id === dualRandomnessEndingPart().id;
      if (hasSelector) {
        timelineItems.push({
          key: dualRandomnessHubKey(part.id),
          title: dualRandomnessSelectorLabel(part),
          status: 'media',
          kind: 'hub',
        });
      }
      const lane = part.lanes.find((item) => item.id === currentPov) ?? part.lanes[0];
      if (!lane) return;
      lane.nodes.forEach((nodeKey) => {
        const story = navigation.getEntry(nodeKey);
        const record = progress.stories[nodeKey];
        let status: 'unread' | 'reading' | 'read' = 'unread';
        if (record?.status === 'read') status = 'read';
        else if (record) status = 'reading';
        timelineItems.push({
          key: nodeKey,
          title: story ? storyNodeTitle(story.chapter.name, story.story) : nodeKey,
          status,
          current: nodeKey === entry.key,
        });
      });
    });
    // Shared credits, Post-credits and Event ED appear on both POV timelines.
    timelineItems.push({
      key: dualRandomnessCreditsKey(),
      title: 'Credits',
      status: 'media',
      kind: 'credits',
    });
    const postCredits = navigation.getEntry(DUAL_RANDOMNESS_POSTCREDITS_KEY);
    if (postCredits) {
      const record = progress.stories[postCredits.key];
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (record?.status === 'read') status = 'read';
      else if (record) status = 'reading';
      timelineItems.push({
        key: postCredits.key,
        title: storyNodeTitle(postCredits.chapter.name, postCredits.story),
        status,
        current: postCredits.key === entry.key,
      });
    }
    timelineItems.push(...media.end.map(mediaPart));
    return [
      ...(includePv ? media.start.map(mediaPart) : []),
      ...timelineItems,
    ];
  }
  if (isIsomerChapterName(entry.chapter.name)) {
    const location = isomerLocation(entry.key);
    const activePov = location?.lane.id ?? ISOMER_PARTS[0].lanes[0].id;
    const timelineItems: {
      key: string;
      title: string;
      status: 'unread' | 'reading' | 'read' | 'media';
      current?: boolean;
      kind?: 'pv' | 'song' | 'credits' | 'hub' | 'gameplay';
    }[] = [];
    const prologue = navigation.getEntry(ISOMER_PROLOGUE_KEY);
    if (prologue) {
      const record = progress.stories[prologue.key];
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (record?.status === 'read') status = 'read';
      else if (record) status = 'reading';
      timelineItems.push({
        key: prologue.key,
        title: storyNodeTitle(prologue.chapter.name, prologue.story),
        status,
        current: prologue.key === entry.key,
      });
    }
    ISOMER_PARTS.forEach((part) => {
      // Follow the POV currently being read. A route only appears in Parts
      // where that team has a POV; the single Part IV lane is the common
      // finale and stays visible for every earlier route.
      const lane = part.lanes.length === 1
        ? part.lanes[0]
        : part.lanes.find((item) => item.id === activePov);
      lane?.nodes.forEach((nodeKey) => {
        const story = navigation.getEntry(nodeKey);
        const record = progress.stories[nodeKey];
        let status: 'unread' | 'reading' | 'read' = 'unread';
        if (record?.status === 'read') status = 'read';
        else if (record) status = 'reading';
        timelineItems.push({
          key: nodeKey,
          title: story ? storyNodeTitle(story.chapter.name, story.story) : nodeKey,
          status,
          current: nodeKey === entry.key,
        });
        timelineItems.push(...creditsParts([nodeKey]));
      });
    });
    return [
      ...media.start.map(mediaPart),
      ...timelineItems,
    ];
  }
  if (isLoveBakeryChapterName(entry.chapter.name)) {
    const timelineItems: {
      key: string;
      title: string;
      status: 'unread' | 'reading' | 'read';
      current?: boolean;
    }[] = [];
    const pushNode = (nodeKey: string) => {
      const story = navigation.getEntry(nodeKey);
      const record = progress.stories[nodeKey];
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (record?.status === 'read') status = 'read';
      else if (record) status = 'reading';
      timelineItems.push({
        key: nodeKey,
        title: story ? storyNodeTitle(story.chapter.name, story.story) : nodeKey,
        status,
        current: nodeKey === entry.key,
      });
    };
    LOVE_BAKERY_LEAD_INS.forEach((item) => pushNode(item.key));
    const activeLane = loveBakeryLocation(entry.key)?.lane;
    activeLane?.nodes.forEach(pushNode);
    return [
      ...media.start.map(mediaPart),
      ...timelineItems,
      ...media.end.map(mediaPart),
    ];
  }
  const relocatedEd = relocatedEventEdForChapter(entry.chapter.name);
  if (relocatedEd) {
    // The hosted Event ED plays at its configured in-chapter position.
    const itemsWithEd = [...items];
    const before = itemsWithEd.findIndex((item) => item.key === relocatedEd.beforeKey);
    if (before >= 0) {
      itemsWithEd.splice(before + 1, 0, ...media.end.map(mediaPart));
    }
    return [
      ...media.start.map(mediaPart),
      ...itemsWithEd,
    ];
  }
  if (poincareModule.value?.hasPoincareGameplayMap(entry.chapter.name)) {
    // Gameplay maps are first-class timeline nodes, placed after the native
    // narrative part they follow. Selecting one opens its detective map.
    const grouped = new Map<string, typeof items>();
    poincareModule.value.poincareGameplayStageNodes().forEach((node) => {
      const group = grouped.get(node.afterStoryKey) ?? [];
      group.push({
        key: node.key,
        title: node.label,
        status: 'media',
        kind: 'gameplay',
      });
      grouped.set(node.afterStoryKey, group);
    });
    const withGameplay = [...items];
    const unanchored: typeof items = [];
    grouped.forEach((nodes, anchorStoryKey) => {
      // Route-based chapters (including Poincare) key steps by the catalog
      // node's first story file; file-flow chapters do as well.
      const anchorIndex = withGameplay.findIndex((item) => item.key === anchorStoryKey);
      if (anchorIndex >= 0) {
        withGameplay.splice(anchorIndex + 1, 0, ...nodes);
      } else {
        unanchored.push(...nodes);
      }
    });
    items = [...withGameplay, ...unanchored];
  }
  // Huge event chapters have hundreds of tiny parts; a compact timeline is
  // no longer usable there, so only keep their event media links.
  if (items.length > 130) {
    return [
      ...media.start.map(mediaPart),
      ...creditsParts(navigation.chapterKeys(entry.chapter)),
      ...media.end.map(mediaPart),
    ];
  }
  return [
    ...media.start.map(mediaPart),
    ...items,
    ...media.end.map(mediaPart),
  ];
});

function updateFromLocation() {
  const route = parseReaderRoute(window.location.search, window.location.hash);
  debugMode.value = route.debug;
  mediaEndMenuContext.value = undefined;
  if (route.name === 'story') {
    if (value.value === route.key && !showHome.value) {
      if (route.line !== undefined && !eventMediaByKey(route.key)) {
        teller.value?.jumpToSourceLine(route.line);
        syncUrl(route.key, true);
      }
      return;
    }
    if (route.line !== undefined && !eventMediaByKey(route.key)) {
      pendingDebugLineJump = { key: route.key, line: route.line };
    }
    resumePromptAllowed.value = true;
    autoResumeNext.value = false;
    resumeAtChoice.value = false;
    resumeAtBranchEnd.value = false;
    standaloneMedia.value = false;
    mediaAutoContinue.value = true;
    trackReadingProgress.value = true;
    showHome.value = false;
    if (value.value === route.key) {
      if (!eventMediaByKey(route.key)) {
        switchStory();
      }
    } else {
      value.value = route.key;
    }
    syncUrl(route.key, true);
  } else {
    pendingDebugLineJump = null;
    currentLineNumber.value = undefined;
    showHome.value = true;
    showMenu.value = false;
    homeTab.value = 'reading';
    clearCompiledStory();
    syncUrl(null, true);
  }
}

/** Keep the remembered landscape lock active on the homepage as well. */
function syncForcedLandscape(locked: boolean) {
  const html = document.documentElement;
  if (!locked) {
    html.classList.remove('force-landscape');
  } else if (!document.fullscreenElement) {
    html.classList.add('force-landscape');
  }
}
watch(() => settings.landscapeLock, syncForcedLandscape);

function handleReaderEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) {
    return;
  }
  if (showStageMap.value) {
    showStageMap.value = false;
    event.preventDefault();
    return;
  }
  if (showMenu.value) {
    // Full-text search has its own Escape close while nested in the drawer.
    if (document.querySelector('.story-search-overlay')) {
      return;
    }
    showMenu.value = false;
    event.preventDefault();
  }
}

// StorySimulator should never get unmounted, so not registering unmount hooks to remove listeners.
onMounted(() => {
  loadProgress();
  loadSettings().then(() => syncForcedLandscape(settings.landscapeLock));
  syncForcedLandscape(settings.landscapeLock);
  detectCommonFonts();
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
  document.addEventListener('keydown', handleReaderEscape);
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleReaderEscape);
});

let preserveProgressOnHome = false;

function goHome() {
  pendingPopupChapterResume = undefined;
  const homeReturn = standaloneMedia.value ? homeMediaReturn : undefined;
  homeMediaReturn = undefined;
  const entry = currentEntry.value;
  const preserveProgress = preserveProgressOnHome;
  preserveProgressOnHome = false;
  if (entry && !preserveProgress && !isIndependentCollectionChapter(entry.chapter)) {
    const route = activeRoute.value;
    let onLastPart = false;
    if (route && route.steps.length > 0) {
      onLastPart = route.currentStepIndex === route.steps.length - 1;
    } else {
      const flow = navigation.flowOrderForChapter(entry.chapter);
      onLastPart = flow[flow.length - 1]?.key === entry.key;
    }
    if (onLastPart) {
      setStoriesRead([entry.key], true);
    }
  }
  showMenu.value = false;
  showGameplayMap.value = false;
  showHome.value = true;
  homeTab.value = homeReturn?.tab ?? 'reading';
  standaloneMedia.value = false;
  mediaAutoContinue.value = true;
  mediaEndMenuContext.value = undefined;
  clearCompiledStory();
  syncUrl(null);
  if (homeReturn) {
    nextTick(() => {
      const container = document.querySelector<HTMLElement>('.reading-home');
      if (container) {
        container.scrollTop = homeReturn.scrollTop;
      }
    });
  }
}

function onStoryTellerHome(options?: { preserveProgress?: boolean }) {
  preserveProgressOnHome = options?.preserveProgress === true;
  goHome();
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
      <gamepad-controls />
      <n-drawer
        v-model:show="showMenu"
        :width="Math.min(Math.max(width, logicalViewportSize().width) * 0.8, 400)"
        placement="left" display-directive="show" to="#app"
      >
        <n-drawer-content title="Menu" closable :native-scrollbar="false">
          <button class="drawer-home menu-button" @click="goHome()">Home / Reading order</button>
          <button class="drawer-copy-link menu-button" :disabled="!canCopyCurrentLine"
            @click="copyCurrentLineLink">Copy link to current line</button>
          <p v-if="shareMessage" class="drawer-message">{{ shareMessage }}</p>
          <div class="drawer-setting drawer-appearance-heading">Reading</div>
          <div class="drawer-setting">
            <span>Text size</span>
            <input type="range" min="60" max="180" step="5" v-model.number="settings.textSize" />
            <span class="drawer-setting-value">{{ settings.textSize }}%</span>
          </div>
          <div class="drawer-setting">
            <span>Controls size</span>
            <input type="range" min="50" max="150" step="5"
              v-model.number="settings.controlSize" />
            <span class="drawer-setting-value">{{ settings.controlSize }}%</span>
          </div>
          <div class="drawer-setting">
            <span>Textbox size</span>
            <input type="range" min="50" max="150" step="5"
              v-model.number="settings.textboxSize" />
            <span class="drawer-setting-value">{{ settings.textboxSize }}%</span>
          </div>
          <div class="drawer-setting">
            <span>Line spacing</span>
            <input type="range" min="1" max="2.2" step="0.05"
              v-model.number="settings.lineSpacing" />
            <span class="drawer-setting-value">{{ settings.lineSpacing.toFixed(2) }}×</span>
          </div>
          <div class="drawer-setting drawer-font-setting">
            <span>Reading font</span>
            <select v-model="settings.readingFont" aria-label="Reading font"
              @focus="loadAvailableFonts" @mousedown="loadAvailableFonts">
        <option value="">Default — Noto Sans SC Medium</option>
              <option v-for="font in availableReadingFonts" :key="font" :value="font">
                {{ font }}
              </option>
            </select>
          </div>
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
          <label class="drawer-setting drawer-toggle-setting">
            <input type="checkbox" v-model="settings.holdToSkim" />
            <span>Hold Space/Enter to skim</span>
          </label>
          <label class="drawer-setting drawer-toggle-setting">
            <input type="checkbox" v-model="settings.enableGamepad" />
            <span>Enable gamepad</span>
          </label>
          <p v-if="settings.enableGamepad && gamepadStatus.connected"
            class="drawer-message drawer-gamepad-status"
            aria-live="polite">
            Connected: {{ gamepadStatus.name }}
            <template v-if="gamepadStatus.compatibilityLayout"> (compatibility layout)</template>
          </p>
          <label class="drawer-setting drawer-toggle-setting">
            <input type="checkbox" v-model="settings.disableKeyboardBinds" />
            <span>Disable keyboard binds</span>
          </label>
          <div class="drawer-setting drawer-appearance-heading">Audio</div>
          <div class="drawer-setting">
            <span>Master</span>
            <input type="range" min="0" max="100" step="5" v-model.number="volumePercent" />
            <span class="drawer-setting-value">{{ volumePercent }}%</span>
          </div>
          <div class="drawer-setting">
            <span>BGM</span>
            <input type="range" min="0" max="100" step="5" v-model.number="bgmVolumePercent" />
            <span class="drawer-setting-value">{{ bgmVolumePercent }}%</span>
          </div>
          <div class="drawer-setting">
            <span>SFX</span>
            <input type="range" min="0" max="100" step="5" v-model.number="sfxVolumePercent" />
            <span class="drawer-setting-value">{{ sfxVolumePercent }}%</span>
          </div>
          <div class="drawer-setting">
            <span>Video</span>
            <input type="range" min="0" max="100" step="5" v-model.number="pvVolumePercent" />
            <span class="drawer-setting-value">{{ pvVolumePercent }}%</span>
          </div>
          <label class="drawer-setting drawer-toggle-setting">
            <input type="checkbox" v-model="settings.pauseAudioOnBlur" />
            <span>Pause audio when out of focus</span>
          </label>
          <div class="drawer-setting drawer-appearance-heading">Display</div>
          <label class="drawer-setting drawer-toggle-setting">
            <input type="checkbox" v-model="settings.zoomBackgrounds" />
            <span>Auto-zoom scenery backgrounds</span>
          </label>
          <label class="drawer-setting drawer-toggle-setting">
            <input type="checkbox" v-model="settings.zoomCgs" />
            <span>Auto-zoom CG artwork</span>
          </label>
          <div class="drawer-setting" :class="{ 'drawer-setting-disabled': !settings.zoomCgs }">
            <span>Keep CG visible</span>
            <input type="range" min="50" max="100" step="5"
              v-model.number="settings.cgVisible" :disabled="!settings.zoomCgs" />
            <span class="drawer-setting-value">{{ settings.cgVisible }}%</span>
          </div>
          <div class="drawer-setting drawer-appearance-heading">Motion &amp; effects</div>
          <label class="drawer-setting drawer-toggle-setting drawer-master-motion">
            <input type="checkbox" v-model="settings.reduceMotion" />
            <span>Disable animations</span>
          </label>
          <label v-for="effect in ANIMATION_EFFECTS" :key="effect.id"
            class="drawer-setting drawer-toggle-setting drawer-effect-toggle"
            :class="{ 'drawer-setting-disabled': !motionState.enabled }"
            :data-effect="effect.id">
            <input type="checkbox" :checked="effectEnabled(effect.id)"
              :disabled="!motionState.enabled"
              @change="onEffectToggleChange(effect.id, $event)" />
            <span>{{ effect.label }}</span>
          </label>
          <button class="drawer-reset-appearance menu-button" @click="resetAppearance">
            Reset settings to default
          </button>
          <div class="drawer-setting drawer-appearance-heading">Language &amp; data</div>
          <div class="drawer-setting drawer-language">
            <span>Language</span>
            <div class="language-toggle">
              <button class="menu-button menu-button-chamfer-left"
                :class="{ active: settings.language === 'en' }"
                @click="settings.language = 'en'">English</button>
              <button class="menu-button"
                :class="{ active: settings.language === 'zh' }"
                @click="settings.language = 'zh'">中文</button>
            </div>
          </div>
          <div class="drawer-data">
            <button class="drawer-secondary menu-button menu-button-chamfer-left"
              @click="exportBackup">Export data</button>
            <button class="drawer-secondary menu-button"
              @click="importInput?.click()">Import data</button>
            <input ref="importInput" class="drawer-file" type="file"
              accept="application/json,.json" @change="importBackup" />
          </div>
          <p v-if="backupMessage" class="drawer-message">{{ backupMessage }}</p>
          <div class="drawer-setting drawer-appearance-heading">Keyboard</div>
          <div class="drawer-bind-list">
            <div v-for="bind in READER_KEYBOARD_BINDS" :key="bind.action"
              class="drawer-bind-row">
              <span class="drawer-bind-keys">
                <kbd v-for="key in bind.keys" :key="key" class="drawer-bind-key">{{ key }}</kbd>
              </span>
              <span class="drawer-bind-label">{{ bind.label }}</span>
            </div>
          </div>
          <div class="drawer-menu-separator" aria-hidden="true"></div>
          <story-list :value="value"
            :section="homeTab" @update:value="openStoryFromMenu"
            @search-select="openSearchResult" />
        </n-drawer-content>
      </n-drawer>
      <reading-order-view v-if="showHome"
        v-model:active-tab="homeTab"
        :auto-position-last-read="initialHomeOpen"
        @initial-positioned="initialHomeOpen = false"
        @select="openStoryFromMenu" @search-select="openSearchResult"
        @open-media="openMediaFromMenu"
        @resume="resumeStoryFromHome"
        @open-menu="showMenu = true" @open-map="openMapForEp">
      </reading-order-view>
      <event-media-view v-else-if="currentMedia"
        :media="currentMedia"
        :next="currentMediaNavigation.next"
        :auto-continue="mediaAutoContinueForView"
        :track-progress="!standaloneMedia"
        :end-menu="mediaEndMenu"
        @home="goHome"
        @navigate="handleNavigate"
        @open-map="openMediaMap" />
      <story-teller v-else ref="teller"
        menu-button navigation-enabled
        :story-key="value"
        :story-title="storyTitle"
        :chapter-label="currentChapterLabel"
        :section-label="currentSectionLabel"
        :next-suggestion="nextSuggestion"
        :next-chapter="nextChapterSuggestion"
        :next-unread-chapter="nextUnreadSuggestion"
        :next-night-stage="nightStageSuggestion"
        :branch-choices="branchChoices"
        :back-to-choice="backToChoice"
        :next-storyline="nextStoryline"
        :end-title-override="endTitleOverride"
        :chapter-complete="chapterComplete"
        :timeline="chapterTimeline"
        :event-end-media="chapterEndMedia"
        :allow-resume="resumePromptAllowed"
        :track-progress="trackReadingProgress"
        :story-language="loadedLanguage"
        :show-next-game="isFinalPart"
        :can-open-map="canOpenMap"
        :reset-keys="pendingReset"
        :auto-resume="autoResumeNext"
        :resume-at-choice="resumeAtChoice"
        :resume-at-branch-end="resumeAtBranchEnd"
        :instant-node-changes="instantStorySwap"
        :inactive="showGameplayMap"
        :search-target="searchJumpTarget"
        :story-markdown="currentStoryMarkdown"
        :debug="debugMode"
        :can-debug-previous-part="canDebugPreviousPart"
        @search-target-consumed="searchJumpTarget = undefined"
        @line-change="onLineChange"
        @debug-previous-part="openDebugPreviousPart"
        @story-loaded="onStoryLoaded"
        @option-selected="handleOptionSelected"
        @back-to-choice="openAtChoice"
        @resume-checked="resumePromptAllowed = false"
        @timeline-select="timelineSelect"
        @menu="showMenu = true" @home="onStoryTellerHome"
        @navigate="handleNavigate" @open-map="openMap"
        :chunk="chunk"
        :loading="loading"
      >
      </story-teller>
      <n-modal
        v-model:show="showStageMap" preset="card" size="huge"
        class="story-map-modal" to="#app"
      >
        <template #header>
          <span>Stage selection</span>
        </template>
        <story-chart v-if="showStageMap" :ep-name="stageMapEp"
          :focus-key="stageMapFocus" @update:value="selectStageFromMap" />
      </n-modal>
      <div v-if="showGameplayMap" class="poincare-gameplay-screen">
        <poincare-gameplay-map :mission-id="gameplayMapMission"
          :timeline="chapterTimeline"
          @continue="continueDetectiveStage"
          @timeline-select="selectGameplayTimeline"
          @menu="showMenu = true" />
      </div>
      <div class="gameplay-fade-cover" :class="{ active: gameplayFadeActive }"
        :style="{ transitionDuration: `${gameplayFadeMs}ms` }" aria-hidden="true"></div>
      <div v-if="showDualPartMenu && dualPartMenuPart"
        class="viewer-overlay dual-part-menu" @click.stop @mousedown.stop>
        <div class="overlay-card end-card">
          <h3>{{ dualPartMenuPart.label }}</h3>
          <p v-if="dualPartMenuNotice" class="end-action-desc">
            {{ dualPartMenuNotice }}
          </p>
          <div class="end-action end-action-branch">
            <p class="end-action-label">Choose a branch</p>
            <div class="branch-options">
              <button v-for="branch in dualPartMenuChoices" :key="branch.key"
                type="button"
                :class="['btn-branch', branch.accent === 'primary' ? 'is-main' : 'is-alternate']"
                @click="chooseDualPartBranch(branch.key)">
                <span class="btn-title">{{ branch.title }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div v-if="showIsomerPartMenu && isomerPartMenuPart"
        class="viewer-overlay dual-part-menu" @click.stop @mousedown.stop>
        <div class="overlay-card end-card">
          <h3>{{ isomerSelectorLabel(isomerPartMenuPart) }}</h3>
          <p v-if="isomerPartMenuNotice" class="end-action-desc">
            {{ isomerPartMenuNotice }}
          </p>
          <div class="end-action end-action-branch">
            <p class="end-action-label">Choose a POV</p>
            <div class="branch-options">
              <button v-for="branch in isomerPartMenuChoices" :key="branch.key"
                type="button"
                :class="['btn-branch', branch.accent === 'primary' ? 'is-main' : 'is-alternate']"
                @click="chooseIsomerPartBranch(branch.key)">
                <span class="btn-title">{{ branch.title }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <offline-youtube-notice />
    </n-modal-provider>
  </n-config-provider>
</template>

<style>
#app {
  height: 100vh;
  height: 100dvh;
}

/* The reader and its styles load lazily, after this component's styles.
 * Give their wrapper the explicit height that StoryScene's 100% root fills. */
#app > .n-config-provider {
  height: 100%;
}

.n-drawer {
  --menu-chamfer: 7px;
  --menu-border: #c7cbc9;
  --menu-border-hover: #f2f4f3;
  --menu-accent: #fdb300;
  --menu-accent-border: #f0b53b;
  --menu-fill: #171a1d;
  --menu-fill-hover: #272c31;
  --menu-fill-active: #33270c;
  background-color: #0b0b0d !important;
}

.n-drawer .n-drawer-content,
.n-drawer .n-drawer-body-content-wrapper {
  background-color: #0b0b0d !important;
  color: #e8e8ea;
}

.n-drawer .n-drawer-header {
  min-height: 46px;
  padding: 12px 16px;
  border-bottom: 1px solid #ffffff12;
}

.n-drawer .n-drawer-header__main {
  color: var(--menu-accent);
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 1.05em;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.n-drawer .n-base-close {
  color: #cbcecc;
}

.n-drawer .n-base-close:hover {
  color: #fff;
}

.story-heading {
  font-weight: bold;
  margin-right: 1em;
}

.n-drawer a {
  color: #63e2b7;
}

/* Drawer buttons share the chamfered .menu-button frame with the homepage. */
.menu-button.drawer-home,
.menu-button.drawer-home:hover {
  --button-border: var(--menu-accent-border);
  --button-fill: var(--menu-fill-active);
  color: var(--menu-accent);
}

.drawer-home {
  justify-content: space-between;
  gap: 0.8em;
  width: 100%;
  margin-bottom: 0.8em;
  padding: 0 14px;
  font-size: 0.95em;
  letter-spacing: 0.06em;
}

.drawer-home::after {
  content: '»';
  color: var(--menu-accent);
  font-size: 0.9em;
  letter-spacing: -0.12em;
  line-height: 1;
}

.drawer-copy-link {
  justify-content: center;
  width: 100%;
  margin-bottom: 0.8em;
  padding: 0 14px;
  font-size: 0.9em;
}
.drawer-copy-link:disabled {
  opacity: 0.45;
  cursor: default;
}

.menu-button.drawer-home:hover {
  --button-border: var(--menu-accent);
  --button-fill: #3a2d0e;
}

.drawer-setting {
  display: flex;
  align-items: center;
  gap: 0.6em;
  margin-bottom: 0.8em;
  font-size: 0.78em;
  color: #cbcecc;
}

.drawer-setting:has(> input[type="range"]) > span:first-child {
  flex: 0 0 9.5em;
  min-width: 0;
  line-height: 1.15;
}

.drawer-setting input[type="range"] {
  flex: 1 1 0;
  width: 0;
  min-width: 0;
  height: 16px;
  margin: 0;
  padding: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  accent-color: var(--menu-accent);
  cursor: pointer;
}

.drawer-setting input[type="range"]::-webkit-slider-runnable-track {
  height: 4px;
  box-sizing: border-box;
  border: 1px solid rgba(192, 196, 194, 0.7);
  border-radius: 1px;
  background: #171a1d;
}

.drawer-setting input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 8px;
  height: 14px;
  margin-top: -5px;
  box-sizing: border-box;
  border: 1px solid #c0c4c2;
  border-radius: 1px;
  background: #fdb300;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.55);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.drawer-setting input[type="range"]::-moz-range-track {
  height: 4px;
  box-sizing: border-box;
  border: 1px solid rgba(192, 196, 194, 0.7);
  border-radius: 1px;
  background: #171a1d;
}

.drawer-setting input[type="range"]::-moz-range-progress {
  height: 4px;
  border-radius: 1px;
  background: #fdb300;
}

.drawer-setting input[type="range"]::-moz-range-thumb {
  width: 8px;
  height: 14px;
  box-sizing: border-box;
  border: 1px solid #c0c4c2;
  border-radius: 1px;
  background: #fdb300;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.55);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.drawer-setting input[type="range"]:hover::-webkit-slider-thumb {
  border-color: #d8dbd9;
}

.drawer-setting input[type="range"]:hover::-moz-range-thumb {
  border-color: #d8dbd9;
}

.drawer-setting input[type="range"]:focus-visible {
  outline: 1px solid var(--menu-accent);
  outline-offset: 2px;
  border-radius: 1px;
}

.drawer-setting input[type="checkbox"] {
  flex: none;
  width: 14px;
  height: 14px;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  appearance: none;
  -webkit-appearance: none;
  border: 1px solid var(--menu-border);
  border-radius: 0;
  background-color: var(--menu-fill);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.drawer-setting input[type="checkbox"]:hover {
  border-color: #fff;
  background-color: var(--menu-fill-hover);
}

.drawer-setting input[type="checkbox"]:checked {
  border-color: var(--menu-accent-border);
  background-color: var(--menu-fill-active);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath d='M2.5 7.2 5.6 10.2 11.4 3.8' fill='none' stroke='%23fdb300' stroke-width='1.8'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: center;
  background-size: 11px 11px;
}

.drawer-setting input[type="checkbox"]:focus-visible {
  outline: 1px solid var(--menu-accent);
  outline-offset: 2px;
}

.drawer-toggle-setting {
  cursor: pointer;
}

.drawer-toggle-setting:hover {
  color: #d8dbd9;
}

.drawer-master-motion {
  color: #f0f0f2;
  font-weight: 600;
}

.drawer-setting-disabled {
  opacity: 0.45;
}

.drawer-setting-value {
  flex: 0 0 3.4em;
  min-width: 0;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: #fdb300;
}

.drawer-appearance-heading {
  margin-top: 1em;
  padding-top: 0.7em;
  border-top: 1px solid #ffffff22;
  font-family: var(--font-ui);
  font-stretch: condensed;
  font-size: 0.8em;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #fdb300;
}

.drawer-bind-list {
  display: grid;
  gap: 0.35em;
  margin: 0 0 1em;
  font-size: 0.78em;
  color: #cbcecc;
}

.drawer-menu-separator {
  height: 1px;
  margin: 0 0 0.9em;
  background: #ffffff22;
}

.drawer-bind-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.6em;
}

.drawer-bind-keys {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 0.22em;
}

.drawer-bind-key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.7em;
  padding: 0.1em 0.38em;
  border: 1px solid var(--menu-border);
  border-radius: 2px;
  background: var(--menu-fill);
  color: #f2f4f3;
  font-family: var(--font-body);
  font-size: 0.86em;
  line-height: 1.2;
}

.drawer-bind-label {
  text-align: right;
}

.drawer-font-setting > span:first-child {
  flex: 0 0 9.5em;
  min-width: 0;
  line-height: 1.15;
}

.drawer-font-setting select {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 0.5em;
  background: var(--menu-fill);
  color: #e8e8ea;
  border: 1px solid var(--menu-border);
  border-radius: 0;
  font-family: inherit;
  font-size: 1em;
  color-scheme: dark;
}

.drawer-font-setting select:hover {
  border-color: #fff;
}

.drawer-font-setting select:focus-visible {
  outline: 1px solid var(--menu-accent);
  outline-offset: 1px;
}

.drawer-reset-appearance {
  justify-content: center;
  width: 100%;
  margin: -0.1em 0 0.9em;
  padding: 0 12px;
  font-size: 0.78em;
}

.drawer-language .language-toggle {
  margin-left: auto;
  display: inline-flex;
  gap: 4px;
  border: 0;
}

.drawer-language .language-toggle button {
  --button-height: 24px;
  padding: 0 10px;
  font-size: 0.82em;
}

.drawer-data {
  display: flex;
  gap: 0.6em;
  margin: 0.2em 0 0.8em;
}

.drawer-secondary {
  flex: 1;
  justify-content: center;
  padding: 0 10px;
  font-size: 0.78em;
}

.drawer-file {
  display: none;
}

.drawer-message {
  margin: -0.3em 0 0.8em;
  font-size: 0.75em;
  color: #fdb300;
}

.story-map-modal.n-card {
  background: #0b0b0d;
  border: 1px solid #ffffff14;
  max-width: calc(var(--viewport-width, 100vw)
    - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px) - 16px);
}
/* The Turnstile challenge host is appended inside #app (rotated in fake
 * landscape); cap it to the logical viewport rather than physical 100vw. */
html .tololo-turnstile-host {
  max-width: calc(var(--viewport-width, 100vw)
    - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px) - 16px);
}
/* Safari's forced-landscape rotates #app; keep the stage-selection modal and
 * any body-level Naive UI portal in the same logical landscape axes. */
@media (orientation: portrait) {
  html.force-landscape .story-map-modal.n-card {
    max-width: calc(var(--viewport-width, 100dvh)
      - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px) - 16px);
    max-height: calc(var(--viewport-height, 100dvw)
      - var(--stage-safe-top, 0px) - var(--stage-safe-bottom, 0px) - 16px);
  }
  html.force-landscape body > .n-modal-container,
  html.force-landscape body > .v-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: var(--viewport-width, 100dvh);
    height: var(--viewport-height, 100dvw);
    box-sizing: border-box;
    padding-top: min(env(safe-area-inset-right, 0px), 12px);
    padding-right: min(env(safe-area-inset-bottom, 0px), 8px);
    padding-bottom: min(env(safe-area-inset-left, 0px), 12px);
    padding-left: env(safe-area-inset-top, 0px);
    transform: rotate(90deg) translateY(-100%);
    transform-origin: top left;
  }
  html.force-landscape .n-drawer.n-drawer--left-placement .n-drawer-header,
  html.force-landscape .n-drawer.n-drawer--left-placement .n-drawer-body-content-wrapper {
    box-sizing: border-box;
    padding-left: calc(12px + var(--stage-safe-left, 0px));
  }
  html.force-landscape .n-drawer.n-drawer--left-placement {
    max-width: calc(var(--viewport-width, 100lvh) - var(--stage-safe-left, 0px));
  }
}
.poincare-gameplay-screen {
  position: fixed;
  inset: 0;
  z-index: 40;
  overflow: auto;
  background: #07080a;
}
.gameplay-fade-cover {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 220ms ease-in-out;
}
.gameplay-fade-cover.active {
  opacity: 1;
  pointer-events: auto;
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
@media (max-width: 900px), (max-height: 540px) {
  .story-map-modal.n-card {
    width: calc(var(--viewport-width, 100vw) - 16px);
    margin: 8px;
  }
  .story-map-modal .n-card-header {
    padding: 10px 12px;
  }
.story-map-modal .n-card__content {
    padding: 8px;
  }
}
/* POV selector menus can open directly from the home screen before the async
 * StoryTeller/ChapterEndCard chunk (which owns .viewer-overlay styles) has
 * loaded. Keep the menu self-contained so it is visible immediately. */
.viewer-overlay.dual-part-menu {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0007;
  padding: 1em;
}
.dual-part-menu .overlay-card {
  width: min(32em, 100%);
  max-height: none;
  overflow: visible;
  transform: scale(var(--end-card-scale, 1));
  transform-origin: center center;
  background: #111d;
  border: 1px solid #fdb300c0;
  box-shadow: 0 0 12px #000a;
  padding: 1em 1.2em;
  color: white;
  font-family: var(--font-body);
}
.dual-part-menu .overlay-card h3 {
  margin: 0 0 0.3em 0;
  font-weight: normal;
  font-size: 1.2em;
}
.dual-part-menu .end-action {
  display: flex;
  flex-direction: column;
  gap: 0.35em;
  margin-top: 0.7em;
  padding-top: 0.6em;
  border-top: 1px solid #ffffff1a;
}
.dual-part-menu .end-action-label {
  margin: 0;
  color: #ffffffaa;
  font-size: 0.7em;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.dual-part-menu .end-action-desc {
  margin: 0;
  color: #ffffff99;
  font-size: 0.78em;
  line-height: 1.4;
}
.dual-part-menu .branch-options {
  display: flex;
  flex-direction: column;
  gap: 0.4em;
}
.dual-part-menu .end-card button {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.12em;
  width: 100%;
  padding: 0.55em 0.75em;
  border: 1px solid #fdb300c0;
  background: #0006;
  color: #fff;
  font: inherit;
  font-size: 0.88em;
  text-align: left;
  cursor: pointer;
}
.dual-part-menu .end-card button:hover {
  background: #000c;
}
.dual-part-menu .end-card button .btn-title {
  font-weight: 600;
}
.dual-part-menu .end-card button.btn-branch {
  border-color: #fff6;
  color: #ddd;
}
.dual-part-menu .end-card button.btn-branch.is-main {
  border-color: #fdb300c0;
  color: #fff;
}
.dual-part-menu .end-card button.btn-branch.is-alternate {
  border-color: #fff6;
  color: #ddd;
}
</style>
