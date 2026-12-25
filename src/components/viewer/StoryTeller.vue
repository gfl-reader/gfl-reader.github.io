<script setup lang="ts">
import type { SelectLine, TextLine } from '@brocatel/mdc';
import {
  computed, nextTick, onMounted, onUnmounted, reactive, ref, watch,
} from 'vue';
import {
  ArrowForwardFilled, MusicNoteFilled, PlayCircleFilled, ScreenLockLandscapeFilled,
} from '@vicons/material';

import StoryScene from './StoryScene.vue';
import StoryVideoLayer from './StoryVideoLayer.vue';
import CommonEffectsLayer from './CommonEffectsLayer.vue';
import NativeCommonFxOverlay from './NativeCommonFxOverlay.vue';
import GlobalVisualEffectOverlay from './GlobalVisualEffectOverlay.vue';
import { NATIVE_FX } from '../../story/nativeCommonFx';
import {
  parseVisualDirective, type VisualEffectCommand,
} from '../../story/globalVisualEffects';
import {
  StoryInterpreter, type HistoryLine, type SpriteImage, type Tags,
} from '../../story/interpreter';
import { loadSettings, settings } from '../../story/settings';
import { gamepadStatus } from '../../story/gamepadStatus';
import { getPreloadedAudio } from '../../story/audio';
import { resolveMediaUrl } from '../../story/remote';
import { contextualRouteLabel, resolveRouteChoice } from '../../story/routeChoices';
import {
  backgroundMoveDurationMs, backgroundMoveTarget, getBackgroundMove,
  interpolateBackgroundMove, NATIVE_BACKGROUND_REST,
  sampleBackgroundMove, type BackgroundRectFrame, type BackgroundRectState,
} from '../../story/backgroundMoves';
import { parseCompiledSpriteToken, parseSpriteEffects } from '../../story/spriteTransforms';
import { nextCompiledFadeSuppression } from '../../story/contentFilters';
import {
  timelineCurrentIndex, timelineNodeWidthForViewport, timelineProgressWidth,
} from '../../story/timelineProgress';
import { defaultReaderTextHeight, readerUsesNormalizedLayout } from '../../story/readerLayout';
import {
  planPortraitDelayUpdate, portraitDelayKey, type PortraitDelayPending,
} from '../../story/portraitDelay';
import { nativeClipWallDuration, type NativeClipName } from '../../story/prologueEffects';
import { EYE_OPEN_DURATION_MS } from '../../story/eyeOpenEffect';
import { STORY_VIDEO_DEFINITIONS } from '../../story/pvCues';
import {
  StoryVideoRuntime, isStoryVideoSkippable, type StoryVideoRequest,
} from '../../story/storyVideoRuntime';
import { getEnabledPrefabAudioTriggers } from '../../story/globalSfxCoverage';
import { CgDelayGate, cgDelayGateMsFromDirective } from '../../story/cgDelayCues';
import {
  parseControllerShakeDirective, type ControllerShakeCommand,
} from '../../story/controllerShake';
import { parseNewShakeDirective } from '../../story/newShake';
import type { EventMediaLink } from '../../story/eventMedia';
import {
  flushProgress, getStoryProgress, loadProgress, progress,
  recordStoryState, setLastStory, setStoriesRead,
  type StoryProgress, type StorySnapshot,
} from '../../story/progress';

interface NextSuggestion {
  key: string;
  title: string;
  kind: 'continue' | 'chapter';
  sameChapter?: boolean;
  /** The player already picked this branch through an in-script route choice. */
  resolvedBranch?: boolean;
  /** An unread sibling branch should be read before entering the shared continuation. */
  alternativeBranch?: boolean;
  /** Every unread branch waiting at this convergence, topmost first. */
  alternativeBranches?: { key: string; title: string; label?: string }[];
  description?: string;
  /** Night Battle side chapter - optional content, shown blue. */
  nightStage?: boolean;
}

interface BranchChoice {
  key: string;
  title: string;
  description?: string;
  accent?: 'primary' | 'branch';
}

interface TimelinePart {
  key: string;
  title: string;
  status: 'unread' | 'reading' | 'read' | 'media';
  current?: boolean;
  /** Embedded PV or event ED node. */
  kind?: 'pv' | 'song';
}

const props = withDefaults(defineProps<{
  chunk?: string,

  loading?: boolean,
  menuButton?: boolean,
  /** Enables chapter/branch continuation and reading progress for this key. */
  navigationEnabled?: boolean,
  /** Stable key used to store progress. */
  storyKey?: string,
  /** Human readable title, shown in the resume and end panels. */
  storyTitle?: string,
  /** Short chapter label for the end panel, e.g. "Chapter 10.75 Continuum Turbulence". */
  chapterLabel?: string,
  /** Current section/story label for the end panel. */
  sectionLabel?: string,
  nextSuggestion?: NextSuggestion,
  nextChapter?: NextSuggestion,
  nextUnreadChapter?: NextSuggestion,
  nextNightStage?: NextSuggestion,
  branchChoices?: BranchChoice[],
  /** Offer to return to the branch split right at the story choice. */
  backToChoice?: BranchChoice,
  /** Offer to switch to the next storyline of the chapter. */
  nextStoryline?: BranchChoice,
  endTitleOverride?: string,
  chapterComplete?: boolean,
  timeline?: TimelinePart[],
  /** Event ED / PV links offered once the event is finished. */
  eventEndMedia?: EventMediaLink[],
  /** Only show the GFL2 sequel link at the very end of the main story. */
  showNextGame?: boolean,
  /** Whether reopening a story may offer to resume the saved position. */
  allowResume?: boolean,
  /** Language of the loaded story text. Defaults to the global setting. */
  storyLanguage?: 'en' | 'zh',
  /** Whether this chapter has a stage-selection branch map. */
  canOpenMap?: boolean,
  resetKeys?: string[],
  autoResume?: boolean,
  /** Restore the saved interpreter state at the last displayed choice. */
  resumeAtChoice?: boolean,
  /** Reopen the branch split at its saved end state (branch chooser). */
  resumeAtBranchEnd?: boolean,
}>(), {
  allowResume: true,
});

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'menu'): void,
  (event: 'home'): void,
  (event: 'navigate', key: string): void,
  (event: 'timeline-select', key: string): void,
  (event: 'open-map'): void,
  (event: 'resume-checked'): void,
  (event: 'story-loaded'): void,
  (event: 'option-selected', choice: { key: number; text: string }): void,
  (event: 'back-to-choice', key: string): void,
}>();

const story = new StoryInterpreter();
let backgroundMusic: HTMLAudioElement | null = null;
const playingEffects = new Set<HTMLAudioElement>();
let disposed = false;
let loadGeneration = 0;
function stopAllAudio() {
  backgroundMusic?.pause();
  backgroundMusic = null;
  Array.from(playingEffects).forEach((player) => player.pause());
  playingEffects.clear();
}
const background = ref('');
const classes = ref<string[]>([]);
/** A native mask/white overlay owns this turn's fade; skip the legacy CSS fade. */
const suppressCompiledClassFade = ref(false);
const style = ref<string>('cover');
const narrator = ref('');
const narratorColor = ref('');
const narratorHtml = computed(() => `<span style="color: ${narratorColor.value}">${narrator.value}</span>`);
const sprites = ref<SpriteImage[]>([]);
/**
 * Sprites actually committed to the stage. Equal to `sprites` except while an
 * existing portrait's native PicDelay is holding its previous visual/focus.
 */
const presentedSprites = ref<SpriteImage[]>([]);
/** Portrait keys currently showing their previous line's sprite and tint. */
const heldPortraitKeys = ref<string[]>([]);
const pendingPortraitDelays = new Map<string, {
  timer: ReturnType<typeof setTimeout>;
  entry: PortraitDelayPending<SpriteImage>;
}>();
let portraitDelayGeneration = 0;
const remote = ref<Set<string>>(new Set<string>());
const text = ref('');
/** Bumped only when a real visible dialogue line starts a new presentation. */
const lineRevision = ref(0);
const ended = ref(false);
const auto = ref(false);
const preloading = ref(false);
const nodeTransitionActive = ref(false);
/** Input is locked from the moment a node swap starts until its first turn is shown. */
const navigationPending = ref(false);
const options = ref<SelectLine['select']>([]);
const history: HistoryLine[] = [];
let startTime = 0;
let lastBGM = '';

function hashString(value: string) {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33 + value.charCodeAt(i)) % 4294967296;
  }
  return hash.toString(36);
}

const viewerKey = ref('@viewer');
const storyKey = computed(() => props.storyKey ?? viewerKey.value);
const storyLanguage = computed(() => props.storyLanguage ?? settings.language);
const loadedStoryKey = ref('');
const storyLoaded = ref(false);
const canPersist = ref(false);
const resumeRecord = ref<StoryProgress>();
const showResumePrompt = ref(false);
const endPanelDismissed = ref(false);
// Purely a look-at-the-sprite toggle for the current part: never persisted
// and reset whenever another story/chapter part loads.
const hideText = ref(false);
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

const displayedOptions = computed<SelectLine['select']>(() => (
  options.value.map((entry) => {
    const original = stripHtml(entry.option?.text ?? '');
    const decision = resolveRouteChoice(loadedStoryKey.value, original);
    if (!decision?.targetKey) {
      return entry;
    }
    const label = contextualRouteLabel(loadedStoryKey.value, decision.targetKey, original);
    return label === original
      ? entry
      : { ...entry, option: { ...entry.option, text: label } };
  }) as SelectLine['select']
));

/** The Brocatel compiler escapes Markdown punctuation in its Lua output. */
function cleanStoryText(html: string) {
  return html.replace(/\\([\\`*_{}[\]()#+\-.!>~&|])/g, '$1');
}

/** Plain visible text, used to tell real story lines from staging-only blanks. */
function visibleStoryText(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').replace(/\u200b/g, '').trim();
}

/** Cancel every pending PicDelay hold; stale timers become inert. */
function clearPortraitDelayTimers() {
  portraitDelayGeneration += 1;
  pendingPortraitDelays.forEach(({ timer }) => clearTimeout(timer));
  pendingPortraitDelays.clear();
  if (heldPortraitKeys.value.length > 0) {
    heldPortraitKeys.value = [];
  }
}

function commitPortraitDelay(entry: PortraitDelayPending<SpriteImage>) {
  const next = presentedSprites.value.slice();
  const index = next.findIndex((sprite, i) => (
    portraitDelayKey(sprite, i) === entry.key
  ));
  if (index === -1) {
    return;
  }
  next[index] = entry.to;
  presentedSprites.value = next;
  heldPortraitKeys.value = heldPortraitKeys.value.filter((key) => key !== entry.key);
}

function schedulePortraitDelay(entry: PortraitDelayPending<SpriteImage>) {
  const generation = portraitDelayGeneration;
  const timer = setTimeout(() => {
    pendingPortraitDelays.delete(entry.key);
    if (disposed || generation !== portraitDelayGeneration) {
      return;
    }
    commitPortraitDelay(entry);
  }, entry.delayMs);
  pendingPortraitDelays.set(entry.key, { timer, entry });
}

/**
 * Native PicDelay (AVGEffect type 30): an existing portrait keeps its old
 * visual and focus/tint for the delay, then UpdatePic applies the whole new
 * state atomically. Newly entering portraits update immediately. Called for
 * every sprite-list change, so any prior holds are dropped/re-planned from
 * the currently presented stage and can never leave a portrait stuck.
 */
function presentSpriteUpdate(incoming: SpriteImage[]) {
  clearPortraitDelayTimers();
  const plan = planPortraitDelayUpdate(presentedSprites.value, incoming, {
    animatePortraits: settings.animatePortraits,
    reduceMotion: settings.reduceMotion,
    animationSpeed: settings.animationSpeed,
  });
  presentedSprites.value = plan.shown;
  heldPortraitKeys.value = plan.pending.map((entry) => entry.key);
  plan.pending.forEach(schedulePortraitDelay);
}

/** Reduced motion / disabled portrait animation skips the hold immediately. */
function flushPendingPortraitDelays() {
  if (pendingPortraitDelays.size === 0) {
    return;
  }
  const entries = [...pendingPortraitDelays.values()].map(({ entry }) => entry);
  portraitDelayGeneration += 1;
  pendingPortraitDelays.forEach(({ timer }) => clearTimeout(timer));
  pendingPortraitDelays.clear();
  entries.forEach(commitPortraitDelay);
}

function resetSpritePresentation(next: SpriteImage[]) {
  clearPortraitDelayTimers();
  presentedSprites.value = next;
}

const showingHistory = ref<HistoryLine[]>();
function showHistory() {
  if (showingHistory.value) {
    showingHistory.value = undefined;
    return;
  }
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
  if (!newClasses.includes('fade-in')) {
    suppressCompiledClassFade.value = false;
  }
}

function updateAudio(audio: string) {
  if (disposed) {
    return;
  }
  const control = audio.toLowerCase();
  if (control === '/audio/bgm/bgm_pause.m4a' && backgroundMusic !== null) {
    startTime = backgroundMusic.currentTime;
  }
  if (control !== '/audio/bgm/bgm_pause.m4a' && control !== '/audio/bgm/bgm_unpause.m4a') {
    lastBGM = audio;
  }
  if (backgroundMusic !== null) {
    backgroundMusic.pause();
    backgroundMusic = null;
  }
  if (audio !== '') {
    if (control === '/audio/bgm/bgm_unpause.m4a') {
      backgroundMusic = getPreloadedAudio(resolveMediaUrl(lastBGM))
        ?? new Audio(resolveMediaUrl(lastBGM));
      backgroundMusic.currentTime = startTime;
    } else {
      // Reuse the preloaded element: the file is already buffered, so music
      // starts without the mobile stutter caused by loading it on demand.
      backgroundMusic = getPreloadedAudio(resolveMediaUrl(audio))
        ?? new Audio(resolveMediaUrl(audio));
      try {
        backgroundMusic.currentTime = 0;
      } catch (_) { /* not loaded yet */ }
    }
    backgroundMusic.loop = true;
    backgroundMusic.volume = settings.volume;
    try {
      backgroundMusic.play();
    } catch (_) { /* empty */ }
  }
}

function playAudio(audio: string) {
  if (disposed) {
    return;
  }
  // Normalize malformed nested-tag paths and case mismatches recovered from
  // the raw scripts so deployed case-sensitive hosts find the valid file.
  let normalizedAudio = audio.replace(/<[^>]*>/g, '');
  if (normalizedAudio.endsWith('/Runstep.m4a')) {
    normalizedAudio = `${normalizedAudio.slice(0, -'Runstep.m4a'.length)}RunStep.m4a`;
  } else if (normalizedAudio.endsWith('/AVG_Gray_Hand_Mech.m4a')) {
    normalizedAudio = `${normalizedAudio.slice(0, -'AVG_Gray_Hand_Mech.m4a'.length)}AVG_Grey_Hand_Mech.m4a`;
  }
  const url = resolveMediaUrl(normalizedAudio);
  const cached = getPreloadedAudio(url);
  // Clone so overlapping sound effects do not cut each other off; the source
  // file is already in the browser cache.
  const sePlayer = cached ? cached.cloneNode(true) as HTMLAudioElement : new Audio(url);
  sePlayer.loop = false;
  sePlayer.volume = settings.volume;
  playingEffects.add(sePlayer);
  const release = () => {
    playingEffects.delete(sePlayer);
    sePlayer.removeEventListener('ended', release);
    sePlayer.removeEventListener('error', release);
  };
  sePlayer.addEventListener('ended', release, { once: true });
  sePlayer.addEventListener('error', release, { once: true });
  try {
    const playback = sePlayer.play();
    playback?.catch(release);
  } catch (_) {
    release();
  }
}

function updateLine(line: string, tags: Tags) {
  narrator.value = toText(tags.narrator ?? '');
  const color = (tags.color ?? '').replace('\\', '');
  narratorColor.value = color;
  if (tags.sprites !== undefined) {
    const nextSprites = tags.sprites.split('|').map(toText)
      .map((s) => {
        const { name, variant: n, effectsRaw: effects } = parseCompiledSpriteToken(s);
        const image = s === '' ? null : story.getImage(`${name}/${n}`);
        if (!effects || effects === '') {
          return image;
        }
        const parsed = parseSpriteEffects(effects);
        return {
          ...image,
          effects: parsed.names,
          ...(parsed.scale !== undefined ? { scale: parsed.scale } : {}),
          ...(parsed.position !== undefined ? { layoutPosition: parsed.position } : {}),
        };
      })
      .filter((s) => s) as SpriteImage[];
    sprites.value = nextSprites;
    presentSpriteUpdate(nextSprites);
  }
  if (tags.remote !== undefined) {
    remote.value = new Set(tags.remote.split('|').map(toText));
  }
  const cleaned = cleanStoryText(line);
  text.value = cleaned;
  history.push({
    narrator: narrator.value,
    narratorColor: color,
    line: cleaned,
  });
  lineRevision.value += 1;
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
    sprites: sprites.value.map((s) => ({
      key: s.id,
      effects: s.effects,
      ...(typeof s.scale === 'number' && s.scale > 0 ? { scale: s.scale } : {}),
      ...(s.layoutPosition ? { layoutPosition: s.layoutPosition } : {}),
    })),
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
    const save = story.saveState();
    const snapshot = makeSnapshot();
    const savedHistory = history.map((line) => ({ ...line }));
    recordStoryState(loadedStoryKey.value, {
      save,
      snapshot,
      history: savedHistory,
      language: storyLanguage.value,
      checkpoint: snapshot.options.length > 0 ? {
        save,
        snapshot,
        history: savedHistory,
        language: storyLanguage.value,
      } : undefined,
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

let autoHandle: ReturnType<typeof setTimeout> | undefined;
function cancelAuto() {
  if (autoHandle !== undefined) {
    clearTimeout(autoHandle);
    autoHandle = undefined;
  }
}

function maybeAutoAdvance() {
  if (!props.navigationEnabled || !auto.value) {
    return;
  }
  const resolvedBranch = props.nextSuggestion?.resolvedBranch === true;
  if (!props.nextSuggestion
    || props.nextSuggestion.alternativeBranch
    || ((props.branchChoices?.length ?? 0) > 1 && !resolvedBranch)) {
    auto.value = false;
    return;
  }
  const target = props.nextSuggestion.key;
  cancelAuto();
  autoHandle = setTimeout(() => {
    autoHandle = undefined;
    if (auto.value) {
      navigationPending.value = true;
      emit('navigate', target);
    }
  }, settings.autoDelay * 1000 + 600);
}

const backgroundRect = ref<BackgroundRectState | null>(null);
const backgroundController = ref<BackgroundRectFrame>({ ...NATIVE_BACKGROUND_REST });
let backgroundMoveFrame: number | undefined;
/** Final rect of the active background move, applied if reduced motion interrupts it. */
let backgroundMoveTargetRect: BackgroundRectState | null = null;
const cgSpark = ref(false);
const cgSparkDelay = ref(0);
const cgSparkKey = ref(0);
const cgScratch = ref(false);
const cgFrame = ref(false);
const cgPan = ref(false);
const cgPanKey = ref(0);
const visualFxCommand = ref<VisualEffectCommand | null>(null);
const visualFxReset = ref(0);
let visualFxSeq = 0;
const fxClips = ref<{ name: string; speed: number; revision: number; delaySeconds?: number }[]>([]);
const controllerShakeCommand = ref<ControllerShakeCommand | null>(null);
let controllerShakeRevision = 0;
let fxRevision = 0;
let pendingBoxGoneClips: { name: string; speed: number }[] = [];
let pendingFxGateMs = 0;
let pendingFxDisplayGateMs = 0;
let nativeMaskCueOnTurn = false;
/** Unscaled <CGDelay> (type 31) hold for the outgoing displayed line. */
const cgDelayGate = new CgDelayGate();
let currentCgDelayGateMs = 0;

function queueFxClip(name: string, speed: number, delaySeconds = 0) {
  if (!['Shake', 'Fire', 'RunFast', 'BlackScale', 'BlackMask1', 'BlackMask2',
    'BlackPoint1', 'BlackPoint2'].includes(name)) {
    return;
  }
  fxRevision += 1;
  fxClips.value = [...fxClips.value, {
    name, speed: Number(speed) || 1, revision: fxRevision, delaySeconds,
  }];
  const motionOn = !settings.reduceMotion && settings.animationSpeed > 0;
  const wallMs = (clipName: NativeClipName, clipSpeed = 1) => (
    nativeClipWallDuration(clipName, clipSpeed) * 1000 * (100 / settings.animationSpeed)
  );
  if (name === 'RunFast' && motionOn) {
    pendingFxGateMs = wallMs('RunFast', Number(speed) || 1);
  }
  if (name === 'BlackPoint1' && motionOn) {
    // Native listEffect1 at box-gone blocks loading the next raw line while
    // the first halftone panel wipes the old scene to black. In the prologue
    // Fire is queued immediately before it on the same staging line.
    const fireMs = fxClips.value.slice(-2, -1).some((clip) => clip.name === 'Fire')
      ? wallMs('Fire', 1) : 0;
    pendingFxGateMs = wallMs('BlackPoint1', Number(speed) || 1) + fireMs;
  }
  if (name === 'BlackPoint2' && motionOn) {
    // The second panel starts with the new background visible underneath,
    // but the following dialogue textbox waits for the reveal to finish.
    pendingFxDisplayGateMs = wallMs('BlackPoint2', Number(speed) || 1);
  }
}

function applyAvgAnimTag(raw: string) {
  const key = loadedStoryKey.value || storyKey.value;
  const specialized = ['startavg/start0.txt', '0-4-1.txt', '8-1-2e.txt'].includes(key);
  raw.split(';').forEach((entry) => {
    const [clip, speed, delay] = entry.split(',');
    // These stories inject the native clip sequence explicitly in
    // injectCgEffectTags (including prologue Fire + BlackPoint1/2). The generic
    // global avg_anim data overlaps those lines and would queue duplicates.
    if (specialized) {
      return;
    }
    // BlackMask1 ends fully opaque and hands off to gameplay in the native
    // client. The reader has no gameplay scene to return from, so keep those
    // permanent fade-to-black end markers from covering the story.
    const valid = ['Shake', 'Fire', 'RunFast', 'BlackScale', 'BlackMask2',
      'BlackPoint1', 'BlackPoint2'].includes(clip);
    if (!valid) {
      return;
    }
    if (/^(BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(clip)) {
      nativeMaskCueOnTurn = true;
    }
    // Native listEffect1 at box-gone; all other global cue clips are lineStart.
    if (['RunFast', 'BlackPoint1'].includes(clip)) {
      pendingBoxGoneClips.push({
        name: clip, speed: Number(speed) || 1,
      });
    } else {
      queueFxClip(clip, Number(speed) || 1, Number(delay) || 0);
    }
  });
}

function flushBoxGoneClips() {
  const clips = pendingBoxGoneClips;
  pendingBoxGoneClips = [];
  clips.forEach(({ name, speed }) => queueFxClip(name, speed));
}

/**
 * Native `<震屏3>` (AVGEffect type 36, listEffect3): the same background-only
 * Animator `Shake` clip as 震屏, released after listEffect2/portrait effects.
 * Reuse the existing fx clip queue; ordinary 震屏 stays owned by avg_anim.
 */
function applyNewShakeTag(raw: string) {
  parseNewShakeDirective(raw).forEach(() => {
    queueFxClip('Shake', 1, 0);
  });
}
const eyeOpenRevision = ref(0);
let fxGateTimer: ReturnType<typeof setTimeout> | undefined;
let fxGateResolve: (() => void) | undefined;
const videoRuntime = reactive(new StoryVideoRuntime());
const activeVideo = computed(() => videoRuntime.active?.video ?? null);
const videoSkippable = computed(() => (
  isStoryVideoSkippable(activeVideo.value, STORY_VIDEO_DEFINITIONS)
));
const commonFxCodes = ref<string[]>([]);
const nativeFxFallbackCodes = ref<string[]>([]);
const nativeFxCodes = computed(() => commonFxCodes.value.filter((code) => code in NATIVE_FX));
const proceduralFxCodes = computed(() => commonFxCodes.value.filter((code) => (
  !(code in NATIVE_FX) || nativeFxFallbackCodes.value.includes(code)
)));
function onNativeFxFallback(code: string) {
  if (!nativeFxFallbackCodes.value.includes(code)) {
    nativeFxFallbackCodes.value = [...nativeFxFallbackCodes.value, code];
  }
}
function waitForVideo(): Promise<void> {
  return videoRuntime.wait();
}

function playPrefabAudioTriggers(effect: string) {
  if (!videoRuntime.claimAudioTriggers(effect)) {
    return;
  }
  getEnabledPrefabAudioTriggers()
    .filter((trigger) => trigger.effect === effect && trigger.playOnStart
      && trigger.assetStatus === 'played')
    .forEach((trigger) => {
      setTimeout(() => playAudio(`/audio/se/${trigger.code}.m4a`), trigger.delay * 1000);
    });
}

function closeStoryVideo() {
  videoRuntime.finish();
}

function onNativeVideoStart(request: StoryVideoRequest) {
  // Playback itself (and its muted fallback) lives in the shared overlay;
  // StoryTeller only owns the native prefab start-AudioTriggers.
  playPrefabAudioTriggers(request.video);
}

function clearFxGate() {
  if (fxGateTimer !== undefined) {
    clearTimeout(fxGateTimer);
    fxGateTimer = undefined;
  }
  const resolve = fxGateResolve;
  fxGateResolve = undefined;
  resolve?.();
}

function waitFxGate(durationMs: number): Promise<void> {
  clearFxGate();
  return new Promise((resolve) => {
    fxGateResolve = resolve;
    fxGateTimer = setTimeout(() => {
      fxGateTimer = undefined;
      const done = fxGateResolve;
      fxGateResolve = undefined;
      done?.();
    }, durationMs);
  });
}

function resetCgEffects() {
  cgDelayGate.cancel();
  currentCgDelayGateMs = 0;
  clearFxGate();
  // End/error/skip/reset/unmount all close the movie and release wait=1.
  // Non-blocking videos have no waiting resolver but still own the overlay.
  closeStoryVideo();
  pendingBoxGoneClips = [];
  commonFxCodes.value = [];
  nativeFxFallbackCodes.value = [];
  pendingFxGateMs = 0;
  pendingFxDisplayGateMs = 0;
  suppressCompiledClassFade.value = false;
  nativeMaskCueOnTurn = false;
  cgScratch.value = false;
  cgFrame.value = false;
  cgPan.value = false;
  visualFxCommand.value = null;
  visualFxReset.value += 1;
  cgSpark.value = false;
  cgSparkDelay.value = 0;
  fxClips.value = [];
  controllerShakeCommand.value = null;
  eyeOpenRevision.value = 0;
}

/** Native AVGBackgroundController.ControlledShake (AVGEffect type 40). */
function applyControllerShakeTag(raw: string) {
  const cues = parseControllerShakeDirective(raw);
  if (cues.length === 0) return;
  controllerShakeRevision += 1;
  controllerShakeCommand.value = { revision: controllerShakeRevision, cues };
}

/** Apply cue directives carried on compiled lines (Spark only; CG5 border/pan are CSS). */
function applyCgEffectTag(raw: string) {
  // Markdown escapes punctuation/underscores inside directives
  // (`common\_fx\:CJ\_rain`); unescape before splitting cue parameters.
  raw.replace(/\\(.)/g, '$1').split(';').forEach((entry) => {
    const [kind, delay] = entry.split(',');
    if (kind.startsWith('se:')) {
      const file = kind.slice(3);
      if (/^[A-Za-z0-9_]+$/.test(file)) {
        playAudio(`/audio/se/${file}.m4a`);
      }
    } else if (kind === 'spark-start') {
      cgSparkDelay.value = Number(delay) || 0;
      cgSpark.value = true;
      cgSparkKey.value += 1;
    } else if (kind === 'spark-stop') {
      cgSpark.value = false;
    } else if (kind === 'scratch-start') {
      cgScratch.value = true;
    } else if (kind === 'scratch-stop') {
      cgScratch.value = false;
    } else if (kind === 'frame-start') {
      cgFrame.value = true;
    } else if (kind === 'frame-stop') {
      cgFrame.value = false;
      cgPan.value = false;
    } else if (kind === 'pan-start') {
      cgPan.value = true;
      cgPanKey.value += 1;
    } else if (kind === 'eye-open') {
      nativeMaskCueOnTurn = true;
      eyeOpenRevision.value += 1;
      if (!settings.reduceMotion && settings.animationSpeed > 0) {
        // Hold the tagged dialogue turn (portrait + textbox) until the eyelids
        // finish opening; advancing skips the clip and shows that turn.
        pendingFxDisplayGateMs = Math.max(
          pendingFxDisplayGateMs,
          EYE_OPEN_DURATION_MS * (100 / settings.animationSpeed),
        );
      }
    } else if (kind.startsWith('clip:')) {
      const [, name, speed] = kind.split(':');
      if (/^(BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(name)) {
        nativeMaskCueOnTurn = true;
      }
      queueFxClip(name, Number(speed) || 1);
    } else if (kind.startsWith('visual:')) {
      nativeMaskCueOnTurn = true;
      visualFxSeq += 1;
      const command = parseVisualDirective(entry, visualFxSeq);
      if (command) {
        visualFxCommand.value = command;
      }
    } else if (kind.startsWith('video:')) {
      // Native wait=1 holds following AVG lines; ink transitions proceed.
      videoRuntime.startFromDirective(entry);
    } else if (kind.startsWith('common_fx:')) {
      const [, code] = kind.split(':');
      if (/^[A-Za-z0-9_]+$/.test(code)) {
        if (code.endsWith('_destroy')) {
          const base = code.slice(0, -8);
          commonFxCodes.value = commonFxCodes.value.filter((codeName) => codeName !== base);
        } else {
          commonFxCodes.value = [...commonFxCodes.value, code];
          playPrefabAudioTriggers(code);
        }
      }
    } else if (kind.startsWith('sfx_drop:')) {
      const encoded = kind.slice('sfx_drop:'.length);
      try {
        const value = decodeURIComponent(encoded);
        const path = value.startsWith('/audio/se/') ? value : `/audio/se/${value}.m4a`;
        playAudio(path);
      } catch {
        // Ignore malformed supplementary paths; the primary :se[] is intact.
      }
    }
  });
}

function resetBackgroundMove() {
  if (backgroundMoveFrame !== undefined) {
    cancelAnimationFrame(backgroundMoveFrame);
    backgroundMoveFrame = undefined;
  }
  backgroundMoveTargetRect = null;
  backgroundRect.value = null;
  backgroundController.value = { ...NATIVE_BACKGROUND_REST };
}

/** Native AVGBackgroundController.BackgroundMovement (AVGEffect type 41). */
function triggerBackgroundMove(occurrence: number) {
  const move = getBackgroundMove(loadedStoryKey.value || storyKey.value, occurrence);
  if (!move) {
    return;
  }
  if (backgroundMoveFrame !== undefined) {
    cancelAnimationFrame(backgroundMoveFrame);
    backgroundMoveFrame = undefined;
  }
  backgroundMoveTargetRect = null;
  const from = { ...backgroundController.value };
  const playbackOptions = {
    reduceMotion: settings.reduceMotion,
    animationSpeed: settings.animationSpeed,
  };
  if (backgroundMoveDurationMs(move, playbackOptions) <= 0) {
    const target = backgroundMoveTarget(move);
    backgroundController.value = {
      pivotX: target.pivotX, pivotY: target.pivotY, sizeDelta: target.sizeDelta,
    };
    backgroundRect.value = target;
    return;
  }
  backgroundRect.value = interpolateBackgroundMove(move, 0, from);
  backgroundMoveTargetRect = backgroundMoveTarget(move);
  const started = performance.now();
  const step = (now: number) => {
    const sample = sampleBackgroundMove(move, now - started, { ...playbackOptions, from });
    backgroundController.value = {
      pivotX: sample.state.pivotX,
      pivotY: sample.state.pivotY,
      sizeDelta: sample.state.sizeDelta,
    };
    backgroundRect.value = sample.state;
    if (sample.done) {
      backgroundMoveFrame = undefined;
      backgroundMoveTargetRect = null;
      const target = backgroundMoveTarget(move);
      backgroundController.value = {
        pivotX: target.pivotX, pivotY: target.pivotY, sizeDelta: target.sizeDelta,
      };
      backgroundRect.value = target;
    } else {
      backgroundMoveFrame = requestAnimationFrame(step);
    }
  };
  backgroundMoveFrame = requestAnimationFrame(step);
}

/** Reduced-motion master switch: stop an in-flight background move at its final pose. */
function finishBackgroundMoveForReducedMotion() {
  const target = backgroundMoveTargetRect;
  if (backgroundMoveFrame !== undefined) {
    cancelAnimationFrame(backgroundMoveFrame);
    backgroundMoveFrame = undefined;
  }
  backgroundMoveTargetRect = null;
  if (!target) {
    return;
  }
  backgroundController.value = {
    pivotX: target.pivotX, pivotY: target.pivotY, sizeDelta: target.sizeDelta,
  };
  backgroundRect.value = target;
}

async function nextLine(option?: number) {
  if (showingHistory.value) {
    return;
  }
  if (option === undefined && options.value.length > 0) {
    return;
  }
  if (option !== undefined && options.value.length > 0) {
    const chosen = options.value.find((entry) => entry.key === option);
    if (chosen) {
      emit('option-selected', {
        key: chosen.key,
        text: stripHtml(chosen.option?.text ?? ''),
      });
    }
  }

  let lineCgDelayGateMs = 0;
  currentCgDelayGateMs = 0;
  nativeMaskCueOnTurn = false;
  // Do not wipe a still-running full-stage white mask on advance: the overlay
  // is driven by visualFxCommand and the matching white-out clears it. Clearing
  // here wipes an opaque white-in mask before its white-out runs.
  // Advancing skips any still-running background controller shake cleanly.
  scene.value?.cancelControllerShake?.();
  let l = story.next(option);
  pendingFxGateMs = 0;
  while (l) {
    if ((l as SelectLine).select) {
      const line = l as SelectLine;
      navigationPending.value = false;
      suppressCompiledClassFade.value = false;
      options.value = line.select;
      // Persist the exact interpreter state while the choice is on screen so
      // "back to the choice" can restore it even after this file is finished.
      saveProgressNow();
      afterAdvance();
      visualFxCommand.value = null;
      return;
    }
    options.value = [];

    const line = l as TextLine;
    const tags = line.tags as Tags;
    const moveOccurrence = Number((tags as Tags & { bg_move?: string }).bg_move);
    if (Number.isFinite(moveOccurrence) && moveOccurrence > 0) {
      triggerBackgroundMove(moveOccurrence);
    }
    const cgEffectTag = (tags as Tags & { cg_effect?: string }).cg_effect;
    if (cgEffectTag) {
      applyCgEffectTag(cgEffectTag);
    }
    const avgAnimTag = (tags as Tags & { avg_anim?: string }).avg_anim;
    if (avgAnimTag) {
      applyAvgAnimTag(avgAnimTag);
    }
    const newShakeTag = (tags as Tags & { new_shake?: string }).new_shake;
    if (newShakeTag) {
      applyNewShakeTag(newShakeTag);
    }
    const cgDelayTag = (tags as Tags & { cg_delay?: string }).cg_delay;
    if (cgDelayTag) {
      lineCgDelayGateMs = Math.max(
        lineCgDelayGateMs,
        cgDelayGateMsFromDirective(cgDelayTag),
      );
    }
    const ctrlShakeTag = (tags as Tags & { ctrl_shake?: string }).ctrl_shake;
    if (ctrlShakeTag) {
      applyControllerShakeTag(ctrlShakeTag);
    }
    if (pendingFxGateMs > 0) {
      const gateMs = pendingFxGateMs;
      pendingFxGateMs = 0;
      const gateGeneration = loadGeneration;
      // Native Effect1FinishHandle: RunFast starts at box-gone and gates the
      // following script node, so the old backdrop stays frozen and zoomed
      // until the effect has completed (or the reader advances to skip it).
      // eslint-disable-next-line no-await-in-loop
      await waitFxGate(gateMs);
      if (disposed || gateGeneration !== loadGeneration) {
        return;
      }
    }
    if (videoRuntime.blocksNextLine) {
      const videoGeneration = loadGeneration;
      // Native wait=1 cutscene: hold the following script lines until the
      // movie ends. Space/advance is allowed to skip it in the reader.
      // eslint-disable-next-line no-await-in-loop
      await waitForVideo();
      if (disposed || videoGeneration !== loadGeneration) {
        return;
      }
    }
    const cgSeTag = (tags as Tags & { cg_se?: string }).cg_se;
    if (cgSeTag && /^[A-Za-z0-9_]+$/.test(cgSeTag)) {
      playAudio(`/audio/se/${cgSeTag}.m4a`);
    }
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
    } else if (visibleStoryText(line.text) !== '') {
      // Staging-only blank lines at the end of a file are not reader turns.
      // Leave the last real line untouched so the completion panel appears
      // over it, instead of over an extra empty click or a wiped-out text box.
      if (pendingFxDisplayGateMs > 0) {
        const gateMs = pendingFxDisplayGateMs;
        pendingFxDisplayGateMs = 0;
        const gateGeneration = loadGeneration;
        // eslint-disable-next-line no-await-in-loop
        await waitFxGate(gateMs);
        if (disposed || gateGeneration !== loadGeneration) {
          return;
        }
      }
      // Native CGDelay type31: leaving this displayed turn waits max(2*d)
      // unscaled real time after its box-disappear animation completes.
      currentCgDelayGateMs = lineCgDelayGateMs;
      suppressCompiledClassFade.value = nextCompiledFadeSuppression(
        suppressCompiledClassFade.value,
        classes.value.includes('fade-in'),
        nativeMaskCueOnTurn,
      );
      navigationPending.value = false;
      updateLine(line.text, tags);
      afterAdvance();
      return;
    }
    if (lineCgDelayGateMs > 0) {
      const gateMs = lineCgDelayGateMs;
      lineCgDelayGateMs = 0;
      const gateGeneration = loadGeneration;
      // A raw AVG node can span several compiled lines (staging-only chunks or
      // trailing blank lines). Its CGDelay belongs to the node's last compiled
      // line; when that chunk is not a displayed turn the gate still starts at
      // the previous box-disappear end and holds the next turn.
      // eslint-disable-next-line no-await-in-loop
      const outcome = await cgDelayGate.wait(gateMs);
      if (outcome === 'cancelled' || disposed || gateGeneration !== loadGeneration) {
        return;
      }
    }
    l = story.next();
  }
  visualFxCommand.value = null;
  options.value = [];
  // Keep the final prose on screen behind the completion panel. Only use the
  // generic placeholder for a file that never produced visible text.
  if (visibleStoryText(text.value) === '') {
    text.value = '<i>End of story</i>';
  }
  ended.value = true;
  suppressCompiledClassFade.value = false;
  navigationPending.value = false;
  if (canPersist.value) {
    saveProgressNow();
  }
  afterAdvance();
  // A linear chapter (including nested sequential trees) rolls directly into
  // its next node. Real branch points have no suggestion/picker instead, and
  // chapter boundaries keep their completion card.
  const branches = props.branchChoices?.length ?? 0;
  if (props.navigationEnabled && !auto.value && props.nextSuggestion
    && !props.nextSuggestion.alternativeBranch
    && props.nextSuggestion.sameChapter
    && (branches <= 1 || props.nextSuggestion.resolvedBranch === true)) {
    navigationPending.value = true;
    emit('navigate', props.nextSuggestion.key);
    return;
  }
  maybeAutoAdvance();
}

/** Read ahead to the next rendered PROSE turn without consuming story state. */
function peekNextNarrator(): string | null {
  let saved: string | undefined;
  try {
    saved = story.saveState();
    for (let guard = 0; guard < 100; guard += 1) {
      const next = story.next();
      if (!next || (next as SelectLine).select) {
        return null;
      }
      const line = next as TextLine;
      if (visibleStoryText(line.text ?? '') !== '') {
        return toText((line.tags as Tags).narrator ?? '').trim();
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    if (saved !== undefined) {
      story.loadState(saved);
    }
  }
}

/**
   * Peek ahead through non-displayed lines (staging/directives/background) to
   * check whether the next prose turn is preceded by a scene change: a
   * background swap or a visual mask/clip effect. When a scene change is
   * pending the dialog must collapse so the transition (white screen, new
   * background, mask clear) is visible behind a hidden textbox instead of
   * being hidden under a kept-open box.
   */
function peekNextLineHasSceneChange(): boolean {
  let saved: string | undefined;
  try {
    saved = story.saveState();
    for (let guard = 0; guard < 100; guard += 1) {
      const next = story.next();
      if (!next || (next as SelectLine).select) {
        return false;
      }
      const line = next as TextLine;
      const tags = line.tags as Tags;
      if (tags.background !== undefined) {
        return true;
      }
      const cgEffect = (tags as Tags & { cg_effect?: string }).cg_effect;
      if (cgEffect && /(visual:|clip:BlackMask|clip:BlackPoint)/.test(cgEffect)) {
        return true;
      }
      if (visibleStoryText(line.text ?? '') !== '') {
        return false;
      }
    }
    return false;
  } catch {
    return false;
  } finally {
    if (saved !== undefined) {
      story.loadState(saved);
    }
  }
}

function dialogMotionEnabled() {
  return settings.animateTextbox
    && !settings.reduceMotion
    && settings.animationSpeed > 0;
}

/**
 * Native CGDelay gate: after the outgoing DialogueBoxDisappear animation ends
 * (or immediately when motion is disabled), hold the next line for max(2*d)
 * unscaled real time. Space/click during the hold skips it (requestNextLine);
 * reset/unmount cancels without advancing. Animation speed never scales it.
 */
function advanceAfterDialogHide(option?: number) {
  const gateMs = currentCgDelayGateMs;
  currentCgDelayGateMs = 0;
  if (!(gateMs > 0)) {
    nextLine(option);
    return;
  }
  const gateGeneration = loadGeneration;
  cgDelayGate.wait(gateMs).then((outcome) => {
    if (outcome === 'cancelled' || disposed || gateGeneration !== loadGeneration) {
      return;
    }
    nextLine(option);
  });
}

/**
 * Player/auto advance runs the native box disappear first, then loads the
 * next line which triggers its reveal. Motion-disabled settings advance
 * immediately; any click/Space while hiding skips straight to the next line.
 */
function requestNextLine(option?: number) {
  // The log is modal for reading progression: Space/click/auto must neither
  // advance the script nor dismiss it. Only the LOG toggle closes the log.
  if (showingHistory.value) {
    cancelAuto();
    return;
  }
  // Key repeat from holding Space must never advance the outgoing or incoming
  // node while it is being replaced. Unlock only when the new first turn (or
  // a writer's choice) is actually committed to the scene.
  if (navigationPending.value || preloading.value || props.loading
    || nodeTransitionActive.value) {
    return;
  }
  if (activeVideo.value || videoRuntime.waiting) {
    // The opaque movie stage owns advance input: Space/Enter/auto dismiss the
    // overlay instead of advancing dialogue hidden underneath it.
    closeStoryVideo();
    return;
  }
  // Any advance during a presentation animation skips the remaining motion
  // immediately. Box-less gates keep the outgoing box hidden and the pending
  // next turn then runs its ordinary reveal.
  scene.value?.skipPresentationAnimation();
  if (fxGateResolve) {
    clearFxGate();
    return;
  }
  if (cgDelayGate.pending) {
    // Advancing during the native CGDelay hold skips the remaining wall-clock
    // wait and lets the already-pending next line continue.
    cgDelayGate.skip();
    return;
  }
  if (ended.value || !dialogMotionEnabled()) {
    flushBoxGoneClips();
    advanceAfterDialogHide(option);
    return;
  }
  const sceneRef = scene.value;
  if (!sceneRef?.playDialogHide) {
    flushBoxGoneClips();
    advanceAfterDialogHide(option);
    return;
  }
  if (pendingBoxGoneClips.length === 0) {
    // A pending scene change (background swap or visual/mask effect) means the
    // dialog must collapse so the transition is visible behind a hidden box,
    // instead of being smothered by a kept-open same-speaker continuation.
    if (!peekNextLineHasSceneChange()) {
      const nextNarrator = peekNextNarrator();
      if (nextNarrator !== null && nextNarrator === narrator.value.trim()) {
        sceneRef.keepDialogOpenForNextLine?.();
        flushBoxGoneClips();
        advanceAfterDialogHide(option);
        return;
      }
      // Same narrator but no scene change: fall through to normal hide so the
      // box still collapses and reveals for the next turn.
    }
  }
  sceneRef.playDialogHide(() => {
    flushBoxGoneClips();
    advanceAfterDialogHide(option);
  });
}

async function getGlobalStory() {
  const script = document.head.querySelector('script[type="application/lua"]');
  return script?.innerHTML ?? await fetch('./sample.lua').then((res) => res.text()) ?? '';
}

let nodeFadeTimer: ReturnType<typeof setTimeout> | undefined;
let nodeFadeResolve: (() => void) | undefined;

function clearNodeTransitionTimer() {
  if (nodeFadeTimer !== undefined) {
    clearTimeout(nodeFadeTimer);
    nodeFadeTimer = undefined;
  }
  const resolve = nodeFadeResolve;
  nodeFadeResolve = undefined;
  resolve?.();
}

/** Fade the old node to black before replacing its scene. */
async function coverNodeTransition(generation: number) {
  if (settings.reduceMotion || settings.animationSpeed <= 0) {
    return;
  }
  clearNodeTransitionTimer();
  nodeTransitionActive.value = false;
  await nextTick();
  if (disposed || generation !== loadGeneration) {
    return;
  }
  nodeTransitionActive.value = true;
  await new Promise<void>((resolve) => {
    nodeFadeResolve = resolve;
    nodeFadeTimer = setTimeout(() => {
      nodeFadeTimer = undefined;
      nodeFadeResolve = undefined;
      resolve();
    }, 170 * (100 / settings.animationSpeed));
  });
}

function resetScene() {
  background.value = '';
  style.value = 'cover';
  classes.value = [];
  sprites.value = [];
  resetSpritePresentation([]);
  remote.value = new Set();
  narrator.value = '';
  narratorColor.value = '';
  text.value = '';
  ended.value = false;
  options.value = [];
  stopAllAudio();
  history.splice(0);
}

async function updateStory(chunk?: string, restart = false) {
  if (disposed) {
    return;
  }
  navigationPending.value = true;
  const generation = loadGeneration + 1;
  loadGeneration = generation;
  // Save where we left the previous story, unless it was deliberately marked
  // unread while jumping backwards (the record is gone in that case).
  if (!restart && loadedStoryKey.value !== ''
    && !(props.resetKeys ?? []).includes(loadedStoryKey.value)
    && progress.stories[loadedStoryKey.value] !== undefined) {
    saveProgressNow();
    flushProgress();
  }
  // The old node's debounce must not fire into the freshly reloaded runner.
  if (progressTimer) {
    clearTimeout(progressTimer);
    progressTimer = undefined;
  }
  const switchingNode = !restart && loadedStoryKey.value !== '';
  if (switchingNode) {
    await coverNodeTransition(generation);
    if (disposed || generation !== loadGeneration) {
      return;
    }
  }
  // Hide the previous story's end/resume overlays immediately; the parent's
  // loading prop is cleared before the new chunk finishes compiling here.
  preloading.value = true;
  const s = chunk ?? await getGlobalStory();
  if (disposed || s.trim() === '') {
    preloading.value = false;
    navigationPending.value = false;
    return;
  }
  if (!props.storyKey) {
    viewerKey.value = `@viewer-${hashString(s)}`;
  }
  await ready;
  if (disposed || generation !== loadGeneration) {
    return;
  }
  preloading.value = true;
  canPersist.value = false;
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  endPanelDismissed.value = false;
  hideText.value = false;
  resetScene();
  resetBackgroundMove();
  resetCgEffects();
  await story.reload(s);
  if (disposed || generation !== loadGeneration) {
    return;
  }
  loadedStoryKey.value = storyKey.value;
  if (props.resetKeys && props.resetKeys.length > 0) {
    setStoriesRead(props.resetKeys.filter((key) => key !== loadedStoryKey.value), false);
  }
  storyLoaded.value = true;
  preloading.value = false;
  nextLine();

  const record = restart ? undefined : getStoryProgress(loadedStoryKey.value);
  const checkpoint = props.resumeAtChoice && record?.checkpoint
    && (record.checkpoint.language ?? record.language ?? 'en') === storyLanguage.value
    ? record.checkpoint
    : undefined;
  const branchRecord = !checkpoint && props.resumeAtBranchEnd
    && record?.save && record.snapshot
    && (record.language ?? 'en') === storyLanguage.value
    ? record
    : undefined;
  if (checkpoint) {
    resumeRecord.value = {
      status: 'reading',
      save: checkpoint.save,
      snapshot: checkpoint.snapshot,
      history: checkpoint.history,
      language: checkpoint.language,
      updatedAt: record?.updatedAt ?? Date.now(),
    };
    canPersist.value = true;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    resumeStory();
  } else if (branchRecord) {
    resumeRecord.value = branchRecord;
    canPersist.value = true;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    resumeStory();
  } else if (props.allowResume && record?.status === 'reading' && record.save
    && record.snapshot && !record.snapshot.ended
    && (record.language ?? 'en') === storyLanguage.value) {
    resumeRecord.value = record;
    if (props.autoResume) {
      canPersist.value = true;
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      resumeStory();
    } else {
      showResumePrompt.value = true;
    }
  } else {
    canPersist.value = true;
    setLastStory(loadedStoryKey.value);
  }
  emit('resume-checked');
  emit('story-loaded');
  if (switchingNode) {
    await nextTick();
    // Let Vue commit the new background/sprites for two paint frames before
    // revealing, so the next node never pops in mid-fade.
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    if (!disposed && generation === loadGeneration) {
      nodeTransitionActive.value = false;
    }
  }
}
updateStory(props.chunk);
watch(() => props.chunk, (nextChunk) => updateStory(nextChunk));

async function restartStory() {
  await updateStory(props.chunk, true);
}
defineExpose({ restartStory });

function chooseDisplayedOption(option: number) {
  requestNextLine(option);
}

function applySnapshot(snapshot: StorySnapshot) {
  background.value = snapshot.background;
  style.value = snapshot.style;
  classes.value = [...snapshot.classes];
  narrator.value = snapshot.narrator;
  narratorColor.value = snapshot.narratorColor;
  remote.value = new Set(snapshot.remote);
  const restoredSprites = snapshot.sprites.flatMap((saved) => {
    const image = story.getImage(saved.key);
    if (!image) {
      return [];
    }
    return [{
      ...image,
      ...(saved.effects ? { effects: saved.effects } : {}),
      ...(typeof saved.scale === 'number' && saved.scale > 0 ? { scale: saved.scale } : {}),
      ...(saved.layoutPosition ? { layoutPosition: saved.layoutPosition } : {}),
    }];
  });
  sprites.value = restoredSprites;
  resetSpritePresentation(restoredSprites);
  options.value = snapshot.options ?? [];
  ended.value = snapshot.ended;
  const restoredText = cleanStoryText(snapshot.text);
  text.value = restoredText;
  scene.value?.showTextInstant(restoredText);

  if (snapshot.bgm?.src) {
    backgroundMusic?.pause();
    const audio = new Audio(resolveMediaUrl(snapshot.bgm.src));
    audio.loop = true;
    audio.volume = settings.volume;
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
  resetBackgroundMove();
  resetCgEffects();
  applySnapshot(record.snapshot);
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  canPersist.value = true;
  saveProgressNow();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function scheduleAuto() {
  if (!auto.value) {
    cancelAuto();
    return;
  }
  if (ended.value || showingHistory.value || options.value.length > 0) {
    return;
  }
  cancelAuto();
  const wait = settings.autoDelay * 1000 + text.value.length * 12;
  autoHandle = setTimeout(() => {
    autoHandle = undefined;
    if (auto.value && !ended.value) {
      requestNextLine();
    }
  }, wait);
}
watch(auto, scheduleAuto);
watch(() => settings.autoDelay, () => { if (auto.value) scheduleAuto(); });
watch(() => settings.reduceMotion, (reduced) => {
  if (!reduced) return;
  finishBackgroundMoveForReducedMotion();
  // Release an in-flight node veil immediately instead of fading it out.
  clearNodeTransitionTimer();
  nodeTransitionActive.value = false;
});
watch(
  () => [settings.animatePortraits, settings.reduceMotion, settings.animationSpeed],
  () => {
    if (settings.animatePortraits && !settings.reduceMotion && settings.animationSpeed > 0) {
      return;
    }
    flushPendingPortraitDelays();
  },
);
watch(showingHistory, (open) => {
  if (open) {
    cancelAuto();
  } else if (auto.value) {
    scheduleAuto();
  }
});
watch(() => settings.volume, (volume) => {
  if (backgroundMusic) {
    backgroundMusic.volume = Math.min(1, Math.max(0, volume));
  }
});
const autoContinues = computed(() => auto.value && !!props.nextSuggestion
  && !props.nextSuggestion.alternativeBranch
  && ((props.branchChoices?.length ?? 0) <= 1
    || props.nextSuggestion.resolvedBranch === true));
const endTitle = computed(() => {
  if (props.endTitleOverride) {
    return props.endTitleOverride;
  }
  if (props.chapterComplete) {
    return 'Chapter complete';
  }
  return (props.branchChoices?.length ?? 0) > 0 ? 'Branch complete' : 'End of story';
});

const viewport = ref({ width: window.innerWidth, height: window.innerHeight });
const coarsePointer = ref(window.matchMedia('(pointer: coarse)').matches);
function updateViewport() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
  coarsePointer.value = window.matchMedia('(pointer: coarse)').matches;
}

const timelineEntries = computed(() => props.timeline ?? []);
const timelineIndex = computed(() => timelineCurrentIndex(timelineEntries.value, storyKey.value));
const timelineNodeWidth = computed(() => {
  const { width } = viewport.value;
  return timelineNodeWidthForViewport(width, coarsePointer.value);
});
const timelineProgressPx = computed(() => {
  const entries = timelineEntries.value;
  return timelineProgressWidth(entries, storyKey.value, timelineNodeWidth.value);
});
const timelinePosition = computed(() => {
  const parts = props.timeline ?? [];
  const index = timelineIndex.value;
  return index >= 0 ? `${index + 1}/${parts.length}` : '';
});
const timelineAriaLabel = computed(() => {
  if (timelinePosition.value) {
    return `Open story timeline, part ${timelinePosition.value}`;
  }
  return 'Open story timeline';
});

function fakeLandscapeActive() {
  return settings.landscapeLock && window.matchMedia('(orientation: portrait)').matches;
}
function logicalViewport() {
  const { width, height } = viewport.value;
  return fakeLandscapeActive() ? { width: height, height: width } : { width, height };
}
function defaultTextHeight() {
  const { width, height } = logicalViewport();
  // Native default outer box is 26.301vmin; borders (0.422vmin), narrator row
  // (3.657vmin) and the text top margin (4.45vmin) leave this text height.
  // Device-normalized vmin keeps both phone orientations at the same logical
  // size and equals native 127.36px at the 1264x711 desktop reference.
  return defaultReaderTextHeight(width, height, readerUsesNormalizedLayout() ? 'normalized' : 'native');
}

const textHeight = computed(() => {
  if (showingHistory.value) {
    return 'calc(100vh - 6em - 24px)';
  }
  return `${settings.textHeight ?? defaultTextHeight()}px`;
});

function updateTextHeight(height: number) {
  const max = Math.max(logicalViewport().height * 0.85, 120);
  settings.textHeight = Math.round(Math.min(Math.max(height, 24), max));
}

function resetTextHeight() {
  settings.textHeight = null;
}

const landscape = computed({
  get: () => settings.landscapeLock,
  set: (value: boolean) => { settings.landscapeLock = value; },
});

const touchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

const timelineOpen = ref(false);
const timelineToggleEl = ref<HTMLButtonElement>();
const timelineOutline = ref('');
const timelineBoxWidth = ref(0);
const timelineBoxHeight = ref(0);
const timelineViewBox = computed(() => `0 0 ${timelineBoxWidth.value || 1} ${timelineBoxHeight.value || 1}`);
let timelineOutlineObserver: ResizeObserver | undefined;

function measureTimelineOutline() {
  const element = timelineToggleEl.value;
  if (!element) {
    return;
  }
  const width = element.clientWidth;
  const height = element.clientHeight;
  // Fixed-pixel chamfer matching the fixed-size toolbar/timeline button.
  const chamfer = parseFloat(
    getComputedStyle(element).getPropertyValue('--timeline-chamfer'),
  ) || 7;
  if (width <= 0 || height <= 0) {
    return;
  }
  timelineBoxWidth.value = width;
  timelineBoxHeight.value = height;
  const inset = 0.5;
  const d = `M ${inset} ${inset} H ${(width - chamfer + inset).toFixed(2)} `
    + `L ${(width - inset).toFixed(2)} ${(chamfer - inset).toFixed(2)} `
    + `V ${(height - inset).toFixed(2)} H ${inset} Z`;
  timelineOutline.value = d;
}
function selectTimeline(key: string) {
  navigationPending.value = true;
  emit('timeline-select', key);
  timelineOpen.value = false;
}
function openTimelineStages() {
  timelineOpen.value = false;
  emit('open-map');
}
/** Vertical mouse wheel / trackpad gestures scroll the chapter timeline sideways. */
function scrollTimelineWheel(event: WheelEvent) {
  const track = event.currentTarget as HTMLElement | null;
  if (!track || track.scrollWidth <= track.clientWidth) {
    return;
  }
  const dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY)
    ? event.deltaX : event.deltaY;
  if (!Number.isFinite(dominant) || dominant === 0) {
    return;
  }
  let unit = 1;
  if (event.deltaMode === 1) unit = 24;
  if (event.deltaMode === 2) unit = track.clientWidth;
  event.preventDefault();
  track.scrollLeft += dominant * unit;
}

watch(() => props.timeline?.map((part) => `${part.key}:${part.status}`).join('|'), () => {
  timelineOpen.value = false;
});

const isFullscreen = ref(false);
function refreshFullscreen() {
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  isFullscreen.value = !!(document.fullscreenElement ?? doc.webkitFullscreenElement);
}
async function toggleFullscreen() {
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
  };
  const current = document.fullscreenElement ?? doc.webkitFullscreenElement;
  if (current) {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        doc.webkitExitFullscreen?.();
      }
    } catch { /* ignore */ }
    return;
  }
  const element = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => void;
  };
  try {
    if (element.requestFullscreen) {
      await element.requestFullscreen({ navigationUI: 'hide' });
    } else {
      element.webkitRequestFullscreen?.();
    }
  } catch {
    // iOS Safari does not expose the Fullscreen API for elements; installing
    // the site to the home screen gives it a standalone window instead.
  }
}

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

function releaseLandscapeMode() {
  settings.landscapeLock = false;
  document.documentElement.classList.remove('force-landscape');
  try {
    (window.screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
  } catch {
    // Orientation lock was not active.
  }
  try {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => undefined);
    }
  } catch {
    // Fullscreen was not active on this browser.
  }
}

watch(() => settings.landscapeLock, (locked) => {
  document.documentElement.classList.toggle('force-landscape', locked);
}, { immediate: true });

const currentTitle = computed(() => props.storyTitle ?? loadedStoryKey.value);

function navigateTo(key: string) {
  navigationPending.value = true;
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
  nextTick(() => {
    measureTimelineOutline();
    if (typeof ResizeObserver !== 'undefined' && timelineToggleEl.value) {
      timelineOutlineObserver = new ResizeObserver(() => measureTimelineOutline());
      timelineOutlineObserver.observe(timelineToggleEl.value);
    }
  });
  window.addEventListener('resize', updateViewport);
  window.addEventListener('orientationchange', updateViewport);
  window.visualViewport?.addEventListener('resize', updateViewport);
  window.addEventListener('pagehide', handlePageHide);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  document.addEventListener('fullscreenchange', refreshFullscreen);
  document.addEventListener('webkitfullscreenchange', refreshFullscreen);
});

onUnmounted(() => {
  disposed = true;
  clearPortraitDelayTimers();
  clearNodeTransitionTimer();
  timelineOutlineObserver?.disconnect();
  timelineOutlineObserver = undefined;
  releaseLandscapeMode();
  auto.value = false;
  cancelAuto();
  resetBackgroundMove();
  resetCgEffects();
  flushOnExit();
  window.removeEventListener('resize', updateViewport);
  window.removeEventListener('orientationchange', updateViewport);
  window.visualViewport?.removeEventListener('resize', updateViewport);
  window.removeEventListener('pagehide', handlePageHide);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  document.removeEventListener('fullscreenchange', refreshFullscreen);
  document.removeEventListener('webkitfullscreenchange', refreshFullscreen);
  stopAllAudio();
});
</script>

<template>
  <story-scene
    ref="scene"
    :story-key="loadedStoryKey"
    :background-rect="backgroundRect"
    :cg-scratch="cgScratch"
    :cg-frame="cgFrame"
    :cg-pan="cgPan"
    :cg-pan-key="cgPanKey"
  :cg-spark="cgSpark"
  :cg-spark-delay="cgSparkDelay"
  :cg-spark-key="cgSparkKey"
  :fx-clips="fxClips"
  :controller-shake="controllerShakeCommand"
  :eye-open-revision="eyeOpenRevision"
    :background-url="resolveMediaUrl(background)"
    :background-style="style"
    :zoom-backgrounds="settings.zoomBackgrounds"
    :zoom-cgs="settings.zoomCgs"
    :cg-visible="settings.cgVisible"
    :classes="classes"
    :narrator-html="narratorHtml"
    :speaker="narrator"
    :sprites="presentedSprites"
    :held-portraits="heldPortraitKeys"
    :remote="remote"
    :text-html="text"
    :pop-char-animation-interval="4200 / settings.textSpeed"
    :options="displayedOptions"
    :line-revision="lineRevision"
    :animate-textbox="settings.animateTextbox"
    :node-transition-active="nodeTransitionActive"
    :suppress-compiled-fade="suppressCompiledClassFade"
    :animation-speed="settings.animationSpeed"
    :reduce-motion="settings.reduceMotion"
    :typography-revision="`${settings.textSize}:${settings.lineSpacing}:${settings.readingFont}`"
    @click="() => { auto = false; requestNextLine(); }"
    @close-history="showHistory"
    @choose="(v) => chooseDisplayedOption(v)"
    @unhide="hideText = false"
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
      <svg class="native-menu-icon" xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 18" aria-hidden="true">
        <path fill="currentColor" d="M0 0h24v2.7H0zm0 7.65h24v2.7H0zM0 15.3h24v2.7H0z" />
      </svg><span>Menu</span>
      <i v-if="settings.enableGamepad && gamepadStatus.connected"
        class="gamepad-attached-prompt gamepad-attached-prompt--menu" aria-hidden="true">
        <kbd class="gamepad-key gamepad-key--neutral">Start</kbd>
      </i>
    </button>
    <button @click.stop="showHistory">
      <svg class="native-log-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 18" aria-hidden="true">
        <path fill="currentColor"
          d="M0 0h6v3H0zm0 7h6v3H0zm0 7h6v3H0zM9 0h19v3H9zm0 7h19v3H9zm0 7h19v3H9z" />
      </svg><span>Log</span>
      <i v-if="settings.enableGamepad && gamepadStatus.connected"
        class="gamepad-attached-prompt gamepad-attached-prompt--log" aria-hidden="true">
        <kbd v-if="showingHistory" class="gamepad-key gamepad-key--b">B</kbd>
        <kbd class="gamepad-key gamepad-key--x">X</kbd>
      </i>
    </button>
    <button @click="auto = !auto" :class="{ toggled: auto }" :disabled="ended && !auto">
      <svg class="native-auto-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 17 24" aria-hidden="true">
        <path d="M0 0L17 12L0 24Z" fill="#fafcfa" />
      </svg><span>Auto</span>
      <i v-if="settings.enableGamepad && gamepadStatus.connected"
        class="gamepad-attached-prompt gamepad-attached-prompt--auto" aria-hidden="true">
        <kbd class="gamepad-key gamepad-key--y">Y</kbd>
      </i>
    </button>
    <button @click="hideText = !hideText" :class="{ toggled: hideText }">
      <svg class="native-hide-icon" xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 18" aria-hidden="true">
        <path fill="none" stroke="currentColor" stroke-width="2"
          d="M2 9c2.6-4.2 6-6.3 10-6.3S19.4 4.8 22 9c-2.6 4.2-6 6.3-10 6.3S4.6 13.2 2 9Z" />
        <circle cx="12" cy="9" r="3.2" fill="currentColor" />
        <path v-if="!hideText" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" d="M3.2 1.7 20.8 17.2" />
      </svg>
      <span>{{ hideText ? 'Show' : 'Hide' }}</span>
      <i v-if="settings.enableGamepad && gamepadStatus.connected"
        class="gamepad-attached-prompt gamepad-attached-prompt--hide" aria-hidden="true">
        <kbd class="gamepad-key gamepad-key--b">B</kbd>
      </i>
    </button>
    <button v-if="touchDevice" @click="toggleLandscape" :class="{ toggled: landscape }">
      <screen-lock-landscape-filled class="native-land-icon" />
      <span>Land</span>
    </button>
    <button v-if="!touchDevice" @click="toggleFullscreen" :class="{ toggled: isFullscreen }">
      <svg class="native-full-icon" xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 18 18" aria-hidden="true">
        <path fill="none" stroke="currentColor" stroke-width="2"
          d="M1 6V1h5M12 1h5v5M17 12v5h-5M6 17H1v-5" />
      </svg><span>{{ isFullscreen ? 'Exit' : 'Full' }}</span>
    </button>
    <template #overlay>
      <common-effects-layer :codes="proceduralFxCodes" :reduce-motion="settings.reduceMotion"
        :animation-speed="settings.animationSpeed"
        :ambient-effects="settings.ambientEffects" />
      <native-common-fx-overlay :codes="nativeFxCodes"
        :reduce-motion="settings.reduceMotion"
        :animation-speed="settings.animationSpeed"
        :ambient-effects="settings.ambientEffects"
        @native-fallback="onNativeFxFallback" />
      <global-visual-effect-overlay :command="visualFxCommand" :reset-key="visualFxReset"
        :reduce-motion="settings.reduceMotion" :animation-speed="settings.animationSpeed"
        :ambient-effects="settings.ambientEffects" />
      <div class="node-transition-veil" :class="{ active: nodeTransitionActive }"
        :style="{ transitionDuration: settings.reduceMotion ? '0ms'
          : `${(nodeTransitionActive ? 170 : 280)
            * (100 / Math.max(1, settings.animationSpeed))}ms` }"
        aria-hidden="true"></div>
      <story-video-layer :runtime="videoRuntime"
        @native-start="onNativeVideoStart" />
      <div v-if="showResumePrompt && !loading && !preloading && !navigationPending"
        class="viewer-overlay" @click.stop @mousedown.stop>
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
      <div v-else-if="ended && !endPanelDismissed && !autoContinues
        && !loading && !preloading && !navigationPending"
        class="viewer-overlay" @click.stop @mousedown.stop>
        <div class="overlay-card end-card">
          <h3>{{ endTitle }}</h3>
          <p v-if="chapterLabel" class="overlay-chapter">{{ chapterLabel }}</p>
          <p class="overlay-subtitle">{{ sectionLabel || currentTitle }}</p>
          <div v-if="nextStoryline" class="end-action end-action-primary">
            <p class="end-action-label">Next storyline in this chapter</p>
            <button class="btn-primary" @click="navigateTo(nextStoryline.key)">
              <span class="btn-title">Switch to next storyline</span>
              <span class="btn-sub">{{ nextStoryline.title }}</span>
            </button>
            <p v-if="nextStoryline.description" class="end-action-desc">
              {{ nextStoryline.description }}
            </p>
          </div>
          <div v-if="nextSuggestion" class="end-action end-action-primary">
            <p class="end-action-label">
              {{ nextSuggestion.alternativeBranch
                ? ((nextSuggestion.alternativeBranches?.length ?? 0) > 1
                  ? 'More branches to read'
                  : 'Unread branch available')
                : 'Continue reading' }}
            </p>
            <template v-if="nextSuggestion.alternativeBranch">
              <p v-if="nextSuggestion.description" class="end-action-desc">
                {{ nextSuggestion.description }}
              </p>
              <div class="branch-options">
                <button v-for="(branch, index) in nextSuggestion.alternativeBranches ?? []"
                  :key="branch.key"
                  :class="['btn-branch', index === 0 ? 'is-main' : 'is-alternate']"
                  @click="navigateTo(branch.key)">
                  <span class="btn-title">{{ branch.title }}</span>
                  <span v-if="branch.label" class="btn-sub">{{ branch.label }}</span>
                </button>
              </div>
            </template>
            <template v-else>
              <button class="btn-primary" @click="navigateTo(nextSuggestion.key)">
                <span class="btn-title">
                  {{ nextSuggestion.kind === 'chapter'
                    ? 'Next chapter' : 'Continue to next section' }}
                </span>
                <span class="btn-sub">{{ nextSuggestion.title }}</span>
              </button>
              <p v-if="nextSuggestion.description" class="end-action-desc">
                {{ nextSuggestion.description }}
              </p>
            </template>
          </div>
          <div v-if="nextUnreadChapter || nextChapter" class="end-action-group">
            <div v-if="nextUnreadChapter" class="end-action end-action-primary">
              <p class="end-action-label">Next unread chapter</p>
              <button class="btn-primary" @click="navigateTo(nextUnreadChapter.key)">
                <span class="btn-title">Next unread chapter</span>
                <span class="btn-sub">{{ nextUnreadChapter.title }}</span>
              </button>
              <p v-if="nextUnreadChapter.description" class="end-action-desc">
                {{ nextUnreadChapter.description }}
              </p>
            </div>
            <div v-if="nextChapter && nextChapter.key !== nextUnreadChapter?.key"
              class="end-action end-action-secondary">
              <p class="end-action-label">Next chapter in reading order</p>
              <button class="btn-muted" @click="navigateTo(nextChapter.key)">
                <span class="btn-title">Next chapter</span>
                <span class="btn-sub">{{ nextChapter.title }}</span>
              </button>
              <p v-if="nextChapter.description" class="end-action-desc">
                {{ nextChapter.description }}
              </p>
            </div>
            <div v-if="nextNightStage" class="end-action end-action-night">
              <p class="end-action-label">Optional night stage</p>
              <button class="btn-night" @click="navigateTo(nextNightStage.key)">
                <span class="btn-title">Night stage</span>
                <span class="btn-sub">{{ nextNightStage.title }}</span>
              </button>
              <p v-if="nextNightStage.description" class="end-action-desc">
                {{ nextNightStage.description }}
              </p>
            </div>
          </div>
          <div v-if="(branchChoices?.length ?? 0) > 0" class="end-action end-action-branch">
            <p class="end-action-label">Choose a branch</p>
            <p class="end-action-desc">Which branch do you want to read?</p>
            <div class="branch-options">
              <button v-for="branch in branchChoices ?? []" :key="branch.key"
                :class="['btn-branch', branch.accent === 'primary' ? 'is-main' : 'is-alternate']"
                @click="navigateTo(branch.key)">
                <span class="btn-title">{{ branch.title }}</span>
                <span v-if="branch.description" class="btn-sub">{{ branch.description }}</span>
              </button>
            </div>
          </div>
          <div v-if="backToChoice" class="end-action end-action-branch">
            <p class="end-action-label">Back to the branch split</p>
            <button class="btn-accent" @click="emit('back-to-choice', backToChoice.key)">
              <span class="btn-title">Back to the choice</span>
              <span class="btn-sub">{{ backToChoice.title }}</span>
            </button>
            <p v-if="backToChoice.description" class="end-action-desc">
              {{ backToChoice.description }}
            </p>
          </div>
          <div v-if="(eventEndMedia?.length ?? 0) > 0" class="end-action end-media">
            <button v-for="media in eventEndMedia ?? []" :key="media.key"
              type="button" class="end-media-link"
              :title="`${media.title} - open in reader`"
              :aria-label="`${media.title} - open in reader`"
              @click="emit('navigate', media.key)">
              <span class="end-media-icon" aria-hidden="true">
                <play-circle-filled v-if="media.kind === 'pv'" />
                <music-note-filled v-else />
              </span>
              <span class="end-media-copy">
                <span class="btn-title">{{ media.title }}</span>
              </span>
              <arrow-forward-filled class="end-media-open" aria-hidden="true" />
            </button>
          </div>
          <div v-if="showNextGame" class="overlay-next-game">
            <img class="overlay-next-game-art" src="/covers/gfl2-exilium.jpg"
              alt="Girls' Frontline 2: Exilium" />
            <p class="overlay-subtitle">
              The story continues in Girls' Frontline 2: Exilium.
            </p>
            <a href="https://ogas.app/gf2/story/" target="_blank" rel="noopener">
              Read Girls' Frontline 2 on ogas.app
            </a>
          </div>
          <div class="overlay-actions end-footer-actions">
            <button v-if="navigationEnabled" class="btn-muted" @click="emit('home')">
              Home
            </button>
            <button v-if="navigationEnabled && canOpenMap" class="btn-muted"
              @click="emit('open-map')">
              Stage selection
            </button>
            <button class="btn-muted" @click="endPanelDismissed = true">Stay here</button>
          </div>
        </div>
      </div>
    </template>

    <template #topRight>
      <div v-if="!videoSkippable && timeline && timeline.length > 1"
        class="timeline-widget"
        :style="{ '--timeline-node-width': `${timelineNodeWidth}px` }">
        <button ref="timelineToggleEl" class="timeline-toggle"
          :class="{ open: timelineOpen }"
          :aria-label="timelineAriaLabel"
          :aria-expanded="timelineOpen"
          @click="timelineOpen = !timelineOpen">
    <svg class="timeline-frame" aria-hidden="true" :viewBox="timelineViewBox"
      preserveAspectRatio="none">
            <path :d="timelineOutline" stroke-width="1"
              vector-effect="non-scaling-stroke" />
          </svg>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
            <span>Timeline</span>
            <span v-if="timelinePosition" class="timeline-position">{{ timelinePosition }}</span>
          <i v-if="settings.enableGamepad && gamepadStatus.connected"
            class="gamepad-attached-prompt gamepad-attached-prompt--timeline" aria-hidden="true">
            <kbd class="gamepad-key gamepad-key--neutral">Select</kbd>
          </i>
        </button>
        <div v-if="timelineOpen" class="timeline-panel" @click.stop>
          <div class="timeline-panel-head">
            <span>Chapter timeline</span>
            <button v-if="navigationEnabled && canOpenMap" class="timeline-stages"
              @click="openTimelineStages">Stage selection</button>
          </div>
          <div class="timeline-track" @wheel="scrollTimelineWheel">
            <div class="timeline-track-inner"
              :data-current-index="timelineIndex"
              :style="{
                '--timeline-progress-width': `${timelineProgressPx}px`,
                '--timeline-progress-index': String(Math.max(0, timelineIndex)),
              }">
              <template v-for="part in timeline" :key="part.key">
                <button v-if="part.status === 'media'"
                  type="button" class="timeline-node media" :class="[part.kind ?? 'external']"
                  :title="`${part.title} - open in reader`"
                  :aria-label="`${part.title} - open in reader`"
                  @click="selectTimeline(part.key)">
                  <span class="timeline-node-dot"></span>
                  <span class="timeline-node-label">{{ part.title }}</span>
                </button>
                <button v-else type="button"
                  class="timeline-node" :class="[part.status, {
                    current: part.current !== undefined ? part.current : part.key === storyKey,
                  }]"
                  :title="part.title" @click="selectTimeline(part.key)">
                  <span class="timeline-node-dot"></span>
                  <span class="timeline-node-label">{{ part.title }}</span>
                </button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </template>
  </story-scene>
</template>

<style>
.timeline-widget {
  --timeline-node-width: 132px;
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-family: 'Noto Sans SC', sans-serif;
}
.timeline-widget.video-skip-mode {
  z-index: 21;
}
.timeline-toggle.video-skip {
  gap: 0.28em;
  font-weight: 600;
  letter-spacing: 0.055em;
}
.timeline-skip-chevron {
  color: #fdb300;
  font-size: 0.88em;
  letter-spacing: -0.12em;
  line-height: 1;
}
.timeline-toggle {
  /* Fixed native desktop metrics on every viewport/pointer type. */
  --timeline-chamfer: 7px;
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  height: 25px;
  box-sizing: border-box;
  /* Keep the right counter clear of the chamfer at every font/zoom. */
  padding: 0 max(12px, calc(var(--timeline-chamfer) + 4px)) 0 12px;
  color: #e1e1de;
  background: transparent;
  border: 0;
  border-radius: 0;
  font: inherit;
  font-family: 'Bahnschrift', 'Arial Narrow', 'Roboto Condensed', sans-serif;
  font-stretch: condensed;
  font-size: 22px;
  line-height: 1;
  letter-spacing: 0.025em;
  text-transform: uppercase;
  cursor: pointer;
  backdrop-filter: blur(5px) saturate(0.88);
  -webkit-backdrop-filter: blur(5px) saturate(0.88);
  box-shadow: none;
  outline: none;
  transition: color 0.15s ease;
}
/* Real vector stroke: complete at any DPR/zoom, unlike clipped CSS borders. */
.timeline-toggle svg.timeline-frame {
  position: absolute;
  top: 0;
  left: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
  fill: rgba(30, 33, 35, 0.5);
  stroke: rgba(214, 219, 216, 0.58);
  stroke-width: 1px;
  overflow: visible;
  pointer-events: none;
  transition: fill 0.15s ease, stroke 0.15s ease;
}
.timeline-toggle:hover {
  color: #e1e1de;
  background: transparent;
}
.timeline-toggle:hover svg.timeline-frame {
  fill: rgba(48, 52, 54, 0.6);
  stroke: #e7e5d8;
}
.timeline-toggle:active svg.timeline-frame {
  fill: rgba(18, 20, 22, 0.72);
  stroke: #e7e5d8;
}
.timeline-toggle.open {
  color: #fdb300;
  background: transparent;
}
.timeline-toggle.open svg.timeline-frame {
  fill: rgba(48, 38, 14, 0.52);
  stroke: #e8b548;
}
.timeline-toggle::before,
.timeline-toggle::after {
  content: none;
}
.timeline-toggle > svg:not(.timeline-frame) {
  width: 1.7em;
  height: 20px;
  fill: #f0f2f1;
  stroke: none;
  transition: fill 0.15s ease;
}
.timeline-toggle > svg:not(.timeline-frame),
.timeline-toggle > span {
  position: relative;
  top: 1.5px;
}
.timeline-position {
  padding-left: 0.4em;
  border-left: 1px solid #ffffff4d;
  color: #fdb300;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.timeline-toggle:hover > svg:not(.timeline-frame) {
  fill: #f0f2f1;
}
.timeline-toggle.open > svg:not(.timeline-frame) {
  fill: #fdb300;
}
.timeline-panel {
  position: absolute;
  top: calc(100% + 0.4em);
  right: 0;
  width: min(640px, calc(100dvw - 1.2em));
  max-width: none;
  padding: 0.65em 0.7em 0.75em;
  background: #111116f2;
  border: 1px solid #fdb30099;
  box-shadow: 0 8px 24px #000b;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
@media (orientation: portrait) {
  html.force-landscape .timeline-panel {
    width: min(640px, calc(100dvh - 1.2em));
  }
}
.timeline-panel-head {
  display: flex;
  justify-content: space-between;
  gap: 1em;
  margin-bottom: 0.55em;
  color: #ffffffb3;
  font-size: 0.68em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.timeline-stages {
  padding: 0.15em 0.55em;
  border: 1px solid #fdb30088;
  background: #fdb30012;
  color: #fdb300;
  font-family: inherit;
  font-size: 1em;
  letter-spacing: 0.08em;
  text-transform: inherit;
  cursor: pointer;
}
.timeline-stages:hover,
.timeline-stages:focus-visible {
  background: #fdb3002e;
  border-color: #fdb300;
}
.timeline-track {
  position: relative;
  width: fit-content;
  max-width: 100%;
  overflow-x: auto;
  padding: 10px 0 4px;
  scrollbar-width: thin;
  scrollbar-color: #fdb30088 transparent;
  touch-action: pan-x;
}
.timeline-track-inner {
  position: relative;
  display: flex;
  align-items: flex-start;
  width: max-content;
  --timeline-node-pad-top: 0px;
}
.timeline-track-inner::before,
.timeline-track-inner::after {
  content: "";
  position: absolute;
  left: 66px;
  top: calc(6px + var(--timeline-node-pad-top));
  height: 2px;
  pointer-events: none;
}
.timeline-track-inner::before {
  right: 66px;
  background: #ffffff2e;
}
.timeline-track-inner::after {
  width: var(--timeline-progress-width, 0px);
  max-width: calc(100% - 132px);
  background: #fdb300;
  z-index: 0;
}
.timeline-node.media {
  text-decoration: none;
}
.timeline-node.media .timeline-node-dot {
  background: #fdb300;
  border-color: #fff;
}
.timeline-node.media .timeline-node-label {
  color: #fdb300;
  font-weight: 600;
}
.timeline-node.media.song .timeline-node-dot {
  background: #ff8a65;
}
.timeline-node.media.song .timeline-node-label {
  color: #ffab91;
}
.timeline-node.media:hover .timeline-node-label,
.timeline-node.media:focus-visible .timeline-node-label {
  color: #fff;
  text-decoration: underline;
}
.timeline-node {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  flex: 0 0 var(--timeline-node-width, 132px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  padding: 0 0.4em;
  color: #ffffff80;
  background: none;
  border: none;
  font: inherit;
  font-size: 0.76em;
  text-align: center;
  cursor: pointer;
}
.timeline-node-dot {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  margin-top: 0;
  background: #2a2a32;
  border: 2px solid #ffffff55;
  border-radius: 50%;
  flex: none;
}
.timeline-node.read .timeline-node-dot {
  background: #fdb30099;
  border-color: #fdb300cc;
}
.timeline-node.reading .timeline-node-dot {
  background: #fdb30055;
  border-color: #fdb300aa;
}
.timeline-node.current .timeline-node-dot {
  background: #fdb300;
  border-color: #fff;
  box-shadow: 0 0 0 4px #fdb30033;
  transform: scale(1.25);
}
.timeline-node-label {
  display: -webkit-box;
  overflow: hidden;
  line-height: 1.3;
  white-space: normal;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.timeline-node.read .timeline-node-label {
  color: #ffffffb3;
}
.timeline-node.current .timeline-node-label {
  color: #fdb300;
  font-weight: 600;
}
.timeline-node:hover .timeline-node-label,
.timeline-node:focus-visible .timeline-node-label {
  color: #ffd166;
}
/* Compact chapter timeline for phones/narrow windows. The toggle button above
 * stays at its fixed desktop metrics; only the expanded panel, nodes and rail
 * cell width tighten so the popover fits the viewport without overflow. */
@media (max-width: 900px), (pointer: coarse) {
  .timeline-widget {
    top: 8px;
    right: 8px;
  }
  .timeline-panel {
    top: calc(100% + 6px);
    box-sizing: border-box;
    width: min(360px, calc(100dvw - 16px));
    max-width: calc(100dvw - 16px);
    padding: 6px 8px 8px;
    box-shadow: 0 5px 14px #000b;
  }
  .timeline-panel-head {
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    font-size: 10px;
    letter-spacing: 0.1em;
  }
  .timeline-stages {
    display: inline-flex;
    align-items: center;
    min-height: 24px;
    padding: 2px 7px;
    font-size: 10px;
    line-height: 1.2;
  }
  .timeline-track {
    padding: 5px 0 2px;
    scrollbar-width: thin;
  }
  .timeline-track-inner::before,
  .timeline-track-inner::after {
    left: calc(var(--timeline-node-width, 92px) / 2);
    top: calc(4px + var(--timeline-node-pad-top, 0px));
    height: 2px;
  }
  .timeline-track-inner::before {
    right: calc(var(--timeline-node-width, 92px) / 2);
  }
  .timeline-track-inner::after {
    max-width: calc(100% - var(--timeline-node-width, 92px));
  }
  .timeline-node {
    flex: 0 0 var(--timeline-node-width, 92px);
    gap: 3px;
    min-height: 0;
    padding: 0 2px;
    font-size: 10.5px;
    line-height: 1.25;
  }
  .timeline-node-dot {
    width: 10px;
    height: 10px;
    border-width: 1.5px;
  }
  .timeline-node.current .timeline-node-dot {
    box-shadow: 0 0 0 2.5px #fdb30033;
    transform: scale(1.2);
  }
  .timeline-node-label {
    -webkit-line-clamp: 2;
  }
}
@media (orientation: portrait) {
  html.force-landscape .timeline-widget {
    top: 8px;
  }
  html.force-landscape .timeline-panel {
    width: min(360px, calc(100dvh - 16px));
    max-width: none;
  }
}
@media (max-width: 560px) {
  /* Both controls keep their fixed desktop size; on a narrow portrait phone
   * the timeline toggle moves to its own row below the five-button toolbar. */
  .timeline-widget {
    top: 72px;
  }
}
.pv-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
}
.node-transition-veil {
  position: absolute;
  inset: 0;
  z-index: 24;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 280ms ease-in-out;
}
.node-transition-veil.active {
  opacity: 1;
}
.pv-video {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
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
.viewer-overlay .overlay-chapter {
  margin: 0 0 0.15em 0;
  color: #fdb300;
  font-size: 0.78em;
  font-weight: 600;
  letter-spacing: 0.07em;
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
.viewer-overlay .end-action {
  display: flex;
  flex-direction: column;
  gap: 0.35em;
  margin-top: 0.7em;
  padding-top: 0.6em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .end-action-group {
  display: flex;
  flex-direction: column;
}
.viewer-overlay .end-action-label {
  margin: 0;
  color: #ffffffaa;
  font-size: 0.7em;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.viewer-overlay .end-action-desc {
  margin: 0;
  color: #ffffff99;
  font-size: 0.78em;
  line-height: 1.4;
}
.viewer-overlay .branch-options {
  display: flex;
  flex-direction: column;
  gap: 0.4em;
}
.viewer-overlay .end-card button {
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
.viewer-overlay .end-card button:hover {
  background: #000c;
}
.viewer-overlay .end-card button .btn-title {
  font-weight: 600;
}
.viewer-overlay .end-card button .btn-sub {
  font-size: 0.84em;
  opacity: 0.8;
}
.viewer-overlay .end-card button.btn-primary {
  border-color: #fdb300;
  background: #fdb300;
  color: #111;
}
.viewer-overlay .end-card button.btn-primary .btn-sub {
  opacity: 0.75;
}
.viewer-overlay .end-card button.btn-primary:hover {
  background: #ffd166;
  color: #111;
}
.viewer-overlay .end-card button.btn-muted {
  border-color: #fff6;
  color: #ddd;
}
.viewer-overlay .end-card button.btn-muted:hover {
  background: #000c;
  color: #fff;
}
.viewer-overlay .end-card button.btn-night {
  border-color: #6fb3e080;
  color: #9ecbff;
}
.viewer-overlay .end-card button.btn-night:hover {
  background: #12212c;
  color: #d4ecff;
  border-color: #6fb3e0;
}
.viewer-overlay .end-card button.btn-branch {
  border-color: #fff6;
  color: #ddd;
}
.viewer-overlay .end-card button.btn-branch.is-main {
  border-color: #fdb300c0;
  color: #fff;
}
.viewer-overlay .end-card button.btn-branch.is-alternate {
  border-color: #fff6;
  color: #ddd;
}
.viewer-overlay .end-card .end-footer-actions {
  margin-top: 1em;
  padding-top: 0.65em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .end-card .end-footer-actions button {
  width: auto;
  flex: 1 1 auto;
  padding: 0.4em 0.7em;
  font-size: 0.78em;
}
.viewer-overlay .end-media {
  display: flex;
  flex-direction: column;
  gap: 0.4em;
}
.viewer-overlay .end-card .end-media-link {
  display: flex;
  align-items: center;
  gap: 0.65em;
  width: 100%;
  padding: 0.5em 0.7em;
  border: 1px solid #fdb300aa;
  background: #1b170c;
  color: #fff;
  font: inherit;
  font-size: 0.88em;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.viewer-overlay .end-card .end-media-link:hover {
  background: #fdb3001f;
  border-color: #fdb300;
}
.viewer-overlay .end-card .end-media-link:focus-visible {
  outline: 2px solid #fdb300;
  outline-offset: 2px;
  border-color: #fdb300;
  background: #fdb3001f;
}
.viewer-overlay .end-media-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 1.8em;
  height: 1.8em;
  color: #fdb300;
}
.viewer-overlay .end-media-icon svg {
  width: 1.35em;
  height: 1.35em;
}
.viewer-overlay .end-media-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}
.viewer-overlay .end-media-copy .btn-sub {
  font-size: 0.8em;
  opacity: 0.75;
}
.viewer-overlay .end-media-open {
  flex: none;
  width: 1.05em;
  height: 1.05em;
  color: #fdb300;
}
.viewer-overlay .overlay-next-game {
  margin-top: 1em;
  padding-top: 0.6em;
  border-top: 1px solid #ffffff1a;
}
.viewer-overlay .overlay-next-game-art {
  display: block;
  width: 100%;
  max-height: 92px;
  object-fit: cover;
  margin-bottom: 0.6em;
  border: 1px solid #ffffff22;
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
