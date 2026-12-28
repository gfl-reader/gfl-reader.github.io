<script setup lang="ts">
import type { SelectLine, TextLine } from '@brocatel/mdc';
import {
  computed, nextTick, onMounted, onUnmounted, reactive, ref, watch,
} from 'vue';
import { ScreenLockLandscapeFilled } from '@vicons/material';

import StoryScene from './StoryScene.vue';
import StoryVideoLayer from './StoryVideoLayer.vue';
import SlowShockCreditsLayer from './SlowShockCreditsLayer.vue';
import NativeOldEdCreditsLayer from './NativeOldEdCreditsLayer.vue';
import ChapterEndCard from './ChapterEndCard.vue';
import CommonEffectsLayer from './CommonEffectsLayer.vue';
import NativeCommonFxOverlay from './NativeCommonFxOverlay.vue';
import GlobalVisualEffectOverlay from './GlobalVisualEffectOverlay.vue';
import NativeInputBox from './NativeInputBox.vue';
import { NATIVE_FX, nativeFxAbovePortraits } from '../../story/nativeCommonFx';
import { getNativeInputBoxCue, type NativeInputBoxCue } from '../../story/nativeInputBox';
import {
  parseVisualDirective, visualCommandWallMs, visualEffectPhase,
  type VisualEffectCommand,
} from '../../story/globalVisualEffects';
import {
  StoryInterpreter, type HistoryLine, type SpriteImage, type Tags,
} from '../../story/interpreter';
import { loadSettings, settings } from '../../story/settings';
import {
  effectiveEffectDurationMs, effectiveTypewriterIntervalMs, NATIVE_ANIMATION_SPEED,
  resolveAnimationControls,
} from '../../story/animationControls';
import {
  ADVANCE_HOLD_END_EVENT, ADVANCE_HOLD_START_EVENT,
  AdvanceHoldLoop,
  isAdvanceHoldKeyDown, isAdvanceKey, isStoryAdvanceContext,
} from '../../story/advanceHold';
import { gamepadStatus } from '../../story/gamepadStatus';
import { getPreloadedAudio, normalizeAudioPath } from '../../story/audio';
import { isUsableAssetPath, resolveMediaUrl } from '../../story/remote';
import { contextualRouteLabel, resolveRouteChoice } from '../../story/routeChoices';
import {
  backgroundMoveDurationMs, backgroundMoveTarget, getBackgroundMove,
  interpolateBackgroundMove, NATIVE_BACKGROUND_REST,
  sampleBackgroundMove, type BackgroundRectFrame, type BackgroundRectState,
} from '../../story/backgroundMoves';
import {
  BIN_SLOW_IN_DURATION_MS, binSlowInOpacityAt, type BackgroundSlowInOverlay,
} from '../../story/binSlowIn';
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
import { STORY_VIDEO_DEFINITIONS, storyVideoEndBackground } from '../../story/pvCues';
import { findInGameEdMarker } from '../../story/inGameEdMarkers';
import {
  isSlowShockSongPath, isSlowShockStory,
} from '../../story/slowShockCredits';
import {
  findNativeOldEdByCode, getNativeOldEd, isNativeOldEdStorySong, type NativeOldEdId,
} from '../../story/nativeOldEd';
import { getCreditsSequence } from '../../story/storyCredits';
import { parsePoincareGameplayKey } from '../../story/poincareGameplay';
import { isDualRandomnessHubKey } from '../../story/dualRandomness';
import { isIsomerHubKey } from '../../story/isomer';
import {
  StoryVideoRuntime, isStoryVideoSkippable, parseStoryVideoDirective,
  type StoryVideoRequest,
} from '../../story/storyVideoRuntime';
import { getEnabledPrefabAudioTriggers } from '../../story/globalSfxCoverage';
import { CgDelayGate, cgDelayGateMsFromDirective } from '../../story/cgDelayCues';
import {
  parseControllerShakeDirective, type ControllerShakeCommand,
} from '../../story/controllerShake';
import { parseNewShakeDirective } from '../../story/newShake';
import type { EventMediaLink } from '../../story/eventMedia';
import type { BranchChoice, NextSuggestion } from './chapterEnd';
import {
  clearSavedPosition, flushProgress, getStoryCheckpoint, getStoryProgress, loadProgress,
  progress, recordStoryState, setLastStory, setStoriesRead,
  type StoryProgress, type StorySnapshot,
} from '../../story/progress';
import { isStartingLineReadingRecord } from '../../story/readingCheckpoint';

/** Native AVGController.NarratorEnter DOFade duration before content init. */
const NATIVE_NARRATOR_ENTER_MS = 500;

interface TimelinePart {
  key: string;
  title: string;
  status: 'unread' | 'reading' | 'read' | 'media';
  current?: boolean;
  /** Embedded PV, credits, event ED, or Dual Randomness Part selector node. */
  kind?: 'pv' | 'song' | 'credits' | 'hub' | 'gameplay';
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
  /** False for previews such as playing a credits roll from the stage map. */
  trackProgress?: boolean,
}>(), {
  allowResume: true,
  trackProgress: true,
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
/** Playback-start promise of the BGM last started, for credits start gating. */
let lastAudioPlay: { src: string; promise: Promise<boolean> } | null = null;
/**
 * performance.now() when the raw BGM_23S_ED line started the song. The lyric
 * layer is shown from this instant, before the later Credits2 cards/film.
 */
const slowShockSongStartedAt = ref<number | null>(null);
/** Actual song clock / ending id for the three older native Credits2 prefabs. */
const oldEdSongStartedAt = ref<number | null>(null);
const oldEdSongId = ref<NativeOldEdId | null>(null);
/**
 * The exact audio element currently owned by an older native ED. Finish/skip
 * and scene teardown pause this element directly rather than relying on refs
 * that a competing BGM update may already have cleared.
 */
let oldEdSongElement: HTMLAudioElement | null = null;
/**
 * A direct Credits replay hands off to the post-credits prose node after its
 * overlay closes. That node also carries the native Credits2 cue for normal
 * reading handoff, so consume only its duplicate cue after the replay.
 */
let suppressNativeOldEdCueFor: string | null = null;
const playingEffects = new Set<HTMLAudioElement>();
let disposed = false;
let loadGeneration = 0;
function stopAllAudio() {
  backgroundMusic?.pause();
  backgroundMusic = null;
  oldEdSongElement?.pause();
  oldEdSongElement = null;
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
const resumeButtonEl = ref<HTMLButtonElement>();
const persistenceEnabled = computed(() => props.trackProgress !== false);
const endPanelDismissed = ref(false);
// Purely a look-at-the-sprite toggle for the current part: never persisted
// and reset whenever another story/chapter part loads.
const hideText = ref(false);
/** Native <hide_dialogue>/<tips> state for the currently displayed line only. */
const hideDialogueBox = ref(false);
const nativeDialogueTip = ref('');
const nativeInputBox = ref<NativeInputBoxCue | null>(null);
/** Native raw `<narrator>` mode: centered text without the dialogue box. */
const narratorMode = ref(false);
const scene = ref<InstanceType<typeof StoryScene>>();

const ready = Promise.all([loadSettings(), loadProgress()]);

/** Resolved per-effect controls (master reduceMotion/speed + legacy fallback). */
const motionControls = computed(() => resolveAnimationControls(settings));
const resolvedEffects = computed(() => motionControls.value.effects);
const typewriterEnabled = computed(() => resolvedEffects.value.typewriter.enabled);
/**
 * Typewriter interval = native 4200/textSpeed ms. Disabled becomes 0 (instant
 * full-line render).
 */
const popCharAnimationInterval = computed(() => (
  effectiveTypewriterIntervalMs(42, settings.textSpeed, motionControls.value)
));
/** Node veil uses the masks effect's enable toggle. */
const nodeTransitionDurationMs = computed(() => {
  const { masks } = resolvedEffects.value;
  if (!masks.enabled) {
    return 0;
  }
  return nodeTransitionActive.value ? 170 : 280;
});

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
  const { portraits } = resolvedEffects.value;
  const plan = planPortraitDelayUpdate(presentedSprites.value, incoming, {
    animatePortraits: portraits.enabled,
    reduceMotion: settings.reduceMotion,
    animationSpeed: portraits.enabled ? NATIVE_ANIMATION_SPEED : 0,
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

function updateAudio(audio: string): Promise<boolean> {
  if (disposed) {
    return Promise.resolve(false);
  }
  // Empty-name remnants such as `/audio/bgm/.m4a` / `/audio/se/.m4a` are
  // placeholders in mirrored scripts; never request the HTML fallback as audio.
  const usableAudio = audio !== '' && !isUsableAssetPath(audio) ? '' : audio;
  const control = usableAudio.toLowerCase();
  if (control === '/audio/bgm/bgm_pause.m4a' && backgroundMusic !== null) {
    startTime = backgroundMusic.currentTime;
  }
  if (control !== '/audio/bgm/bgm_pause.m4a' && control !== '/audio/bgm/bgm_unpause.m4a') {
    lastBGM = usableAudio;
  }
  if (backgroundMusic !== null) {
    if (backgroundMusic === oldEdSongElement) oldEdSongElement = null;
    backgroundMusic.pause();
    backgroundMusic = null;
  }
  if (usableAudio === '') {
    lastAudioPlay = null;
    return Promise.resolve(false);
  }
  if (control === '/audio/bgm/bgm_unpause.m4a') {
    backgroundMusic = getPreloadedAudio(resolveMediaUrl(lastBGM))
      ?? new Audio(resolveMediaUrl(lastBGM));
    backgroundMusic.currentTime = startTime;
  } else {
    // Reuse the preloaded element: the file is already buffered, so music
    // starts without the mobile stutter caused by loading it on demand.
    backgroundMusic = getPreloadedAudio(resolveMediaUrl(usableAudio))
      ?? new Audio(resolveMediaUrl(usableAudio));
    try {
      backgroundMusic.currentTime = 0;
    } catch (_) { /* not loaded yet */ }
  }
  if (control !== '/audio/bgm/bgm_unpause.m4a'
    && isSlowShockStory(loadedStoryKey.value) && isSlowShockSongPath(usableAudio)) {
    slowShockSongStartedAt.value = performance.now();
  }
  let nativeSongId: NativeOldEdId | null = null;
  if (control !== '/audio/bgm/bgm_unpause.m4a') {
    nativeSongId = isNativeOldEdStorySong(loadedStoryKey.value, usableAudio);
    if (nativeSongId) {
      oldEdSongId.value = nativeSongId;
      oldEdSongStartedAt.value = performance.now();
      oldEdSongElement = backgroundMusic;
    } else if (oldEdSongStartedAt.value !== null) {
      oldEdSongId.value = null;
      oldEdSongStartedAt.value = null;
    }
  }
  backgroundMusic.loop = true;
  backgroundMusic.volume = settings.volume;
  const target = backgroundMusic;
  let playing: Promise<void>;
  try {
    playing = backgroundMusic.play();
  } catch (_) {
    return Promise.resolve(false);
  }
  if (!playing || typeof playing.then !== 'function') {
    return Promise.resolve(true);
  }
  const started = playing.then(() => {
    // Sync the karaoke clock to the moment the media element truly starts,
    // not to the earlier click/play() call that may wait on decoding.
    if (!disposed && nativeSongId !== null && backgroundMusic === target) {
      oldEdSongStartedAt.value = performance.now();
    }
    return !disposed;
  }, () => {
    if (oldEdSongElement === target) oldEdSongElement = null;
    return false;
  }).catch(() => false);
  lastAudioPlay = { src: usableAudio, promise: started };
  return started;
}

function playAudio(audio: string) {
  if (disposed) {
    return;
  }
  // Normalize malformed nested-tag paths and case mismatches recovered from
  // the raw scripts so deployed case-sensitive hosts find the valid file.
  const normalizedAudio = normalizeAudioPath(audio.replace(/<[^>]*>/g, ''));
  const url = resolveMediaUrl(normalizedAudio);
  const cached = getPreloadedAudio(url);
  // Reuse the preloaded element for non-overlapping sound effects (no new
  // media resource is created). Only an overlapping replay needs a clone of
  // the already-preloaded source; it hits memory/browser cache, never network.
  const canReuseCached = cached && !url.includes('/audio/bgm/') && !playingEffects.has(cached);
  let sePlayer: HTMLAudioElement;
  if (canReuseCached) {
    sePlayer = cached;
  } else if (cached) {
    sePlayer = cached.cloneNode(true) as HTMLAudioElement;
  } else {
    sePlayer = new Audio(url);
  }
  if (canReuseCached) {
    try {
      sePlayer.currentTime = 0;
    } catch (_) { /* not loaded yet */ }
  }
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
    // Some mirrored scripts repeat the exact same sprite token on one line
    // (e.g. 10-3-1n.txt: "98k/0/|98k/0/|STG44Mod/0/..."). The native stage is
    // keyed by sprite id, so repeated tokens are one sprite, not two overlays.
    const spriteTokens = [...new Set(tags.sprites.split('|').map(toText))];
    const nextSprites = spriteTokens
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
    remote.value = new Set(tags.remote.split('|').map(toText).filter((id) => id !== ''));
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
    const branchPoint = snapshot.options.length > 0
      || (snapshot.ended && (props.branchChoices?.length ?? 0) > 1);
    recordStoryState(loadedStoryKey.value, {
      save,
      snapshot,
      history: savedHistory,
      language: storyLanguage.value,
      checkpoint: branchPoint ? {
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
  if (showResumePrompt.value) {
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
/** Incoming BIN clone rendered above the still-old native base background. */
const backgroundSlowInOverlay = ref<BackgroundSlowInOverlay | null>(null);
interface ActiveBackgroundSlowIn {
  nextRawUrl: string;
  nextResolvedUrl: string;
  nextStyle: string;
  startedAt: number;
  durationMs: number;
  frame: number | undefined;
}
let activeBackgroundSlowIn: ActiveBackgroundSlowIn | null = null;
/** Set by the `bin-slow-in` directive and consumed by the same line's `:background`. */
let backgroundSlowInRequested = false;
const cgSpark = ref(false);
const cgSparkDelay = ref(0);
const cgSparkKey = ref(0);
const cgScratch = ref(false);
const cgFrame = ref(false);
const cgPan = ref(false);
const cgPanKey = ref(0);
/** Native <打海猫2> clone under the background controller (type 13). */
const hitSeaCat = ref(false);
const hitSeaCatKey = ref(0);
const visualFxCommand = ref<VisualEffectCommand | null>(null);
const visualFxReset = ref(0);
const visualFxOverlay = ref<InstanceType<typeof GlobalVisualEffectOverlay>>();
let visualFxSeq = 0;
const fxClips = ref<{ name: string; speed: number; revision: number; delaySeconds?: number }[]>([]);
const controllerShakeCommand = ref<ControllerShakeCommand | null>(null);
let controllerShakeRevision = 0;
let fxRevision = 0;
let pendingBoxGoneClips: { name: string; speed: number; delaySeconds: number }[] = [];
/** Later same-line BGM tags dropped by the transpiler's single :audio[] slot. */
let pendingDroppedBgmPaths: string[] = [];
/** `visual:white-in` cues deferred to the outgoing box's disappear event. */
let pendingBoxGoneVisuals: VisualEffectCommand[] = [];
/** True when the displayed compiled paragraph is the last page of its raw node. */
let currentLineEndsBoxGoneNode = false;
/** True once any real dialogue turn has been displayed for this story load. */
let hasDisplayedDialogue = false;
/** Wall-clock deadline while the box-gone WhiteMask1 fade-in gates the next node. */
let pendingBoxGoneVisualGateDeadline = 0;
let pendingFxGateMs = 0;
let pendingFxDisplayGateMs = 0;
/** Native ~1 s beat after an inline movie before the next textbox may spawn. */
let postVideoRevealDeadline = 0;
let nativeMaskCueOnTurn = false;
/** Set by the `narrator-mode` directive on the compiled narration line. */
let currentLineNarratorMode = false;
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
  // Camera clips (Shake/Fire/RunFast/BlackScale) use camera-shake; mask clips
  // (BlackMask/BlackPoint) use masks. Disabled effects skip their gate.
  const { masks } = resolvedEffects.value;
  const camera = resolvedEffects.value['camera-shake'];
  const motionOn = masks.enabled;
  const cameraMotionOn = camera.enabled;
  const delayMs = Math.max(0, Number(delaySeconds) || 0) * 1000;
  const wallMs = (clipName: NativeClipName, clipSpeed = 1) => {
    const control = /^(BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(clipName)
      ? masks : camera;
    if (!control.enabled) {
      return 0;
    }
    return nativeClipWallDuration(clipName, clipSpeed) * 1000;
  };
  if (name === 'RunFast' && cameraMotionOn) {
    pendingFxGateMs = delayMs + wallMs('RunFast', Number(speed) || 1);
  }
  if (name === 'BlackMask1' && motionOn) {
    // Native listEffect1 fade-to-black (Image m_Color.a 0->1 over 1.0s).
    // Effect1FinishHandle gates the next node until the mask is fully opaque;
    // the following line's BlackMask2 then starts the fade-out reveal.
    pendingFxGateMs = delayMs + wallMs('BlackMask1', Number(speed) || 1);
  }
  if (name === 'BlackPoint1' && motionOn) {
    // Native listEffect1 at box-gone blocks loading the next raw line while
    // the first halftone panel wipes the old scene to black. In the prologue
    // Fire is queued immediately before it on the same staging line.
    const fireMs = fxClips.value.slice(-2, -1).some((clip) => clip.name === 'Fire')
      ? wallMs('Fire', 1) : 0;
    pendingFxGateMs = delayMs + wallMs('BlackPoint1', Number(speed) || 1) + fireMs;
  }
  if (name === 'BlackPoint2' && motionOn) {
    // The second panel starts with the new background visible underneath,
    // but the following dialogue textbox waits for the reveal to finish.
    pendingFxDisplayGateMs = delayMs + wallMs('BlackPoint2', Number(speed) || 1);
  }
}

function applyAvgAnimTag(raw: string) {
  const key = loadedStoryKey.value || storyKey.value;
  const specialized = ['startavg/start0.txt', '0-4-1.txt', '8-1-2e.txt'].includes(key);
  if (!specialized
    && (pendingBoxGoneClips.length > 0 || pendingBoxGoneVisuals.length > 0)) {
    // A new raw line's effect directive arrived with box-gone clips still
    // pending from the previous raw node (normally already flushed on its last
    // paragraph). Fire them at this boundary; a staging-only node without a
    // visible turn was already flushed at its blank paragraph instead.
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    flushBoxGoneClips();
  }
  raw.split(';').forEach((entry) => {
    const [clip, speed, delay] = entry.split(',');
    // These stories inject the native clip sequence explicitly in
    // injectCgEffectTags (including prologue Fire + BlackPoint1/2). The generic
    // global avg_anim data overlaps those lines and would queue duplicates.
    if (specialized) {
      return;
    }
    const valid = ['Shake', 'Fire', 'RunFast', 'BlackScale', 'BlackMask1', 'BlackMask2',
      'BlackPoint1', 'BlackPoint2'].includes(clip);
    if (!valid) {
      return;
    }
    if (/^(BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(clip)) {
      nativeMaskCueOnTurn = true;
    }
    // Native listEffect1 at box-gone; all other global cue clips are lineStart.
    if (['RunFast', 'BlackPoint1', 'BlackMask1'].includes(clip)) {
      pendingBoxGoneClips.push({
        name: clip,
        speed: Number(speed) || 1,
        delaySeconds: Math.max(0, Number(delay) || 0),
      });
    } else {
      queueFxClip(clip, Number(speed) || 1, Number(delay) || 0);
    }
  });
}

function flushBoxGoneClips() {
  const clips = pendingBoxGoneClips;
  pendingBoxGoneClips = [];
  clips.forEach(({ name, speed, delaySeconds }) => queueFxClip(name, speed, delaySeconds));
  const visuals = pendingBoxGoneVisuals;
  pendingBoxGoneVisuals = [];
  visuals.forEach((queued) => {
    visualFxSeq += 1;
    const command = { ...queued, seq: visualFxSeq };
    visualFxCommand.value = command;
    // Native listEffect1 (白屏1/WhiteMask1) must finish fading to opaque white
    // before Effect1FinishHandle releases CanPlayNextNode. Gate the next node
    // for the remainder of the fade so the background swap happens underneath
    // the fully white mask, then the next line's WhiteMask2 fades it out.
    const { masks } = resolvedEffects.value;
    const wallMs = visualCommandWallMs(command, {
      reduceMotion: settings.reduceMotion,
      animationSpeed: NATIVE_ANIMATION_SPEED,
      enabled: masks.enabled,
    });
    if (wallMs > 0) {
      pendingBoxGoneVisualGateDeadline = Math.max(
        pendingBoxGoneVisualGateDeadline,
        performance.now() + wallMs,
      );
    }
  });
}

/**
 * Native `<震屏3>` (AVGEffect type 36, listEffect3): the same background-only
 * Animator `Shake` clip as 震屏, released after listEffect2/portrait effects.
 * Reuse the existing fx clip queue; ordinary 震屏 stays owned by avg_anim.
 */
/**
 * Advance packet: a box-gone batch belongs to the whole raw node. Internal
 * '+' paragraphs keep it pending; only the marked final paragraph flushes it.
 */
function flushBoxGoneClipsAtAdvance() {
  if (pendingBoxGoneClips.length === 0 && pendingBoxGoneVisuals.length === 0) {
    return;
  }
  if (currentLineEndsBoxGoneNode) {
    flushBoxGoneClips();
  }
}

function applyNewShakeTag(raw: string) {
  parseNewShakeDirective(raw).forEach(() => {
    queueFxClip('Shake', 1, 0);
  });
}
const eyeOpenRevision = ref(0);
let fxGateTimer: ReturnType<typeof setTimeout> | undefined;
let fxGateResolve: (() => void) | undefined;
const videoRuntime = reactive(new StoryVideoRuntime());
/** Native endBackgroundId path to restore when the active AVG movie closes. */
let nativeVideoRestoreBackground: string | null = null;
const activeVideo = computed(() => videoRuntime.active?.video ?? null);
const activeEndingMarker = computed(() => videoRuntime.endingMarker !== null);
const activeSlowShock = computed(() => videoRuntime.slowShock !== null);
const activeNativeOldEd = computed(() => videoRuntime.nativeOldEd !== null);
const showSlowShockEarlyLyrics = computed(() => (
  slowShockSongStartedAt.value !== null
  && !activeSlowShock.value
  && isSlowShockStory(loadedStoryKey.value)
));
const showNativeOldEdEarlyLyrics = computed(() => (
  oldEdSongStartedAt.value !== null
  && oldEdSongId.value !== null
  && !activeNativeOldEd.value
));
const videoSkippable = computed(() => (
  activeSlowShock.value || activeNativeOldEd.value || activeEndingMarker.value
  || isStoryVideoSkippable(activeVideo.value, STORY_VIDEO_DEFINITIONS)
));
const commonFxCodes = ref<string[]>([]);
const nativeFxFallbackCodes = ref<string[]>([]);
const nativeFxCodes = computed(() => commonFxCodes.value.filter((code) => code in NATIVE_FX));
/**
 * Native tier placement comes from serialized Canvas/ParticleSystemRenderer
 * sorting orders in native-common-fx-orders.json: ambient 41-49 below
 * portraits; >=50 (dust55, ribbon50, UI cut-ins, items63/64, snow70, petals100)
 * above portraits. All are kept below dialogue/toolbox/timeline here, including
 * native >60 particle exceptions intentionally clamped below dialogue.
 */
const nativeAbovePortraitFxCodes = computed(
  () => nativeFxCodes.value.filter(nativeFxAbovePortraits),
);
const nativeBelowPortraitFxCodes = computed(() => nativeFxCodes.value.filter(
  (code) => !nativeAbovePortraitFxCodes.value.includes(code),
));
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

function applyNativeVideoEndBackground() {
  if (!nativeVideoRestoreBackground) return;
  background.value = nativeVideoRestoreBackground;
  style.value = '';
  nativeVideoRestoreBackground = null;
}

function closeStoryVideo() {
  videoRuntime.finish();
  applyNativeVideoEndBackground();
}

function onNativeVideoStart(request: StoryVideoRequest) {
  // Playback itself (and its muted fallback) lives in the shared overlay;
  // StoryTeller only owns the native prefab start-AudioTriggers.
  playPrefabAudioTriggers(request.video);
  // Native AVGVideoPlayer restores the prefab's endBackgroundId (e.g. ink
  // transitions start over fullwhite but return to black) when playback ends,
  // errors, or is skipped/dismissed.
  nativeVideoRestoreBackground = storyVideoEndBackground(request.video);
}

/**
 * Native `<名单>` credits roll. It runs through the same shared movie runtime,
 * overlay and Skip control as native videos/event PVs; while active it blocks
 * following lines until it ends or is skipped.
 */
let pendingCreditsNextKey: string | null = null;

/**
 * Guarantee the credit song is playing before the roll appears. In normal
 * reading the script's own `:audio[]` line already started it (so it is left
 * untouched and uninterrupted); opening the roll directly from the timeline
 * node has no preceding BGM line, so start it here.
 */
async function ensureCreditsMusic(sequence: { bgm?: string }): Promise<void> {
  const { bgm } = sequence;
  if (!bgm) {
    return;
  }
  if (backgroundMusic && !backgroundMusic.paused && lastBGM === bgm) {
    // A script `:audio[]` line starts the song immediately before the credits
    // cue; wait for that play() promise instead of restarting the song.
    const started = lastAudioPlay?.src === bgm ? await lastAudioPlay.promise : true;
    if (started && backgroundMusic && !backgroundMusic.paused) {
      return;
    }
  }
  let started = await updateAudio(bgm);
  if (!started && backgroundMusic) {
    try {
      await backgroundMusic.play();
      started = !disposed && !!backgroundMusic && !backgroundMusic.paused;
    } catch (_) { /* retry below */ }
  }
  // Never reveal the credits screen over a silent song. If playback was
  // briefly blocked (autoplay policy), poll until the element really starts.
  while (!started && !disposed && backgroundMusic) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise<void>((resolve) => { setTimeout(resolve, 150); });
    try {
      // eslint-disable-next-line no-await-in-loop
      await backgroundMusic.play();
      started = !disposed && !backgroundMusic.paused;
    } catch (_) { /* still blocked; wait for the next gesture */ }
  }
}

let pendingCreditsStart: Promise<void> | null = null;

/**
 * Time left in the credit song when the roll starts. The song can start well
 * before the credits cue (e.g. Mirror Stage's ending theme starts during the
 * preceding scene), so the roll uses the remaining song time to finish with
 * the music instead of running past it.
 */
function creditsRemainingSeconds(
  sequence: { bgm?: string; bgmDurationSeconds?: number },
): number | undefined {
  const fallback = sequence.bgmDurationSeconds;
  if (!backgroundMusic || !sequence.bgm || lastBGM !== sequence.bgm) {
    return fallback;
  }
  const total = Number.isFinite(backgroundMusic.duration) && backgroundMusic.duration > 0
    ? backgroundMusic.duration : fallback;
  if (!total) {
    return fallback;
  }
  const current = Number.isFinite(backgroundMusic.currentTime) ? backgroundMusic.currentTime : 0;
  return Math.max(0, total - current);
}

function playCredits(missionId: string, nextKey?: string) {
  const sequence = getCreditsSequence(missionId);
  if (!sequence) return;
  const generation = loadGeneration;
  pendingCreditsNextKey = nextKey ?? null;
  const task = (async () => {
    await ensureCreditsMusic(sequence);
    if (disposed || generation !== loadGeneration) {
      return;
    }
    videoRuntime.startCredits(sequence, creditsRemainingSeconds(sequence));
  })();
  pendingCreditsStart = task;
  const clearPendingStart = () => {
    if (pendingCreditsStart === task) {
      pendingCreditsStart = null;
    }
  };
  task.then(clearPendingStart, clearPendingStart);
}

/**
 * Replay a native older Credits2 Timeline from its timeline/stage-map
 * `Credits` node. If the ending song is already playing, keep it untouched and
 * derive the song clock from its real position; otherwise start it once here.
 */
function playNativeOldEd(endingId: string, nextKey?: string) {
  if (endingId !== '2021summer' && endingId !== '2022winter' && endingId !== '2022summer') {
    return;
  }
  const ending = getNativeOldEd(endingId);
  const generation = loadGeneration;
  pendingCreditsNextKey = nextKey ?? null;
  const task = (async () => {
    const alreadyPlaying = !!backgroundMusic && !backgroundMusic.paused
      && lastBGM === ending.song;
    await ensureCreditsMusic({ bgm: ending.song });
    if (disposed || generation !== loadGeneration) {
      return;
    }
    const now = performance.now();
    const current = backgroundMusic && Number.isFinite(backgroundMusic.currentTime)
      ? backgroundMusic.currentTime : 0;
    const songStartedAt = alreadyPlaying && oldEdSongStartedAt.value !== null
      ? oldEdSongStartedAt.value
      : now - current * 1000;
    oldEdSongId.value = endingId;
    oldEdSongStartedAt.value = songStartedAt;
    videoRuntime.startNativeOldEd(endingId, songStartedAt, now);
  })();
  pendingCreditsStart = task;
  const clearPendingStart = () => {
    if (pendingCreditsStart === task) pendingCreditsStart = null;
  };
  task.then(clearPendingStart, clearPendingStart);
}

/** Replay Slow Shock's native Credits2 presentation from its `Credits` node. */
function playSlowShockCredits(nextKey?: string) {
  const generation = loadGeneration;
  pendingCreditsNextKey = nextKey ?? null;
  const task = (async () => {
    await ensureCreditsMusic({ bgm: '/audio/bgm/BGM_23S_ED.m4a' });
    if (disposed || generation !== loadGeneration) {
      return;
    }
    const now = performance.now();
    slowShockSongStartedAt.value = now;
    videoRuntime.startSlowShock(now, now);
  })();
  pendingCreditsStart = task;
  const clearPendingStart = () => {
    if (pendingCreditsStart === task) pendingCreditsStart = null;
  };
  task.then(clearPendingStart, clearPendingStart);
}

/**
 * Stop the ED element owned by an older native credits overlay. The returned
 * boolean records that this teardown actually released the song, so a later
 * unrelated overlay close cannot clear a newly started ED from another path.
 */
function stopOldEdSong(): NativeOldEdId | null {
  const owned = oldEdSongElement;
  const endingId = oldEdSongId.value;
  if (owned === null && endingId === null) return null;
  if (owned !== null) owned.pause();
  // In case an earlier path lost the direct element reference, the reader's
  // sole BGM element is still the owned ED when an ending id is active.
  if (backgroundMusic !== null && backgroundMusic !== owned) {
    backgroundMusic.pause();
  }
  if (backgroundMusic !== null && (backgroundMusic === owned || endingId !== null)) {
    backgroundMusic = null;
    lastAudioPlay = null;
    lastBGM = '';
    startTime = 0;
  }
  oldEdSongElement = null;
  oldEdSongStartedAt.value = null;
  oldEdSongId.value = null;
  return endingId;
}

/** After a credits roll closes from the timeline node, move to the next node. */
function onStoryVideoFinish() {
  applyNativeVideoEndBackground();
  const finishedOldEd = stopOldEdSong();
  slowShockSongStartedAt.value = null;
  if (!pendingCreditsNextKey) {
    return;
  }
  const target = pendingCreditsNextKey;
  pendingCreditsNextKey = null;
  if (finishedOldEd !== null && getNativeOldEd(finishedOldEd).creditsStory === target) {
    suppressNativeOldEdCueFor = target;
  }
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  navigateTo(target);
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
  nativeVideoRestoreBackground = null;
  closeStoryVideo();
  pendingDroppedBgmPaths = [];
  pendingBoxGoneClips = [];
  pendingBoxGoneVisuals = [];
  pendingBoxGoneVisualGateDeadline = 0;
  currentLineEndsBoxGoneNode = false;
  hasDisplayedDialogue = false;
  nativeInputBox.value = null;
  postVideoRevealDeadline = 0;
  commonFxCodes.value = [];
  nativeFxFallbackCodes.value = [];
  pendingFxGateMs = 0;
  pendingFxDisplayGateMs = 0;
  suppressCompiledClassFade.value = false;
  nativeMaskCueOnTurn = false;
  cgScratch.value = false;
  cgFrame.value = false;
  cgPan.value = false;
  hitSeaCat.value = false;
  hitSeaCatKey.value += 1;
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
    } else if (kind === 'hide-dialogue') {
      hideDialogueBox.value = true;
    } else if (kind === 'box-gone-last') {
      currentLineEndsBoxGoneNode = true;
    } else if (kind.startsWith('tips:')) {
      try {
        nativeDialogueTip.value = decodeURIComponent(kind.slice(5));
      } catch {
        nativeDialogueTip.value = '';
      }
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
    } else if (kind === 'bin-slow-in') {
      backgroundSlowInRequested = true;
    } else if (kind === 'narrator-mode') {
      currentLineNarratorMode = true;
      // NarratorEnter fades CanvasGroup alpha to1 over0.5s and only then
      // OnComplete -> InitDialogueContent -> DialogueShowContent. Delay the
      // first rendered character and the requested dim until that point so
      // the typewriter always starts from symbol one. Advance skips the gate.
      const narratorLeadMs = effectiveEffectDurationMs(NATIVE_NARRATOR_ENTER_MS, motionControls.value, 'textbox');
      if (narratorLeadMs > 0) {
        pendingFxDisplayGateMs = Math.max(pendingFxDisplayGateMs, narratorLeadMs);
      }
    } else if (kind === 'hit-sea-cat') {
      hitSeaCat.value = true;
      hitSeaCatKey.value += 1;
    } else if (kind === 'eye-open') {
      nativeMaskCueOnTurn = true;
      eyeOpenRevision.value += 1;
      const eyeMs = effectiveEffectDurationMs(EYE_OPEN_DURATION_MS, motionControls.value, 'masks');
      if (eyeMs > 0) {
        // Hold the tagged dialogue turn (portrait + textbox) until the eyelids
        // finish opening; advancing skips the clip and shows that turn.
        pendingFxDisplayGateMs = Math.max(
          pendingFxDisplayGateMs,
          eyeMs,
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
        if (visualEffectPhase(command.kind) === 'dialogueBoxDisappear') {
          pendingBoxGoneVisuals.push(command);
        } else {
          visualFxCommand.value = command;
        }
      }
    } else if (kind.startsWith('video:')) {
      // Playback is always real-time and controlled by the shared overlay;
      // nextLine holds script progress while any movie overlay is still up.
      const request = parseStoryVideoDirective(entry);
      const nativeEnding = request ? findNativeOldEdByCode(request.video) : undefined;
      if (request && nativeEnding) {
        if (suppressNativeOldEdCueFor === loadedStoryKey.value) {
          // The replay already finished/was skipped and its ED was stopped.
          // Continue into the post-credits prose without replaying the cue.
          suppressNativeOldEdCueFor = null;
        } else {
          const now = performance.now();
          const needsSongStart = oldEdSongStartedAt.value === null;
          const songStartedAt = oldEdSongStartedAt.value ?? now;
          oldEdSongId.value = nativeEnding.id;
          oldEdSongStartedAt.value = songStartedAt;
          // The Credits2 cue opens the native prefab Timeline. Lyric graphics stay
          // on the actual song clock from the earlier BGM line; BGM is not restarted.
          videoRuntime.startNativeOldEd(nativeEnding.id, songStartedAt, now);
          if (needsSongStart) {
            // Direct entry into a post-credits script (or a timeline replay) has
            // no prior in-script BGM line: start the ED once at this cue.
            ensureCreditsMusic({ bgm: nativeEnding.song });
          }
        }
      } else if (request?.video === '2023SpringEd_2' && isSlowShockStory(loadedStoryKey.value)) {
        const now = performance.now();
        const songStartedAt = slowShockSongStartedAt.value ?? now;
        slowShockSongStartedAt.value = songStartedAt;
        // The native Credits2 cue owns the opening cards, film and closing
        // cards. Its lyric clock remains anchored to the earlier song line.
        videoRuntime.startSlowShock(songStartedAt, now);
      } else {
        videoRuntime.startFromDirective(entry);
      }
    } else if (kind.startsWith('ed-marker:')) {
      const marker = findInGameEdMarker(kind.slice('ed-marker:'.length));
      if (marker) {
        // The native ending film is absent locally: hold its position with a
        // visible, skippable marker instead of requesting a missing movie.
        videoRuntime.startEndingMarker(marker);
      }
    } else if (kind.startsWith('credits:')) {
      const missionId = kind.slice('credits:'.length);
      if (/^\d+$/.test(missionId)) {
        playCredits(missionId);
      }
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
      const payload = kind.slice('sfx_drop:'.length);
      try {
        if (payload.startsWith('bgm:')) {
          const value = decodeURIComponent(payload.slice('bgm:'.length));
          const path = value.startsWith('/audio/bgm/') ? value : `/audio/bgm/${value}.m4a`;
          if (isUsableAssetPath(path)) pendingDroppedBgmPaths.push(path);
        } else {
          const value = decodeURIComponent(payload);
          const path = value.startsWith('/audio/se/') ? value : `/audio/se/${value}.m4a`;
          if (isUsableAssetPath(path)) playAudio(path);
        }
      } catch {
        // Ignore malformed supplementary paths; the primary audio slot is intact.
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
  const camera = resolvedEffects.value['camera-shake'];
  const playbackOptions = {
    enabled: camera.enabled,
    reduceMotion: settings.reduceMotion,
    animationSpeed: NATIVE_ANIMATION_SPEED,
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

/**
 * Advance or disabled camera-shake: stop an in-flight background move at its
 * final pose instead of letting it keep animating.
 */
function finishBackgroundMove() {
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

/** Drop an in-flight SlowIn clone without promoting it (story reset/unmount). */
function cancelBackgroundSlowIn() {
  const active = activeBackgroundSlowIn;
  if (active?.frame !== undefined) {
    cancelAnimationFrame(active.frame);
    active.frame = undefined;
  }
  activeBackgroundSlowIn = null;
  backgroundSlowInOverlay.value = null;
}

/**
 * Advance, held skim or a disabled camera/background toggle completes
 * `<BIN_SlowIn>` immediately: install the incoming BIN and remove the clone,
 * exactly like the native 1.5 s OnBackgroundSlowInFinish handoff.
 */
function finishBackgroundSlowIn(): boolean {
  const active = activeBackgroundSlowIn;
  if (!active) {
    return false;
  }
  if (active.frame !== undefined) {
    cancelAnimationFrame(active.frame);
    active.frame = undefined;
  }
  activeBackgroundSlowIn = null;
  backgroundSlowInOverlay.value = null;
  background.value = active.nextRawUrl;
  style.value = active.nextStyle;
  return true;
}

/**
 * Native AVGBackgroundController.BackgroundSlowIn (`<BIN_SlowIn>`): keep the
 * controller's old base image visible and fade a clone showing the incoming
 * BIN from CanvasGroup alpha 0 to 1 over 1500 ms with DOTween's OutQuad
 * (Ease.Unset default). At 1.5 s the new BIN becomes the base image underneath
 * and the clone is destroyed with no visual jump.
 */
function startBackgroundSlowIn(nextRawUrl: string, nextStyle: string) {
  // A new :background while a clone is still active first commits the previous
  // target, matching the native finish handoff before installing the next BIN.
  finishBackgroundSlowIn();
  const camera = resolvedEffects.value['camera-shake'];
  if (!camera.enabled || settings.reduceMotion) {
    background.value = nextRawUrl;
    style.value = nextStyle;
    return;
  }
  const durationMs = BIN_SLOW_IN_DURATION_MS;
  if (!(durationMs > 0)) {
    background.value = nextRawUrl;
    style.value = nextStyle;
    return;
  }
  const active: ActiveBackgroundSlowIn = {
    nextRawUrl,
    nextResolvedUrl: resolveMediaUrl(nextRawUrl),
    nextStyle,
    startedAt: performance.now(),
    durationMs,
    frame: undefined,
  };
  activeBackgroundSlowIn = active;
  backgroundSlowInOverlay.value = {
    url: active.nextResolvedUrl,
    style: nextStyle,
    opacity: binSlowInOpacityAt(0, durationMs),
  };
  const step = (now: number) => {
    if (activeBackgroundSlowIn !== active) {
      return;
    }
    const elapsed = now - active.startedAt;
    if (elapsed >= active.durationMs) {
      finishBackgroundSlowIn();
      return;
    }
    backgroundSlowInOverlay.value = {
      url: active.nextResolvedUrl,
      style: nextStyle,
      opacity: binSlowInOpacityAt(elapsed, active.durationMs),
    };
    active.frame = requestAnimationFrame(step);
  };
  active.frame = requestAnimationFrame(step);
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
  if (pendingBoxGoneVisualGateDeadline > 0) {
    const remainingMs = pendingBoxGoneVisualGateDeadline - performance.now();
    pendingBoxGoneVisualGateDeadline = 0;
    if (remainingMs > 0) {
      const gateGeneration = loadGeneration;
      // Native listEffect1 (白屏1/WhiteMask1) completion gates CanPlayNextNode:
      // load the new background/line only once the white fade-in is opaque.
      await waitFxGate(remainingMs);
      if (disposed || gateGeneration !== loadGeneration) {
        return;
      }
    }
  }
  let l = story.next(option);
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
      pendingBoxGoneVisuals = [];
      pendingBoxGoneVisualGateDeadline = 0;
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
    // BGM directives for this compiled line are collected in applyCgEffectTag
    // and started after the primary :audio[] update below.
    pendingDroppedBgmPaths = [];
    hideDialogueBox.value = false;
    nativeDialogueTip.value = '';
    currentLineEndsBoxGoneNode = false;
    backgroundSlowInRequested = false;
    currentLineNarratorMode = false;
    if (cgEffectTag) {
      applyCgEffectTag(cgEffectTag);
    }
    if (pendingCreditsStart) {
      const creditsStartGeneration = loadGeneration;
      // The credits overlay must not appear (or advance) until the song has
      // actually started playing.
      // eslint-disable-next-line no-await-in-loop
      await pendingCreditsStart;
      if (disposed || creditsStartGeneration !== loadGeneration) {
        return;
      }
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
    // Hold the script while any native movie overlay is still up, including
    // wait=0 ink/eye/noise cues. Otherwise the next line commits unseen under
    // the opaque movie and the reader sits on it after the movie ends until a
    // click; waiting here lets the next line reveal automatically after the
    // one-second beat (or finishes the node directly if the movie was last).
    if (videoRuntime.blocksNextLine || videoRuntime.active !== null) {
      // A movie boundary is a scene boundary: never leave the outgoing box
      // open under/after the movie or suppress the incoming line's reveal.
      scene.value?.prepareDialogForVideo?.();
      const videoGeneration = loadGeneration;
      const waitedCredits = videoRuntime.credits !== null;
      const waitedSlowShock = videoRuntime.slowShock !== null;
      const waitedOldEd = videoRuntime.nativeOldEd !== null;
      // Only the Skip button may close a movie; advance input is ignored.
      // eslint-disable-next-line no-await-in-loop
      await waitForVideo();
      if (disposed || videoGeneration !== loadGeneration) {
        return;
      }
      if (!waitedCredits && !waitedSlowShock && !waitedOldEd
        && resolvedEffects.value.textbox.enabled) {
        postVideoRevealDeadline = performance.now() + 1000;
      }
      if (waitedCredits) {
        // The credits-bearing chunk is the overlay itself (and in Singularity
        // only repeats the ending line). After the roll ends or is skipped,
        // consume the chunk and continue: if it was the last chunk the node
        // finishes and rolls straight into the next node.
        l = story.next();
        continue; // eslint-disable-line no-continue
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
      const nextBackground = toText(line.text);
      // A lone closing tag (e.g. raw `</BIN>` in -20-3-2end.txt line15)
      // compiles to the unusable `/images/background/.png`; native ignores it
      // and keeps the previous background, so never replace the live image.
      if (isUsableAssetPath(nextBackground)) {
        const display = tags.background.trim();
        // AVGBackgroundController destroys the HitSeaCat clone when the base
        // background is replaced (prologue start0 line12 / recollection).
        hitSeaCat.value = false;
        if (backgroundSlowInRequested) {
          startBackgroundSlowIn(nextBackground, display);
        } else {
          finishBackgroundSlowIn();
          background.value = nextBackground;
          style.value = display;
        }
      }
    } else if (tags.se !== undefined) {
      playAudio(toText(line.text));
    } else if (tags.audio !== undefined) {
      updateAudio(toText(line.text));
      if (pendingDroppedBgmPaths.length > 0) {
        const paths = pendingDroppedBgmPaths;
        pendingDroppedBgmPaths = [];
        paths.forEach((path) => updateAudio(path));
      }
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
      if (postVideoRevealDeadline > 0) {
        const remainingMs = postVideoRevealDeadline - performance.now();
        postVideoRevealDeadline = 0;
        if (remainingMs > 0) {
          const gateGeneration = loadGeneration;
          // Native post-PV dialogue beat: the next textbox spawns about a
          // second after an inline movie closes, as after a new speaker enters.
          // Advancing clears this gate immediately via waitFxGate.
          // eslint-disable-next-line no-await-in-loop
          await waitFxGate(remainingMs);
          if (disposed || gateGeneration !== loadGeneration) {
            return;
          }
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
      narratorMode.value = currentLineNarratorMode;
      nativeInputBox.value = getNativeInputBoxCue(loadedStoryKey.value, line.text);
      updateLine(line.text, tags);
      hasDisplayedDialogue = true;
      afterAdvance();
      return;
    } else if (pendingBoxGoneClips.length > 0 || pendingBoxGoneVisuals.length > 0) {
      // A staging-only blank paragraph (no visible dialogue text) ends a raw
      // node whose dialogue box never appears. Fire its box-gone effects now,
      // like native, instead of leaving them pending to fire on a later line's
      // advance (which blacked out Chaos' Abyss III and other stage-only cues).
      // Before the first visible turn there is no outgoing dialogue box: opening
      // BlackMask1 cues (e.g. Departure Time I raw1) must not leave an opaque
      // mask over the opening narration when the following node has no reveal.
      if (!hasDisplayedDialogue) {
        pendingBoxGoneClips = [];
        pendingBoxGoneVisuals = [];
      }
      flushBoxGoneClips();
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
  pendingBoxGoneVisuals = [];
  pendingBoxGoneVisualGateDeadline = 0;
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
      if (tags.background !== undefined
        && isUsableAssetPath(toText(line.text ?? ''))) {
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
  const { textbox } = resolvedEffects.value;
  return textbox.enabled;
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
function solveNativeInputBox() {
  nativeInputBox.value = null;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  requestNextLine();
}

function requestNextLine(option?: number) {
  // The log is modal for reading progression: Space/click/auto must neither
  // advance the script nor dismiss it. Only the LOG toggle closes the log.
  if (showingHistory.value) {
    cancelAuto();
    return;
  }
  // The resume prompt requires an explicit Resume / Start over choice.
  if (showResumePrompt.value) {
    cancelAuto();
    return;
  }
  // The native InputBox consumes input until the exact passcode is confirmed.
  if (nativeInputBox.value) {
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
  if (videoRuntime.credits) {
    // While rolling, only Skip may dismiss credits. Once the roll has stopped
    // on its thank-you section, Space/click dismiss through the fade system.
    if (videoRuntime.creditsAtEnd) {
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      dismissCreditsWithFade().catch(() => { /* dismissal already guarded */ });
    }
    return;
  }
  if (pendingCreditsStart) {
    // Wait for the credit song to actually begin before accepting input.
    return;
  }
  if (activeVideo.value || activeEndingMarker.value || activeSlowShock.value
    || activeNativeOldEd.value || videoRuntime.active !== null || videoRuntime.waiting) {
    // Movies, ending films and ending markers can only be skipped with the
    // Skip button; click/Space/auto must not dismiss the overlay.
    return;
  }
  // Any advance during a presentation animation skips the remaining motion
  // immediately. Box-less gates keep the outgoing box hidden and the pending
  // next turn then runs its ordinary reveal.
  scene.value?.skipPresentationAnimation();
  visualFxOverlay.value?.skipVisualEffect?.();
  // Advance also finishes an in-flight bg_move at its final pose.
  finishBackgroundMove();
  finishBackgroundSlowIn();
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
    flushBoxGoneClipsAtAdvance();
    advanceAfterDialogHide(option);
    return;
  }
  const sceneRef = scene.value;
  if (!sceneRef?.playDialogHide) {
    flushBoxGoneClipsAtAdvance();
    advanceAfterDialogHide(option);
    return;
  }
  if (narratorMode.value && sceneRef.playNarratorExit) {
    // Native NarratorExit fades the outgoing narration alpha 1->0 over500ms;
    // its completion runs the dialogue-box-disappear callback and advances.
    const advanced = sceneRef.playNarratorExit(() => {
      flushBoxGoneClipsAtAdvance();
      advanceAfterDialogHide(option);
    });
    if (advanced) return;
  }
  if (pendingBoxGoneClips.length === 0 && pendingBoxGoneVisuals.length === 0) {
    // A pending scene change (background swap or visual/mask effect) means the
    // dialog must collapse so the transition is visible behind a hidden box,
    // instead of being smothered by a kept-open same-speaker continuation.
    if (!peekNextLineHasSceneChange()) {
      const nextNarrator = peekNextNarrator();
      if (nextNarrator !== null && nextNarrator === narrator.value.trim()) {
        sceneRef.keepDialogOpenForNextLine?.();
        flushBoxGoneClipsAtAdvance();
        advanceAfterDialogHide(option);
        return;
      }
      // Same narrator but no scene change: fall through to normal hide so the
      // box still collapses and reveals for the next turn.
    }
  }
  sceneRef.playDialogHide(() => {
    flushBoxGoneClipsAtAdvance();
    advanceAfterDialogHide(option);
  });
}

/**
 * Held fast-read tick: skip whatever motion is active on the current turn and
 * advance one line immediately. Animations stay enabled for every newly shown
 * line; only this input's skip path completes them early.
 */
function requestFastAdvance() {
  if (showingHistory.value || showResumePrompt.value) {
    cancelAuto();
    return;
  }
  if (navigationPending.value || preloading.value || props.loading
    || nodeTransitionActive.value) {
    return;
  }
  if (videoRuntime.credits) {
    if (videoRuntime.creditsAtEnd) {
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      dismissCreditsWithFade().catch(() => { /* dismissal already guarded */ });
    }
    return;
  }
  if (pendingCreditsStart) {
    return;
  }
  if (activeVideo.value || activeEndingMarker.value || activeSlowShock.value
    || activeNativeOldEd.value || videoRuntime.active !== null || videoRuntime.waiting) {
    // Only the Skip button may close a movie; fast advance must leave it up.
    return;
  }
  scene.value?.skipPresentationAnimation();
  visualFxOverlay.value?.skipVisualEffect?.();
  finishBackgroundMove();
  finishBackgroundSlowIn();
  if (fxGateResolve) {
    clearFxGate();
    return;
  }
  if (cgDelayGate.pending) {
    cgDelayGate.skip();
    return;
  }
  flushBoxGoneClipsAtAdvance();
  advanceAfterDialogHide();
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
  const { masks } = resolvedEffects.value;
  if (!masks.enabled) {
    return;
  }
  clearNodeTransitionTimer();
  // Credits dismissal may already have faded the stage to solid black; keep
  // that veil opaque instead of flashing the old scene back before swapping.
  if (!nodeTransitionActive.value) {
    nodeTransitionActive.value = false;
    await nextTick();
    if (disposed || generation !== loadGeneration) {
      return;
    }
    nodeTransitionActive.value = true;
  }
  await new Promise<void>((resolve) => {
    nodeFadeResolve = resolve;
    nodeFadeTimer = setTimeout(() => {
      nodeFadeTimer = undefined;
      nodeFadeResolve = undefined;
      resolve();
    }, 170);
  });
}

let creditsDismissing = false;

/**
 * Fade credits out to black through the reader's node-transition veil, then
 * swap back to the remaining story: the next lines of this node when there
 * are any, otherwise the following reading-order node (e.g. Singularity's
 * Post-credits) when the end of the node is reached.
 */
async function dismissCreditsWithFade() {
  if (!videoRuntime.credits || creditsDismissing) {
    return;
  }
  creditsDismissing = true;
  try {
    const { masks } = resolvedEffects.value;
    const fadeMs = masks.enabled ? 170 : 0;
    if (fadeMs > 0) {
      clearNodeTransitionTimer();
      if (!nodeTransitionActive.value) {
        nodeTransitionActive.value = false;
        await nextTick();
        if (disposed) {
          return;
        }
        nodeTransitionActive.value = true;
      }
      await new Promise<void>((resolve) => {
        nodeFadeResolve = resolve;
        nodeFadeTimer = setTimeout(() => {
          nodeFadeTimer = undefined;
          nodeFadeResolve = undefined;
          resolve();
        }, fadeMs);
      });
    }
    if (disposed) {
      return;
    }
    const nextKey = pendingCreditsNextKey;
    pendingCreditsNextKey = null;
    videoRuntime.finish();
    if (nextKey) {
      // Timeline-node path: the next node takes over while the veil is opaque.
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      navigateTo(nextKey);
      return;
    }
    // Normal reading: the awaited nextLine() continues now. Give it two paint
    // frames to show the post-credits lines (or start the next-node swap).
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    if (disposed) {
      return;
    }
    // If a node swap started, updateStory owns the veil and fades it in after
    // the new node paints. Otherwise reveal the remaining story in this node.
    if (!navigationPending.value) {
      nodeTransitionActive.value = false;
    }
  } finally {
    creditsDismissing = false;
  }
}

function resetScene(preserveOldEdSong = false) {
  cancelBackgroundSlowIn();
  narratorMode.value = false;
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
  if (preserveOldEdSong) {
    // The credits-bearing node hands over to its post-credits script while
    // the ED song is already playing. Keep that actual audio element (and its
    // song clock) running; stop only one-shot SFX from the previous node.
    Array.from(playingEffects).forEach((player) => player.pause());
    playingEffects.clear();
  } else {
    stopAllAudio();
    slowShockSongStartedAt.value = null;
    oldEdSongStartedAt.value = null;
    oldEdSongId.value = null;
  }
  history.splice(0);
}

function advanceHoldTick(): boolean {
  // The log is modal: never dismiss or advance it, and stop the hold so it
  // cannot leak into whatever is underneath after the modal closes.
  if (showingHistory.value || showResumePrompt.value) {
    return false;
  }
  if (videoRuntime.credits) {
    // While the roll is scrolling, only Skip may dismiss it. Once it holds on
    // the thank-you section, one press (like click/Space) dismisses through
    // the fade; never keep repeating into the dialogue hidden underneath.
    if (videoRuntime.creditsAtEnd) {
      scene.value?.advanceFromKey?.();
    }
    return false;
  }
  if (activeVideo.value || activeEndingMarker.value || activeSlowShock.value
    || activeNativeOldEd.value || videoRuntime.active !== null || videoRuntime.waiting) {
    // Skimming must not dismiss or skip a movie; stop the hold so it cannot
    // keep repeating into dialogue hidden underneath either.
    return false;
  }
  if (options.value.length > 0) {
    return false;
  }
  scene.value?.setSkimReading?.(true);
  // Each held tick skips whatever motion is active and advances a turn.
  // Presentation animations are never disabled; new lines start them normally.
  return scene.value?.advanceFast?.() ?? true;
}

function endSkimReading() {
  scene.value?.setSkimReading?.(false);
}

const advanceHold = new AdvanceHoldLoop({
  onTick: advanceHoldTick,
  onStop: endSkimReading,
});

async function updateStory(chunk?: string, restart = false) {
  if (disposed) {
    return;
  }
  const nextStoryName = storyKey.value.replace(/\\/g, '/').replace(/^.*\//, '');
  if (suppressNativeOldEdCueFor !== null && suppressNativeOldEdCueFor !== nextStoryName) {
    suppressNativeOldEdCueFor = null;
  }
  const preserveOldEdSong = !restart
    && oldEdSongStartedAt.value !== null
    && oldEdSongId.value !== null
    && getNativeOldEd(oldEdSongId.value).creditsStory === nextStoryName;
  videoRuntime.finish();
  if (!preserveOldEdSong) {
    slowShockSongStartedAt.value = null;
    oldEdSongStartedAt.value = null;
    oldEdSongId.value = null;
  }
  pendingCreditsNextKey = null;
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
  resetScene(preserveOldEdSong);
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
  const storedCheckpoint = restart ? undefined : getStoryCheckpoint(loadedStoryKey.value);
  const checkpointLanguageMatches = storedCheckpoint !== undefined
    && (storedCheckpoint.language ?? record?.language ?? 'en') === storyLanguage.value;
  const checkpoint = props.resumeAtChoice && checkpointLanguageMatches
    ? storedCheckpoint
    : undefined;
  const branchCheckpoint = !checkpoint && props.resumeAtBranchEnd && checkpointLanguageMatches
    ? storedCheckpoint
    : undefined;
  const branchRecord = !checkpoint && !branchCheckpoint && props.resumeAtBranchEnd
    && record?.save && record.snapshot
    && (record.language ?? 'en') === storyLanguage.value
    ? record
    : undefined;
  const restoreCheckpoint = checkpoint ?? branchCheckpoint;
  if (restoreCheckpoint) {
    resumeRecord.value = {
      status: 'reading',
      save: restoreCheckpoint.save,
      snapshot: restoreCheckpoint.snapshot,
      history: restoreCheckpoint.history,
      language: restoreCheckpoint.language ?? record?.language,
      updatedAt: record?.updatedAt ?? Date.now(),
    };
    canPersist.value = persistenceEnabled.value;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    resumeStory();
  } else if (branchRecord) {
    resumeRecord.value = branchRecord;
    canPersist.value = persistenceEnabled.value;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    resumeStory();
  } else if (props.allowResume && record?.status === 'reading' && record.save
    && record.snapshot && !record.snapshot.ended
    && (record.language ?? 'en') === storyLanguage.value
    && !isStartingLineReadingRecord(record)) {
    resumeRecord.value = record;
    if (props.autoResume) {
      canPersist.value = persistenceEnabled.value;
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      resumeStory();
    } else {
      showResumePrompt.value = true;
    }
  } else {
    canPersist.value = persistenceEnabled.value;
    if (props.storyKey && props.trackProgress !== false) {
      setLastStory(loadedStoryKey.value);
    }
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
defineExpose({
  restartStory, playCredits, playNativeOldEd, playSlowShockCredits,
});

function chooseDisplayedOption(option: number) {
  requestNextLine(option);
}

function applySnapshot(snapshot: StorySnapshot) {
  cancelBackgroundSlowIn();
  narratorMode.value = false;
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
    const cachedAudio = getPreloadedAudio(snapshot.bgm.src);
    const audio = cachedAudio ?? new Audio(resolveMediaUrl(snapshot.bgm.src));
    audio.loop = true;
    audio.volume = settings.volume;
    lastBGM = snapshot.bgm.src;
    startTime = snapshot.bgm.time;
    if (isSlowShockStory(loadedStoryKey.value) && isSlowShockSongPath(snapshot.bgm.src)
      && !snapshot.bgm.paused) {
      slowShockSongStartedAt.value = performance.now() - snapshot.bgm.time * 1000;
    }
    const restoredOldEdId = !snapshot.bgm.paused
      ? isNativeOldEdStorySong(loadedStoryKey.value, snapshot.bgm.src) : null;
    if (restoredOldEdId) {
      oldEdSongId.value = restoredOldEdId;
      oldEdSongStartedAt.value = performance.now() - snapshot.bgm.time * 1000;
    }
    const restorePlayback = () => {
      try {
        audio.currentTime = snapshot.bgm?.time ?? 0;
      } catch (_) { /* metadata not ready yet */ }
      if (!snapshot.bgm?.paused) {
        audio.play().catch(() => { /* autoplay may be blocked */ });
      }
    };
    if (cachedAudio && cachedAudio.readyState >= 1) {
      restorePlayback();
    } else {
      audio.addEventListener('loadedmetadata', restorePlayback, { once: true });
    }
    backgroundMusic = audio;
  }
}

function startOver() {
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  // Choosing "Start over" forgets the saved point for good; the node is
  // already showing its first line, so nothing is persisted until the reader
  // advances to a new line.
  clearSavedPosition(loadedStoryKey.value);
  canPersist.value = persistenceEnabled.value;
  if (props.storyKey && props.trackProgress !== false) {
    setLastStory(loadedStoryKey.value);
  }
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
  canPersist.value = persistenceEnabled.value;
  saveProgressNow();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function scheduleAuto() {
  if (!auto.value) {
    cancelAuto();
    return;
  }
  if (ended.value || showingHistory.value || showResumePrompt.value
    || options.value.length > 0) {
    return;
  }
  cancelAuto();
  const wait = settings.autoDelay * 1000 + text.value.length * 12;
  autoHandle = setTimeout(() => {
    autoHandle = undefined;
    if (auto.value && !ended.value && !showResumePrompt.value) {
      requestNextLine();
    }
  }, wait);
}
watch(showResumePrompt, async (shown) => {
  if (!shown) {
    return;
  }
  // The prompt is a one-shot explicit choice: stop auto/timers and focus the
  // default Resume button so Space/Enter/touch/gamepad all pick a side.
  auto.value = false;
  cancelAuto();
  advanceHold.stop();
  await nextTick();
  resumeButtonEl.value?.focus();
});
watch(auto, scheduleAuto);
watch(() => settings.autoDelay, () => { if (auto.value) scheduleAuto(); });
watch(() => settings.reduceMotion, (reduced) => {
  if (!reduced) return;
  finishBackgroundMove();
  // Release an in-flight node veil immediately instead of fading it out.
  clearNodeTransitionTimer();
  nodeTransitionActive.value = false;
  finishBackgroundSlowIn();
});
watch(
  () => [resolvedEffects.value.portraits.enabled, settings.reduceMotion],
  () => {
    const { portraits } = resolvedEffects.value;
    if (portraits.enabled && !settings.reduceMotion) {
      return;
    }
    flushPendingPortraitDelays();
  },
);
watch(
  () => resolvedEffects.value['camera-shake'].enabled,
  () => {
    const camera = resolvedEffects.value['camera-shake'];
    if (!camera.enabled) {
      finishBackgroundMove();
      finishBackgroundSlowIn();
    }
  },
);
watch(
  () => resolvedEffects.value.masks.enabled,
  () => {
    const { masks } = resolvedEffects.value;
    if (!masks.enabled) {
      // Release an in-flight node veil immediately instead of fading it out.
      clearNodeTransitionTimer();
      nodeTransitionActive.value = false;
    }
  },
);

function storyAdvanceKeyContext(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return isStoryAdvanceContext(
    target?.tagName,
    document.activeElement?.tagName,
    target?.isContentEditable === true,
  );
}

function handleAdvanceKeyDown(event: KeyboardEvent) {
  if (!isAdvanceKey(event) || !storyAdvanceKeyContext(event)) {
    return;
  }
  if (showResumePrompt.value) {
    // The prompt owns focus; never advance the node hidden underneath it.
    event.preventDefault();
    return;
  }
  if (event.repeat === true) {
    // Ignore OS auto-repeat edges; the hold loop owns the repeat cadence.
    event.preventDefault();
    return;
  }
  if (!isAdvanceHoldKeyDown(event)) {
    return;
  }
  // Prevent Space scrolling / focused-button activation and keep the key's
  // default action from swallowing the physical press. The advance itself is
  // driven directly from keydown, so it never depends on a keypress event.
  event.preventDefault();
  if (settings.holdToSkim) {
    if (advanceHold.start('keyboard')) {
      scene.value?.advanceFromKey?.();
    }
  } else {
    scene.value?.advanceFromKey?.();
  }
}

function handleAdvanceKeyUp(event: KeyboardEvent) {
  if (isAdvanceKey(event)) {
    advanceHold.release('keyboard');
  }
}

function handleGamepadAdvanceHoldStart() {
  if (settings.holdToSkim) {
    advanceHold.start('gamepad');
  }
}

function handleGamepadAdvanceHoldEnd() {
  advanceHold.release('gamepad');
}

function releaseAdvanceHold() {
  advanceHold.stop();
}
watch(() => settings.holdToSkim, (enabled) => {
  if (!enabled) {
    releaseAdvanceHold();
  }
});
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
  // size and equals native 127.36px at the 1264x711 desktop reference. A
  // smaller UI size shrinks the narrator row and top margin, and the text
  // viewport reclaims that space so its first line starts higher up.
  return defaultReaderTextHeight(
    width,
    height,
    readerUsesNormalizedLayout() ? 'normalized' : 'native',
    settings.uiSize / 100,
  );
}

const textHeight = computed(() => {
  if (showingHistory.value) {
    return 'calc(100vh - 6em - 24px)';
  }
  return `${settings.textHeight ?? defaultTextHeight()}px`;
});
const typographyRevision = computed(() => (
  `${settings.textSize}:${settings.uiSize}:${settings.lineSpacing}:${settings.readingFont}`
));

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
  if (isDualRandomnessHubKey(key) || isIsomerHubKey(key) || parsePoincareGameplayKey(key)) {
    // Opening the existing branch-choice menu must not leave the reader stuck
    // in a navigation-pending state behind the menu.
    emit('timeline-select', key);
    timelineOpen.value = false;
    return;
  }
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
  if (isDualRandomnessHubKey(key) || isIsomerHubKey(key)) {
    // A Dual Randomness POV hub opens its POV prompt without replacing the
    // finished story, so the reader stays mounted behind the dialog.
    emit('navigate', key);
    return;
  }
  navigationPending.value = true;
  emit('navigate', key);
}

function handlePageHide() {
  releaseAdvanceHold();
  flushOnExit();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    releaseAdvanceHold();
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
  window.addEventListener('blur', releaseAdvanceHold);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  document.addEventListener('fullscreenchange', refreshFullscreen);
  document.addEventListener('webkitfullscreenchange', refreshFullscreen);
  document.addEventListener('keydown', handleAdvanceKeyDown);
  document.addEventListener('keyup', handleAdvanceKeyUp);
  document.addEventListener(ADVANCE_HOLD_START_EVENT, handleGamepadAdvanceHoldStart);
  document.addEventListener(ADVANCE_HOLD_END_EVENT, handleGamepadAdvanceHoldEnd);
});

onUnmounted(() => {
  disposed = true;
  releaseAdvanceHold();
  clearPortraitDelayTimers();
  clearNodeTransitionTimer();
  timelineOutlineObserver?.disconnect();
  timelineOutlineObserver = undefined;
  releaseLandscapeMode();
  auto.value = false;
  cancelAuto();
  cancelBackgroundSlowIn();
  resetBackgroundMove();
  resetCgEffects();
  flushOnExit();
  window.removeEventListener('resize', updateViewport);
  window.removeEventListener('orientationchange', updateViewport);
  window.visualViewport?.removeEventListener('resize', updateViewport);
  window.removeEventListener('pagehide', handlePageHide);
  window.removeEventListener('blur', releaseAdvanceHold);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  document.removeEventListener('fullscreenchange', refreshFullscreen);
  document.removeEventListener('webkitfullscreenchange', refreshFullscreen);
  document.removeEventListener('keydown', handleAdvanceKeyDown);
  document.removeEventListener('keyup', handleAdvanceKeyUp);
  document.removeEventListener(ADVANCE_HOLD_START_EVENT, handleGamepadAdvanceHoldStart);
  document.removeEventListener(ADVANCE_HOLD_END_EVENT, handleGamepadAdvanceHoldEnd);
  stopAllAudio();
  videoRuntime.finish();
  story.dispose();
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
    :hit-sea-cat="hitSeaCat"
    :hit-sea-cat-key="hitSeaCatKey"
  :cg-spark="cgSpark"
  :cg-spark-delay="cgSparkDelay"
  :cg-spark-key="cgSparkKey"
  :fx-clips="fxClips"
  :controller-shake="controllerShakeCommand"
  :eye-open-revision="eyeOpenRevision"
    :background-url="resolveMediaUrl(background)"
    :background-style="style"
    :background-slow-in="backgroundSlowInOverlay"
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
    :pop-char-animation-interval="popCharAnimationInterval"
    :typewriter-enabled="typewriterEnabled"
    :options="displayedOptions"
    :line-revision="lineRevision"
    :animate-textbox="resolvedEffects.textbox.enabled"
    :effect-controls="resolvedEffects"
    :node-transition-active="nodeTransitionActive"
    :suppress-compiled-fade="suppressCompiledClassFade"
    :reduce-motion="settings.reduceMotion"
    :typography-revision="typographyRevision"
    @click="() => { auto = false; requestNextLine(); }"
    @fast-advance="requestFastAdvance"
    @close-history="showHistory"
    @choose="(v) => chooseDisplayedOption(v)"
    @unhide="hideText = false"
    @animation-finished="scheduleAuto"
    :loading="loading || preloading"
    :history="showingHistory"
    :hide-text="hideText"
    :hide-dialogue="hideDialogueBox"
    :narrator-mode="narratorMode"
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
    <template #ambientFx>
      <common-effects-layer :codes="proceduralFxCodes" :reduce-motion="settings.reduceMotion"
        :ambient-effects="resolvedEffects['ambient-particles'].enabled" />
      <native-common-fx-overlay :codes="nativeBelowPortraitFxCodes"
        z-layer="belowPortraits"
        :reduce-motion="settings.reduceMotion"
        :ambient-effects="resolvedEffects['ambient-particles'].enabled"
        @native-fallback="onNativeFxFallback" />
    </template>
    <template #effectUi>
      <native-common-fx-overlay :codes="nativeAbovePortraitFxCodes"
        z-layer="abovePortraits"
        :reduce-motion="settings.reduceMotion"
        :ambient-effects="resolvedEffects['ambient-particles'].enabled"
        @native-fallback="onNativeFxFallback" />
    </template>
    <template #overlay>
      <NativeInputBox v-if="nativeInputBox" :cue="nativeInputBox"
        :reduce-motion="settings.reduceMotion"
        @solved="solveNativeInputBox" />
      <global-visual-effect-overlay :command="visualFxCommand" :reset-key="visualFxReset"
        ref="visualFxOverlay"
        :effect-controls="resolvedEffects"
        :reduce-motion="settings.reduceMotion"
        :ambient-effects="resolvedEffects['ambient-particles'].enabled" />
      <div class="node-transition-veil" :class="{ active: nodeTransitionActive }"
        :style="{ transitionDuration: `${nodeTransitionDurationMs}ms` }"
        aria-hidden="true"></div>
      <div v-if="nativeDialogueTip" class="native-tips" aria-live="polite">
        {{ nativeDialogueTip }}
      </div>
      <slow-shock-credits-layer v-if="showSlowShockEarlyLyrics"
        :key="`ss-lyrics:${slowShockSongStartedAt}`"
        :song-started-at="slowShockSongStartedAt" />
      <native-old-ed-credits-layer v-if="showNativeOldEdEarlyLyrics && oldEdSongId"
        :key="`old-ed-lyrics:${oldEdSongId}:${oldEdSongStartedAt}`"
        :ending-id="oldEdSongId" :song-started-at="oldEdSongStartedAt" />
      <story-video-layer :runtime="videoRuntime"
        @native-start="onNativeVideoStart" @finish="onStoryVideoFinish"
        @credits-dismiss="dismissCreditsWithFade" />
      <div v-if="showResumePrompt && !loading && !preloading && !navigationPending"
        class="viewer-overlay" @click.stop @mousedown.stop>
        <div class="overlay-card resume-card">
          <h3>Continue reading?</h3>
          <p class="overlay-subtitle">{{ currentTitle }}</p>
          <p v-if="resumeRecord?.snapshot" class="resume-preview">
            {{ stripHtml(resumeRecord.snapshot.text) }}
          </p>
          <div class="overlay-actions">
            <button ref="resumeButtonEl" @click="resumeStory">Resume</button>
            <button class="secondary" @click="startOver">Start over</button>
          </div>
        </div>
      </div>
      <chapter-end-card v-else-if="ended && !endPanelDismissed && !autoContinues
        && !loading && !preloading && !navigationPending"
        :title="endTitle"
        :chapter-label="chapterLabel"
        :subtitle="sectionLabel || currentTitle"
        :next-storyline="nextStoryline"
        :next-suggestion="nextSuggestion"
        :next-unread-chapter="nextUnreadChapter"
        :next-chapter="nextChapter"
        :next-night-stage="nextNightStage"
        :branch-choices="branchChoices"
        :back-to-choice="backToChoice"
        :event-end-media="eventEndMedia"
        :show-next-game="showNextGame"
        :navigation-enabled="navigationEnabled"
        :can-open-map="canOpenMap"
        @navigate="navigateTo"
        @home="emit('home')"
        @open-map="emit('open-map')"
        @back-to-choice="emit('back-to-choice', $event)"
        @stay="endPanelDismissed = true"
      />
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
                  :title="part.kind === 'hub' ? part.title
                    : part.kind === 'gameplay' ? `${part.title} - open gameplay map`
                      : `${part.title} - open in reader`"
                  :aria-label="part.kind === 'hub' ? part.title
                    : part.kind === 'gameplay' ? `${part.title} - open gameplay map`
                      : `${part.title} - open in reader`"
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
.timeline-node.media.pv .timeline-node-dot {
  background: #64b5f6;
}
.timeline-node.media.pv .timeline-node-label {
  color: #90caf9;
}
.timeline-node.media.song .timeline-node-dot {
  background: #ff8a65;
}
.timeline-node.media.song .timeline-node-label {
  color: #ffab91;
}
.timeline-node.media.credits .timeline-node-dot {
  background: #ff8a65;
}
.timeline-node.media.credits .timeline-node-label {
  color: #ffab91;
}
.timeline-node.media.hub .timeline-node-dot {
  background: #fdb3001f;
  border-color: #fdb300;
  border-radius: 2px;
  transform: rotate(45deg);
}
.timeline-node.media.hub .timeline-node-label {
  color: #fdb300;
  font-weight: 600;
  letter-spacing: 0.03em;
}
.timeline-node.media.gameplay .timeline-node-dot {
  background: #4dd0e1;
  border-color: #e0fbff;
  border-radius: 2px;
  transform: rotate(45deg);
}
.timeline-node.media.gameplay .timeline-node-label {
  color: #80deea;
  font-weight: 600;
  letter-spacing: 0.03em;
}
.timeline-node.media.hub:hover .timeline-node-dot,
.timeline-node.media.hub:focus-visible .timeline-node-dot {
  background: #fdb30055;
  box-shadow: 0 0 0 3px #fdb30022;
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
.native-tips {
  position: absolute;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  z-index: 6;
  max-width: min(88%, 720px);
  padding: 8px 16px;
  background: rgba(10, 12, 16, 0.86);
  border: 1px solid #fdb30099;
  color: #fff;
  font-size: clamp(13px, 1.8vw, 20px);
  text-align: center;
  pointer-events: none;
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
