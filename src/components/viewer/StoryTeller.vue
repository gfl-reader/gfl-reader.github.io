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
import NativeShootPanel from './NativeShootPanel.vue';
import { NATIVE_FX, nativeFxAbovePortraits } from '../../story/nativeCommonFx';
import { getNativeInputBoxCue, type NativeInputBoxCue } from '../../story/nativeInputBox';
import { inputBoxSoundUrl, type InputBoxSoundEvent } from '../../story/inputBoxController';
import { getNativeShootPanelCue, type NativeShootPanelCue } from '../../story/shootPanel';
import { resetShootPanelPostProcess } from '../../story/shootPanelPostProcess';
import {
  parseVisualDirective, visualCommandWallMs, visualEffectPhase,
  type VisualEffectCommand,
} from '../../story/globalVisualEffects';
import {
  StoryInterpreter, type HistoryLine, type SpriteImage, type Tags,
} from '../../story/interpreter';
import {
  effectiveBgmVolume, effectivePvVolume, effectiveSfxVolume, loadSettings, settings,
} from '../../story/settings';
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
import { readerKeyboardAction } from '../../story/keyboardBinds';
import {
  audioFileStem, canonicalAudioUrl, FocusAudioPause, getPreloadedAudio,
  isLoopingSeAudio, normalizeAudioPath, seAudioControl,
} from '../../story/audio';
import { isUsableAssetPath, resolveMediaUrl } from '../../story/remote';
import { getGameplayBgmFallback } from '../../story/gameplayBgm';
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
import { NATIVE_PORTRAIT_MOVE_MS } from '../../story/portraitMotion';
import { COMM_BOX_SLIDE_MS } from '../../story/communicationBox';
import { nextCompiledFadeSuppression } from '../../story/contentFilters';
import {
  timelineCurrentIndex, timelineNodeWidthForViewport, timelineProgressWidth,
  timelineUsesCompactLayout,
} from '../../story/timelineProgress';
import {
  isCompactViewport, READER_DEFAULT_TEXT_VMIN,
} from '../../story/readerLayout';
import {
  isIosDevice, logicalViewportSize,
  readerViewportScale,
  UI_REFERENCE_VMIN, usesLandscapeLockControl,
} from '../../story/viewport';
import {
  planPortraitDelayUpdate, reconcilePresentedFramedKeys, type PortraitDelayPending,
} from '../../story/portraitDelay';
import {
  framedSpriteIds, portraitTransitionKeys, resolveFramedPortraitKeys,
} from '../../story/spritePresentation';
import { nativeClipWallDuration, type NativeClipName } from '../../story/prologueEffects';
import { storyHasActiveSparkStart } from '../../story/cgEffects';
import { sanitizeNarratorName, stripHtml, visibleStoryText } from '../../story/storyTextLines';
import { EYE_OPEN_EYELID_OPEN_MS } from '../../story/eyeOpenEffect';
import {
  STORY_VIDEO_DEFINITIONS, getStageCutinSoundEvents, getStoryVideoCues,
  storyVideoEndBackground,
} from '../../story/pvCues';
import {
  findBossCutinDefinition, getBossCutinSoundEvents, getBossCutinsForStory,
  type BossCutinCue,
} from '../../story/bossCutins';
import { findInGameEdMarker } from '../../story/inGameEdMarkers';
import {
  isSlowShockSongPath, isSlowShockStory,
} from '../../story/slowShockCredits';
import {
  findNativeOldEdByCode, getNativeOldEd, isNativeOldEdStorySong, type NativeOldEdId,
} from '../../story/nativeOldEd';
import { allCreditsSequences, getCreditsSequence } from '../../story/storyCredits';
import { parsePoincareGameplayKey } from '../../story/poincareGameplay';
import { isDualRandomnessHubKey } from '../../story/dualRandomness';
import { isIsomerHubKey } from '../../story/isomer';
import {
  StoryVideoRuntime, isStoryVideoSkippable, parseStoryVideoDirective,
  type StoryVideoRequest,
} from '../../story/storyVideoRuntime';
import { getEnabledPrefabAudioTriggers } from '../../story/sfxRuntimeCues';
import { CgDelayGate, cgDelayGateMsFromDirective } from '../../story/cgDelayCues';
import {
  parseControllerShakeDirective, type ControllerShakeCommand,
} from '../../story/controllerShake';
import { parseNewShakeDirective } from '../../story/newShake';
import { eventEndLinks, type EventMediaLink } from '../../story/eventMedia';
import type { BranchChoice, NextSuggestion } from './chapterEnd';
import {
  clearSavedPosition, flushProgress, getStoryCheckpoint, getStoryProgress, loadProgress,
  progress, recordStoryState, setLastStory, setStoriesRead,
  type SavedHistoryLine, type StoryProgress, type StorySnapshot,
} from '../../story/progress';
import type { FullTextSearchTarget } from '../../story/fullTextSearch';
import {
  resolveNextTransitionOrBackgroundTarget, resolvePreviousVisibleLineTarget,
  resolveSourceLineTarget,
} from '../../story/lineNavigation';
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
  /** Skip the black node-swap veil when the chunk changes in place. */
  instantNodeChanges?: boolean,
  /** Keep the Log history when a new chunk replaces the scene. */
  preserveHistory?: boolean,
  /** Keep the current BGM playing when a chunk replaces the scene. */
  continuousBgm?: boolean,
  /** Explicit fallback BGM URL for synthetic gameplay gameplay chunks. */
  fallbackBgm?: string,
  /** True while a gameplay overlay owns input and audio. */
  inactive?: boolean,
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
  /** Exact raw story line to open at from a full-text search hit. */
  searchTarget?: FullTextSearchTarget,
  /** Raw markdown of the currently loaded script for debug line navigation. */
  storyMarkdown?: string,
  /** Hidden debug controls enabled by the URL `debug` flag. */
  debug?: boolean,
  /** Whether the current story node has an earlier .txt part. */
  canDebugPreviousPart?: boolean,
  /** False for previews such as playing a credits roll from the stage map. */
  trackProgress?: boolean,
}>(), {
  allowResume: true,
  trackProgress: true,
  instantNodeChanges: false,
  preserveHistory: false,
  continuousBgm: false,
  inactive: false,
  storyMarkdown: '',
  debug: false,
  canDebugPreviousPart: false,
});

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'menu'): void,
  (event: 'home', options?: { preserveProgress?: boolean }): void,
  (event: 'navigate', key: string): void,
  (event: 'timeline-select', key: string): void,
  (event: 'open-map'): void,
  (event: 'resume-checked'): void,
  (event: 'story-loaded'): void,
  (event: 'option-selected', choice: { key: number; text: string }): void,
  (event: 'back-to-choice', key: string): void,
  (event: 'search-target-consumed'): void,
  (event: 'line-change', line: number | undefined): void,
  (event: 'debug-previous-part'): void,
}>();

const story = new StoryInterpreter();
let backgroundMusic: HTMLAudioElement | null = null;
/** Playback-start promise of the BGM last started, for credits start gating. */
let lastAudioPlay: { src: string; promise: Promise<boolean> } | null = null;
let startTime = 0;
let lastBGM = '';
/**
 * The outgoing node's still-playing BGM during a node switch. If the next
 * node's first soundtrack cue is the exact same track, playback continues
 * instead of restarting; a different cue or the first dialogue stops it.
 */
interface CarriedBgm {
  src: string;
  key: string;
  element: HTMLAudioElement;
}
let pendingCarriedBgm: CarriedBgm | null = null;
/** Cross-node audio crossfade timings (start with the node fade-out/reveal). */
const NODE_BGM_FADE_OUT_MS = 400;
const NODE_BGM_FADE_IN_MS = 500;
/** Outgoing node BGM whose cross-node fade-out is still in flight. */
let nodeTransitionBgm: HTMLAudioElement | null = null;
/** The new node's first BGM cue fades in with the cross-node transition. */
let nodeBgmFadeIn = false;
/** Fallback gameplay BGM for scripts extracted from battle maps without a BGM cue. */
let gameplayFallbackBgm = '';
/**
 * performance.now() when the raw BGM_23S_ED line started the song. The lyric
 * layer is shown from this instant, before the later Credits2 cards/film.
 */
const slowShockSongStartedAt = ref<number | null>(null);
/** Actual song clock / ending id for the three older native Credits2 prefabs. */
const oldEdSongStartedAt = ref<number | null>(null);
const oldEdSongId = ref<NativeOldEdId | null>(null);
const videoRuntime = reactive(new StoryVideoRuntime());
/**
 * The exact audio element currently owned by an older native ED. Finish/skip
 * and scene teardown pause this element directly rather than relying on refs
 * that a competing BGM update may already have cleared.
 */
let oldEdSongElement: HTMLAudioElement | null = null;
/** Smooth fade-out applied to the credit song after its overlay closes. */
const OLD_ED_FADE_OUT_MS = 1500;
/** Bus used by an active fade so live slider changes remain audible. */
type AudioBus = 'bgm' | 'sfx' | 'video';
function effectiveAudioBusVolume(bus: AudioBus): number {
  if (bus === 'bgm') return effectiveBgmVolume();
  if (bus === 'video') return effectivePvVolume();
  return effectiveSfxVolume();
}
interface PlayingEffectVoice {
  src: string;
  stem: string;
  loop: boolean;
  /** Video-bus voices (cut-in/video AudioTrigger SFX) follow the Video slider. */
  videoBus: boolean;
}
const playingEffects = new Map<HTMLAudioElement, PlayingEffectVoice>();
function stopEffectAudio() {
  Array.from(playingEffects.keys()).forEach((player) => {
    try {
      player.pause();
    } catch (_) { /* detached media */ }
  });
  playingEffects.clear();
}
function stopEffectVoices(predicate: (voice: PlayingEffectVoice) => boolean) {
  Array.from(playingEffects.entries()).forEach(([player, voice]) => {
    if (!predicate(voice)) return;
    try {
      player.pause();
    } catch (_) { /* detached media */ }
    playingEffects.delete(player);
  });
}
let disposed = false;
let loadGeneration = 0;
let postStoryCutinTimers: ReturnType<typeof setTimeout>[] = [];
interface ActiveAudioFade {
  audio: HTMLAudioElement;
  bus: AudioBus;
  interval: ReturnType<typeof setInterval>;
  startedAt: number;
  durationMs: number;
  /** Bus-volume multiplier at start/end of the fade. */
  from: number;
  to: number;
  pauseAtEnd: boolean;
}
const activeAudioFades = new Map<HTMLAudioElement, ActiveAudioFade>();
function applyAudioFadeLevel(fade: ActiveAudioFade): number {
  const fadeProgress = fade.durationMs > 0
    ? Math.min(1, Math.max(0, (performance.now() - fade.startedAt) / fade.durationMs))
    : 1;
  const factor = fade.from + (fade.to - fade.from) * fadeProgress;
  const target = fade.audio;
  target.volume = Math.max(0, effectiveAudioBusVolume(fade.bus) * factor);
  return fadeProgress;
}
function syncActiveAudioFades() {
  activeAudioFades.forEach((fade) => applyAudioFadeLevel(fade));
}
const CUTIN_AUDIO_FADE_MS = 500;
const CUTIN_CURTAIN_FADE_MS = 600;
const cutinCurtainOpacity = ref(0);
const cutinCurtainWhite = ref(false);
let postStoryBossCutinsPlayed = false;
let bossCutinBlocking = false;
let pendingInlineBossCutin: BossCutinCue | null = null;
function clearPostStoryCutinTimers() {
  postStoryCutinTimers.forEach(clearTimeout);
  postStoryCutinTimers = [];
}
function cancelAudioFade(audio: HTMLAudioElement) {
  const fade = activeAudioFades.get(audio);
  if (!fade) return;
  clearInterval(fade.interval);
  activeAudioFades.delete(audio);
}
function clearAudioFades() {
  activeAudioFades.forEach((fade) => clearInterval(fade.interval));
  activeAudioFades.clear();
}
function fadeAudioOut(audio: HTMLAudioElement, ms: number, bus: AudioBus) {
  cancelAudioFade(audio);
  if (!(ms > 0)) {
    try { audio.pause(); } catch (_) { /* detached media */ }
    return;
  }
  const fade: ActiveAudioFade = {
    audio,
    bus,
    startedAt: performance.now(),
    durationMs: ms,
    from: 1,
    to: 0,
    pauseAtEnd: true,
    interval: 0 as unknown as ReturnType<typeof setInterval>,
  };
  fade.interval = setInterval(() => {
    if (activeAudioFades.get(audio) !== fade) {
      clearInterval(fade.interval);
      return;
    }
    const fadeProgress = applyAudioFadeLevel(fade);
    if (fadeProgress >= 1) {
      clearInterval(fade.interval);
      activeAudioFades.delete(audio);
      if (fade.pauseAtEnd) {
        try { audio.pause(); } catch (_) { /* detached media */ }
      }
    }
  }, 30);
  activeAudioFades.set(audio, fade);
}
/** Fade an element in from its current/from level to the active bus volume. */
function fadeAudioIn(
  audio: HTMLAudioElement,
  ms: number,
  bus: AudioBus,
  fromFraction = 0,
) {
  cancelAudioFade(audio);
  const target = audio;
  const from = Math.min(1, Math.max(0, fromFraction));
  if (!(ms > 0)) {
    target.volume = effectiveAudioBusVolume(bus);
    return;
  }
  target.volume = Math.max(0, effectiveAudioBusVolume(bus) * from);
  const fade: ActiveAudioFade = {
    audio,
    bus,
    startedAt: performance.now(),
    durationMs: ms,
    from,
    to: 1,
    pauseAtEnd: false,
    interval: 0 as unknown as ReturnType<typeof setInterval>,
  };
  fade.interval = setInterval(() => {
    if (activeAudioFades.get(audio) !== fade) {
      clearInterval(fade.interval);
      return;
    }
    const fadeProgress = applyAudioFadeLevel(fade);
    if (fadeProgress >= 1) {
      clearInterval(fade.interval);
      activeAudioFades.delete(audio);
    }
  }, 30);
  activeAudioFades.set(audio, fade);
}
/**
 * Cross-node audio transition: start fading the still-playing outgoing BGM
 * out while the node fade/closeout runs. Ownership stays with backgroundMusic
 * so resetScene can still carry the same track seamlessly.
 */
function startNodeBgmFadeOut() {
  const audio = backgroundMusic;
  if (!audio || audio.paused || audio.ended || lastBGM === '') {
    return;
  }
  nodeTransitionBgm = audio;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  const bus: AudioBus = backgroundUsesVideoVolume() ? 'video' : 'bgm';
  fadeAudioOut(audio, NODE_BGM_FADE_OUT_MS, bus);
}
function fadeOutCurrentAudio(ms: number) {
  clearPostStoryCutinTimers();
  const audios = new Map<HTMLAudioElement, AudioBus>();
  if (backgroundMusic) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    audios.set(backgroundMusic, backgroundUsesVideoVolume() ? 'video' : 'bgm');
  }
  if (oldEdSongElement && oldEdSongElement !== backgroundMusic) {
    audios.set(oldEdSongElement, 'video');
  }
  Array.from(playingEffects.entries()).forEach(([player, voice]) => {
    if (!audios.has(player)) audios.set(player, voice.videoBus ? 'video' : 'sfx');
  });
  backgroundMusic = null;
  oldEdSongElement = null;
  playingEffects.clear();
  pendingCarriedBgm = null;
  nodeTransitionBgm = null;
  nodeBgmFadeIn = false;
  lastBGM = '';
  startTime = 0;
  lastAudioPlay = null;
  audios.forEach((bus, audio) => fadeAudioOut(audio, ms, bus));
}
function fadeOutCutinSound(ms: number) {
  clearPostStoryCutinTimers();
  const voices = Array.from(playingEffects.entries());
  playingEffects.clear();
  voices.forEach(([player, voice]) => fadeAudioOut(player, ms, voice.videoBus ? 'video' : 'sfx'));
}
function resetCutinCurtain() {
  cutinCurtainOpacity.value = 0;
  cutinCurtainWhite.value = false;
  postStoryBossCutinsPlayed = false;
  bossCutinBlocking = false;
  pendingInlineBossCutin = null;
}
function stopAllAudio() {
  clearPostStoryCutinTimers();
  activeAudioFades.forEach((fade, audio) => {
    clearInterval(fade.interval);
    try { audio.pause(); } catch (_) { /* detached media */ }
  });
  activeAudioFades.clear();
  backgroundMusic?.pause();
  backgroundMusic = null;
  oldEdSongElement?.pause();
  oldEdSongElement = null;
  stopEffectAudio();
  pendingCarriedBgm = null;
  nodeTransitionBgm = null;
  nodeBgmFadeIn = false;
  lastBGM = '';
  startTime = 0;
  lastAudioPlay = null;
}
const background = ref('');
const classes = ref<string[]>([]);
/** A native mask/white overlay owns this turn's fade; skip the legacy CSS fade. */
const suppressCompiledClassFade = ref(false);
const style = ref<string>('cover');
const narrator = ref('');
const narratorColor = ref('');
/** Raw-bound speaker portrait id from `:speaker_sprite[...]`, empty when absent. */
const speakerSprite = ref('');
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
/** Effective comm-framed portrait keys for the target `sprites` cast. */
const framedPortraitKeys = ref<Set<string>>(new Set<string>());
/** Effective comm-framed keys for `presentedSprites` (honours PicDelay holds). */
const presentedFramedPortraitKeys = ref<Set<string>>(new Set<string>());
/** Displayed comm ids derived from the presented keys (focus/dimming input). */
const presentedRemote = computed(() => (
  framedSpriteIds(presentedSprites.value, presentedFramedPortraitKeys.value)
));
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
/** 1-based raw script line currently displayed (for sharing/debug). */
const currentLineNumber = ref<number | undefined>();
watch(currentLineNumber, (line) => emit('line-change', line));
interface DebugLineState {
  save: string;
  snapshot: StorySnapshot;
  historyLength: number;
  sourceLine?: number;
}
const debugStates: DebugLineState[] = [];
const debugMessage = ref('');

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
let initialStoryState = '';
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
const nativeShootPanel = ref<NativeShootPanelCue | null>(null);
/** Keeps the VN scene hidden across the handoff after the ShootPanel closes. */
const shootPanelExiting = ref(false);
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
  const keys = portraitTransitionKeys(presentedSprites.value);
  const index = keys.findIndex((key) => key === entry.key);
  if (index === -1) {
    return;
  }
  next[index] = entry.to;
  presentedSprites.value = next;
  const nextFramed = new Set(presentedFramedPortraitKeys.value);
  if (framedPortraitKeys.value.has(entry.key)) nextFramed.add(entry.key);
  else nextFramed.delete(entry.key);
  presentedFramedPortraitKeys.value = nextFramed;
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
function presentSpriteUpdate(
  incoming: SpriteImage[],
  incomingFramedKeys: ReadonlySet<string> = framedPortraitKeys.value,
) {
  clearPortraitDelayTimers();
  const { portraits } = resolvedEffects.value;
  const plan = planPortraitDelayUpdate(presentedSprites.value, incoming, {
    animatePortraits: portraits.enabled,
    reduceMotion: settings.reduceMotion,
    animationSpeed: portraits.enabled ? NATIVE_ANIMATION_SPEED : 0,
  });
  presentedSprites.value = plan.shown;
  presentedFramedPortraitKeys.value = reconcilePresentedFramedKeys(
    incomingFramedKeys,
    presentedFramedPortraitKeys.value,
    plan.pending.map((entry) => entry.key),
  );
  heldPortraitKeys.value = plan.pending.map((entry) => entry.key);
  plan.pending.forEach(schedulePortraitDelay);
}

/** Apply a comm-only line update while preserving any PicDelay-held slots. */
function syncPresentedFramedKeys(nextFramedKeys = framedPortraitKeys.value) {
  presentedFramedPortraitKeys.value = reconcilePresentedFramedKeys(
    nextFramedKeys,
    presentedFramedPortraitKeys.value,
    pendingPortraitDelays.keys(),
  );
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
  presentedFramedPortraitKeys.value = new Set(framedPortraitKeys.value);
}

const showingHistory = ref<HistoryLine[]>();
function showHistory() {
  if (showingHistory.value) {
    showingHistory.value = undefined;
    return;
  }
  showingHistory.value = history;
}

let pendingBoxGoneClips: { name: string; speed: number; delaySeconds: number }[] = [];
/** Defer scripted blank classes from box-gone blackout pages until the effect fires. */
let deferredBoxGoneBlank = false;
/** Blank/stage hold waiting for the box-gone cover clip to reach full coverage. */
let pendingBoxGoneBlankFlush = false;

/** Apply compiled `:classes[...]` updates to a class list without side effects. */
function applyClassUpdates(current: readonly string[], classString: string): string[] {
  const updates = classString.split(' ').map((s) => s.trim()).filter((s) => s !== '');
  const next = current.concat(updates.filter((s) => !s.startsWith('!')));
  updates.filter((s) => s.startsWith('!')).forEach((s) => {
    const name = s.substring(1);
    let i = next.indexOf(name);
    while (i !== -1) {
      next.splice(i, 1);
      i = next.indexOf(name);
    }
  });
  return next;
}

function updateClasses(classString: string) {
  const classUpdates = classString.split(' ').map((s) => s.trim()).filter((s) => s !== '');
  const newClasses = applyClassUpdates(classes.value, classString);
  // Compiled [blank] on pages of a raw node with a pending box-gone blackout
  // belongs to the transition started after the node's final paragraph. Keep
  // the old background visible on those pages and apply blank when it fires.
  const deferredClip = pendingBoxGoneClips.some(({ name }) => (
    name === 'BlackPoint1' || name === 'BlackMask1' || name === 'RunFast'
  ));
  if (deferredClip && classUpdates.includes('blank') && !classUpdates.includes('!blank')) {
    deferredBoxGoneBlank = true;
    for (let i = newClasses.length - 1; i >= 0; i -= 1) {
      if (newClasses[i] === 'blank') newClasses.splice(i, 1);
    }
  }
  if (classUpdates.includes('!blank')) {
    deferredBoxGoneBlank = false;
  }
  classes.value = newClasses;
  if (!newClasses.includes('fade-in')) {
    suppressCompiledClassFade.value = false;
  }
}

function stopPendingCarriedBgm() {
  const carried = pendingCarriedBgm;
  pendingCarriedBgm = null;
  if (!carried) {
    return;
  }
  const wasTransitionBgm = nodeTransitionBgm === carried.element;
  if (wasTransitionBgm) {
    nodeTransitionBgm = null;
  }
  if (backgroundMusic === carried.element) {
    // A node-transition fade-out owns the element until its fade completes;
    // detach without cutting it off so the outgoing music can crossfade.
    if (!activeAudioFades.has(carried.element)) {
      try { carried.element.pause(); } catch (_) { /* detached media */ }
    }
    backgroundMusic = null;
    lastBGM = '';
    lastAudioPlay = null;
  } else if (!activeAudioFades.has(carried.element)) {
    try {
      carried.element.pause();
    } catch (_) { /* detached media */ }
  }
}

/**
 * Keep the outgoing BGM when the next node's first cue is the same track.
 * During a node transition the outgoing fade-out is reversed into a fade-in
 * from the current level without restarting the track.
 */
function resumeCarriedBgm(audio: string): boolean {
  const carried = pendingCarriedBgm;
  if (!carried) {
    return false;
  }
  const nodeFade = nodeTransitionBgm === carried.element;
  const sameTrack = audio !== ''
    && canonicalAudioUrl(audio) === carried.key
    && backgroundMusic === carried.element
    && !carried.element.ended
    && (!carried.element.paused || nodeFade);
  if (sameTrack) {
    pendingCarriedBgm = null;
    lastBGM = audio;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    const bus: AudioBus = backgroundUsesVideoVolume() ? 'video' : 'bgm';
    const busVolume = effectiveAudioBusVolume(bus);
    const currentFraction = busVolume > 0 ? carried.element.volume / busVolume : 0;
    if (carried.element.paused) {
      try { carried.element.play(); } catch (_) { /* detached media */ }
    }
    cancelAudioFade(carried.element);
    if (nodeFade || nodeBgmFadeIn) {
      fadeAudioIn(
        carried.element,
        NODE_BGM_FADE_IN_MS,
        bus,
        Math.min(1, Math.max(0, currentFraction)),
      );
    }
    nodeTransitionBgm = null;
    nodeBgmFadeIn = false;
    return true;
  }
  stopPendingCarriedBgm();
  return false;
}

/**
 * Credits whose song is a normal BGM audio element (in-chapter `<名单>` rolls,
 * Slow Shock's ED, the older native Credits2 timelines) still belong to the
 * Video audio bus, so the Video slider controls them like embedded video audio.
 */
function backgroundUsesVideoVolume(): boolean {
  if (!backgroundMusic) return false;
  if (oldEdSongId.value !== null) {
    const song = getNativeOldEd(oldEdSongId.value).song.toLowerCase();
    if (lastBGM.toLowerCase().endsWith(song)) return true;
  }
  if (slowShockSongStartedAt.value !== null && isSlowShockSongPath(lastBGM)) {
    return true;
  }
  const { credits } = videoRuntime;
  return !!credits && !!credits.credits.bgm && credits.credits.bgm === lastBGM;
}
function currentBackgroundVolume(): number {
  return backgroundUsesVideoVolume() ? effectivePvVolume() : effectiveBgmVolume();
}
function applyBackgroundVolume() {
  if (backgroundMusic) backgroundMusic.volume = currentBackgroundVolume();
}

function updateAudio(audio: string): Promise<boolean> {
  if (disposed) {
    return Promise.resolve(false);
  }
  // Empty-name remnants such as `/audio/bgm/.m4a` / `/audio/se/.m4a` are
  // placeholders in mirrored scripts; never request the HTML fallback as audio.
  const usableAudio = audio !== '' && !isUsableAssetPath(audio) ? '' : audio;
  if (resumeCarriedBgm(usableAudio)) {
    return Promise.resolve(true);
  }
  const control = usableAudio.toLowerCase();
  if (control === '/audio/bgm/bgm_pause.m4a') {
    if (backgroundMusic !== null) {
      startTime = backgroundMusic.currentTime;
      backgroundMusic.pause();
    }
    lastAudioPlay = null;
    return Promise.resolve(false);
  }
  const unpausing = control === '/audio/bgm/bgm_unpause.m4a';
  const fadeInNodeBgm = nodeBgmFadeIn && !unpausing;
  if (!unpausing) {
    lastBGM = usableAudio;
    nodeTransitionBgm = null;
    if (backgroundMusic !== null) {
      if (backgroundMusic === oldEdSongElement) oldEdSongElement = null;
      backgroundMusic.pause();
      backgroundMusic = null;
    }
    if (usableAudio === '') {
      lastAudioPlay = null;
      return Promise.resolve(false);
    }
  }
  if (nodeBgmFadeIn) {
    nodeBgmFadeIn = false;
  }
  // Reuse the preloaded element: the file is already buffered, so music
  // starts without the mobile stutter caused by loading it on demand.
  const nextAudio = unpausing
    ? (backgroundMusic ?? getPreloadedAudio(resolveMediaUrl(lastBGM))
      ?? new Audio(resolveMediaUrl(lastBGM)))
    : (getPreloadedAudio(resolveMediaUrl(usableAudio))
      ?? new Audio(resolveMediaUrl(usableAudio)));
  if (backgroundMusic !== null && backgroundMusic !== nextAudio) {
    if (backgroundMusic === oldEdSongElement) oldEdSongElement = null;
    backgroundMusic.pause();
  }
  backgroundMusic = nextAudio;
  try {
    backgroundMusic.currentTime = unpausing ? startTime : 0;
  } catch (_) { /* not loaded yet */ }
  if (!unpausing
    && isSlowShockStory(loadedStoryKey.value) && isSlowShockSongPath(usableAudio)) {
    slowShockSongStartedAt.value = performance.now();
  }
  let nativeSongId: NativeOldEdId | null = null;
  if (!unpausing) {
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
  cancelAudioFade(backgroundMusic);
  backgroundMusic.loop = true;
  const audioBus: AudioBus = backgroundUsesVideoVolume() ? 'video' : 'bgm';
  backgroundMusic.volume = fadeInNodeBgm ? 0 : currentBackgroundVolume();
  const target = backgroundMusic;
  let playing: Promise<void>;
  try {
    playing = backgroundMusic.play();
  } catch (_) {
    if (fadeInNodeBgm) cancelAudioFade(target);
    return Promise.resolve(false);
  }
  if (fadeInNodeBgm) {
    // The next node's opening music fades in during the cross-node transition.
    fadeAudioIn(target, NODE_BGM_FADE_IN_MS, audioBus, 0);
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
    cancelAudioFade(target);
    return false;
  }).catch(() => false);
  lastAudioPlay = { src: usableAudio, promise: started };
  return started;
}

function playAudio(
  audio: string,
  audioPlayback: { startTime?: number; loop?: boolean; bus?: 'sfx' | 'video' } = {},
) {
  if (disposed) {
    return;
  }
  // Normalize malformed nested-tag paths and case mismatches recovered from
  // the raw scripts so deployed case-sensitive hosts find the valid file.
  const normalizedAudio = normalizeAudioPath(audio.replace(/<[^>]*>/g, ''));
  const control = seAudioControl(normalizedAudio);
  if (control) {
    if (control.stopAllLoops) {
      stopEffectVoices((voice) => voice.loop);
    } else {
      const { target } = control;
      stopEffectVoices((voice) => (
        voice.stem === target || voice.stem === `${target}_loop`
      ));
    }
    return;
  }
  const url = resolveMediaUrl(normalizedAudio);
  const stem = audioFileStem(normalizedAudio);
  const loop = audioPlayback.loop ?? isLoopingSeAudio(normalizedAudio);
  if (loop) {
    // Starting a loop again replaces its previous voice instead of stacking.
    stopEffectVoices((voice) => voice.loop && voice.stem === stem);
  }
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
  cancelAudioFade(sePlayer);
  sePlayer.loop = loop;
  const videoBus = audioPlayback.bus === 'video';
  sePlayer.volume = videoBus ? effectivePvVolume() : effectiveSfxVolume();
  playingEffects.set(sePlayer, {
    src: normalizedAudio, stem, loop, videoBus,
  });
  const release = () => {
    playingEffects.delete(sePlayer);
    sePlayer.removeEventListener('ended', release);
    sePlayer.removeEventListener('error', release);
  };
  sePlayer.addEventListener('ended', release, { once: true });
  sePlayer.addEventListener('error', release, { once: true });
  const startAt = Math.max(0, Number(audioPlayback.startTime) || 0);
  if (startAt > 0) {
    if (!loop && Number.isFinite(sePlayer.duration) && startAt >= sePlayer.duration) {
      release();
      return;
    }
    const seek = () => {
      try {
        sePlayer.currentTime = startAt;
      } catch (_) { /* media not seekable yet */ }
    };
    if (sePlayer.readyState >= 1) {
      seek();
    } else {
      sePlayer.addEventListener('loadedmetadata', seek, { once: true });
    }
  }
  try {
    const playback = sePlayer.play();
    playback?.catch(release);
  } catch (_) {
    release();
  }
}

/**
 * Resolve a compiled `:sprites[...]` tag into stage images. Some mirrored
 * scripts repeat the exact same sprite token on one line (e.g. 10-3-1n.txt:
 * "98k/0/|98k/0/|STG44Mod/0/..."). The native stage is keyed by sprite id,
 * so repeated tokens are one sprite, not two overlays.
 */
function spritesFromTag(spritesTag: string): SpriteImage[] {
  const spriteTokens = [...new Set(spritesTag.split('|').map(toText))];
  return spriteTokens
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
}

/** Parse one compiled `:remote[...]` value into its raw id set. */
function remoteFromTag(remoteTag: string): Set<string> {
  return new Set(remoteTag.split('|').map(toText).filter((id) => id !== ''));
}

/**
 * Commit one line's sprites plus its sticky comm framing. Effective framing is
 * resolved per portrait slot before publication so a variant of a character
 * cannot inherit another simultaneous variant's comm box, and so a re-entered
 * controller does not inherit stale `:remote` state. The display update keeps
 * PicDelay-held slots on their previous framing until the delay commits.
 */
function applyTargetStage(
  nextSprites: SpriteImage[] | undefined,
  rawRemote: Set<string> | undefined,
  present: boolean,
): Set<string> {
  const previousSprites = sprites.value;
  const previousFramed = framedPortraitKeys.value;
  const effectiveSprites = nextSprites ?? previousSprites;
  const remoteInput = rawRemote ?? remote.value;
  const nextFramed = resolveFramedPortraitKeys(
    previousSprites,
    previousFramed,
    effectiveSprites,
    remoteInput,
  );
  if (nextSprites !== undefined) {
    sprites.value = nextSprites;
  }
  framedPortraitKeys.value = nextFramed;
  remote.value = framedSpriteIds(effectiveSprites, nextFramed);
  if (present) {
    if (nextSprites !== undefined) {
      presentSpriteUpdate(nextSprites, nextFramed);
    } else {
      syncPresentedFramedKeys(nextFramed);
    }
  }
  return nextFramed;
}

function updateLine(line: string, tags: Tags, sourceLine?: number) {
  narrator.value = sanitizeNarratorName(toText(tags.narrator ?? ''));
  speakerSprite.value = toText(tags.speaker_sprite ?? '');
  const color = (tags.color ?? '').replace('\\', '');
  narratorColor.value = color;
  applyTargetStage(
    tags.sprites !== undefined ? spritesFromTag(tags.sprites) : undefined,
    tags.remote !== undefined ? remoteFromTag(tags.remote) : undefined,
    true,
  );
  const cleaned = cleanStoryText(line);
  text.value = cleaned;
  currentLineNumber.value = sourceLine;
  debugMessage.value = '';
  history.push({
    narrator: narrator.value,
    narratorColor: color,
    line: cleaned,
    ...(sourceLine !== undefined ? { sourceLine } : {}),
  });
  lineRevision.value += 1;
}

let progressTimer: ReturnType<typeof setTimeout> | undefined;
function saveProgressNow() {
  if (!canPersist.value || loadedStoryKey.value === '' || !storyLoaded.value) {
    return;
  }
  try {
    const save = story.saveState();
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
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
/** Native line-start transition (BlackPoint2/eye/narrator lead) still revealing. */
const fxDisplayGateActive = ref(false);
/**
 * Settled BlackMask/BlackPoint covers drop behind dialogue/portraits only after
 * a real line/choice/panel commit. During cover gates and deferred blank holds
 * the cover stays in the foreground so old sprites cannot reappear above it.
 */
const maskCoverBehindContent = ref(true);
/** A chosen branch keeps sprites/dialog hidden until its next line commits. */
const pendingStageCommit = ref(false);
/** Native ~1 s beat after an inline movie before the next textbox may spawn. */
let postVideoRevealDeadline = 0;
let nativeMaskCueOnTurn = false;
/**
 * True from the first native mask/visual/eye cue of a transition through the
 * next visible line commit. Unlike the per-call cue flags this survives an
 * advance flush (box-gone BlackMask1/BlackPoint1/WhiteMask1) so the incoming
 * line also suppresses outgoing portrait leave fades.
 */
let transitionCueActive = false;
/** Current line only queued a deferred box-gone cover (CSS fade/fallback guard,
 *  not an active transition until flushBoxGoneClips actually starts it). */
let deferredBoxGoneCoverOnLine = false;
/** Set by the `narrator-mode` directive on the compiled narration line. */
let currentLineNarratorMode = false;
/** Unscaled <CGDelay> (type 31) hold for the outgoing displayed line. */
const cgDelayGate = new CgDelayGate();
let currentCgDelayGateMs = 0;
/** True when this compiled line itself starts a mask/visual transition. */
let currentLineMaskReveal = false;
/** True when this compiled line queued any BlackMask/BlackPoint clip. */
let lineQueuedMaskClip = false;
/** Reveal clip already queued/playing since the latest cover clip, if any. */
let queuedMaskReveal: 'BlackPoint2' | 'BlackMask2' | null = null;
/** Cover transition type currently awaiting its counterpart reveal. */
let activeMaskCover: 'BlackPoint1' | 'BlackMask1' | null = null;
/** True when this compiled line carries a native eye-open reveal. */
let currentLineEyeOpen = false;

function queueFxClip(name: string, speed: number, delaySeconds = 0) {
  if (!['Shake', 'Fire', 'RunFast', 'BlackScale', 'BlackMask1', 'BlackMask2',
    'BlackPoint1', 'BlackPoint2'].includes(name)) {
    return;
  }
  fxRevision += 1;
  if (name === 'BlackMask1' || name === 'BlackPoint1' || name === 'RunFast') {
    maskCoverBehindContent.value = false;
  }
  if (/^(?:BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(name)) {
    lineQueuedMaskClip = true;
    transitionCueActive = true;
  }
  if (name === 'BlackPoint1' || name === 'BlackMask1') {
    activeMaskCover = name;
    queuedMaskReveal = null;
  } else if (name === 'BlackPoint2' || name === 'BlackMask2') {
    queuedMaskReveal = name;
    activeMaskCover = null;
  } else if (name === 'RunFast') {
    queuedMaskReveal = null;
  }
  fxClips.value = [...fxClips.value, {
    name, speed: Number(speed) || 1, revision: fxRevision, delaySeconds,
  }];
  if (['BlackMask1', 'BlackMask2', 'RunFast'].includes(name)) {
    // Shared native Animator Image: a black mask state replaces any white
    // mask overlay/fade still held from WhiteMask1..4.
    visualFxCommand.value = null;
  }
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
    // Native listEffect1 at box-gone; do not mark the transition active until
    // flushBoxGoneClips fires the cover on the next advance. Line-start clips
    // are active immediately and queueFxClip sets the shared transition flags.
    if (['RunFast', 'BlackPoint1', 'BlackMask1'].includes(clip)) {
      deferredBoxGoneCoverOnLine = true;
      pendingBoxGoneClips.push({
        name: clip,
        speed: Number(speed) || 1,
        delaySeconds: Math.max(0, Number(delay) || 0),
      });
    } else {
      if (/^(BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(clip)) {
        nativeMaskCueOnTurn = true;
        transitionCueActive = true;
      }
      if (clip === 'BlackMask2' || clip === 'BlackPoint2') {
        // Line-start reveal; stop a background swap from cancelling it below.
        currentLineMaskReveal = true;
      }
      queueFxClip(clip, Number(speed) || 1, Number(delay) || 0);
    }
  });
}

function flushBoxGoneClips() {
  const clips = pendingBoxGoneClips;
  pendingBoxGoneClips = [];
  if (clips.length > 0 || pendingBoxGoneVisuals.length > 0) {
    deferredBoxGoneCoverOnLine = false;
  }
  if (deferredBoxGoneBlank && clips.some(({ name }) => (
    name === 'BlackPoint1' || name === 'BlackMask1' || name === 'RunFast'
  ))) {
    deferredBoxGoneBlank = false;
    // Do not blank the old background/portraits yet: the cover clip must sweep
    // over the intact stage first. The hold is applied once the cover reaches
    // full coverage (or immediately when no gate is active).
    pendingBoxGoneBlankFlush = true;
  }
  clips.forEach(({ name, speed, delaySeconds }) => queueFxClip(name, speed, delaySeconds));
  const visuals = pendingBoxGoneVisuals;
  pendingBoxGoneVisuals = [];
  visuals.forEach((queued) => {
    transitionCueActive = true;
    visualFxSeq += 1;
    const command = { ...queued, seq: visualFxSeq };
    // WhiteMask1..4 write the same native Image as BlackMask1/2; replacing
    // the Animator state clears any running/holding black mask immediately.
    scene.value?.cancelMaskFx?.();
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
  if (pendingBoxGoneBlankFlush && pendingFxGateMs <= 0
    && pendingBoxGoneVisualGateDeadline <= 0) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    applyPendingBoxGoneBlank();
  }
}

/**
 * Apply the deferred blank frame only after the box-gone cover has fully
 * covered the stage (or immediately for motion-disabled transitions). The
 * cover is flushed to its terminal pose first so the old background/portraits
 * are swapped out underneath an opaque/dotted frame instead of exposing a
 * blank or cleared stage while the transition is still sweeping in.
 */
function applyPendingBoxGoneBlank(): boolean {
  if (!pendingBoxGoneBlankFlush) {
    return false;
  }
  pendingBoxGoneBlankFlush = false;
  if (scene.value?.hasActiveMaskFx?.()) {
    scene.value.flushMaskFx?.(fxClips.value);
  }
  if (!classes.value.includes('blank')) {
    classes.value = [...classes.value, 'blank'];
  }
  suppressCompiledClassFade.value = true;
  fxDisplayGateActive.value = true;
  return true;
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
/** Native endBackgroundId path to restore when the active AVG movie closes. */
let nativeVideoRestoreBackground: string | null = null;
const activeVideo = computed(() => videoRuntime.active?.video ?? null);
const activeEndingMarker = computed(() => videoRuntime.endingMarker !== null);
const activeSlowShock = computed(() => videoRuntime.slowShock !== null);
const activeNativeOldEd = computed(() => videoRuntime.nativeOldEd !== null);
/** True while a credits/credits2 presentation is showing on screen. */
const creditsActive = computed(() => (
  videoRuntime.credits !== null || activeSlowShock.value || activeNativeOldEd.value
));
/** Paths of in-chapter credits songs, so a credit ED that started during the
 * preceding scene (before the credits screen opens) is still recognized. */
const creditsBgmPaths = new Set(
  allCreditsSequences()
    .map((sequence) => sequence.bgm)
    .filter((bgm): bgm is string => bgm !== undefined)
    .map((bgm) => bgm.toLowerCase()),
);
/** True while credits/credits2 music is playing, including when the song
 * started during the preceding scene before the credits screen appears, so
 * the mute-when-out-of-focus toggle never silences the ending song. */
const isCreditsMusicPlaying = computed(() => {
  if (!backgroundMusic || backgroundMusic.paused || backgroundMusic.ended) {
    return false;
  }
  if (creditsActive.value) {
    return true;
  }
  if (oldEdSongId.value !== null) {
    const song = getNativeOldEd(oldEdSongId.value).song.toLowerCase();
    if (lastBGM.toLowerCase().endsWith(song)) {
      return true;
    }
  }
  if (slowShockSongStartedAt.value !== null && isSlowShockSongPath(lastBGM)) {
    return true;
  }
  return lastBGM !== '' && creditsBgmPaths.has(lastBGM.toLowerCase());
});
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
/**
 * Native CJ_rain (200 max, 0.2-0.4 s lifetime on default_particle.png) renders
 * far sparser than the archived 30 fps story recording. The calibrated
 * multi-scale procedural rain table (weatherFx.ts) matches the reference
 * temporal coverage/mean luma, so keep CJ_rain on the procedural path.
 */
const DEFAULT_NATIVE_FX_FALLBACKS = ['CJ_rain'];
const nativeFxFallbackCodes = ref<string[]>([...DEFAULT_NATIVE_FX_FALLBACKS]);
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
function makeSnapshot(): StorySnapshot {
  const bgm = backgroundMusic && lastBGM !== ''
    ? {
      src: lastBGM,
      time: backgroundMusic.currentTime,
      paused: backgroundMusic.paused,
    }
    : undefined;
  const effects = Array.from(playingEffects.entries())
    .filter(([player]) => !player.paused && !player.ended)
    .map(([player, voice]) => ({
      src: voice.src,
      time: Number.isFinite(player.currentTime) ? player.currentTime : 0,
      ...(voice.loop ? { loop: true } : {}),
      ...(voice.videoBus ? { videoBus: true } : {}),
    }));
  return {
    background: background.value,
    style: style.value,
    classes: [...classes.value],
    narrator: narrator.value,
    narratorColor: narratorColor.value,
    ...(currentLineNumber.value !== undefined
      ? { sourceLine: currentLineNumber.value } : {}),
    ...(speakerSprite.value !== '' ? { speakerSprite: speakerSprite.value } : {}),
    sprites: sprites.value.map((s) => ({
      key: s.id,
      effects: s.effects,
      ...(typeof s.scale === 'number' && s.scale > 0 ? { scale: s.scale } : {}),
      ...(s.layoutPosition ? { layoutPosition: s.layoutPosition } : {}),
    })),
    remote: [...remote.value],
    framedKeys: [...framedPortraitKeys.value],
    text: text.value,
    options: options.value,
    ended: ended.value,
    bgm,
    ...(effects.length > 0 ? { effects } : {}),
    cgSpark: cgSpark.value,
    cgSparkDelay: cgSparkDelay.value,
    cgScratch: cgScratch.value,
    cgFrame: cgFrame.value,
    cgPan: cgPan.value,
    hitSeaCat: hitSeaCat.value,
    ...(commonFxCodes.value.length > 0 ? { commonFx: [...commonFxCodes.value] } : {}),
    ...(backgroundRect.value ? { backgroundRect: { ...backgroundRect.value } } : {}),
    narratorMode: narratorMode.value,
    hideDialogue: hideDialogueBox.value,
    ...(nativeDialogueTip.value !== '' ? { dialogueTip: nativeDialogueTip.value } : {}),
    ...(nativeInputBox.value ? { nativeInputBox: { ...nativeInputBox.value } } : {}),
    ...(nativeShootPanel.value ? { nativeShootPanel: { ...nativeShootPanel.value } } : {}),
  };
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
      setTimeout(() => playAudio(`/audio/se/${trigger.code}.m4a`, {
        ...(trigger.pvHandled ? { bus: 'video' as const } : {}),
      }), trigger.delay * 1000);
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

/** Native AVG Flash <CG> background swaps during the transparent gaps. */
function onFlashBackgroundSwap(path: string) {
  if (!isUsableAssetPath(path)) return;
  background.value = path;
}

/** Native AVG Flash <Pic> JudgePicPos casts during the white-flash cycles. */
function onFlashPortraitSwap(tokens: readonly string[]) {
  const nextSprites: SpriteImage[] = [];
  tokens.forEach((token) => {
    const match = /^(.+)\(([^)]*)\)$/.exec(token);
    if (!match) return;
    const image = story.getImage(`${match[1]}/${match[2]}`);
    if (image) nextSprites.push(image);
  });
  const nextFramed = resolveFramedPortraitKeys(
    sprites.value,
    framedPortraitKeys.value,
    nextSprites,
    remote.value,
  );
  sprites.value = nextSprites;
  framedPortraitKeys.value = nextFramed;
  remote.value = framedSpriteIds(nextSprites, nextFramed);
  resetSpritePresentation(nextSprites);
}

function onNativeVideoStart(request: StoryVideoRequest) {
  // Playback itself (and its muted fallback) lives in the shared overlay;
  // StoryTeller only owns the native prefab start-AudioTriggers.
  playPrefabAudioTriggers(request.video);
  const bossCutin = findBossCutinDefinition(request.video);
  if (bossCutin) {
    // Hidden behind the opaque movie; white-tail cut-ins reveal white when
    // the overlay closes so the next story part fades in from white.
    cutinCurtainWhite.value = bossCutin.endsWhite;
  }
  // Native AVGVideoPlayer restores the prefab's endBackgroundId (e.g. ink
  // transitions start over fullwhite but return to black) when playback ends,
  // errors, or is skipped/dismissed.
  nativeVideoRestoreBackground = storyVideoEndBackground(request.video);
}

function delayWall(ms: number): Promise<void> {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}

/**
 * Stage-only boss cut-ins: fade story audio out, hold a black curtain over the
 * scene, play the matching battle cut-in with its native Battle.acb SFX, then
 * let the following story part fade in from black (or the cut-in's white tail).
 */
function scheduleBossCutinSounds(cutin: BossCutinCue) {
  getBossCutinSoundEvents(cutin.video).forEach((event) => {
    if (!/^[A-Za-z0-9_]+\.m4a$/.test(event.asset)) {
      return;
    }
    const timer = setTimeout(
      () => playAudio(`/audio/se/${event.asset}`, { bus: 'video' }),
      Math.max(0, event.atMs),
    );
    postStoryCutinTimers.push(timer);
  });
}

async function playBossCutinSequence(
  cutins: readonly BossCutinCue[],
  sequenceOptions: { holdCurtain?: boolean } = {},
): Promise<void> {
  const generation = loadGeneration;
  bossCutinBlocking = true;
  // Defined later in setup; the function only runs after initialization.
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  advanceHold.stop();
  try {
    fadeOutCurrentAudio(CUTIN_AUDIO_FADE_MS);
    cutinCurtainWhite.value = false;
    cutinCurtainOpacity.value = 1;
    await delayWall(CUTIN_CURTAIN_FADE_MS);
    if (disposed || generation !== loadGeneration) {
      return;
    }
    for (let index = 0; index < cutins.length; index += 1) {
      const cutin = cutins[index];
      if (disposed || generation !== loadGeneration) {
        return;
      }
      cutinCurtainWhite.value = false;
      videoRuntime.startBossCutin(cutin.definition);
      scheduleBossCutinSounds(cutin);
      // eslint-disable-next-line no-await-in-loop
      await waitForVideo();
      clearPostStoryCutinTimers();
      fadeOutCutinSound(CUTIN_AUDIO_FADE_MS);
      if (disposed || generation !== loadGeneration) {
        return;
      }
      if (navigationPending.value) {
        return;
      }
      if (index < cutins.length - 1) {
        // Only a small beat between consecutive cut-ins in the same batch.
        // eslint-disable-next-line no-await-in-loop
        await delayWall(180);
      }
    }
    // Inline cut-ins keep the curtain until the reaction line is prepared, so
    // the scene underneath can reveal like a fresh node after the curtain lifts.
    if (!sequenceOptions.holdCurtain) {
      cutinCurtainOpacity.value = 0;
    }
  } finally {
    bossCutinBlocking = false;
  }
}

/**
 * Native `<名单>` credits roll. It runs through the same shared movie runtime,
 * overlay and Skip control as native videos/event PVs; while active it blocks
 * following lines until it ends or is skipped.
 */
let pendingCreditsNextKey: string | null = null;
/** One-shot guard for the stage-only movie after this story node. */
let postStoryVideoPlayed = false;
/** True when a credits preview started from the home screen must return there. */
let creditsReturnHome = false;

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
    pendingCarriedBgm = null;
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

function playCredits(missionId: string, nextKey?: string, returnHome = false) {
  const sequence = getCreditsSequence(missionId);
  if (!sequence) return;
  const generation = loadGeneration;
  pendingCreditsNextKey = nextKey ?? null;
  creditsReturnHome = returnHome;
  const task = (async () => {
    await ensureCreditsMusic(sequence);
    if (disposed || generation !== loadGeneration) {
      return;
    }
    // The credit song plays once, even when it began before the cue; do not
    // restart it underneath the held end of the roll.
    if (backgroundMusic && lastBGM === sequence.bgm) {
      backgroundMusic.loop = false;
    }
    const remaining = creditsRemainingSeconds(sequence);
    const songEndsAt = remaining !== undefined
      ? performance.now() + remaining * 1000
      : undefined;
    videoRuntime.startCredits(sequence, remaining, songEndsAt);
    applyBackgroundVolume();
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
function playNativeOldEd(endingId: string, nextKey?: string, returnHome = false) {
  if (endingId !== '2021summer' && endingId !== '2022winter' && endingId !== '2022summer') {
    return;
  }
  const ending = getNativeOldEd(endingId);
  const generation = loadGeneration;
  pendingCreditsNextKey = nextKey ?? null;
  creditsReturnHome = returnHome;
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
    // Carry an already-active Spark emitter into the credits so the embers
    // run uninterrupted from story into the Fixed Point roll (no respawn).
    videoRuntime.startNativeOldEd(endingId, songStartedAt, now, undefined, cgSpark.value);
    applyBackgroundVolume();
  })();
  pendingCreditsStart = task;
  const clearPendingStart = () => {
    if (pendingCreditsStart === task) pendingCreditsStart = null;
  };
  task.then(clearPendingStart, clearPendingStart);
}

/** Replay Slow Shock's native Credits2 presentation from its `Credits` node. */
function playSlowShockCredits(nextKey?: string, returnHome = false) {
  const generation = loadGeneration;
  pendingCreditsNextKey = nextKey ?? null;
  creditsReturnHome = returnHome;
  const task = (async () => {
    await ensureCreditsMusic({ bgm: '/audio/bgm/BGM_23S_ED.m4a' });
    if (disposed || generation !== loadGeneration) {
      return;
    }
    const now = performance.now();
    slowShockSongStartedAt.value = now;
    videoRuntime.startSlowShock(now, now);
    applyBackgroundVolume();
  })();
  pendingCreditsStart = task;
  const clearPendingStart = () => {
    if (pendingCreditsStart === task) pendingCreditsStart = null;
  };
  task.then(clearPendingStart, clearPendingStart);
}

/**
 * Detach the ED song owned by a finished/skipped credits overlay and let it
 * fade out smoothly instead of cutting off abruptly. Detaching clears the
 * reader's BGM/ED references first so the next node's reset/audio update
 * cannot pause the element mid-fade; the fade interval always reaches zero
 * and pauses the element even when the overlay was skipped early.
 */
function releaseCreditsSongForFade(includeCreditsBgm = false) {
  const hadOldEd = oldEdSongElement !== null || oldEdSongId.value !== null
    || oldEdSongStartedAt.value !== null;
  const hadSlowShock = slowShockSongStartedAt.value !== null;
  let audio: HTMLAudioElement | null = null;
  if (hadOldEd) {
    audio = oldEdSongElement ?? backgroundMusic;
  } else if (hadSlowShock || includeCreditsBgm) {
    audio = backgroundMusic;
  }
  if (audio !== null) {
    if (backgroundMusic === audio) {
      backgroundMusic = null;
      lastBGM = '';
      startTime = 0;
    }
    if (oldEdSongElement === audio) oldEdSongElement = null;
    if (hadOldEd || hadSlowShock) lastAudioPlay = null;
  }
  oldEdSongElement = null;
  oldEdSongStartedAt.value = null;
  oldEdSongId.value = null;
  slowShockSongStartedAt.value = null;
  if (audio === null) return;
  if (audio.paused) {
    return;
  }
  fadeAudioOut(audio, OLD_ED_FADE_OUT_MS, 'video');
}

/** After a credits roll closes from the timeline node, move to the next node. */
function onStoryVideoFinish() {
  applyNativeVideoEndBackground();
  releaseCreditsSongForFade();
  if (creditsReturnHome) {
    creditsReturnHome = false;
    pendingCreditsNextKey = null;
    emit('home', { preserveProgress: true });
    return;
  }
  if (!pendingCreditsNextKey) {
    return;
  }
  const target = pendingCreditsNextKey;
  pendingCreditsNextKey = null;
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

/** Release every pending display gate when motion/mask/textbox is disabled. */
function clearDisplayGates() {
  clearFxGate();
  pendingFxGateMs = 0;
  pendingFxDisplayGateMs = 0;
  pendingBoxGoneVisualGateDeadline = 0;
  fxDisplayGateActive.value = false;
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

/**
 * Let the browser paint the blacked-out cover state for a couple of frames
 * before the next line swaps in its background/reveal. Advance input releases
 * the hold immediately through the shared fx-gate resolver.
 */
function waitTransitionPaintFrames(count = 3): Promise<void> {
  clearFxGate();
  return new Promise((resolve) => {
    let done = false;
    let frames = 0;
    const finish = () => {
      if (done) {
        return;
      }
      done = true;
      if (fxGateResolve === finish) {
        fxGateResolve = undefined;
      }
      resolve();
    };
    fxGateResolve = finish;
    const step = () => {
      if (done) {
        return;
      }
      frames += 1;
      if (frames >= count) {
        finish();
        return;
      }
      window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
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
  scene.value?.cancelCutinReveal?.();
  postStoryVideoPlayed = false;
  resetCutinCurtain();
  pendingDroppedBgmPaths = [];
  pendingBoxGoneClips = [];
  pendingBoxGoneVisuals = [];
  pendingBoxGoneBlankFlush = false;
  pendingBoxGoneVisualGateDeadline = 0;
  currentLineEndsBoxGoneNode = false;
  deferredBoxGoneBlank = false;
  hasDisplayedDialogue = false;
  nativeInputBox.value = null;
  nativeShootPanel.value = null;
  shootPanelExiting.value = false;
  resetShootPanelPostProcess();
  postVideoRevealDeadline = 0;
  commonFxCodes.value = [];
  nativeFxFallbackCodes.value = [...DEFAULT_NATIVE_FX_FALLBACKS];
  pendingFxGateMs = 0;
  pendingFxDisplayGateMs = 0;
  fxDisplayGateActive.value = false;
  pendingStageCommit.value = false;
  maskCoverBehindContent.value = true;
  suppressCompiledClassFade.value = false;
  nativeMaskCueOnTurn = false;
  transitionCueActive = false;
  deferredBoxGoneCoverOnLine = false;
  currentLineMaskReveal = false;
  lineQueuedMaskClip = false;
  currentLineEyeOpen = false;
  queuedMaskReveal = null;
  activeMaskCover = null;
  cgScratch.value = false;
  cgFrame.value = false;
  cgPan.value = false;
  hitSeaCat.value = false;
  hitSeaCatKey.value += 1;
  visualFxCommand.value = null;
  visualFxReset.value += 1;
  scene.value?.cancelMaskFx?.();
  cgSpark.value = false;
  cgSparkDelay.value = 0;
  fxClips.value = [];
  controllerShakeCommand.value = null;
  eyeOpenRevision.value = 0;
}

/**
 * A new background or eye-open reveal clears any full-stage black/white mask
 * left over from the previous beat. Native scripts use these as scene
 * transitions even when no explicit BlackMask2/WhiteMask2 follows; leaving the
 * mask opaque would cover the rest of the node.
 */
function clearActiveMaskOverlay() {
  const kept = fxClips.value.filter(
    ({ name }) => !/^(?:BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(name),
  );
  if (kept.length !== fxClips.value.length) {
    fxClips.value = kept;
  }
  scene.value?.cancelMaskFx?.();
  visualFxCommand.value = null;
  queuedMaskReveal = null;
  activeMaskCover = null;
  pendingFxGateMs = 0;
  pendingBoxGoneVisualGateDeadline = 0;
}

/**
 * True when a later compiled line already supplies this cover's scripted
 * counterpart reveal. Native pairs can span dialogue paragraphs (chapter 1
 * BlackPoint1 -> lines 34/36 -> BlackPoint2 on 38), so a cover is only
 * "unresolved" when no reveal remains anywhere ahead.
 */
function hasScriptedRevealAhead(counterpart: 'BlackPoint2' | 'BlackMask2' | 'white-out'): boolean {
  let saved: string | undefined;
  try {
    saved = story.saveState();
    for (let guard = 0; guard < 800; guard += 1) {
      const next = story.next();
      if (!next || (next as SelectLine).select) {
        return false;
      }
      const line = next as TextLine;
      const tags = line.tags as Tags;
      const avgAnim = (tags as Tags & { avg_anim?: string }).avg_anim ?? '';
      const cgEffect = (tags as Tags & { cg_effect?: string }).cg_effect ?? '';
      if (counterpart === 'white-out') {
        if (/(?:^|;)visual:white-out(?::|;|$)/.test(cgEffect)) {
          return true;
        }
      } else if (
        avgAnim.split(';').some((entry) => entry.split(',')[0] === counterpart)
        || cgEffect.split(';').some((entry) => entry.startsWith(`clip:${counterpart}`))
      ) {
        return true;
      }
      if (tags.background !== undefined && isUsableAssetPath(toText(line.text ?? ''))) {
        // A background swap clears stale mask overlays; stop looking so a
        // stuck current dialogue line resolves immediately instead of waiting.
        return false;
      }
    }
    return false;
  } catch (_) {
    return false;
  } finally {
    if (saved !== undefined) {
      story.loadState(saved);
    }
  }
}

/** True when the stage currently shows no background image: `blank` hides
 *  the artwork, and an unset/unusable URL renders nothing either. */
function hasEmptyBackground(): boolean {
  return classes.value.includes('blank') || !isUsableAssetPath(background.value);
}

/** Fallback for a cover whose scripted reveal is missing: play its native
 *  counterpart (BlackPoint1→BlackPoint2, BlackMask1→BlackMask2, white-in→
 *  white-out) instead of popping straight to the next scene. Scripted [blank]
 *  classes are left untouched so the line settles exactly like the script. */
function resolveStuckCoverFallback() {
  const sceneCounterpart = scene.value?.unresolvedMaskCounterpart?.();
  if (sceneCounterpart === 'running') {
    return;
  }
  // Clear a cover with the same native transition that entered: dotted
  // BlackPoint1 -> BlackPoint2, solid BlackMask1 -> BlackMask2, even if the
  // scene's live mask visuals have already been cleared.
  let coverCounterpart: 'BlackPoint2' | 'BlackMask2' | null = null;
  if (activeMaskCover === 'BlackPoint1') {
    coverCounterpart = 'BlackPoint2';
  } else if (activeMaskCover === 'BlackMask1') {
    coverCounterpart = 'BlackMask2';
  }
  const maskAction = coverCounterpart ?? sceneCounterpart;
  if (maskAction) {
    if (queuedMaskReveal === maskAction) {
      // The scripted (or already-requested) counterpart is queued this frame.
      return;
    }
    if (hasScriptedRevealAhead(maskAction)) {
      return;
    }
    if (hasEmptyBackground()) {
      // An empty stage has nothing to reveal; drop the stale cover directly
      // instead of playing an invisible counterpart transition pair.
      clearActiveMaskOverlay();
      return;
    }
    pendingFxGateMs = 0;
    pendingBoxGoneVisualGateDeadline = 0;
    if (maskAction.startsWith('BlackMask')) {
      // Shared native mask image: black reveal replaces a stale white mask.
      visualFxCommand.value = null;
    }
    queueFxClip(maskAction, 1, 0);
    return;
  }
  if (visualFxCommand.value?.kind === 'white-in') {
    if (hasScriptedRevealAhead('white-out')) {
      return;
    }
    visualFxSeq += 1;
    visualFxCommand.value = {
      ...visualFxCommand.value,
      seq: visualFxSeq,
      kind: 'white-out',
      delaySeconds: 0,
      speed: 1,
      durationSeconds: 1,
    };
  }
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
      // Native InvokeSpark returns without instantiating when goParticleSpark
      // is still live; a repeated start across a transition must keep the
      // existing emitter running instead of respawning it.
      if (!cgSpark.value) cgSparkKey.value += 1;
      cgSparkDelay.value = Number(delay) || 0;
      cgSpark.value = true;
    } else if (kind === 'hide-dialogue') {
      hideDialogueBox.value = true;
    } else if (kind.startsWith('shoot-panel:')) {
      const rawLine = Number.parseInt(kind.slice('shoot-panel:'.length), 10);
      const cue = getNativeShootPanelCue(loadedStoryKey.value, rawLine);
      if (cue) nativeShootPanel.value = cue;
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
      if (!cgPan.value) cgPanKey.value += 1;
      cgPan.value = true;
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
      transitionCueActive = true;
      currentLineEyeOpen = true;
      eyeOpenRevision.value += 1;
      const eyeMs = effectiveEffectDurationMs(EYE_OPEN_EYELID_OPEN_MS, motionControls.value, 'masks');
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
        transitionCueActive = true;
        currentLineMaskReveal = true;
      }
      queueFxClip(name, Number(speed) || 1);
    } else if (kind.startsWith('visual:')) {
      visualFxSeq += 1;
      const command = parseVisualDirective(entry, visualFxSeq);
      if (command) {
        if (visualEffectPhase(command.kind) === 'dialogueBoxDisappear') {
          // Like box-gone mask clips, white-in waits for dialogueBoxDisappear
          // and only becomes an active transition when flushBoxGoneClips runs.
          deferredBoxGoneCoverOnLine = true;
          pendingBoxGoneVisuals.push(command);
        } else {
          nativeMaskCueOnTurn = true;
          transitionCueActive = true;
          scene.value?.cancelMaskFx?.();
          visualFxCommand.value = command;
          currentLineMaskReveal = true;
          pendingBoxGoneVisualGateDeadline = 0;
        }
      }
    } else if (kind.startsWith('boss-cutin:')) {
      const code = kind.slice('boss-cutin:'.length);
      const definition = findBossCutinDefinition(code);
      if (definition) {
        pendingInlineBossCutin = {
          video: code, definition, kind: 'cutscene', wait: true,
        };
      }
    } else if (kind.startsWith('video:')) {
      // Playback is always real-time and controlled by the shared overlay;
      // nextLine holds script progress while any movie overlay is still up.
      const request = parseStoryVideoDirective(entry);
      const nativeEnding = request ? findNativeOldEdByCode(request.video) : undefined;
      if (request && nativeEnding) {
        const now = performance.now();
        const needsSongStart = oldEdSongStartedAt.value === null;
        const songStartedAt = oldEdSongStartedAt.value ?? now;
        oldEdSongId.value = nativeEnding.id;
        oldEdSongStartedAt.value = songStartedAt;
        // Normal reading finishes the main ending node at this cue; hand off
        // directly to the matching Post-credits prose node after the overlay.
        pendingCreditsNextKey = nativeEnding.creditsStory;
        creditsReturnHome = false;
        // The Credits2 cue opens the native prefab Timeline. Lyric graphics stay
        // on the actual song clock from the earlier BGM line; BGM is not restarted.
        // Carry an already-active Spark emitter into the credits so the embers
        // run uninterrupted from story into the Fixed Point roll (no respawn).
        videoRuntime.startNativeOldEd(
          nativeEnding.id,
          songStartedAt,
          now,
          undefined,
          cgSpark.value,
        );
        if (needsSongStart) {
          // Direct entry into a timeline replay has no prior in-script BGM
          // line: start the ED once at this cue.
          ensureCreditsMusic({ bgm: nativeEnding.song });
        }
      } else if (request?.video === '2023SpringEd_2' && isSlowShockStory(loadedStoryKey.value)) {
        const now = performance.now();
        const songStartedAt = slowShockSongStartedAt.value ?? now;
        slowShockSongStartedAt.value = songStartedAt;
        // Normal reading finishes the ending node at this cue; hand off to
        // Slow Shock's Post-credits node after the overlay.
        pendingCreditsNextKey = '-58-3-f20-postcredits.txt';
        creditsReturnHome = false;
        // The native Credits2 cue owns the opening cards, film and closing
        // cards. Its lyric clock remains anchored to the earlier song line.
        videoRuntime.startSlowShock(songStartedAt, now);
      } else if (request?.video === '202509Activity_ED1') {
        // The local in-game ED1 mirror is intentionally absent (YouTube-hosted
        // Event ED route). Play that hosted ED inline and continue to the
        // Post-credits node when it ends or is skipped.
        const hosted = eventEndLinks('EP. 15.9 Quantum Fluctuation')
          .find((link) => link.kind === 'song');
        if (hosted) {
          pendingCreditsNextKey = '-77-a-46-postcredits.txt';
          creditsReturnHome = false;
          videoRuntime.startEmbeddedMedia({
            key: hosted.key,
            title: hosted.title,
            label: hosted.label,
            kind: hosted.kind,
            url: hosted.url,
            wait: true,
          });
        } else {
          videoRuntime.startFromDirective(entry);
        }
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
    } else if (kind === 'npc-news-clear') {
      // Native <关闭蒙版> (RevertMask) destroys the tracked current common
      // effect; for the TV news prefabs that means the old plate disappears.
      commonFxCodes.value = commonFxCodes.value.filter((codeName) => !/^NPC_TV_\d+$/.test(codeName));
    } else if (kind.startsWith('common_fx:')) {
      const [, code] = kind.split(':');
      if (/^[A-Za-z0-9_]+$/.test(code)) {
        if (code.endsWith('_destroy')) {
          const base = code.slice(0, -8);
          commonFxCodes.value = commonFxCodes.value.filter((codeName) => codeName !== base);
        } else if (!commonFxCodes.value.includes(code)) {
          // An already-active common effect (rain, fire, petals, ...) stays
          // running across transitions; re-adding it would retrigger its pools.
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
  if (bossCutinBlocking) {
    return;
  }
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
  hideDialogueBox.value = false;
  nativeDialogueTip.value = '';
  backgroundSlowInRequested = false;
  currentLineNarratorMode = false;
  currentLineMaskReveal = false;
  lineQueuedMaskClip = false;
  currentLineEyeOpen = false;
  deferredBoxGoneCoverOnLine = false;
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
  if (pendingFxGateMs <= 0 && applyPendingBoxGoneBlank()) {
    const blankGeneration = loadGeneration;
    await waitTransitionPaintFrames();
    if (disposed || blankGeneration !== loadGeneration) {
      return;
    }
  }
  let sourceLine: number | undefined;
  const readNext = (optionKey?: number) => {
    sourceLine = story.currentSourceLine();
    return story.next(optionKey);
  };
  let l = readNext(option);
  let inlineCutinRevealPending = false;
  while (l) {
    if ((l as SelectLine).select) {
      const line = l as SelectLine;
      shootPanelExiting.value = false;
      navigationPending.value = false;
      suppressCompiledClassFade.value = false;
      nodeBgmFadeIn = false;
      stopPendingCarriedBgm();
      options.value = line.select;
      // Persist the exact interpreter state while the choice is on screen so
      // "back to the choice" can restore it even after this file is finished.
      saveProgressNow();
      afterAdvance();
      pendingBoxGoneVisuals = [];
      pendingBoxGoneVisualGateDeadline = 0;
      visualFxCommand.value = null;
      applyPendingBoxGoneBlank();
      pendingBoxGoneClips = [];
      pendingBoxGoneVisuals = [];
      pendingBoxGoneBlankFlush = false;
      pendingBoxGoneVisualGateDeadline = 0;
      pendingFxGateMs = 0;
      pendingFxDisplayGateMs = 0;
      fxDisplayGateActive.value = false;
      pendingStageCommit.value = false;
      maskCoverBehindContent.value = true;
      transitionCueActive = false;
      deferredBoxGoneCoverOnLine = false;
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
    currentLineEndsBoxGoneNode = false;
    // Finish the outgoing cover gate and defer its blank/stage clear before
    // reading any line-start reveal cues below. Otherwise a BlackMask2/
    // BlackPoint2/eye/visual directive on this line can start or cancel the
    // mask runner while the outgoing cover gate is still waiting.
    if (pendingFxGateMs > 0) {
      const gateMs = pendingFxGateMs;
      pendingFxGateMs = 0;
      const gateGeneration = loadGeneration;
      // Native Effect1FinishHandle: RunFast starts at box-gone and gates the
      // following script node, so the old backdrop stays frozen and zoomed
      // until the effect has completed (or the reader advances to skip it).
      // This must run before the new node's lineStart clips are queued:
      // otherwise the reveal clip (BlackMask2) cancels the fade-to-black clip
      // (BlackMask1) while the gate is still waiting, and the blackout finishes
      // before the next line even appears.
      // eslint-disable-next-line no-await-in-loop
      await waitFxGate(gateMs);
      if (disposed || gateGeneration !== loadGeneration) {
        return;
      }
    }
    if (applyPendingBoxGoneBlank()) {
      const blankGeneration = loadGeneration;
      // eslint-disable-next-line no-await-in-loop
      await waitTransitionPaintFrames();
      if (disposed || blankGeneration !== loadGeneration) {
        return;
      }
    }
    if (cgEffectTag) {
      applyCgEffectTag(cgEffectTag);
    }
    if (nativeShootPanel.value) {
      // Native ShootingRange panel halts the line flow until CompleteDestory.
      stopPendingCarriedBgm();
      navigationPending.value = false;
      return;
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
    // Inline boss cut-in: the cue rides the line shown AFTER the lead-in, so
    // play the battle movie (curtain, native SFX, Skip-only control) before
    // revealing that reaction line. This allows a dramatic mid-node beat
    // instead of restricting cut-ins to story-part boundaries.
    if (pendingInlineBossCutin) {
      const cutin = pendingInlineBossCutin;
      pendingInlineBossCutin = null;
      stopPendingCarriedBgm();
      scene.value?.prepareCutinReveal?.();
      const inlineGeneration = loadGeneration;
      // Mid-node cut-ins return to the same scene, so keep the current BGM
      // element (faded out by the sequence) and resume it at the same point.
      const inlineBgm = backgroundMusic && !backgroundMusic.paused
        && backgroundMusic !== oldEdSongElement ? backgroundMusic : null;
      const inlineBgmPath = lastBGM;
      // Hold the curtain after the movie: the reaction line is prepared hidden
      // behind it, then the curtain lifts and portraits/textbox enter exactly
      // like the start of a fresh story node.
      // eslint-disable-next-line no-await-in-loop
      await playBossCutinSequence([cutin], { holdCurtain: true });
      if (disposed || inlineGeneration !== loadGeneration || navigationPending.value) {
        return;
      }
      if (inlineBgm && inlineBgmPath) {
        cancelAudioFade(inlineBgm);
        try {
          // Assign before sampling the bus: currentBackgroundVolume() reads
          // backgroundMusic to detect credits/ED songs.
          backgroundMusic = inlineBgm;
          inlineBgm.volume = currentBackgroundVolume();
          lastBGM = inlineBgmPath;
          startTime = inlineBgm.currentTime;
          inlineBgm.play().catch(() => {});
        } catch (_) { /* detached media */ }
      }
      inlineCutinRevealPending = true;
    }
    // Hold the script while any native movie overlay is still up, including
    // wait=0 ink/eye/noise cues. Otherwise the next line commits unseen under
    // the opaque movie and the reader sits on it after the movie ends until a
    // click; waiting here lets the next line reveal automatically after the
    // one-second beat (or finishes the node directly if the movie was last).
    if (videoRuntime.blocksNextLine || videoRuntime.active !== null) {
      // A movie boundary is a scene boundary: never leave the outgoing box
      // open under/after the movie or suppress the incoming line's reveal.
      stopPendingCarriedBgm();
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
      // A closing credits/ending overlay may already have routed to the next
      // node (normal reading or timeline replay). Do not resume this old
      // node's line loop and race a second navigation/end transition.
      if (navigationPending.value) {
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
        l = readNext();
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
    if (currentLineEyeOpen && !currentLineMaskReveal) {
      clearActiveMaskOverlay();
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
        const backgroundChanged = background.value !== nextBackground || style.value !== display;
        if (backgroundSlowInRequested) {
          startBackgroundSlowIn(nextBackground, display);
        } else {
          finishBackgroundSlowIn();
          background.value = nextBackground;
          style.value = display;
        }
        // A background swap is a scene reveal: drop any stale full-stage black
        // mask left open from an earlier transition (unless this same line
        // starts a new mask reveal such as BlackMask2).
        if (backgroundChanged && !currentLineMaskReveal) {
          clearActiveMaskOverlay();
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
      // Suppress the legacy compiled CSS fade for native mask turns before any
      // gate wait: the incoming background/classes may already be committed
      // while the previous turn's sprites are still on stage, and the CSS
      // fade-in would otherwise re-animate those outgoing portraits over the
      // new background during a BlackPoint/eye/narrator gate.
      // Fail-safe: a black/white cover whose reveal is missing must never
      // leave the stage opaque under the next dialogue turn; finish it with
      // its native counterpart reveal instead of popping abruptly.
      if (!nativeMaskCueOnTurn && !currentLineMaskReveal && !lineQueuedMaskClip
        && !transitionCueActive && !deferredBoxGoneCoverOnLine) {
        resolveStuckCoverFallback();
      }
      suppressCompiledClassFade.value = nextCompiledFadeSuppression(
        suppressCompiledClassFade.value,
        classes.value.includes('fade-in'),
        nativeMaskCueOnTurn || lineQueuedMaskClip || transitionCueActive
          || currentLineMaskReveal || deferredBoxGoneCoverOnLine,
      );
      if (pendingFxDisplayGateMs > 0) {
        const gateMs = pendingFxDisplayGateMs;
        pendingFxDisplayGateMs = 0;
        const gateGeneration = loadGeneration;
        // Hold the stage on the incoming transition: the previous turn's
        // portraits and textbox must not linger over the new background while
        // BlackPoint2 (or another line-start native reveal) is still playing.
        fxDisplayGateActive.value = true;
        // Keep the stage hidden through every pre-commit await (including the
        // post-video beat below); the single release block right before
        // updateLine commits the incoming sprites and drops outgoing leaves.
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
      shootPanelExiting.value = false;
      navigationPending.value = false;
      narratorMode.value = currentLineNarratorMode;
      nativeInputBox.value = getNativeInputBoxCue(loadedStoryKey.value, line.text);
      nodeBgmFadeIn = false;
      stopPendingCarriedBgm();
      if (fxDisplayGateActive.value) {
        // Release a box-gone blankout hold when the incoming line is ready.
        scene.value?.suppressTransitionPortraitLeave?.();
        fxDisplayGateActive.value = false;
      }
      if (nativeMaskCueOnTurn || lineQueuedMaskClip || currentLineMaskReveal
        || currentLineEyeOpen || transitionCueActive) {
        // Active reveals/gates and box-gone covers flushed on a previous
        // advance own the incoming scene: outgoing portraits must drop
        // instead of fading over it. Deferred covers queued on this line
        // have not started yet, so they leave their exit tweens visible.
        scene.value?.suppressTransitionPortraitLeave?.();
      }
      pendingStageCommit.value = false;
      maskCoverBehindContent.value = true;
      updateLine(line.text, tags, sourceLine);
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      captureDebugLineState(sourceLine);
      hasDisplayedDialogue = true;
      transitionCueActive = false;
      if (inlineCutinRevealPending) {
        inlineCutinRevealPending = false;
        bossCutinBlocking = true;
        const revealGeneration = loadGeneration;
        // Lift the curtain first; while it fades only the incoming background
        // is visible. Once fully gone, play the normal node-start portrait and
        // textbox entrance animations.
        cutinCurtainOpacity.value = 0;
        // eslint-disable-next-line no-await-in-loop
        await delayWall(CUTIN_CURTAIN_FADE_MS);
        if (disposed || revealGeneration !== loadGeneration) {
          bossCutinBlocking = false;
          return;
        }
        scene.value?.revealAfterCutin?.();
        bossCutinBlocking = false;
      }
      afterAdvance();
      return;
    } else if ((pendingBoxGoneClips.length > 0 || pendingBoxGoneVisuals.length > 0)
      && currentLineEndsBoxGoneNode) {
      // A staging-only final paragraph (no visible dialogue text) ends a raw
      // node whose dialogue box never appears. Fire its box-gone effects now,
      // like native, instead of leaving them pending to fire on a later line's
      // advance (which blacked out Chaos' Abyss III and other stage-only cues).
      // Internal empty '+' pages of a visible raw node keep the batch pending
      // until the marked final paragraph (box-gone-last).
      // Before the first visible turn there is no outgoing dialogue box: opening
      // BlackMask1 cues (e.g. Departure Time I raw1) must not leave an opaque
      // mask over the opening narration when the following node has no reveal.
      if (!hasDisplayedDialogue) {
        pendingBoxGoneClips = [];
        pendingBoxGoneVisuals = [];
        deferredBoxGoneBlank = false;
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
    l = readNext();
  }
  // A box-gone fade-to-black (BlackMask1/BlackPoint1) queued on the final
  // paragraph of this node gates the node transition like native
  // Effect1FinishHandle: the next story file must not start loading until the
  // mask has completed. pendingFxGateMs is set by flushBoxGoneClips during
  // the advance out of the last line; it is only checked inside the while
  // loop, so when story.next() returns null we check it here before
  // resetCgEffects clears it on the next story load.
  if (pendingFxGateMs > 0) {
    const gateMs = pendingFxGateMs;
    pendingFxGateMs = 0;
    const gateGeneration = loadGeneration;
    // eslint-disable-next-line no-await-in-loop
    await waitFxGate(gateMs);
    if (disposed || gateGeneration !== loadGeneration) {
      return;
    }
  }
  if (applyPendingBoxGoneBlank()) {
    const blankGeneration = loadGeneration;
    await waitTransitionPaintFrames();
    if (disposed || blankGeneration !== loadGeneration) {
      return;
    }
  }
  // Stage-only mid-chapter PVs (battle_action_config 9999 M4OGAScutin for
  // All-Devouring Sea of Flowers - Combat) run after the story node finishes,
  // matching native where the combat stage starts after the story stage.
  if (!postStoryVideoPlayed) {
    const postStoryVideo = getStoryVideoCues(loadedStoryKey.value)
      .find((cue) => cue.afterStory);
    if (postStoryVideo) {
      postStoryVideoPlayed = true;
      fadeOutCurrentAudio(CUTIN_AUDIO_FADE_MS);
      const request = videoRuntime.startFromDirective(
        `video:${postStoryVideo.video}:${postStoryVideo.kind}:${postStoryVideo.wait ? 1 : 0}`,
      );
      getStageCutinSoundEvents(postStoryVideo.video).forEach((event) => {
        if (!/^[A-Za-z0-9_]+\.m4a$/.test(event.asset)) return;
        const timer = setTimeout(
          () => playAudio(`/audio/se/${event.asset}`, { bus: 'video' }),
          event.atMs,
        );
        postStoryCutinTimers.push(timer);
      });
      if (request) {
        const videoGeneration = loadGeneration;
        // eslint-disable-next-line no-await-in-loop
        await waitForVideo();
        clearPostStoryCutinTimers();
        fadeOutCutinSound(CUTIN_AUDIO_FADE_MS);
        if (disposed || videoGeneration !== loadGeneration) {
          return;
        }
        if (navigationPending.value) {
          return;
        }
      }
    }
  }
  if (!postStoryBossCutinsPlayed) {
    const bossCutins = getBossCutinsForStory(loadedStoryKey.value);
    if (bossCutins.length > 0) {
      postStoryBossCutinsPlayed = true;
      // eslint-disable-next-line no-await-in-loop
      await playBossCutinSequence(bossCutins);
      if (disposed || navigationPending.value) {
        return;
      }
    }
  }
  // A raw node that ends on a scripted box-gone color cover (BlackMask1/
  // BlackPoint1/white-in + blank hold) must keep that opaque cover across the
  // cross-node transition. Clearing it here would drop the scripted fade and
  // briefly flash the old portrait before the node veil fades out again.
  const unresolvedEndCover = scene.value?.unresolvedMaskCounterpart?.();
  const preserveEndCover = fxDisplayGateActive.value
    || activeMaskCover !== null
    || unresolvedEndCover === 'running'
    || unresolvedEndCover === 'BlackMask2'
    || unresolvedEndCover === 'BlackPoint2';
  if (preserveEndCover) {
    fxDisplayGateActive.value = true;
    maskCoverBehindContent.value = false;
  } else {
    visualFxCommand.value = null;
    scene.value?.cancelMaskFx?.();
    fxDisplayGateActive.value = false;
    maskCoverBehindContent.value = true;
  }
  pendingStageCommit.value = false;
  nodeBgmFadeIn = false;
  stopPendingCarriedBgm();
  queuedMaskReveal = preserveEndCover ? queuedMaskReveal : null;
  transitionCueActive = false;
  deferredBoxGoneCoverOnLine = false;
  pendingBoxGoneVisuals = [];
  pendingBoxGoneVisualGateDeadline = 0;
  options.value = [];
  // Keep the final prose on screen behind the completion panel. Only use the
  // generic placeholder for a file that never produced visible text.
  if (visibleStoryText(text.value) === '') {
    text.value = '<i>End of story</i>';
  }
  ended.value = true;
  shootPanelExiting.value = false;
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

/** A compiled line with rendered prose; staging-only scene directive lines
 * (background/SE/audio paths and empty paragraphs) are not prose turns. */
function isProseTurn(line: TextLine): boolean {
  const tags = line.tags as Tags;
  return tags.background === undefined && tags.se === undefined
    && tags.audio === undefined && visibleStoryText(line.text ?? '') !== '';
}

/**
 * Read ahead to the next rendered PROSE turn without consuming story state.
 * The narrator is sanitized exactly like updateLine() prepares the displayed
 * name, so malformed `</Speaker>` script tags cannot break the same-speaker
 * continuation match.
 */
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
      if (isProseTurn(line)) {
        return sanitizeNarratorName(toText((line.tags as Tags).narrator ?? '')).trim();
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
 * check whether the next prose turn is preceded by a scene change. The dialog
 * must collapse only when something actually changes on stage: a different
 * background path/style, a class change (e.g. night), a mask/visual/slow-in
 * cue, or a hit-sea-cat clear. Memoir/mod scripts repeat the identical plain
 * `:background[]` line before many dialogue lines, so re-setting the live
 * background alone is not a scene change and must keep the box open for the
 * same speaker.
 */
function peekNextLineHasSceneChange(): boolean {
  let saved: string | undefined;
  try {
    saved = story.saveState();
    let peekBackground = background.value;
    let peekStyle = style.value;
    let peekClasses = classes.value.slice();
    for (let guard = 0; guard < 100; guard += 1) {
      const next = story.next();
      if (!next || (next as SelectLine).select) {
        return false;
      }
      const line = next as TextLine;
      const tags = line.tags as Tags;
      const classString = (tags as Tags & { classes?: string }).classes ?? '';
      const cgEffect = (tags as Tags & { cg_effect?: string }).cg_effect ?? '';
      const avgAnim = (tags as Tags & { avg_anim?: string }).avg_anim ?? '';
      const cgMaskCue = /(visual:|clip:BlackMask|clip:BlackPoint|eye-open|narrator-mode)/.test(cgEffect);
      if (tags.background !== undefined) {
        const nextBackground = toText(line.text ?? '');
        if (isUsableAssetPath(nextBackground)) {
          const nextStyle = tags.background.trim();
          const nextClasses = applyClassUpdates(peekClasses, classString);
          const extraDirective = Object.keys(tags)
            .some((key) => key !== 'background' && key !== 'classes');
          const changed = nextBackground !== peekBackground
            || nextStyle !== peekStyle
            || nextClasses.join(' ') !== peekClasses.join(' ')
            || extraDirective
            || hitSeaCat.value
            || activeBackgroundSlowIn !== null;
          if (changed) {
            return true;
          }
          peekBackground = nextBackground;
          peekStyle = nextStyle;
          peekClasses = nextClasses;
          continue; // eslint-disable-line no-continue
        }
        // Malformed/unusable background path: native ignores it, keep peeking.
        peekClasses = applyClassUpdates(peekClasses, classString);
        continue; // eslint-disable-line no-continue
      }
      if (cgMaskCue) {
        return true;
      }
      if (isProseTurn(line)) {
        return false;
      }
      // Staging line between turns: mask/box-gone clips queued here still
      // cover the stage before the next prose turn.
      if (/(?:^|;)\s*(?:BlackMask[12]|BlackPoint[12]|RunFast)(?:,|;|$)/.test(avgAnim)) {
        return true;
      }
      peekClasses = applyClassUpdates(peekClasses, classString);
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
function playInputBoxSound(event: InputBoxSoundEvent) {
  playAudio(inputBoxSoundUrl(event));
}

function solveNativeInputBox() {
  nativeInputBox.value = null;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  requestNextLine();
}

function solveNativeShootPanel() {
  shootPanelExiting.value = true;
  nativeShootPanel.value = null;
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  requestNextLine();
}

function requestNextLine(option?: number) {
  if (bossCutinBlocking) {
    return;
  }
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
  // The native ShootPanel consumes input until the shooting panel completes.
  if (nativeShootPanel.value) {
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
    // Scrolling credits advance on their own when the roll ends; only Skip may
    // end them early. Space/click must not dismiss them.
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
  if (option !== undefined) {
    // Choice selection must not re-show the pre-choice dialogue or wait out
    // its hide animation: drop the outgoing box immediately and let the chosen
    // line/node play its own normal DialogueBoxIn reveal.
    pendingStageCommit.value = true;
    if (scene.value?.hasActiveMaskFx?.()) scene.value.flushMaskFx?.(fxClips.value);
    clearFxGate();
    fxDisplayGateActive.value = false;
    pendingFxGateMs = 0;
    pendingBoxGoneVisualGateDeadline = 0;
    if (cgDelayGate.pending) {
      cgDelayGate.skip();
    }
    scene.value?.collapseDialogImmediately?.();
  }
  if (fxGateResolve && scene.value?.hasActiveMaskFx?.()) {
    // Skipping a transition completion gate must land an interrupted mask wipe
    // on its native terminal pose before releasing the gate; a half-swept
    // cover would flash the incoming scene under it.
    scene.value.flushMaskFx?.(fxClips.value);
  }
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
  if (ended.value || !dialogMotionEnabled() || option !== undefined) {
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
  // A box-gone batch collected across raw-node pages only fires on the marked
  // final paragraph (box-gone-last). Mid-node pages keep the batch pending
  // without flushing anything, so they must not block a same-speaker keep-open;
  // pending box-gone visuals (white-in) always collapse the box instead.
  const boxGoneClipsFireThisAdvance = currentLineEndsBoxGoneNode
    && pendingBoxGoneClips.length > 0;
  if (!boxGoneClipsFireThisAdvance && pendingBoxGoneVisuals.length === 0) {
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
  if (bossCutinBlocking) {
    return;
  }
  if (showingHistory.value || showResumePrompt.value) {
    cancelAuto();
    return;
  }
  if (nativeShootPanel.value || nativeInputBox.value) {
    cancelAuto();
    return;
  }
  if (navigationPending.value || preloading.value || props.loading
    || nodeTransitionActive.value) {
    return;
  }
  if (videoRuntime.credits) {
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
  // Skimming advances turns quickly but keeps the FX cues themselves:
  // finish the wall-clock slow-in/bg_move immediately, flush pending box-gone
  // cues, skip only their completion gates, and let masks, flashes and camera
  // clips play out normally.
  finishBackgroundMove();
  finishBackgroundSlowIn();
  flushBoxGoneClipsAtAdvance();
  // Skimming completes any pending/active mask wipe at its native terminal
  // pose (e.g. dotted BlackPoint2 fully offscreen) before loading the next
  // turn, so a half-swept cover cannot linger on screen.
  scene.value?.flushMaskFx?.(fxClips.value);
  pendingFxGateMs = 0;
  pendingBoxGoneVisualGateDeadline = 0;
  applyPendingBoxGoneBlank();
  if (fxGateResolve) {
    clearFxGate();
    return;
  }
  if (cgDelayGate.pending) {
    cgDelayGate.skip();
    return;
  }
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

/**
 * Play all closing animations for the outgoing node's stage before the
 * cross-node fade: the dialogue box/narration closes, ordinary portraits run
 * their DoFadePosition fade/slide, and comm boxes run their native hide.
 */
async function playNodeClosingAnimations() {
  const stageSprites = presentedSprites.value;
  let spriteCloseMs = 0;
  if (stageSprites.length > 0) {
    const { portraits, comm } = resolvedEffects.value;
    const framedIds = framedSpriteIds(stageSprites, presentedFramedPortraitKeys.value);
    if (portraits.enabled
      && stageSprites.some((sprite) => !framedIds.has(sprite.id))) {
      spriteCloseMs = Math.max(spriteCloseMs, NATIVE_PORTRAIT_MOVE_MS);
    }
    if (comm.enabled
      && stageSprites.some((sprite) => framedIds.has(sprite.id))) {
      spriteCloseMs = Math.max(spriteCloseMs, COMM_BOX_SLIDE_MS);
    }
    // Drop pending PicDelay holds and let the TransitionGroup play each
    // portrait's native leave animation cleanly before the veil covers it.
    clearPortraitDelayTimers();
    heldPortraitKeys.value = [];
    presentedSprites.value = [];
    presentedFramedPortraitKeys.value = new Set();
  }
  let dialogClose = Promise.resolve();
  if (scene.value?.playNodeClosing) {
    dialogClose = new Promise<void>((resolve) => {
      if (!scene.value?.playNodeClosing?.(() => resolve())) {
        resolve();
      }
    });
  }
  await nextTick();
  if (spriteCloseMs > 0) {
    // Let the TransitionGroup commit its leave classes and start the CSS
    // fade/hide before timing its native duration, so the veil only begins
    // after every portrait/comm card has fully cleaned out.
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    await new Promise<void>((resolve) => {
      setTimeout(resolve, spriteCloseMs);
    });
  }
  await dialogClose;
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
    // Let the browser paint the first veiled frame before timing the 170 ms
    // fade; starting the timer with the class change can resolve one frame
    // early and swap the scene through a barely opaque veil.
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    if (disposed || generation !== loadGeneration) {
      return;
    }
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
    const returnHome = creditsReturnHome;
    pendingCreditsNextKey = null;
    creditsReturnHome = false;
    releaseCreditsSongForFade(true);
    videoRuntime.finish();
    if (returnHome) {
      emit('home', { preserveProgress: true });
      return;
    }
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

/** Whether a compiled line is a displayed prose turn. */
function isJumpProseTurn(line: TextLine): boolean {
  const tags = line.tags as Tags;
  return tags.background === undefined && tags.se === undefined && tags.audio === undefined
    && visibleStoryText(cleanStoryText(line.text ?? '')) !== '';
}

function normalizedJumpText(rawText: string): string {
  return visibleStoryText(cleanStoryText(rawText)).replace(/\s+/g, ' ').trim();
}

function jumpLineMatchesTarget(line: TextLine, target: FullTextSearchTarget): boolean {
  return isJumpProseTurn(line)
    && normalizedJumpText(line.text) === normalizedJumpText(target.text);
}

/** Apply one silently skipped line's persistent stage state and log entry. */
function applyJumpReplayLine(line: TextLine, sourceLine?: number): string | undefined {
  const tags = line.tags as Tags;
  if (tags.classes) {
    updateClasses(tags.classes);
  }
  if (tags.background !== undefined) {
    const nextBackground = toText(line.text);
    if (isUsableAssetPath(nextBackground)) {
      background.value = nextBackground;
      style.value = tags.background.trim();
    }
    return undefined;
  }
  if (tags.se !== undefined) {
    return undefined;
  }
  if (tags.audio !== undefined) {
    return toText(line.text);
  }
  if (visibleStoryText(line.text) === '') {
    return undefined;
  }
  narrator.value = sanitizeNarratorName(toText(tags.narrator ?? ''));
  speakerSprite.value = toText(tags.speaker_sprite ?? '');
  narratorColor.value = (tags.color ?? '').replace('\\', '');
  applyTargetStage(
    tags.sprites !== undefined ? spritesFromTag(tags.sprites) : undefined,
    tags.remote !== undefined ? remoteFromTag(tags.remote) : undefined,
    false,
  );
  history.push({
    narrator: narrator.value,
    narratorColor: narratorColor.value,
    line: cleanStoryText(line.text),
    ...(sourceLine !== undefined ? { sourceLine } : {}),
  });
  return undefined;
}

/**
 * Advance the interpreter from the node's initial state to just before the
 * searched raw script line, applying prior stage state and backfilling the
 * Log with every prose turn that precedes it. The caller then displays the
 * target line through the normal nextLine() pipeline.
 */
function replayStoryToTarget(target: FullTextSearchTarget): boolean {
  let scannedBgm = '';
  let firstYield = true;
  const finish = () => {
    resetSpritePresentation(sprites.value);
    if (scannedBgm !== '') {
      updateAudio(scannedBgm);
    }
  };
  for (let guard = 0; guard < 20000; guard += 1) {
    const beforeLine = story.currentSourceLine();
    if (!firstYield && beforeLine === target.line) {
      finish();
      return true;
    }
    if (!firstYield && beforeLine !== undefined && beforeLine > target.line) {
      break;
    }
    if (firstYield) {
      const saved = story.saveState();
      const first = story.next();
      if (!first) {
        break;
      }
      if ((first as SelectLine).select) {
        break;
      }
      const textLine = first as TextLine;
      if (target.ordinal === 1 && jumpLineMatchesTarget(textLine, target)) {
        story.loadState(saved);
        finish();
        return true;
      }
      firstYield = false;
      const bgm = applyJumpReplayLine(textLine, beforeLine);
      if (bgm !== undefined) {
        scannedBgm = bgm;
      }
    } else if (beforeLine === undefined) {
      const saved = story.saveState();
      const next = story.next();
      if (!next) {
        break;
      }
      if ((next as SelectLine).select) {
        break;
      }
      if (jumpLineMatchesTarget(next as TextLine, target)) {
        story.loadState(saved);
        finish();
        return true;
      }
      const bgm = applyJumpReplayLine(next as TextLine, beforeLine);
      if (bgm !== undefined) {
        scannedBgm = bgm;
      }
    } else {
      const next = story.next();
      if (!next || (next as SelectLine).select) {
        break;
      }
      const bgm = applyJumpReplayLine(next as TextLine, beforeLine);
      if (bgm !== undefined) {
        scannedBgm = bgm;
      }
    }
  }
  return false;
}

function historySuffixScore(scanned: HistoryLine[], saved: readonly SavedHistoryLine[]): number {
  let score = 0;
  const max = Math.min(scanned.length, saved.length);
  while (score < max) {
    const a = scanned[scanned.length - 1 - score];
    const b = saved[saved.length - 1 - score];
    if (a.line !== b.line || a.narrator !== b.narrator) {
      break;
    }
    score += 1;
  }
  return score;
}

/**
 * Rebuild the complete Log from the node's start through a saved resume line.
 * Older saves can have missing or truncated history; replaying a fresh
 * interpreter state recovers every prose turn before the saved snapshot.
 */
function collectBackfilledHistory(record: StoryProgress): HistoryLine[] | undefined {
  const { snapshot } = record;
  if (!snapshot || initialStoryState === '') {
    return undefined;
  }
  let saved: string | undefined;
  try {
    saved = story.saveState();
    story.loadState(initialStoryState);
    const targetLine = cleanStoryText(snapshot.text ?? '');
    const targetNarrator = sanitizeNarratorName(toText(snapshot.narrator ?? ''));
    const savedHistory = record.history ?? [];
    let scanNarrator = '';
    let scanNarratorColor = '';
    let backgroundPath = '';
    let backgroundStyle = '';
    let backgroundClasses: string[] = [];
    let remoteKey = '';
    const scanned: HistoryLine[] = [];
    let best: { index: number; score: number; stateScore: number } | undefined;
    for (let guard = 0; guard < 20000; guard += 1) {
      const sourceLine = story.currentSourceLine();
      const next = story.next();
      if (!next || (next as SelectLine).select) {
        break;
      }
      const textLine = next as TextLine;
      const tags = textLine.tags as Tags;
      if (tags.classes) {
        backgroundClasses = applyClassUpdates(backgroundClasses, tags.classes);
      }
      if (tags.remote !== undefined) {
        remoteKey = [...new Set(tags.remote.split('|').map(toText).filter(Boolean))]
          .sort().join('|');
      }
      if (tags.background !== undefined) {
        const nextBackground = toText(textLine.text);
        if (isUsableAssetPath(nextBackground)) {
          backgroundPath = nextBackground;
          backgroundStyle = tags.background.trim();
        }
        // eslint-disable-next-line no-continue
        continue;
      }
      if (tags.se !== undefined || tags.audio !== undefined) {
        // eslint-disable-next-line no-continue
        continue;
      }
      const cleaned = cleanStoryText(textLine.text);
      if (visibleStoryText(cleaned) === '') {
        // eslint-disable-next-line no-continue
        continue;
      }
      scanNarrator = sanitizeNarratorName(toText(tags.narrator ?? ''));
      scanNarratorColor = (tags.color ?? '').replace('\\', '');
      scanned.push({
        narrator: scanNarrator,
        narratorColor: scanNarratorColor,
        line: cleaned,
        ...(sourceLine !== undefined ? { sourceLine } : {}),
      });
      if (cleaned !== targetLine || scanNarrator !== targetNarrator) {
        // eslint-disable-next-line no-continue
        continue;
      }
      let stateScore = 0;
      if ((snapshot.background ?? '') === backgroundPath) stateScore += 1;
      if ((snapshot.style ?? '') === backgroundStyle) stateScore += 1;
      if ((snapshot.classes ?? []).join(' ') === backgroundClasses.join(' ')) stateScore += 1;
      if ((snapshot.remote ?? []).slice().sort().join('|') === remoteKey) stateScore += 1;
      const historyScore = historySuffixScore(scanned, savedHistory);
      const candidate = { index: scanned.length, score: historyScore, stateScore };
      if (!best
        || candidate.score > best.score
        || (candidate.score === best.score && candidate.stateScore > best.stateScore)) {
        best = candidate;
      }
      if (savedHistory.length > 0 && historyScore === savedHistory.length) {
        break;
      }
    }
    if (!best) {
      return undefined;
    }
    return scanned.slice(0, best.index);
  } catch {
    return undefined;
  } finally {
    if (saved !== undefined) {
      try {
        story.loadState(saved);
      } catch { /* ignore */ }
    }
  }
}

/** Same-node search/debug jump without reloading the compiled story. */
function jumpToSearchTarget(target: FullTextSearchTarget): boolean {
  if (disposed || !storyLoaded.value || initialStoryState === '') {
    return false;
  }
  loadGeneration += 1;
  if (progressTimer) {
    clearTimeout(progressTimer);
    progressTimer = undefined;
  }
  ended.value = false;
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  endPanelDismissed.value = false;
  debugStates.length = 0;
  try {
    story.loadState(initialStoryState);
  } catch {
    return false;
  }
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  resetScene();
  resetBackgroundMove();
  resetCgEffects();
  history.splice(0, history.length);
  const jumped = replayStoryToTarget(target);
  if (!jumped) {
    try {
      story.loadState(initialStoryState);
    } catch { /* ignore */ }
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    resetScene();
    history.splice(0, history.length);
  }
  canPersist.value = persistenceEnabled.value;
  if (props.storyKey && props.trackProgress !== false) {
    setLastStory(loadedStoryKey.value);
  }
  pendingStageCommit.value = true;
  nextLine();
  saveProgressNow();
  return jumped;
}

/** Record the displayed line's interpreter state while debug mode is active. */
function captureDebugLineState(sourceLine?: number) {
  if (!props.debug) {
    return;
  }
  try {
    debugStates.push({
      save: story.saveState(),
      snapshot: makeSnapshot(),
      historyLength: history.length,
      sourceLine: sourceLine ?? currentLineNumber.value,
    });
  } catch { /* keep reading if a debug snapshot cannot be captured */ }
}

/** Restore one recorded line snapshot without reloading the compiled story. */
function restoreDebugLineState(state: DebugLineState): boolean {
  if (disposed || !storyLoaded.value) {
    return false;
  }
  loadGeneration += 1;
  if (progressTimer) {
    clearTimeout(progressTimer);
    progressTimer = undefined;
  }
  cancelAuto();
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  advanceHold.stop();
  showingHistory.value = undefined;
  try {
    story.loadState(state.save);
  } catch {
    return false;
  }
  history.splice(state.historyLength);
  resetBackgroundMove();
  resetCgEffects();
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  applySnapshot(state.snapshot);
  currentLineNumber.value = state.sourceLine ?? state.snapshot.sourceLine;
  showResumePrompt.value = false;
  resumeRecord.value = undefined;
  endPanelDismissed.value = false;
  navigationPending.value = false;
  canPersist.value = persistenceEnabled.value;
  if (props.storyKey && props.trackProgress !== false) {
    setLastStory(loadedStoryKey.value);
  }
  saveProgressNow();
  return true;
}

function debugJumpToSourceLine(line: number): boolean {
  if (!props.storyMarkdown) {
    return false;
  }
  const target = resolveSourceLineTarget(props.storyMarkdown, line);
  return target ? jumpToSearchTarget(target) : false;
}

function debugGoBack() {
  if (!props.debug) {
    return;
  }
  showingHistory.value = undefined;
  if (debugStates.length >= 2) {
    debugStates.pop();
    const target = debugStates[debugStates.length - 1];
    if (restoreDebugLineState(target)) {
      debugMessage.value = `Line ${target.sourceLine ?? currentLineNumber.value ?? '?'}`;
      return;
    }
  }
  const current = currentLineNumber.value;
  const target = current !== undefined
    ? resolvePreviousVisibleLineTarget(props.storyMarkdown, current)
    : undefined;
  if (target && jumpToSearchTarget(target)) {
    debugMessage.value = `Line ${target.line}`;
    return;
  }
  debugMessage.value = 'Already at the first line.';
}

function debugSkipToNextChange() {
  if (!props.debug) {
    return;
  }
  const current = currentLineNumber.value;
  const target = current !== undefined
    ? resolveNextTransitionOrBackgroundTarget(props.storyMarkdown, current)
    : undefined;
  if (!target) {
    debugMessage.value = 'No later transition/background change.';
    return;
  }
  showingHistory.value = undefined;
  if (jumpToSearchTarget(target)) {
    debugMessage.value = `Line ${target.line}`;
  } else {
    debugMessage.value = 'Could not jump to that line.';
  }
}

function debugJumpToHistoryLine(sourceLine: number) {
  if (!props.debug) {
    return;
  }
  showingHistory.value = undefined;
  let index = -1;
  for (let i = debugStates.length - 1; i >= 0; i -= 1) {
    if (debugStates[i].sourceLine === sourceLine) {
      index = i;
      break;
    }
  }
  if (index >= 0) {
    if (index < debugStates.length - 1) {
      debugStates.splice(index + 1);
      if (!restoreDebugLineState(debugStates[index])) {
        debugMessage.value = `Could not jump to line ${sourceLine}.`;
        return;
      }
    }
    debugMessage.value = `Line ${sourceLine}`;
    return;
  }
  if (debugJumpToSourceLine(sourceLine)) {
    debugMessage.value = `Line ${sourceLine}`;
  } else {
    debugMessage.value = `Could not jump to line ${sourceLine}.`;
  }
}

function resetScene(preserveOldEdSong = false, preservePlayingBgm = false) {
  gameplayFallbackBgm = '';
  cancelBackgroundSlowIn();
  narratorMode.value = false;
  background.value = '';
  style.value = 'cover';
  classes.value = [];
  sprites.value = [];
  framedPortraitKeys.value = new Set();
  remote.value = new Set();
  resetSpritePresentation([]);
  narrator.value = '';
  narratorColor.value = '';
  speakerSprite.value = '';
  text.value = '';
  ended.value = false;
  options.value = [];
  pendingCarriedBgm = null;
  if (preserveOldEdSong) {
    // The credits-bearing node hands over to its post-credits script while
    // the ED song is already playing. Keep that actual audio element (and its
    // song clock) running; stop only one-shot SFX from the previous node.
    stopEffectAudio();
  } else if (preservePlayingBgm && backgroundMusic !== null && lastBGM !== ''
    && !backgroundMusic.ended
    && (!backgroundMusic.paused || nodeTransitionBgm === backgroundMusic)) {
    // The next node may open on the same soundtrack; keep the current element
    // running until its first audio cue or first dialogue confirms/replaces it.
    postStoryCutinTimers.forEach(clearTimeout);
    postStoryCutinTimers = [];
    stopEffectAudio();
    if (oldEdSongElement !== null && oldEdSongElement !== backgroundMusic) {
      oldEdSongElement.pause();
    }
    oldEdSongElement = null;
    lastAudioPlay = null;
    pendingCarriedBgm = {
      src: lastBGM,
      key: canonicalAudioUrl(lastBGM),
      element: backgroundMusic,
    };
  } else {
    stopAllAudio();
    slowShockSongStartedAt.value = null;
    oldEdSongStartedAt.value = null;
    oldEdSongId.value = null;
  }
  if (!props.preserveHistory) history.splice(0);
}

function advanceHoldTick(): boolean {
  if (bossCutinBlocking) {
    return false;
  }
  // The log is modal: never dismiss or advance it, and stop the hold so it
  // cannot leak into whatever is underneath after the modal closes.
  if (showingHistory.value || showResumePrompt.value) {
    return false;
  }
  if (videoRuntime.credits) {
    // Scrolling credits advance automatically at the end; skip input must not
    // dismiss them or repeat into the dialogue hidden underneath.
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
  creditsReturnHome = false;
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
  const switchingNode = !restart && loadedStoryKey.value !== '' && !props.instantNodeChanges;
  if (switchingNode) {
    // The outgoing BGM starts fading out together with the cross-node visual
    // transition; the incoming node's first BGM cue then fades in.
    if (!preserveOldEdSong) {
      startNodeBgmFadeOut();
    }
    // Start the cross-node fade together with the outgoing node's closing
    // animations (box/narration disappear, portrait fade-out and comm closing)
    // so everything collapses while the veil fades over it. An already-opaque
    // veil (credits dismissal) keeps covering the stage, so skip the hidden
    // closeout behind it. Swap only once both the veil and closeout finish.
    const closing = nodeTransitionActive.value
      ? Promise.resolve()
      : playNodeClosingAnimations();
    await coverNodeTransition(generation);
    if (disposed || generation !== loadGeneration) {
      return;
    }
    await closing;
    if (disposed || generation !== loadGeneration) {
      return;
    }
  }
  // The old box must not survive as an empty/stale frame if the new node's
  // first turn waits behind a gate or video: keep the dialog pre-reveal until
  // the incoming line commits its own DialogueBoxIn.
  scene.value?.prepareDialogForVideo?.();
  // Hide the previous story's end/resume overlays immediately; the parent's
  // loading prop is cleared before the new chunk finishes compiling here.
  preloading.value = true;
  let s: string;
  try {
    s = chunk ?? await getGlobalStory();
  } catch {
    if (!disposed && generation === loadGeneration) {
      clearNodeTransitionTimer();
      nodeTransitionActive.value = false;
      preloading.value = false;
      navigationPending.value = false;
    }
    return;
  }
  if (disposed || s.trim() === '') {
    clearNodeTransitionTimer();
    nodeTransitionActive.value = false;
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
  const carriedSpark = cgSpark.value;
  resetScene(preserveOldEdSong, switchingNode || props.continuousBgm);
  resetBackgroundMove();
  resetCgEffects();
  // The incoming node's first music cue fades in with the node transition.
  nodeBgmFadeIn = switchingNode && !preserveOldEdSong;
  // Native goParticleSpark lives on AVGController across story files: when the
  // incoming node re-declares <火花> before any <关闭火花>, keep the existing
  // emitter running rather than resetting and respawning it.
  // When entering a credits post-credits node (oldEdSongId still set), keep an
  // already-active Spark emitter alive across the credits boundary as well.
  if (carriedSpark && (storyHasActiveSparkStart(storyKey.value) || oldEdSongId.value !== null)) {
    cgSpark.value = true;
  }
  try {
    await story.reload(s);
  } catch {
    if (!disposed && generation === loadGeneration) {
      resetCgEffects();
      nodeBgmFadeIn = false;
      clearNodeTransitionTimer();
      nodeTransitionActive.value = false;
      preloading.value = false;
      navigationPending.value = false;
    }
    return;
  }
  if (disposed || generation !== loadGeneration) {
    return;
  }
  loadedStoryKey.value = storyKey.value;
  initialStoryState = story.saveState();
  gameplayFallbackBgm = props.fallbackBgm ?? getGameplayBgmFallback(storyKey.value) ?? '';
  if (gameplayFallbackBgm !== '' && !preserveOldEdSong
    && (backgroundMusic === null || pendingCarriedBgm !== null)) {
    updateAudio(gameplayFallbackBgm);
  }
  if (props.resetKeys && props.resetKeys.length > 0) {
    setStoriesRead(props.resetKeys.filter((key) => key !== loadedStoryKey.value), false);
  }
  storyLoaded.value = true;
  preloading.value = false;
  currentLineNumber.value = undefined;
  debugStates.length = 0;
  debugMessage.value = '';
  const searchTarget = restart ? undefined : props.searchTarget;
  if (searchTarget) {
    const jumped = replayStoryToTarget(searchTarget);
    if (jumped) {
      canPersist.value = persistenceEnabled.value;
      if (props.storyKey && props.trackProgress !== false) {
        setLastStory(loadedStoryKey.value);
      }
      pendingStageCommit.value = true;
      nextLine();
      saveProgressNow();
      emit('search-target-consumed');
      emit('resume-checked');
      emit('story-loaded');
      if (switchingNode) {
        await nextTick();
        await new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
        });
        if (!disposed && generation === loadGeneration) {
          nodeTransitionActive.value = false;
        }
      }
      return;
    }
    try {
      story.loadState(initialStoryState);
    } catch { /* ignore */ }
    resetScene();
    resetBackgroundMove();
    resetCgEffects();
    history.splice(0, history.length);
    emit('search-target-consumed');
  }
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
  restartStory,
  playCredits,
  playNativeOldEd,
  playSlowShockCredits,
  jumpToSearchTarget,
  jumpToSourceLine: debugJumpToSourceLine,
});

function chooseDisplayedOption(option: number) {
  const chosen = options.value.find((entry) => entry.key === option);
  if (chosen) {
    // Resolve the chosen in-script route before clearing the selector so the
    // parent can auto-advance to the branch instead of showing branch choices.
    emit('option-selected', {
      key: chosen.key,
      text: stripHtml(chosen.option?.text ?? ''),
    });
  }
  options.value = [];
  requestNextLine(option);
}

function applySnapshot(snapshot: StorySnapshot) {
  cancelBackgroundSlowIn();
  stopEffectAudio();
  pendingCarriedBgm = null;
  narratorMode.value = snapshot.narratorMode === true;
  hideDialogueBox.value = snapshot.hideDialogue === true;
  nativeDialogueTip.value = snapshot.dialogueTip ?? '';
  nativeInputBox.value = snapshot.nativeInputBox ?? null;
  nativeShootPanel.value = snapshot.nativeShootPanel ?? null;
  shootPanelExiting.value = false;
  background.value = snapshot.background;
  style.value = snapshot.style;
  classes.value = [...snapshot.classes];
  narrator.value = snapshot.narrator;
  narratorColor.value = snapshot.narratorColor;
  currentLineNumber.value = snapshot.sourceLine ?? currentLineNumber.value;
  speakerSprite.value = snapshot.speakerSprite ?? '';
  if (snapshot.backgroundRect) {
    backgroundRect.value = { ...snapshot.backgroundRect };
    backgroundController.value = {
      pivotX: snapshot.backgroundRect.pivotX,
      pivotY: snapshot.backgroundRect.pivotY,
      sizeDelta: snapshot.backgroundRect.sizeDelta,
    };
  } else {
    backgroundRect.value = null;
    backgroundController.value = { ...NATIVE_BACKGROUND_REST };
  }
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
  const restoredRemoteIds = new Set(snapshot.remote);
  const restoredKeys = portraitTransitionKeys(restoredSprites);
  const restoredFramedKeys = snapshot.framedKeys
    ? new Set(snapshot.framedKeys)
    : new Set(restoredSprites.flatMap((sprite, index) => (
      sprite.id && restoredRemoteIds.has(sprite.id) ? [restoredKeys[index]] : []
    )));
  sprites.value = restoredSprites;
  framedPortraitKeys.value = restoredFramedKeys;
  remote.value = framedSpriteIds(restoredSprites, restoredFramedKeys);
  resetSpritePresentation(restoredSprites);
  options.value = snapshot.options ?? [];
  ended.value = snapshot.ended;
  cgSpark.value = snapshot.cgSpark === true;
  cgSparkDelay.value = Number(snapshot.cgSparkDelay) || 0;
  if (cgSpark.value) cgSparkKey.value += 1;
  cgScratch.value = snapshot.cgScratch === true;
  cgFrame.value = snapshot.cgFrame === true;
  cgPan.value = snapshot.cgPan === true;
  if (cgPan.value) cgPanKey.value += 1;
  hitSeaCat.value = snapshot.hitSeaCat === true;
  if (hitSeaCat.value) hitSeaCatKey.value += 1;
  commonFxCodes.value = [...(snapshot.commonFx ?? [])];
  commonFxCodes.value.forEach((code) => playPrefabAudioTriggers(code));
  const restoredText = cleanStoryText(snapshot.text);
  text.value = restoredText;
  scene.value?.showTextInstant(restoredText);

  slowShockSongStartedAt.value = null;
  oldEdSongId.value = null;
  oldEdSongStartedAt.value = null;
  oldEdSongElement = null;
  if (snapshot.bgm?.src) {
    backgroundMusic?.pause();
    const cachedAudio = getPreloadedAudio(snapshot.bgm.src);
    const audio = cachedAudio ?? new Audio(resolveMediaUrl(snapshot.bgm.src));
    audio.loop = true;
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
    backgroundMusic.volume = currentBackgroundVolume();
  } else {
    backgroundMusic?.pause();
    backgroundMusic = null;
    lastBGM = '';
    startTime = 0;
    lastAudioPlay = null;
    if (gameplayFallbackBgm !== '') {
      updateAudio(gameplayFallbackBgm);
    }
  }
  (snapshot.effects ?? []).forEach((effect) => {
    if (!effect?.src) return;
    playAudio(effect.src, {
      startTime: effect.time,
      ...(effect.loop === undefined ? {} : { loop: effect.loop }),
      ...(effect.videoBus ? { bus: 'video' as const } : {}),
    });
  });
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
  // Invalidate any first-line nextLine() that suspended on a gate before the
  // resume prompt was answered; clearFxGate() alone would let it resume and
  // commit over the restored snapshot.
  loadGeneration += 1;
  const backfilled = collectBackfilledHistory(record);
  history.splice(0, history.length, ...(backfilled ?? record.history ?? []));
  resetBackgroundMove();
  resetCgEffects();
  applySnapshot(record.snapshot);
  currentLineNumber.value = record.snapshot.sourceLine
    ?? history[history.length - 1]?.sourceLine;
  debugStates.length = 0;
  if (props.debug) {
    debugStates.push({
      save: story.saveState(),
      snapshot: makeSnapshot(),
      historyLength: history.length,
      sourceLine: currentLineNumber.value,
    });
  }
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
  clearDisplayGates();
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
      clearDisplayGates();
    }
  },
);
watch(
  () => resolvedEffects.value.textbox.enabled,
  (enabled) => {
    if (!enabled) clearDisplayGates();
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
  if (props.inactive || !isAdvanceKey(event) || !storyAdvanceKeyContext(event)) {
    return;
  }
  if (bossCutinBlocking) {
    // A boss cut-in owns the screen until the video ends or Skip is pressed.
    // Holding Space must not skim through the lead-in or dismiss the movie.
    event.preventDefault();
    advanceHold.stop();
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
watch(() => props.inactive, (inactive) => {
  if (!inactive) return;
  // A gameplay overlay owns the stage audio while it is visible.
  if (backgroundMusic) backgroundMusic.pause();
  pendingCarriedBgm = null;
  lastAudioPlay = null;
  stopEffectAudio();
});
watch(showingHistory, (open) => {
  if (open) {
    cancelAuto();
  } else if (auto.value) {
    scheduleAuto();
  }
});
watch([
  () => settings.volume,
  () => settings.bgmVolume,
  () => settings.sfxVolume,
  () => settings.pvVolume,
  () => videoRuntime.credits?.key ?? null,
  () => oldEdSongId.value,
  () => slowShockSongStartedAt.value,
], () => {
  applyBackgroundVolume();
  const video = effectivePvVolume();
  if (oldEdSongElement && oldEdSongElement !== backgroundMusic) {
    oldEdSongElement.volume = video;
  }
  // Live slider changes must reach every active one-shot/looping SE voice,
  // including timed M4 cut-in UI/shot clips, not only BGM.
  const sfx = effectiveSfxVolume();
  playingEffects.forEach((voice, player) => {
    const audio = player;
    audio.volume = voice.videoBus ? video : sfx;
  });
  syncActiveAudioFades();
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
function updateViewport() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
  // Compact CSS must follow the logical (unrotated) viewport under Safari's
  // forced-landscape fallback, not the physical portrait media query axes.
  const logical = logicalViewportSize(viewport.value.width, viewport.value.height);
  // One long-edge normalized unit drives textbox, toolbox, timeline, G.F.
  // System and spinner scaling in both portrait and landscape phone layouts.
  const viewportScale = readerViewportScale(logical.width, logical.height);
  const root = document.documentElement;
  root.style.setProperty('--reader-viewport-scale', String(viewportScale));
  const controlScale = settings.controlSize / 100;
  const uiUnitScale = viewportScale * controlScale;
  root.style.setProperty('--reader-ui-unit-scale', String(uiUnitScale));
  // Toolbox/timeline controls keep a usable minimum on small phones while
  // scaling proportionally on desktop and high-DPI screens.
  root.style.setProperty(
    '--reader-control-scale',
    String(Math.max(0.55, viewportScale) * controlScale),
  );
  // Textbox chrome (G.F. System mark, continue ring / gamepad badge) follows
  // the viewport-normalized reference unit and the Textbox size slider.
  root.style.setProperty(
    '--reader-textbox-unit-scale',
    String(Math.max(0.55, viewportScale) * (settings.textboxSize / 100)),
  );
  root.style.removeProperty('--physical-screen-width');
  root.style.removeProperty('--physical-screen-height');
  root.dataset.logicalCompact = String(isCompactViewport(logical.width, logical.height));
  root.dataset.timelineCompact = String(
    timelineUsesCompactLayout(logical.width, logical.height),
  );
}
watch(() => [settings.controlSize, settings.textboxSize], updateViewport);

/** Logical (unrotated) viewport; reactive to resize, orientation and lock. */
// Toggling settings.landscapeLock calls updateViewport(), which replaces the
// viewport ref even when the raw window dimensions did not change.
const logicalViewport = computed(
  () => logicalViewportSize(viewport.value.width, viewport.value.height),
);
const timelineEntries = computed(() => props.timeline ?? []);
const timelineIndex = computed(() => timelineCurrentIndex(timelineEntries.value, storyKey.value));
const timelineNodeWidth = computed(() => {
  const { width, height } = logicalViewport.value;
  return timelineNodeWidthForViewport(width, timelineUsesCompactLayout(width, height));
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

function defaultTextHeight() {
  const { width, height } = logicalViewport.value;
  // Native header math driven by the single 1920x1080 reference unit;
  // textHeight() applies the Textbox size multiplier uniformly.
  const unit = UI_REFERENCE_VMIN * readerViewportScale(width, height);
  return READER_DEFAULT_TEXT_VMIN * unit;
}

const textHeight = computed(() => {
  if (showingHistory.value) {
    return 'calc(var(--viewport-height, 100vh) - 6em - 24px)';
  }
  const { width, height } = logicalViewport.value;
  const scale = readerViewportScale(width, height);
  // Stored explicit sizes are in 1920x1080 reference pixels, so a manual
  // desktop drag stays proportional when the viewport changes or rotates.
  const boxScale = settings.textboxSize / 100;
  const baseHeight = settings.textHeight ?? (defaultTextHeight() / scale);
  return `${baseHeight * scale * boxScale}px`;
});
const typographyRevision = computed(() => (
  `${settings.textSize}:${settings.textboxSize}:${settings.lineSpacing}:${settings.readingFont}`
));

function updateTextHeight(height: number) {
  const { width, height: viewportHeight } = logicalViewport.value;
  const scale = readerViewportScale(width, viewportHeight);
  const boxScale = settings.textboxSize / 100;
  // Let the dragged textbox grow nearly to the full viewport height, leaving
  // only its bottom inset and a small top gap instead of an arbitrary 85% stop.
  const unit = UI_REFERENCE_VMIN * scale * boxScale;
  const bottomInset = 2.6 * unit;
  const max = Math.max((viewportHeight - bottomInset - 8) / (scale * boxScale), 120);
  settings.textHeight = Math.round(
    Math.min(Math.max(height / (scale * boxScale), 24), max),
  );
}

function resetTextHeight() {
  settings.textHeight = null;
}

function updateTextWidth(width: number) {
  const { width: viewportWidth, height: viewportHeight } = logicalViewport.value;
  const scale = readerViewportScale(viewportWidth, viewportHeight);
  const boxScale = settings.textboxSize / 100;
  // Keep the stored reference width within the visible viewport margins.
  const max = Math.max(180, (viewportWidth - 16) / (scale * boxScale));
  settings.textWidth = Math.max(
    180,
    Math.min(max, Math.round(width / (scale * boxScale))),
  );
}

function resetTextWidth() {
  settings.textWidth = null;
}

const landscape = computed({
  get: () => settings.landscapeLock,
  set: (value: boolean) => { settings.landscapeLock = value; },
});

// Landscape lock is a phone/iOS control. Do not infer a phone from touch
// hardware alone (desktop Firefox on touchscreen laptops exposes it too).
const landscapeControl = computed(() => {
  const { width, height } = logicalViewport.value;
  return usesLandscapeLockControl(width, height);
});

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
  // Base chamfer baked at 1.5x and scaled by the same control unit.
  const chamfer = parseFloat(
    getComputedStyle(element).getPropertyValue('--timeline-chamfer'),
  ) || 10.5;
  const controlScale = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--reader-control-scale'),
  ) || 1;
  if (width <= 0 || height <= 0) {
    return;
  }
  const chamferPx = chamfer * controlScale;
  timelineBoxWidth.value = width;
  timelineBoxHeight.value = height;
  const inset = 0.5;
  const d = `M ${inset} ${inset} H ${(width - chamferPx + inset).toFixed(2)} `
    + `L ${(width - inset).toFixed(2)} ${(chamferPx - inset).toFixed(2)} `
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
let timelinePointerDrag: {
  id: number; startY: number; startScroll: number; captured: boolean;
} | null = null;
function onTimelinePointerDown(event: PointerEvent) {
  if (event.pointerType !== 'mouse'
    || !document.documentElement.classList.contains('force-landscape')) {
    return;
  }
  const track = event.currentTarget as HTMLElement;
  timelinePointerDrag = {
    id: event.pointerId,
    startY: event.clientY,
    startScroll: track.scrollLeft,
    captured: false,
  };
}
function onTimelinePointerMove(event: PointerEvent) {
  const drag = timelinePointerDrag;
  if (!drag || drag.id !== event.pointerId) {
    return;
  }
  const dy = event.clientY - drag.startY;
  const track = event.currentTarget as HTMLElement;
  if (!drag.captured && Math.abs(dy) > 4) {
    // Capture only once this is a drag, so taps on timeline nodes still work.
    track.setPointerCapture(event.pointerId);
    drag.captured = true;
  }
  if (!drag.captured) {
    return;
  }
  event.preventDefault();
  // Logical +x follows physical +y; direct manipulation moves content with
  // the finger, so dragging down decreases scrollLeft.
  track.scrollLeft = drag.startScroll - dy;
}
function onTimelinePointerEnd(event: PointerEvent) {
  if (timelinePointerDrag?.id !== event.pointerId) {
    return;
  }
  const track = event.currentTarget as HTMLElement;
  if (timelinePointerDrag.captured && track.hasPointerCapture(event.pointerId)) {
    track.releasePointerCapture(event.pointerId);
  }
  timelinePointerDrag = null;
}

function onTimelineOutsidePointer(event: PointerEvent) {
  const target = event.target as Element | null;
  if (!target?.closest('.timeline-widget')) {
    timelineOpen.value = false;
  }
}
watch(timelineOpen, (open) => {
  if (open) {
    document.addEventListener('pointerdown', onTimelineOutsidePointer, true);
  } else {
    document.removeEventListener('pointerdown', onTimelineOutsidePointer, true);
  }
});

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

let landscapeToggleInFlight = false;

/** Prefer real fullscreen/orientation lock; add CSS-rotated fallback only if it fails. */
async function applyLandscapeLock(locked: boolean) {
  const html = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => void;
  };
  if (!locked) {
    html.classList.remove('force-landscape');
    try {
      (window.screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore: nothing was locked.
    }
    updateViewport();
    return;
  }
  // iOS Safari exposes neither element fullscreen nor Screen Orientation lock:
  // install the rotated fallback immediately instead of awaiting a rejection.
  if (isIosDevice()) {
    html.classList.add('force-landscape');
    updateViewport();
    return;
  }
  try {
    if (!document.fullscreenElement && html.requestFullscreen) {
      await html.requestFullscreen({ navigationUI: 'hide' });
    } else if (!document.fullscreenElement) {
      html.webkitRequestFullscreen?.();
    }
    const orientation = window.screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (!orientation?.lock) {
      throw new Error('Screen Orientation lock unavailable');
    }
    await orientation.lock('landscape');
    // Native lock succeeded, so the CSS 90deg rotation must stay off.
    html.classList.remove('force-landscape');
  } catch {
    // Fullscreen/orientation lock rejected or unavailable: the CSS rotation
    // fallback in StoryScene handles these browsers.
    html.classList.add('force-landscape');
  }
  updateViewport();
}

async function toggleLandscape() {
  const next = !landscape.value;
  landscapeToggleInFlight = true;
  try {
    landscape.value = next;
    await applyLandscapeLock(next);
  } finally {
    landscapeToggleInFlight = false;
  }
}

watch(() => settings.landscapeLock, (locked) => {
  if (landscapeToggleInFlight) return;
  applyLandscapeLock(locked).catch(() => undefined);
}, { immediate: true, flush: 'sync' });

/** True while a Naive drawer/modal or the full-text search dialog is open. */
function hasBlockingReaderOverlay(): boolean {
  return Array.from(document.querySelectorAll<HTMLElement>(
    '.n-modal-container, .n-drawer-container, .story-search-overlay',
  )).some((overlay) => {
    const overlayStyle = window.getComputedStyle(overlay);
    if (overlayStyle.display === 'none' || overlayStyle.visibility === 'hidden') return false;
    const rect = overlay.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const inner = overlay.querySelector<HTMLElement>('.n-modal, .n-drawer, .story-search-dialog');
    if (!inner) return false;
    const innerStyle = window.getComputedStyle(inner);
    if (innerStyle.display === 'none' || innerStyle.visibility === 'hidden') return false;
    if (/-leave-(active|to)\b/.test(inner.className)) return false;
    return true;
  });
}

function handleReaderShortcutKeyDown(event: KeyboardEvent) {
  if (props.inactive || event.defaultPrevented) {
    return;
  }
  if (event.key === 'Escape') {
    if (hasBlockingReaderOverlay()) {
      return;
    }
    const videoSkip = document.querySelector<HTMLButtonElement>(
      '.timeline-widget button.video-skip',
    );
    if (videoSkip && !videoSkip.disabled) {
      videoSkip.click();
      event.preventDefault();
      return;
    }
    if (showingHistory.value) {
      showHistory();
      event.preventDefault();
      return;
    }
    if (timelineOpen.value) {
      timelineOpen.value = false;
      event.preventDefault();
      return;
    }
    if (ended.value && !endPanelDismissed.value) {
      endPanelDismissed.value = true;
      event.preventDefault();
    }
    return;
  }
  if (settings.disableKeyboardBinds) {
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) {
    return;
  }
  if (!storyAdvanceKeyContext(event)) {
    return;
  }
  const action = readerKeyboardAction(event.key);
  if (!action || hasBlockingReaderOverlay()) {
    return;
  }
  if (showingHistory.value) {
    if (action === 'log') {
      showHistory();
      event.preventDefault();
    }
    return;
  }
  if (showResumePrompt.value || nativeInputBox.value || nativeShootPanel.value
    || bossCutinBlocking || activeVideo.value || activeEndingMarker.value
    || activeSlowShock.value || activeNativeOldEd.value
    || videoRuntime.active !== null || videoRuntime.credits !== null
    || videoRuntime.waiting) {
    return;
  }
  if (action === 'hide') {
    hideText.value = !hideText.value;
    event.preventDefault();
    return;
  }
  if (hideText.value || (ended.value && !endPanelDismissed.value)) {
    return;
  }
  if (action === 'choice') {
    const entry = options.value[Number(event.key) - 1];
    if (entry) {
      chooseDisplayedOption(entry.key);
      event.preventDefault();
    }
    return;
  }
  if (action === 'auto') {
    if (!(ended.value && !auto.value)) {
      auto.value = !auto.value;
      event.preventDefault();
    }
    return;
  }
  if (action === 'log') {
    showHistory();
    event.preventDefault();
    return;
  }
  if (action === 'timeline') {
    if (timelineEntries.value.length > 1) {
      timelineOpen.value = !timelineOpen.value;
      event.preventDefault();
    }
    return;
  }
  if (action === 'menu') {
    if (props.menuButton) {
      emit('menu');
      event.preventDefault();
    }
    return;
  }
  if (action === 'stages') {
    if (props.navigationEnabled && props.canOpenMap) {
      openTimelineStages();
      event.preventDefault();
    }
    return;
  }
  if (action === 'display') {
    event.preventDefault();
    if (landscapeControl.value) {
      toggleLandscape();
    } else {
      toggleFullscreen();
    }
  }
}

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
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  pauseAudioForFocusLoss();
}

const focusAudioPause = new FocusAudioPause(() => settings.pauseAudioOnBlur);
/** All reader-owned audio, including detached `new Audio()` / preload elements. */
function activeReaderMedia(): HTMLAudioElement[] {
  const found = new Set<HTMLAudioElement>();
  if (backgroundMusic) found.add(backgroundMusic);
  if (oldEdSongElement) found.add(oldEdSongElement);
  if (pendingCarriedBgm) found.add(pendingCarriedBgm.element);
  playingEffects.forEach((_, player) => found.add(player));
  activeAudioFades.forEach((fade) => found.add(fade.audio));
  if (typeof document !== 'undefined') {
    document.querySelectorAll<HTMLAudioElement>('audio')
      .forEach((element) => found.add(element));
  }
  return Array.from(found);
}
function pauseAudioForFocusLoss() {
  if (isCreditsMusicPlaying.value) {
    // Let credits/credits2 music keep playing when the window loses focus,
    // including when the ending song started during the preceding scene.
    return;
  }
  focusAudioPause.pause(activeReaderMedia());
}
function resumeAudioAfterFocus(force = false) {
  focusAudioPause.resume(force);
}
watch(() => settings.pauseAudioOnBlur, (enabled) => {
  if (!enabled) {
    resumeAudioAfterFocus(true);
  } else if (document.visibilityState === 'hidden' || !document.hasFocus()) {
    pauseAudioForFocusLoss();
  }
});
function handleWindowBlur() {
  releaseAdvanceHold();
  pauseAudioForFocusLoss();
}
function handleWindowFocus() {
  resumeAudioAfterFocus();
}
function handlePageShow() {
  // Mobile browsers can return from a backgrounded page via pageshow
  // (bfcache) without dispatching window focus.
  if (document.visibilityState !== 'hidden' && document.hasFocus()) {
    resumeAudioAfterFocus();
  }
}
function handleVisibilityChange() {
  if (document.hidden || document.visibilityState === 'hidden') {
    releaseAdvanceHold();
    flushOnExit();
    pauseAudioForFocusLoss();
  } else if (document.hasFocus()) {
    // A visible tab can still be unfocused (another window on top); stay
    // paused until window focus actually returns.
    resumeAudioAfterFocus();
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
  updateViewport();
  window.addEventListener('resize', updateViewport);
  window.addEventListener('orientationchange', updateViewport);
  window.visualViewport?.addEventListener('resize', updateViewport);
  window.screen?.orientation?.addEventListener?.('change', updateViewport);
  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('focus', handleWindowFocus);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  document.addEventListener('webkitvisibilitychange', handleVisibilityChange);
  window.addEventListener('freeze', handlePageHide);
  document.addEventListener('fullscreenchange', refreshFullscreen);
  document.addEventListener('webkitfullscreenchange', refreshFullscreen);
  document.addEventListener('keydown', handleAdvanceKeyDown);
  document.addEventListener('keyup', handleAdvanceKeyUp);
  document.addEventListener('keydown', handleReaderShortcutKeyDown);
  document.addEventListener(ADVANCE_HOLD_START_EVENT, handleGamepadAdvanceHoldStart);
  document.addEventListener(ADVANCE_HOLD_END_EVENT, handleGamepadAdvanceHoldEnd);
});

onUnmounted(() => {
  disposed = true;
  releaseAdvanceHold();
  clearPortraitDelayTimers();
  clearNodeTransitionTimer();
  document.removeEventListener('pointerdown', onTimelineOutsidePointer, true);
  timelineOutlineObserver?.disconnect();
  timelineOutlineObserver = undefined;
  auto.value = false;
  cancelAuto();
  cancelBackgroundSlowIn();
  resetBackgroundMove();
  resetCgEffects();
  flushOnExit();
  window.removeEventListener('resize', updateViewport);
  window.removeEventListener('orientationchange', updateViewport);
  window.visualViewport?.removeEventListener('resize', updateViewport);
  window.screen?.orientation?.removeEventListener?.('change', updateViewport);
  window.removeEventListener('pagehide', handlePageHide);
  window.removeEventListener('pageshow', handlePageShow);
  window.removeEventListener('blur', handleWindowBlur);
  window.removeEventListener('focus', handleWindowFocus);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  document.removeEventListener('webkitvisibilitychange', handleVisibilityChange);
  window.removeEventListener('freeze', handlePageHide);
  document.removeEventListener('fullscreenchange', refreshFullscreen);
  document.removeEventListener('webkitfullscreenchange', refreshFullscreen);
  document.removeEventListener('keydown', handleAdvanceKeyDown);
  document.removeEventListener('keyup', handleAdvanceKeyUp);
  document.removeEventListener('keydown', handleReaderShortcutKeyDown);
  document.removeEventListener(ADVANCE_HOLD_START_EVENT, handleGamepadAdvanceHoldStart);
  document.removeEventListener(ADVANCE_HOLD_END_EVENT, handleGamepadAdvanceHoldEnd);
  stopAllAudio();
  clearAudioFades();
  videoRuntime.finish();
  story.dispose();
  delete document.documentElement.dataset.logicalCompact;
  delete document.documentElement.dataset.timelineCompact;
});
</script>

<template>
  <story-scene
    :class="{ 'shoot-panel-active': !!nativeShootPanel || shootPanelExiting,
      'transition-content-pending': fxDisplayGateActive || pendingStageCommit,
      'mask-cover-behind-content': maskCoverBehindContent }"
    ref="scene"
    :story-key="loadedStoryKey"
    :language="storyLanguage"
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
    :speaker-sprite="speakerSprite"
    :sprites="presentedSprites"
    :held-portraits="heldPortraitKeys"
    :remote="presentedRemote"
    :framed-keys="presentedFramedPortraitKeys"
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
    @jump-history="debugJumpToHistoryLine"
    @choose="(v) => chooseDisplayedOption(v)"
    @unhide="hideText = false"
    @animation-finished="scheduleAuto"
    :loading="loading || preloading"
    :history="showingHistory"
    :hide-text="hideText"
    :hide-dialogue="hideDialogueBox"
    :narrator-mode="narratorMode"
    :debug="debug"
    resizable
    :text-height="textHeight"
    :text-width="settings.textWidth"
    @update:text-height="updateTextHeight"
    @reset:text-height="resetTextHeight"
    @update:text-width="updateTextWidth"
    @reset:text-width="resetTextWidth"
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
        <path d="M0 0L17 12L0 24Z" fill="currentColor" />
      </svg><span>Auto</span>
      <i v-if="settings.enableGamepad && gamepadStatus.connected"
        class="gamepad-attached-prompt gamepad-attached-prompt--auto" aria-hidden="true">
        <kbd class="gamepad-key gamepad-key--y">Y</kbd>
      </i>
    </button>
    <button @click="hideText = !hideText" :class="{ toggled: hideText }">
      <svg class="native-hide-icon" xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 26 19" aria-hidden="true">
        <path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"
          d="M2 12a11.56 11.56 0 0 1 22 0" />
        <circle cx="13" cy="11" r="3.75" fill="currentColor" />
      </svg>
      <span>{{ hideText ? 'Show' : 'Hide' }}</span>
      <i v-if="settings.enableGamepad && gamepadStatus.connected"
        class="gamepad-attached-prompt gamepad-attached-prompt--hide" aria-hidden="true">
        <kbd class="gamepad-key gamepad-key--b">B</kbd>
      </i>
    </button>
    <button v-if="landscapeControl" @click="toggleLandscape" :class="{ toggled: landscape }">
      <screen-lock-landscape-filled class="native-land-icon" />
      <span>Land</span>
    </button>
    <button v-if="!landscapeControl" @click="toggleFullscreen" :class="{ toggled: isFullscreen }">
      <svg class="native-full-icon" xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 18 18" aria-hidden="true">
        <path fill="none" stroke="currentColor" stroke-width="2"
          d="M1 6V1h5M12 1h5v5M17 12v5h-5M6 17H1v-5" />
      </svg><span>{{ isFullscreen ? 'Exit' : 'Full' }}</span>
    </button>
    <template #ambientFx="{
      backgroundUrl: ambientBackgroundUrl,
      backgroundStyle: ambientBackgroundStyle,
    }">
      <common-effects-layer :codes="proceduralFxCodes" :reduce-motion="settings.reduceMotion"
        :ambient-effects="resolvedEffects['ambient-particles'].enabled"
        :background-url="ambientBackgroundUrl"
        :background-style="ambientBackgroundStyle" />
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
      <div v-if="debug" class="reader-debug-bar"
        @click.stop @mousedown.stop>
        <span class="reader-debug-line">Line {{ currentLineNumber ?? '?' }}</span>
        <button type="button" @click="debugGoBack">Back 1 line</button>
        <button type="button" :disabled="!canDebugPreviousPart"
          @click="emit('debug-previous-part')">Previous .txt</button>
        <button type="button"
          title="Skip to the line before the next transition or background change"
          @click="debugSkipToNextChange">Skip to before next change</button>
        <span v-if="debugMessage" class="reader-debug-message">{{ debugMessage }}</span>
      </div>
      <NativeShootPanel v-if="nativeShootPanel" :cue="nativeShootPanel"
        :reduce-motion="settings.reduceMotion"
        :enable-gamepad="settings.enableGamepad"
        @solved="solveNativeShootPanel" />
      <NativeInputBox v-if="nativeInputBox" :cue="nativeInputBox"
        :reduce-motion="settings.reduceMotion"
        @solved="solveNativeInputBox"
        @se="playInputBoxSound" />
      <global-visual-effect-overlay :command="visualFxCommand" :reset-key="visualFxReset"
        ref="visualFxOverlay"
        :effect-controls="resolvedEffects"
        :reduce-motion="settings.reduceMotion"
        :ambient-effects="resolvedEffects['ambient-particles'].enabled"
        @background-swap="onFlashBackgroundSwap"
        @portrait-swap="onFlashPortraitSwap" />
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
      <div class="boss-cutin-curtain" :class="{ white: cutinCurtainWhite }"
        :style="{ opacity: cutinCurtainOpacity }" aria-hidden="true"></div>
      <story-video-layer :runtime="videoRuntime" :background-url="background"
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
        :class="{ 'timeline-widget--shoot-panel': !!nativeShootPanel }"
        :style="{ '--timeline-node-width': `${timelineNodeWidth}px` }">
        <button ref="timelineToggleEl" class="timeline-toggle"
          :class="{ open: timelineOpen }"
          :aria-label="timelineAriaLabel"
          :aria-expanded="timelineOpen"
          @click="timelineOpen = !timelineOpen">
            <span class="timeline-toggle-backdrop" aria-hidden="true"></span>
    <svg class="timeline-frame" aria-hidden="true" :viewBox="timelineViewBox"
      preserveAspectRatio="none">
            <defs>
              <filter id="timeline-frame-shadow" x="-50%" y="-50%" width="200%" height="200%"
                color-interpolation-filters="sRGB">
                <feGaussianBlur in="SourceAlpha" stdDeviation="4.5" result="blurOuter" />
                <feFlood flood-color="#000" flood-opacity="0.55" result="colorOuter" />
                <feComposite in="colorOuter" in2="blurOuter" operator="in" result="shadowOuter" />
                <feGaussianBlur in="SourceAlpha" stdDeviation="2.25" result="blurInner" />
                <feFlood flood-color="#000" flood-opacity="0.55" result="colorInner" />
                <feComposite in="colorInner" in2="blurInner" operator="in" result="shadowInner" />
                <feMerge result="shadow">
                  <feMergeNode in="shadowOuter" />
                  <feMergeNode in="shadowInner" />
                </feMerge>
                <feComposite in="shadow" in2="SourceAlpha" operator="out" />
              </filter>
            </defs>
            <path class="timeline-frame-shadow" :d="timelineOutline"
              filter="url(#timeline-frame-shadow)" />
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
          <div class="timeline-track" @wheel="scrollTimelineWheel"
        @pointerdown="onTimelinePointerDown" @pointermove="onTimelinePointerMove"
        @pointerup="onTimelinePointerEnd" @pointercancel="onTimelinePointerEnd">
            <div class="timeline-track-inner"
              :data-current-index="timelineIndex"
              :style="{
                width: `${timeline.length * timelineNodeWidth}px`,
                '--timeline-progress-width': `${timelineProgressPx}px`,
                '--timeline-progress-index': String(Math.max(0, timelineIndex)),
              }">
              <template v-for="part in timeline" :key="part.key">
                <button v-if="part.status === 'media'"
                  type="button" class="timeline-node media"
                  :class="[part.kind ?? 'external', { current: part.current }]"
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
/* Keep the timeline above the ShootPanel stage (native reader chrome). */
.timeline-widget.timeline-widget--shoot-panel {
  z-index: 8;
}
/* Hide the VN scene while the ShootPanel is active or handing back, so the
 * static portrait/background cannot flash between panel and next line. */
.story-background.shoot-panel-active .background-image,
.story-background.shoot-panel-active .sprites,
.story-background.shoot-panel-active .dialog,
.story-background.shoot-panel-active .options,
.story-background.shoot-panel-active .narrator-background-dim {
  visibility: hidden !important;
}
.timeline-panel {
  position: absolute;
  top: calc(100% + 0.4em);
  right: 0;
  width: min(640px, calc(var(--viewport-width, 100dvw) - 1.2em));
  max-width: none;
  padding: 0.65em 0.7em 0.75em;
  background: rgba(17, 17, 22, 0.62);
  border: 1px solid #fff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.55), 0 0 3px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(calc(2px + var(--backdrop-nudge, 0px))) saturate(0.88);
  -webkit-backdrop-filter: blur(calc(2px + var(--backdrop-nudge, 0px))) saturate(0.88);
  text-shadow: 0 0 2px rgba(0, 0, 0, 0.8), 0 0 4px rgba(0, 0, 0, 0.45);
}
.timeline-panel-head {
  display: flex;
  justify-content: space-between;
  gap: 1em;
  margin-bottom: 0.55em;
  color: #fff;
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
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 10px 0 4px;
  scrollbar-width: thin;
  scrollbar-color: #fdb300 transparent;
  scrollbar-gutter: stable;
  touch-action: pan-x pan-y;
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
}
.timeline-track::-webkit-scrollbar {
  display: block;
  height: 8px;
}
.timeline-track::-webkit-scrollbar-thumb {
  background: #fdb300;
}
.timeline-track::-webkit-scrollbar-track {
  background: transparent;
}
/* Under Safari's forced landscape the #app box is rotated 90deg, so logical
 * horizontal timeline scrolling follows the physical vertical touch axis. */
@media (orientation: portrait) {
  /* Rotated compositing + backdrop blur makes native scrolling sluggish on
   * Safari; drive scrollLeft directly from physical vertical pointer drags. */
  html.force-landscape .timeline-panel {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  html.force-landscape .timeline-track {
    /* WebKit applies touch-action in visual coordinates: the rotated panel
     * scrolls horizontally in logical space, i.e. along the physical vertical
     * axis. Allow both pan axes so native touch scrolling and its scrollbar
     * stay active on iOS Safari. */
    touch-action: pan-x pan-y;
    will-change: scroll-position;
  }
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
  width: calc(100% - 132px);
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
@media (max-width: 900px), (max-height: 540px) {
  html:not([data-timeline-compact="false"]) .timeline-panel {
    top: calc(100% + 6px);
    box-sizing: border-box;
    width: min(360px, calc(var(--viewport-width, 100dvw) - 16px));
    max-width: calc(var(--viewport-width, 100dvw) - 16px);
    padding: 6px 8px 8px;
    box-shadow: 0 5px 14px #000b;
  }
  html:not([data-timeline-compact="false"]) .timeline-panel-head {
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    font-size: 10px;
    letter-spacing: 0.1em;
  }
  html:not([data-timeline-compact="false"]) .timeline-stages {
    display: inline-flex;
    align-items: center;
    min-height: 24px;
    padding: 2px 7px;
    font-size: 10px;
    line-height: 1.2;
  }
  html:not([data-timeline-compact="false"]) .timeline-track {
    padding: 5px 0 2px;
    scrollbar-width: thin;
  }
  html:not([data-timeline-compact="false"]) .timeline-track-inner::before,
  html:not([data-timeline-compact="false"]) .timeline-track-inner::after {
    left: calc(var(--timeline-node-width, 92px) / 2);
    top: calc(4px + var(--timeline-node-pad-top, 0px));
    height: 2px;
  }
  html:not([data-timeline-compact="false"]) .timeline-track-inner::before {
    width: calc(100% - var(--timeline-node-width, 92px));
  }
  html:not([data-timeline-compact="false"]) .timeline-track-inner::after {
    max-width: calc(100% - var(--timeline-node-width, 92px));
  }
  html:not([data-timeline-compact="false"]) .timeline-node {
    flex: 0 0 var(--timeline-node-width, 92px);
    gap: 3px;
    min-height: 0;
    padding: 0 2px;
    font-size: 10.5px;
    line-height: 1.25;
  }
  html:not([data-timeline-compact="false"]) .timeline-node-dot {
    width: 10px;
    height: 10px;
    border-width: 1.5px;
  }
  html:not([data-timeline-compact="false"]) .timeline-node.current .timeline-node-dot {
    box-shadow: 0 0 0 2.5px #fdb30033;
    transform: scale(1.2);
  }
  html:not([data-timeline-compact="false"]) .timeline-node-label {
    -webkit-line-clamp: 2;
    font-weight: 600;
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
  font-size: clamp(13px, calc(var(--viewport-width, 100vw) * 0.018), 20px);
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
.boss-cutin-curtain {
  position: absolute;
  inset: 0;
  z-index: 19;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 600ms ease;
}
.boss-cutin-curtain.white {
  background: #fff;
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

/* Hidden debug bar: only rendered when the URL carries the debug flag. */
.reader-debug-bar {
  position: fixed;
  top: calc(10px + env(safe-area-inset-top, 0px));
  left: 50%;
  z-index: 40;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  max-width: calc(100vw - 24px);
  padding: 6px 9px;
  border: 1px solid #fdb300;
  background: rgba(13, 15, 18, 0.92);
  color: #f2f4f3;
  font-family: monospace;
  font-size: 12px;
  line-height: 1.2;
  transform: translateX(-50%);
}
.reader-debug-bar button {
  padding: 3px 8px;
  border: 1px solid #f0b53b;
  background: #33270c;
  color: #fdb300;
  font: inherit;
  cursor: pointer;
}
.reader-debug-bar button:hover:not(:disabled) {
  background: #42320f;
}
.reader-debug-bar button:disabled {
  opacity: 0.45;
  cursor: default;
}
.reader-debug-line {
  color: #fdb300;
  font-variant-numeric: tabular-nums;
}
.reader-debug-message {
  color: #cbcecc;
}
</style>
