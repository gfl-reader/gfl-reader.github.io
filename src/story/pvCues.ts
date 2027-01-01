/**
 * Native AVG story-video cues recovered from the installed game.
 *
 * AVG scripts never contain a literal PV tag for the common_effect movies. A raw line carries
 * `<common_effect>%%code=NAME%%...</common_effect>`; the native
 * `avgpicprefabseffects.ab` bundle maps `NAME` to a prefab whose
 * `LuaUIElement.luaPath` is `Scripts/AVGVideoPlayer` or
 * `Scripts/AVGVideoPlayer80`. That Lua callback reads the prefab's first
 * child name as the movie code and calls `CommonVideoPlayer.GetFilePathVideo`
 * followed by `PlayVideo(..., hideUI=true, closeAudio=false, allowSkip=false)`.
 *
 * `line` uses the same 1-based compiled file-line convention as
 * `spark-cues.json` / `eye-open-cues.json`: it is the first compiled chunk
 * emitted for the raw line that carries the video tag. `rawLine` is the
 * 1-based line in the original AVG text; `textLine` is the compiled dialogue
 * chunk when the raw line also emits background/audio chunks.
 *
 * A second native in-chapter video path is the raw AVG
 * `<名单2>NAME</名单2>` opcode (AVGEffectType 46 `Credits2`, handled by
 * `AVGNewCreditsController` with a `PlayableDirector`/`endTime`). Its string
 * argument names the ending/credits movie directly. The seven names that have
 * an exact-name installed `StreamingAssets/Res/Pc/<NAME>.usm.bytes` are mapped
 * like blocking narrative inserts (`kind: "cutscene"`, `wait: true`, no
 * `endBackgroundId`), with `opcode: "Credits2"` on the definition. Three older
 * `*_Credit` names are NOT movies: the installed resource_avglanguage.ab holds
 * Unity UI PlayableDirector/Timeline prefabs for them, recreated deterministically
 * by `nativeOldEd.ts` (`runtime: "native-old-ed"`). Zero Charge remains in
 * `unresolvedCredits2` and is never injected; the interpreter-documented
 * `-99-1-1.txt` development test file is recorded in `excludedTestCredits2`.
 */
import PV_CUE_DATA from '../data/pv-cues.json';
import { normalizeStoryKeyWithExtension as normalizeStoryKey } from './storyKeys';

export { normalizeStoryKey };

/**
 * Narrative full-screen inserts (including `<名单2>` ending films), ink scene
 * transitions, and TV-static overlays.
 */
export type StoryVideoKind = 'cutscene' | 'transition' | 'overlay';
export type InstalledAvgVideoKind = StoryVideoKind | 'test';

export interface EmbeddedMovieAudio {
  codec: string;
  sampleRate: number;
  channels: number;
  durationSeconds: number;
}

export interface StoryVideoDefinition {
  /**
   * Root GameObject name in the installed AVG effects prefab bundle, or null
   * for Credits2 movies.
   */
  prefab: string | null;
  /** Native AVG effect opcode that starts this movie; only recorded for Credits2 entries. */
  opcode?: 'Credits2';
  /** `transform.GetChild(0).name`, used as the movie lookup key. */
  videoCode: string;
  kind: InstalledAvgVideoKind;
  /** File under the game's `StreamingAssets/Res/Pc` directory. */
  file: string;
  relativePath: string;
  bytes: number;
  container: 'CRI USM (CRID)';
  videoCodec: string;
  width: number;
  height: number;
  displayAspectRatio: string;
  frameRate: string;
  frames: number;
  /** Video track duration = frames / fps. All installed AVG movies are 24 fps. */
  durationSeconds: number;
  /** Audio muxed into the USM stream (the ink clips only). */
  embeddedAudio: EmbeddedMovieAudio | null;
  /** Separate AVG AudioTrigger `code` serialized on the prefab, or null. */
  prefabAudioTrigger: string | null;
  /** Lua hotfix attached to the prefab root, or null for Credits2 movies. */
  playerLua: string | null;
  /** Numeric prefab child 1; the Lua callback restores this background id on end. */
  endBackgroundId: number | null;
  /** Present for the three older Credits2 prefabs that are native UI timelines, not movies. */
  runtime?: 'native-old-ed';
  endingId?: '2021summer' | '2022winter' | '2022summer';
  /** Installed prefab/Timeline timing, clocks and extraction provenance. */
  nativeTimeline?: Record<string, unknown>;
  /**
   * Gameplay-stage trigger recovered from `battle_action_config` (not an AVG
   * script tag). `M4OGAScutin` is played by battle action 9999 for the
   * All-Devouring Sea of Flowers combat stages right after that story node.
   */
  stageTrigger?: Record<string, unknown>;
}

export interface StoryVideoCue {
  /** 1-based line in the mirrored public/stories script (first compiled chunk). */
  line: number;
  /** 1-based line in the raw US AVG script carrying `<common_effect>`. */
  rawLine: number;
  /** 1-based compiled dialogue chunk, or null when it could not be isolated. */
  textLine: number | null;
  /** `<common_effect>` code, equal to the installed prefab root name. */
  code: string;
  /** Child-0 movie code; file on disk is `${video}.usm.bytes`. */
  video: string;
  kind: StoryVideoKind;
  /** Raw payload contains `wait=1`; the AVG controller waits for the effect to end. */
  wait: boolean;
  /** Native older Credits2 UI/Timeline presentation (not a movie). */
  runtime?: 'native-old-ed';
  /** Movie plays on the gameplay stage after this story node ends, not on a line. */
  afterStory?: boolean;
  /** Native config row that triggers this stage-only movie. */
  source?: string;
  endBackgroundId: number | null;
}

export interface StoryVideoCueData {
  schemaVersion: number;
  source: string;
  counts: {
    totalCues: number;
    stories: number;
    distinctVideosUsed: number;
    cutsceneCues: number;
    cutsceneStories: number;
    transitionCues: number;
    overlayCues: number;
    installedAvgVideoPrefabs: number;
    credits2Cues: number;
    credits2Stories: number;
    credits2Videos: number;
    unresolvedCredits2Cues: number;
    excludedTestCredits2Cues: number;
  };
  videos: Record<string, StoryVideoDefinition>;
  stories: Record<string, StoryVideoCue[]>;
  /** Raw Credits2 cues whose exact-name USM is absent from the installed EN client. */
  unresolvedCredits2: UnresolvedCredits2Cue[];
  /** Interpreter-documented unused development Credits2 file, excluded from runtime. */
  excludedTestCredits2: UnresolvedCredits2Cue[];
}

export interface UnresolvedCredits2Cue {
  story: string;
  /** First compiled chunk line in public/stories (same convention as StoryVideoCue.line). */
  line: number;
  rawLine: number;
  textLine: number;
  /** Raw `<名单2>` argument: the native credits/ending asset name. */
  video: string;
  reason: string;
}

export interface StageCutinSoundEvent {
  atMs: number;
  kind: string;
  asset: string;
}

export interface StageCutinSoundCue {
  cueName: string;
  sequenceIndex: number;
  trackIndex: number;
  events: readonly StageCutinSoundEvent[];
}

export const STORY_VIDEO_CUE_DATA = PV_CUE_DATA as unknown as StoryVideoCueData;
export const STORY_VIDEO_CUES_BY_STORY = STORY_VIDEO_CUE_DATA.stories;
export const STORY_VIDEO_DEFINITIONS = STORY_VIDEO_CUE_DATA.videos;

/** Timed SFX cue data recovered for stage-only battle cut-in videos. */
export function getStageCutinSoundEvents(videoCode: string): readonly StageCutinSoundEvent[] {
  const stageTrigger = STORY_VIDEO_DEFINITIONS[videoCode]?.stageTrigger as {
    cutinSoundCue?: StageCutinSoundCue;
  } | undefined;
  return stageTrigger?.cutinSoundCue?.events ?? [];
}

/** Match the key normalization used by `injectCgEffectTags`. */

/** Every AVG video cue for a story: cutscenes, ink transitions, and noise overlays. */
export function getStoryVideoCues(storyKey: string): readonly StoryVideoCue[] {
  return STORY_VIDEO_CUES_BY_STORY[normalizeStoryKey(storyKey)] ?? [];
}

export function isStoryPvCue(cue: StoryVideoCue): boolean {
  return cue.kind === 'cutscene';
}

/**
 * Only `cutscene` cues: the animated narrative inserts (`AllSeeingEye01-04`,
 * `DoomsdayClock01-07`). These have no dialogue text of their own (mostly empty
 * or `...` lines), external bell/eye AudioTrigger SFX, and are the closest
 * native equivalent of a mid-chapter PV. Ink transitions and the TV-static
 * NoiseVideo overlay are intentionally excluded.
 */
export function getStoryPvCues(storyKey: string): readonly StoryVideoCue[] {
  return getStoryVideoCues(storyKey).filter(isStoryPvCue);
}

/** Find the installed movie definition for a native `videoCode`. */
export function findStoryVideoDefinition(videoCode: string): StoryVideoDefinition | undefined {
  return Object.values(STORY_VIDEO_DEFINITIONS)
    .find((definition) => definition.videoCode === videoCode);
}

/**
 * Ending films that are hosted on YouTube in the reader and deliberately have
 * no `/pv/<video>.mp4` mirror (see pv-runtime.test.ts).
 */
const HOSTED_EVENT_FILMS: ReadonlySet<string> = new Set([
  '202412Activity_ED',
  '202509Activity_ED1',
]);

/**
 * Whether a story video directive corresponds to a locally mirrored
 * `/pv/<video>.mp4`. Test prefabs, native-old-ed timelines and hosted event
 * EDs resolve to other presentations and must not be requested as movies.
 */
export function isLocalStoryVideo(videoCode: string): boolean {
  const definition = findStoryVideoDefinition(videoCode);
  if (!definition || definition.kind === 'test') {
    return false;
  }
  if (definition.runtime === 'native-old-ed' || HOSTED_EVENT_FILMS.has(videoCode)) {
    return false;
  }
  return true;
}

/**
 * Native AVG background ids restored by `AVGVideoPlayer`/`AVGVideoPlayer80`
 * after `OnVideoPlayEnd` (`backgroundController.ChangeBackgroundImage(...,
 * endBG)`). The interpreter's installed background table (`bg`) names id 9
 * "black" and id 183 "fullwhite"; those are the only endBackgroundIds carried
 * by cues actually referenced by raw scripts. Id 61 exists only on the unused
 * `AVGVideo_Test01` prefab and is intentionally not resolved.
 */
export const NATIVE_VIDEO_END_BACKGROUND_PATHS: Readonly<Record<number, string>> = Object.freeze({
  9: '/images/background/black.png',
  183: '/images/background/fullwhite.png',
});

/** Resolve a native `endBackgroundId` to the reader's background path, or null. */
export function storyVideoEndBackgroundPath(
  endBackgroundId: number | null | undefined,
): string | null {
  if (endBackgroundId === null || endBackgroundId === undefined) {
    return null;
  }
  return NATIVE_VIDEO_END_BACKGROUND_PATHS[endBackgroundId] ?? null;
}

/**
 * Background path a native movie restores when it closes (skip/ended/error/
 * dismiss), or null when the movie has no native `endBG` (AllSeeingEye,
 * `<名单2>` ending films, unknown videos, unused test prefab).
 */
export function storyVideoEndBackground(video: string | null | undefined): string | null {
  if (!video) {
    return null;
  }
  return storyVideoEndBackgroundPath(findStoryVideoDefinition(video)?.endBackgroundId);
}
