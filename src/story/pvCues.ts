/**
 * Native AVG story-video cues recovered from the installed game.
 *
 * AVG scripts never contain a literal PV tag. A raw line carries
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
 */
import PV_CUE_DATA from '../data/pv-cues.json';

/** Narrative full-screen inserts, ink scene transitions, and TV-static overlays. */
export type StoryVideoKind = 'cutscene' | 'transition' | 'overlay';
export type InstalledAvgVideoKind = StoryVideoKind | 'test';

export interface EmbeddedMovieAudio {
  codec: string;
  sampleRate: number;
  channels: number;
  durationSeconds: number;
}

export interface StoryVideoDefinition {
  /** Root GameObject name in the installed AVG effects prefab bundle. */
  prefab: string;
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
  /** Lua hotfix attached to the prefab root. */
  playerLua: string;
  /** Numeric prefab child 1; the Lua callback restores this background id on end. */
  endBackgroundId: number | null;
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
  };
  videos: Record<string, StoryVideoDefinition>;
  stories: Record<string, StoryVideoCue[]>;
}

export const STORY_VIDEO_CUE_DATA = PV_CUE_DATA as unknown as StoryVideoCueData;
export const STORY_VIDEO_CUES_BY_STORY = STORY_VIDEO_CUE_DATA.stories;
export const STORY_VIDEO_DEFINITIONS = STORY_VIDEO_CUE_DATA.videos;

/** Match the key normalization used by `injectCgEffectTags`. */
export function normalizeStoryKey(storyKey: string): string {
  const key = storyKey
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^public\/stories\//, '');
  return key.endsWith('.txt') ? key : `${key}.txt`;
}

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
