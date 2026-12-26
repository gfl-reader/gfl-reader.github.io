/**
 * Native Slow Shock (EP. 14) ending presentation from the installed EN client.
 *
 * Installed resource_avglanguage.ab contains the native 2023Spring_Credit
 * prefab and 2023SpringCreditTimeline.playable. Its Vedio child is driven by
 * CommonTopStoryVideoPlayer.videoName = "2023SpringEd_2", which is the
 * standalone film already mirrored as public/pv/2023SpringEd_2.mp4. The prefab
 * layers the opening event/Sunborn/MICA/Tex_GF cards, voice cast and ED cards,
 * 25 timed bottom lyric lines, the black veil and the closing cards over it.
 *
 * The prefab texts are localized at runtime through PLTable.GetTableLang
 * (`lanid` keys). The EN values were read from the installed assettexttable.ab
 * TextAsset "credits" (credits-20230003..27 lyrics, credits-20230001 "Anna",
 * credits-20230002 composer/vocal credits, credits-10000001..4 GF/CV).
 *
 * The story starts BGM_23S_ED at compiled line 284, 38 lines before the
 * Credits2 cue at line 322. The web recreation therefore clocks the lyric
 * layer from that song-start line so the lines stay synchronised with the
 * already-playing song. The full film/card presentation starts at Credits2;
 * its opening cards cover the picture while the film pre-rolls underneath so
 * the film remains aligned to the same song clock when it is revealed.
 */
import DATA from '../data/slow-shock-credits.json';

export interface HermiteKey {
  /** Seconds from the clip/animation origin. */
  t: number;
  v: number;
  in: number;
  out: number;
}

export interface LyricLine {
  key: string;
  text: string;
  keys: HermiteKey[];
}

export const SLOW_SHOCK_CREDITS = DATA;
export const SLOW_SHOCK_SONG_PATH = '/audio/bgm/BGM_23S_ED.m4a';
export const SLOW_SHOCK_STORY_KEY = '-58-3-f20.txt';
/** Compiled line where the raw BGM_23S_ED tag starts the song. */
export const SLOW_SHOCK_SONG_LINE = 284;
/** Compiled 名单2 Credits2 cue line that opens the native credits prefab. */
export const SLOW_SHOCK_CREDITS_LINE = 322;
/** Native background film duration (6025 frames at 24 fps). */
export const SLOW_SHOCK_FILM_DURATION = 251.0833;
/** Native CommonTopStoryVideoPlayer activation within the credits timeline. */
export const SLOW_SHOCK_FILM_START = DATA.timings.videoActivate;
/** Native closing-card timeline length after the background film ends. */
export const SLOW_SHOCK_OUTRO_LENGTH = DATA.outro.endAfterFilmSeconds;
/**
 * The prefab's lyric keys begin at 0.583s, but the audible vocal enters about
 * one second later. Shift the display clock so the first line appears with the
 * singing rather than during the instrumental pickup.
 */
export const SLOW_SHOCK_LYRIC_DELAY_SECONDS = 1;
/**
 * Unity UGUI line height = (Font.m_LineSpacing / Font.m_FontSize) * fontSize
 * * Text.m_LineSpacing. Ratios come from the installed assetfonts.ab Font
 * assets: BORDA MEDIUM 19.968/16, FZYaSong-GBK 18.5625/16,
 * NotoSansHans-DemiLight 24/16 and Mohave 17.6/16.
 */
export const SLOW_SHOCK_FONT_LINE_HEIGHT_RATIO: Readonly<Record<string, number>> = {
  SSBorda: 1.248,
  SSFangzheng: 1.16015625,
  SSNotoDemi: 1.5,
  SSNotoRegular: 1.5,
  SSMohave: 1.1,
};

export function slowShockLineHeightPx(
  fontFamily: string,
  fontSize: number,
  lineSpacing: number,
): number {
  const familyKey = Object.keys(SLOW_SHOCK_FONT_LINE_HEIGHT_RATIO)
    .find((key) => fontFamily.includes(key)) ?? 'SSNotoDemi';
  return SLOW_SHOCK_FONT_LINE_HEIGHT_RATIO[familyKey]
    * fontSize * lineSpacing;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Piecewise-linear sample for the decoded Animator/TweenPlay key lists. */
export function sampleLinear(keys: ReadonlyArray<readonly [number, number]>, time: number): number {
  if (keys.length === 0) {
    return 0;
  }
  if (time <= keys[0][0]) {
    return keys[0][1];
  }
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i];
    if (time <= t1) {
      const [t0, v0] = keys[i - 1];
      if (t1 <= t0) {
        return v1;
      }
      return v0 + (v1 - v0) * ((time - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

/**
 * Cubic Hermite sample for Timeline's recorded alpha curves. Unity stores
 * per-key values with incoming/outgoing slopes; a zero-length or non-finite
 * tangent falls back to a held value.
 */
export function sampleHermite(keys: readonly HermiteKey[], time: number): number {
  if (keys.length === 0) {
    return 0;
  }
  if (time <= keys[0].t) {
    return keys[0].v;
  }
  for (let i = 1; i < keys.length; i += 1) {
    const k1 = keys[i];
    if (time <= k1.t) {
      const k0 = keys[i - 1];
      const dt = k1.t - k0.t;
      if (dt <= 0) {
        return k1.v;
      }
      const u = (time - k0.t) / dt;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      const out0 = Number.isFinite(k0.out) ? k0.out : 0;
      const in1 = Number.isFinite(k1.in) ? k1.in : 0;
      return h00 * k0.v + h10 * dt * out0 + h01 * k1.v + h11 * dt * in1;
    }
  }
  return keys[keys.length - 1].v;
}

/** Decode the TweenPlay ease enum used by the opening event-logo tweens. */
export function easeSlowShockTween(kind: number, progress: number): number {
  const t = clamp01(progress);
  if (t <= 0) {
    return 0;
  }
  if (t >= 1) {
    return 1;
  }
  switch (kind) {
    case 0:
      return t;
    case 6:
      // DOTween Ease.OutQuad (Unity TweenPlay.easeType 6).
      return 1 - (1 - t) ** 2;
    case 9:
      // DOTween Ease.OutCubic (Unity TweenPlay.easeType 9).
      return 1 - (1 - t) ** 3;
    default:
      return 1 - (1 - t) ** 2;
  }
}

/** UGUI TextAnchor enum to CSS flex/text alignment. */
export function uguiTextAlignment(alignment: number): {
  justifyContent: 'flex-start' | 'center' | 'flex-end';
  textAlign: 'left' | 'center' | 'right';
} {
  switch (alignment) {
    case 0: return { justifyContent: 'flex-start', textAlign: 'left' };
    case 1: return { justifyContent: 'flex-start', textAlign: 'center' };
    case 2: return { justifyContent: 'flex-start', textAlign: 'right' };
    case 3: return { justifyContent: 'center', textAlign: 'left' };
    case 4: return { justifyContent: 'center', textAlign: 'center' };
    case 5: return { justifyContent: 'center', textAlign: 'right' };
    case 6: return { justifyContent: 'flex-end', textAlign: 'left' };
    case 7: return { justifyContent: 'flex-end', textAlign: 'center' };
    default: return { justifyContent: 'flex-end', textAlign: 'right' };
  }
}

/** Normalize a story key for BGM/song cue comparisons. */
export function isSlowShockStory(storyKey: string): boolean {
  return storyKey.replace(/\\/g, '/').replace(/^.*\//, '') === SLOW_SHOCK_STORY_KEY;
}

export function isSlowShockSongPath(audioPath: string): boolean {
  return audioPath.replace(/\\/g, '/').toLowerCase().endsWith('/bgm_23s_ed.m4a');
}
