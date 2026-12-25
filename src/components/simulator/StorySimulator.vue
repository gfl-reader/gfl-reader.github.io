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
import StoryChart from './StoryChart.vue';
import GamepadControls from './GamepadControls.vue';
import { parseReaderRoute, storyHash } from '../../story/links';
import ReadingOrderView from './ReadingOrderView.vue';
import StoryTeller from '../viewer/StoryTeller.vue';
import EventMediaView from '../viewer/EventMediaView.vue';
import { compileMarkdown } from '../../story/compiler';
import { applySpriteScaleOverrides, applySpriteScaleOverridesCn } from '../../story/spriteTransforms';
import {
  STORY_PATH_PREFIX,
} from '../../types/assets';
import { navigation } from '../../story/navigation';
import { prioritizeBranchOptions, type RouteInfo } from '../../story/branches';
import { sequentialCheckpointPlan } from '../../story/readingCheckpoint';
import { injectBackgroundMoveTags } from '../../story/backgroundMoves';
import { injectCgEffectTags } from '../../story/cgEffects';
import { injectGlobalVisualEffectTags } from '../../story/globalVisualEffects';
import { injectGlobalAvgEffectTags } from '../../story/globalAvgMotionCues';
import { injectCgDelayTags } from '../../story/cgDelayCues';
import { injectControllerShakeTags, injectControllerShakeTagsCn } from '../../story/controllerShake';
import { injectNewShakeTags, injectNewShakeTagsCn } from '../../story/newShake';
import stripCrossBaseSpoilerText from '../../story/contentFilters';
import { stripExcerptAdvisoryText } from '../../story/excerpts';
import { injectCnEffectTags } from '../../story/cnEffectInjection';
import {
  eventEndLinks, eventMediaByKey, eventMediaForChapter, eventStartLinks,
  finaleMediaLinks, type EventMediaLink,
} from '../../story/eventMedia';
import type { ResolvedReadingEntry } from '../../story/readingOrder';
import {
  chapterDisplayName, readingEntryKicker, readingEntryTitle,
} from '../../story/display';
import {
  hasMappedRouteChoice, resolveRouteChoice, type RouteChoiceDecision,
} from '../../story/routeChoices';
import {
  isMediaPlayed, isStoryRead, loadProgress, progress, setStoriesRead,
} from '../../story/progress';
import { exportBackupData, importBackupData } from '../../story/backup';
import { loadSettings, resolveMotion, settings } from '../../story/settings';
import { gamepadStatus } from '../../story/gamepadStatus';
import {
  REMOTE_CHINESE_STORY_ORIGIN, REMOTE_MEDIA_ORIGIN, USE_REMOTE_MEDIA,
} from '../../story/remote';
import type { StorySection } from './chapterLabels';

interface MediaJump {
  key: string;
  title: string;
  label: string;
}

const chunk = ref('');
const html = ref('');
const teller = ref<InstanceType<typeof StoryTeller>>();
const loading = ref(false);
const showHome = ref(true);
const loadedLanguage = ref<'en' | 'zh'>(settings.language);
const resumePromptAllowed = ref(true);
const volumePercent = computed({
  get: () => Math.round(settings.volume * 100),
  set: (value: number) => { settings.volume = Math.min(1, Math.max(0, value / 100)); },
});
const width = ref(window.innerWidth);
const COMMON_READING_FONTS = [
  'Georgia', 'Cambria', 'Palatino Linotype', 'Book Antiqua', 'Garamond',
  'Times New Roman', 'Segoe UI', 'Arial', 'Verdana', 'Tahoma',
  'Trebuchet MS', 'Consolas', 'Courier New', 'Comic Sans MS',
  'Microsoft YaHei', 'SimSun', 'KaiTi', 'FangSong', 'DengXian',
  'PingFang SC', 'Songti SC', 'Hiragino Sans GB', 'Noto Serif SC',
];
const fontOptions = ref<string[]>([]);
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
  settings.textSize = 100;
  settings.lineSpacing = 1.4;
  settings.readingFont = '';
  settings.zoomBackgrounds = true;
  settings.zoomCgs = true;
  settings.cgVisible = 80;
  settings.animateTextbox = true;
  settings.animatePortraits = true;
  settings.ambientEffects = true;
  settings.reduceMotion = false;
  settings.animationSpeed = 100;
}
/**
 * Effective motion controls: Reduce motion is the master off switch. While it
 * is on, the per-effect checkboxes read as off and are disabled, but their
 * persisted preferences stay untouched for when the master is switched off.
 */
const motionState = computed(() => resolveMotion(settings));
const textboxMotionEnabled = computed({
  get: () => motionState.value.textbox,
  set: (enabled: boolean) => { settings.animateTextbox = enabled; },
});
const portraitMotionEnabled = computed({
  get: () => motionState.value.portraits,
  set: (enabled: boolean) => { settings.animatePortraits = enabled; },
});
const ambientMotionEnabled = computed({
  get: () => motionState.value.ambient,
  set: (enabled: boolean) => { settings.ambientEffects = enabled; },
});
const value = ref('');
const pendingReset = ref<string[]>([]);
const autoResumeNext = ref(false);
const resumeAtChoice = ref(false);
const resumeAtBranchEnd = ref(false);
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
async function switchStory() {
  loading.value = true;
  try {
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
    const readableMarkdown = stripExcerptAdvisoryText(
      stripCrossBaseSpoilerText(markdown, key),
    );
    const source = usedLanguage === 'en'
      ? applySpriteScaleOverrides(readableMarkdown, key)
      : applySpriteScaleOverridesCn(readableMarkdown, key);
    const baseAnnotated = usedLanguage === 'en'
      ? injectCgEffectTags(injectBackgroundMoveTags(source, key), key) : source;
    const cgAnnotated = usedLanguage === 'en'
      ? injectGlobalVisualEffectTags(baseAnnotated, key) : source;
    const annotated = usedLanguage === 'en'
      ? injectNewShakeTags(injectGlobalAvgEffectTags(cgAnnotated, key), key)
      : injectNewShakeTagsCn(source, key);
    const cgDelayAnnotated = usedLanguage === 'en'
      ? injectControllerShakeTags(injectCgDelayTags(annotated, key), key)
      : injectControllerShakeTagsCn(injectCnEffectTags(annotated, key), key);
    chunk.value = await compileMarkdown(cgDelayAnnotated);
    html.value = micromark(readableMarkdown, {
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
const showStageMap = ref(false);
const stageMapEp = ref('');
const stageMapFocus = ref('');
function selectStageFromMap(key: string) {
  if (key === '') {
    return;
  }
  showStageMap.value = false;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  openStoryFromMenu(key);
}
watch(() => value.value, (file) => {
  if (file === '') {
    return;
  }
  if (eventMediaByKey(file)) {
    showMenu.value = false;
    showHome.value = false;
    loading.value = false;
    pendingReset.value = [];
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    syncUrl(file);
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
  switchStory();
});

function prepareStoryKey(key: string): string {
  return key;
}

/**
 * A linear chapter (including nested sequential trees) has one reading cursor.
 * Going forward checks in everything before the target. Going back clears the
 * target and everything after it. Resuming a saved node never calls this.
 */
function applySequentialReadingCheckpoint(targetKey: string) {
  const target = navigation.getEntry(targetKey);
  if (!target || navigation.canOpenStorylineConnections(target.chapter)) {
    return;
  }
  const ordered = navigation.flowOrderForChapter(target.chapter).map((entry) => entry.key);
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
  if (value.value !== '' && !eventMediaByKey(value.value)) {
    switchStory();
  }
});

function openStory(
  key: string,
  preserveRouteContext = false,
  preserveProgress = false,
) {
  if (key === '') {
    return;
  }
  if (!preserveRouteContext) {
    routeDecision.value = undefined;
  }
  const target = eventMediaByKey(key) ? key : prepareStoryKey(key);
  if (!eventMediaByKey(target) && !preserveProgress) {
    applySequentialReadingCheckpoint(target);
  }
  resumePromptAllowed.value = true;
  showHome.value = false;
  if (value.value === target) {
    if (!eventMediaByKey(target)) {
      switchStory();
    }
    syncUrl(target);
    return;
  }
  value.value = target;
  syncUrl(target);
}

/** Chapter/story card selection starts fresh at the first node (no resume prompt). */
function openStoryFromMenu(key: string) {
  openStory(key, false, false);
  resumePromptAllowed.value = false;
}

function resumeStoryFromHome(key: string) {
  autoResumeNext.value = true;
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
  }
}

function onStoryLoaded() {
  pendingReset.value = [];
  autoResumeNext.value = false;
  resumeAtChoice.value = false;
  resumeAtBranchEnd.value = false;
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

const currentEntry = computed(() => (
  value.value !== '' ? navigation.getEntry(value.value) : undefined
));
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
  return `${chapter} — ${target.story.name}${part}`;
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
  document.title = formatSectionLabel(value.value);
}
watch([showHome, value], syncPageTitle, { immediate: true });
function formatReadingLabel(reading: ResolvedReadingEntry) {
  return [readingEntryKicker(reading), readingEntryTitle(reading)]
    .filter(Boolean).join(' · ');
}
function readingEntryStartKey(reading: ResolvedReadingEntry): string | undefined {
  const chapter = reading.chapters[0];
  const start = chapter ? eventStartLinks(chapter.name)[0] : undefined;
  const hasRead = reading.keys.some((key) => isStoryRead(key));
  if (start && !hasRead && !isMediaPlayed(start.key)) {
    return start.key;
  }
  return navigation.firstKeyOfReadingEntry(reading, isStoryRead)
    ?? reading.keys[0]
    ?? start?.key;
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
  const previousLink = index > 0 ? group[index - 1] : undefined;
  const previous = previousLink ? {
    key: previousLink.key,
    title: previousLink.title,
    label: previousLink.kind === 'pv' ? 'Previous PV' : 'Previous ED',
  } : undefined;
  const nextLink = index >= 0 ? group[index + 1] : undefined;
  if (nextLink) {
    return {
      previous,
      next: {
        key: nextLink.key,
        title: nextLink.title,
        label: nextLink.kind === 'pv' ? 'Next PV' : 'Event ED',
      },
    };
  }
  const chapter = currentMediaChapter.value;
  if (!chapter) {
    return { previous };
  }
  if (media.start) {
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
    const finale = finaleMediaLinks()[0];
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
    const start = eventStartLinks(nextChapter.name)[0];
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
  return `${entry.story.name}${part}`;
});
const activeRoute = computed<RouteInfo | undefined>(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return undefined;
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
        return targetPart ? [{
          key: targetPart.key,
          title: formatSectionLabel(targetPart.key),
          label: branch.label ?? 'Unread branch',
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
  const index = currentReadingIndex.value;
  if (index < 0) {
    return undefined;
  }
  // Skip night stages: the main continuation is the next numbered chapter.
  let result: { key: string; title: string; description: string; kind: 'chapter'; sameChapter: boolean } | undefined;
  for (let i = index + 1; i < navigation.readingOrder.length && result === undefined; i += 1) {
    const next = navigation.readingOrder[i];
    if (!next.nightStage) {
      const key = readingEntryStartKey(next);
      result = key ? {
        key,
        title: eventMediaByKey(key)?.title ?? formatReadingLabel(next),
        description: isStoryRead(key) ? 'Already read - open to reread' : 'Next chapter',
        kind: 'chapter' as const,
        sameChapter: false,
      } : undefined;
    }
  }
  return result;
});

/** Night stage right after the current chapter (optional content). */
const nightStageSuggestion = computed(() => {
  if (!chapterComplete.value && !atStorylineEnd.value) {
    return undefined;
  }
  const index = currentReadingIndex.value;
  if (index < 0 || index + 1 >= navigation.readingOrder.length) {
    return undefined;
  }
  const next = navigation.readingOrder[index + 1];
  if (!next.nightStage) {
    return undefined;
  }
  const key = readingEntryStartKey(next);
  return key ? {
    key,
    title: eventMediaByKey(key)?.title ?? formatReadingLabel(next),
    description: 'Optional night stage - can be skipped',
    kind: 'chapter' as const,
    sameChapter: false,
    nightStage: true,
  } : undefined;
});
const nextUnreadSuggestion = computed(() => {
  if (!chapterComplete.value) {
    return undefined;
  }
  const index = currentReadingIndex.value;
  if (index < 0) {
    return undefined;
  }
  for (let i = index + 1; i < navigation.readingOrder.length; i += 1) {
    const entry = navigation.readingOrder[i];
    // Night stages are optional side content - never offered as "next unread".
    if (entry.nightStage) {
      continue;
    }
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
  return undefined;
});
const canOpenMap = computed(() => !!currentEntry.value
  && navigation.canOpenStorylineConnections(currentEntry.value.chapter));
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
  const options = choices.options.map((option) => {
    const unread = navigation.storyPartEntries(option.key)
      .some((part) => !isStoryRead(part.key));
    return {
      key: option.key,
      title: formatSectionLabel(option.key, false),
      description: option.label,
      accent: 'branch' as 'primary' | 'branch',
      unread,
      length: option.length,
      canonical: option.canonical,
      deadEnd: option.deadEnd,
    };
  });
  // Unread branches first, dead ends favored ahead of live routes, then the
  // map's top-to-bottom order (not route length).
  const orderedOptions = prioritizeBranchOptions(options);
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

function handleNavigate(key: string) {
  const current = currentEntry.value;
  const targetEntry = navigation.getEntry(navigation.storyStartKey(key));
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
  openStory(key, preservesRoute);
}
const endTitleOverride = computed(() => {
  if (branchChoices.value.length > 0) {
    return 'Branch point';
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
  const last = navigation.readingOrder[navigation.readingOrder.length - 1];
  return last !== undefined && value.value !== ''
    && last.keys[last.keys.length - 1] === value.value;
});

/**
 * Jumping ahead on a chapter timeline counts the nodes/parts before the
 * chosen target as read. Otherwise the completion logic sees them as missed
 * work, sends the reader back to the earliest one, and can cycle there.
 */
function markEarlierTimelineRead(targetKey: string) {
  const current = currentEntry.value;
  const target = navigation.getEntry(targetKey);
  if (!current || !target || current.chapter !== target.chapter) {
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

function timelineSelect(key: string) {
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
  markEarlierTimelineRead(targetKey);
  openStory(targetKey);
}

const chapterTimeline = computed(() => {
  const entry = currentEntry.value;
  if (!entry) {
    return [];
  }
  const route = activeRoute.value;
  let items;
  if (route && route.steps.length > 0) {
    items = route.steps.map((step, index) => {
      const records = step.partKeys.map((key) => progress.stories[key]);
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (step.partKeys.length > 0
        && records.every((record) => record?.status === 'read')) {
        status = 'read';
      } else if (records.some(Boolean)) {
        status = 'reading';
      }
      return {
        key: step.partKeys[0],
        title: step.title,
        status,
        current: index === route.currentStepIndex,
      };
    });
  } else {
    items = navigation.flowOrderForChapter(entry.chapter).map((part) => {
      const record = progress.stories[part.key];
      let status: 'unread' | 'reading' | 'read' = 'unread';
      if (record?.status === 'read') {
        status = 'read';
      } else if (record) {
        status = 'reading';
      }
      return {
        key: part.key,
        title: part.title,
        status,
        current: part.key === entry.key,
      };
    });
  }
  const media = eventMediaForChapter(entry.chapter.name);
  const mediaPart = (link: EventMediaLink) => ({
    key: link.key,
    title: link.label,
    status: 'media' as const,
    kind: link.kind,
  });
  // Huge event chapters have hundreds of tiny parts; a compact timeline is
  // no longer usable there, so only keep their event media links.
  if (items.length > 130) {
    return [...media.start.map(mediaPart), ...media.end.map(mediaPart)];
  }
  return [
    ...media.start.map(mediaPart),
    ...items,
    ...media.end.map(mediaPart),
  ];
});

/** Event ED / ending links offered once the event's story is finished. */
const chapterEndMedia = computed<EventMediaLink[]>(() => {
  const entry = currentEntry.value;
  if (!entry || !atEventEnd.value) {
    return [];
  }
  return eventMediaForChapter(entry.chapter.name).end;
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
      if (!eventMediaByKey(route.key)) {
        switchStory();
      }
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
onMounted(() => {
  loadProgress();
  loadSettings();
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
});

const showText = ref(false);

function goHome() {
  const entry = currentEntry.value;
  if (entry) {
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
      <gamepad-controls />
      <n-drawer
        v-model:show="showMenu" :width="Math.min(width * 0.8, 400)"
        placement="left" display-directive="show"
      >
        <n-drawer-content title="Story Selection" :native-scrollbar="false">
          <button class="drawer-home" @click="goHome">Home / Reading order</button>
          <div class="drawer-setting drawer-appearance-heading">Reading</div>
          <div class="drawer-setting">
            <span>Text size</span>
            <input type="range" min="30" max="180" step="5" v-model.number="settings.textSize" />
            <span class="drawer-setting-value">{{ settings.textSize }}%</span>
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
              <option value="">Default — Noto Sans SC</option>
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
          <div class="drawer-setting drawer-appearance-heading">Audio</div>
          <div class="drawer-setting">
            <span>Volume</span>
            <input type="range" min="0" max="100" step="5" v-model.number="volumePercent" />
            <span class="drawer-setting-value">{{ volumePercent }}%</span>
          </div>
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
          <div class="drawer-setting" :class="{ 'drawer-setting-disabled': !motionState.enabled }">
            <span>Animation speed</span>
            <input type="range" min="25" max="300" step="25"
              v-model.number="settings.animationSpeed" :disabled="!motionState.enabled" />
            <span class="drawer-setting-value">
              {{ motionState.enabled ? `${motionState.animationSpeed}%` : 'Off' }}
            </span>
          </div>
          <label class="drawer-setting drawer-toggle-setting drawer-master-motion">
            <input type="checkbox" v-model="settings.reduceMotion" />
            <span>Reduce motion (master switch: turn all motion off)</span>
          </label>
          <p v-if="settings.reduceMotion" class="drawer-message drawer-motion-note">
            All motion is off. The effect toggles below are disabled and remember your
            choices until this is turned off.
          </p>
          <label class="drawer-setting drawer-toggle-setting"
            :class="{ 'drawer-setting-disabled': !motionState.enabled }">
            <input type="checkbox" v-model="textboxMotionEnabled"
              :disabled="!motionState.enabled" />
            <span>Textbox transitions</span>
          </label>
          <label class="drawer-setting drawer-toggle-setting"
            :class="{ 'drawer-setting-disabled': !motionState.enabled }">
            <input type="checkbox" v-model="portraitMotionEnabled"
              :disabled="!motionState.enabled" />
            <span>Portrait focus &amp; transitions</span>
          </label>
          <label class="drawer-setting drawer-toggle-setting"
            :class="{ 'drawer-setting-disabled': !motionState.enabled }">
            <input type="checkbox" v-model="ambientMotionEnabled"
              :disabled="!motionState.enabled" />
            <span>Ambient particle &amp; overlay effects</span>
          </label>
          <button class="drawer-reset-appearance" @click="resetAppearance">
            Reset reading &amp; display
          </button>
          <div class="drawer-setting drawer-appearance-heading">Input</div>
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
          <div class="drawer-setting drawer-appearance-heading">Language &amp; data</div>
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
          <story-list :value="value"
            :section="homeTab" @update:value="openStoryFromMenu"
            @open-map="(ep) => openMapForEp(ep, '')" />
          <button class="script-button" @click="showText = true">View script</button>
        </n-drawer-content>
      </n-drawer>
      <reading-order-view v-if="showHome"
        v-model:active-tab="homeTab"
        @select="openStoryFromMenu" @resume="resumeStoryFromHome"
        @open-menu="showMenu = true" @open-map="openMapForEp">
      </reading-order-view>
      <event-media-view v-else-if="currentMedia"
        :media="currentMedia"
        :next="currentMediaNavigation.next"
        @home="goHome"
        @navigate="handleNavigate" />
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
        :story-language="loadedLanguage"
        :show-next-game="isFinalPart"
        :can-open-map="canOpenMap"
        :reset-keys="pendingReset"
        :auto-resume="autoResumeNext"
        :resume-at-choice="resumeAtChoice"
        :resume-at-branch-end="resumeAtBranchEnd"
        @story-loaded="onStoryLoaded"
        @option-selected="handleOptionSelected"
        @back-to-choice="openAtChoice"
        @resume-checked="resumePromptAllowed = false"
        @timeline-select="timelineSelect"
        @menu="showMenu = true" @home="goHome"
        @navigate="handleNavigate" @open-map="openMap"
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
      <n-modal
        v-model:show="showStageMap" preset="card" size="huge"
        class="story-map-modal"
      >
        <template #header>
          <span>Stage selection</span>
        </template>
        <story-chart v-if="showStageMap" :ep-name="stageMapEp"
          :focus-key="stageMapFocus" @update:value="selectStageFromMap" />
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
.drawer-toggle-setting {
  cursor: pointer;
}
.drawer-toggle-setting input {
  flex: none;
  width: auto;
  margin: 0;
}
.drawer-master-motion {
  color: #f0f0f2;
  font-weight: 600;
}
.drawer-motion-note {
  margin-top: -0.3em;
}
.drawer-setting-disabled {
  opacity: 0.45;
}

.drawer-setting-value {
  flex: none;
  min-width: 3.4em;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: #fdb300;
}
.drawer-appearance-heading {
  margin-top: 1em;
  padding-top: 0.7em;
  border-top: 1px solid #ffffff22;
  font-size: 0.68em;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #fdb300;
}
.drawer-font-setting select {
  flex: 1;
  min-width: 0;
  height: 2em;
  padding: 0 0.4em;
  background: #18181d;
  color: #f0f0f2;
  border: 1px solid #ffffff33;
  font-family: inherit;
  font-size: 1em;
}
.drawer-reset-appearance {
  margin: -0.1em 0 0.9em;
  padding: 0.28em 0.6em;
  background: transparent;
  color: #ffffff99;
  border: 1px solid #ffffff33;
  font-family: inherit;
  font-size: 0.7em;
  cursor: pointer;
}
.drawer-reset-appearance:hover {
  color: #fdb300;
  border-color: #fdb300aa;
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

.story-map-modal.n-card {
  background: #0b0b0d;
  border: 1px solid #ffffff14;
  max-width: calc(100vw - 16px);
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
@media (max-width: 900px), (pointer: coarse) {
  .story-map-modal.n-card {
    width: calc(100vw - 16px);
    margin: 8px;
  }
  .story-map-modal .n-card-header {
    padding: 10px 12px;
  }
  .story-map-modal .n-card__content {
    padding: 8px;
  }
}
</style>
