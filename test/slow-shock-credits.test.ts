import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SLOW_SHOCK_CREDITS,
  SLOW_SHOCK_CREDITS_LINE,
  SLOW_SHOCK_FILM_START,
  SLOW_SHOCK_LYRIC_DELAY_SECONDS,
  SLOW_SHOCK_OUTRO_LENGTH,
  SLOW_SHOCK_SONG_LINE,
  SLOW_SHOCK_SONG_PATH,
  SLOW_SHOCK_STORY_KEY,
  easeSlowShockTween,
  isSlowShockSongPath,
  isSlowShockStory,
  sampleHermite,
  sampleLinear,
  slowShockLineHeightPx,
  uguiTextAlignment,
  type HermiteKey,
} from '../src/story/slowShockCredits';
import { StoryVideoRuntime } from '../src/story/storyVideoRuntime';

const root = process.cwd();
const publicFile = (url: string) => resolve(root, 'public', url.replace(/^\//, ''));

describe('native Slow Shock credits data', () => {
  it('anchors the song, Credits2 cue, prefab timings and localized copy', () => {
    expect(SLOW_SHOCK_STORY_KEY).toBe('-58-3-f20.txt');
    expect(SLOW_SHOCK_SONG_LINE).toBe(284);
    expect(SLOW_SHOCK_CREDITS_LINE).toBe(322);
    expect(SLOW_SHOCK_SONG_PATH).toBe('/audio/bgm/BGM_23S_ED.m4a');
    expect(isSlowShockStory('public/stories/-58-3-f20.txt')).toBe(true);
    expect(isSlowShockStory('public/stories-cn/-58-3-f20.txt')).toBe(true);
    expect(isSlowShockStory('-58-3-f1.txt')).toBe(false);
    expect(isSlowShockSongPath('/audio/bgm/BGM_23S_ED.m4a')).toBe(true);
    expect(isSlowShockSongPath('/audio/bgm/Twilight.m4a')).toBe(false);

    const lines = readFileSync(resolve(root, 'public/stories', SLOW_SHOCK_STORY_KEY), 'utf8')
      .split('\n');
    expect(lines[SLOW_SHOCK_SONG_LINE - 1]).toContain('/audio/bgm/BGM_23S_ED.m4a');
    expect(lines[SLOW_SHOCK_CREDITS_LINE - 1]).toBeTruthy();
    expect(SLOW_SHOCK_FILM_START).toBeCloseTo(16.1333, 3);
    expect(SLOW_SHOCK_CREDITS.nativeAssets.song.durationSeconds).toBe(273.056);
    expect(SLOW_SHOCK_CREDITS.nativeAssets.videoSource).toMatchObject({
      frames: 6025,
      fps: 24,
      bytes: 107202528,
    });

    expect(SLOW_SHOCK_CREDITS.ed.label).toBe('ED');
    expect(SLOW_SHOCK_CREDITS.ed.title).toBe('Anna');
    expect(SLOW_SHOCK_CREDITS.ed.producer).toContain('Vocalist: Soprano: 王柏龄 季韻翬');
    expect(SLOW_SHOCK_CREDITS.ed.producer).toContain('Composer:GhostFinal');
    expect(SLOW_SHOCK_CREDITS.ed.producer).toContain('Produce: Vanguard-Sound');
    expect(SLOW_SHOCK_CREDITS.gf.text).toBe("Girls' Frontline");
    expect(SLOW_SHOCK_CREDITS.cv.title).toContain('CHARACTER VOICE');
    expect(SLOW_SHOCK_CREDITS.cv.left.split('\n').slice(0, 3))
      .toEqual(['ST AR-15', 'M4 SOPMODII', 'RO635']);
    expect(SLOW_SHOCK_CREDITS.cv.right.split('\n').slice(0, 3))
      .toEqual(['Emiri Katou', 'Yukari Tamura', ' Ayaka Fukuhara']);
    // Native EN localization table leaves these sections blank.
    expect(SLOW_SHOCK_CREDITS.ack.title).toBe('');
    expect(SLOW_SHOCK_CREDITS.producer.producer.text).toBe('');
    expect(SLOW_SHOCK_CREDITS.outro.thanks.text).toBe('Thank you for your time!');
    expect(SLOW_SHOCK_CREDITS.outro.continue.text).toBe('To Be Continued...');
    expect(SLOW_SHOCK_CREDITS.outro.thankAgain.cn).toBe('感    谢');
    expect(SLOW_SHOCK_CREDITS.outro.thankAgain.en).toBe('THANK YOU');
  });

  it('contains all 25 timed localized lyric lines on the unshifted native keys', () => {
    expect(SLOW_SHOCK_CREDITS.lyrics).toHaveLength(25);
    expect(SLOW_SHOCK_CREDITS.lyrics[0].key).toBe('Tex_Lyrics1');
    expect(SLOW_SHOCK_CREDITS.lyrics[0].text)
      .toBe('- Through love and hate With joy and pain -');
    expect(SLOW_SHOCK_CREDITS.lyrics[24].key).toBe('Tex_Lyrics25');
    expect(SLOW_SHOCK_CREDITS.lyrics[24].text)
      .toBe('- We raise a glass of smiles and tears Cheer for friendship -');
    expect(SLOW_SHOCK_CREDITS.lyrics[0].keys[0])
      .toMatchObject({ t: 0.5833, v: 0 });
    expect(SLOW_SHOCK_CREDITS.lyrics[0].keys[1].t).toBeCloseTo(1.7167, 3);
    expect(SLOW_SHOCK_CREDITS.lyrics[24].keys[0].t).toBeCloseTo(255.8667, 3);
    expect(SLOW_SHOCK_CREDITS.lyrics[24].keys[SLOW_SHOCK_CREDITS.lyrics[24].keys.length - 1].t)
      .toBeCloseTo(267.417, 2);
  });

  it('delays the lyric clock by one second so text enters with the audible vocal', () => {
    expect(SLOW_SHOCK_LYRIC_DELAY_SECONDS).toBe(1);
    const first = SLOW_SHOCK_CREDITS.lyrics[0].keys as HermiteKey[];
    // Native key is already partly visible at 1.0s; after the one-second shift
    // the same song instant is still before the first key.
    expect(sampleHermite(first, 1)).toBeGreaterThan(0);
    expect(sampleHermite(first, 1 - SLOW_SHOCK_LYRIC_DELAY_SECONDS)).toBe(0);
    expect(sampleHermite(first, 2.6 - SLOW_SHOCK_LYRIC_DELAY_SECONDS)).toBeGreaterThan(0.5);
  });

  it('uses the installed Font metrics for UGUI line height instead of unitless CSS spacing', () => {
    expect(slowShockLineHeightPx("'SSBorda', serif", 44, 0.85)).toBeCloseTo(46.6752, 4);
    expect(slowShockLineHeightPx("'SSNotoDemi', sans-serif", 35, 0.75)).toBeCloseTo(39.375, 4);
    expect(slowShockLineHeightPx("'SSNotoDemi', sans-serif", 35, 1)).toBeCloseTo(52.5, 4);
    expect(slowShockLineHeightPx("'SSFangzheng', serif", 40, 1)).toBeCloseTo(46.40625, 4);
    expect(slowShockLineHeightPx("'SSMohave', sans-serif", 57, 1)).toBeCloseTo(62.7, 4);
    expect(slowShockLineHeightPx("'SSNotoRegular', sans-serif", 50, 1)).toBeCloseTo(75, 4);
    expect(uguiTextAlignment(0)).toEqual({ justifyContent: 'flex-start', textAlign: 'left' });
    expect(uguiTextAlignment(3)).toEqual({ justifyContent: 'center', textAlign: 'left' });
    expect(uguiTextAlignment(4)).toEqual({ justifyContent: 'center', textAlign: 'center' });
    expect(uguiTextAlignment(6)).toEqual({ justifyContent: 'flex-end', textAlign: 'left' });
    expect(uguiTextAlignment(8)).toEqual({ justifyContent: 'flex-end', textAlign: 'right' });
  });

  it('places credits relative to their native section roots and preserves opening tweens', () => {
    expect(SLOW_SHOCK_CREDITS.cv.rootX).toBe(500);
    expect(SLOW_SHOCK_CREDITS.ed.rootX).toBe(500);
    expect(SLOW_SHOCK_CREDITS.ack.rootX).toBe(500);
    expect(SLOW_SHOCK_CREDITS.ed.positions['ED/Tex_ED_Name'].x).toBeCloseTo(76.2, 3);
    expect(SLOW_SHOCK_CREDITS.intro.logo.map((item) => item.key))
      .toEqual(['1', '2', '3', '4', '5', '6', '7']);
    const blueLight = SLOW_SHOCK_CREDITS.intro.logo[0];
    const slideX = blueLight.tweens.find((tween) => tween.mode === 0);
    const fadeIn = blueLight.tweens.find((tween) => tween.mode === 3);
    expect(slideX).toMatchObject({ mode: 0, duration: 1, ease: 9 });
    expect(slideX?.delay).toBeCloseTo(0.2, 5);
    expect(slideX?.from).toBeCloseTo(-59.8, 3);
    expect(slideX?.to).toBeCloseTo(-6.8, 3);
    expect(fadeIn).toMatchObject({
      mode: 3, duration: 0.5, from: 0, to: 1, ease: 6,
    });
    expect(fadeIn?.delay).toBeCloseTo(0.2, 5);
    const slowShock = SLOW_SHOCK_CREDITS.intro.logo[6];
    const slowShockSlide = slowShock.tweens.find((tween) => tween.mode === 0);
    expect(slowShockSlide).toMatchObject({ duration: 1 });
    expect(slowShockSlide?.from).toBeCloseTo(-50.24, 3);
    expect(slowShockSlide?.to).toBeCloseTo(-22.24, 3);
    expect(slowShockSlide?.delay).toBeCloseTo(0.6, 5);
    // TweenPlay.easeType 6/9 are DOTween OutQuad/OutCubic, not arbitrary CSS curves.
    expect(easeSlowShockTween(6, 0.5)).toBe(0.75);
    expect(easeSlowShockTween(9, 0.5)).toBe(0.875);
    expect(easeSlowShockTween(0, 0.5)).toBe(0.5);
  });

  it('contains both studio Animator clips and the native closing sequence timing', () => {
    expect(SLOW_SHOCK_CREDITS.intro.sunborn.elements).toHaveLength(7);
    expect(SLOW_SHOCK_CREDITS.intro.mica.elements).toHaveLength(7);
    expect(Object.keys(SLOW_SHOCK_CREDITS.intro.sunborn.curves)).toHaveLength(24);
    expect(Object.keys(SLOW_SHOCK_CREDITS.intro.mica.curves)).toHaveLength(34);
    const sunCurves = SLOW_SHOCK_CREDITS.intro.sunborn.curves as unknown as
      Record<string, Array<[number, number]>>;
    expect(sampleLinear(sunCurves['0'], 0.75)).toBe(0);
    expect(sampleLinear(sunCurves['0'], 1.1)).toBe(1);
    expect(sampleLinear(sunCurves['22'], 1.8)).toBeGreaterThan(0.4);
    const micaCurves = SLOW_SHOCK_CREDITS.intro.mica.curves as unknown as
      Record<string, Array<[number, number]>>;
    expect(sampleLinear(micaCurves['0'], 0.35)).toBe(1);
    expect(sampleLinear(micaCurves['31'], 2)).toBe(40);
    expect(sampleLinear(micaCurves['32'], 2)).toBe(1);

    expect(SLOW_SHOCK_CREDITS.outro.filmEndToThanksSeconds).toBe(2.637);
    expect(SLOW_SHOCK_CREDITS.outro.filmEndToEasterEggSeconds).toBe(6.017);
    expect(SLOW_SHOCK_CREDITS.outro.filmEndToContinueSeconds).toBe(11.634);
    expect(SLOW_SHOCK_CREDITS.outro.filmEndToThankAgainSeconds).toBe(14.834);
    expect(SLOW_SHOCK_OUTRO_LENGTH).toBe(18.034);
  });

  it('ships every referenced native bitmap and font under public', () => {
    const urls: string[] = [
      ...SLOW_SHOCK_CREDITS.intro.logo.map((item) => item.src),
      ...SLOW_SHOCK_CREDITS.intro.sunborn.elements.map((item) => item.src),
      SLOW_SHOCK_CREDITS.intro.sunborn.name.src,
      SLOW_SHOCK_CREDITS.intro.mica.name.src,
      ...SLOW_SHOCK_CREDITS.intro.mica.elements.map((item) => item.src),
      SLOW_SHOCK_CREDITS.outro.easterEgg.logo,
      SLOW_SHOCK_CREDITS.outro.thankAgain.kalina,
    ];
    urls.forEach((url) => {
      const file = publicFile(url);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(50);
    });
    const fontDir = resolve(root, 'public/fonts/old-ed');
    ['OldEd-Borda.otf', 'OldEd-FZYaSong.ttf', 'OldEd-NotoDemi.otf',
      'OldEd-Mohave.otf'].forEach((name) => {
      expect(statSync(resolve(fontDir, name)).size).toBeGreaterThan(10000);
    });
    expect(statSync(resolve(root, 'public/fonts/slow-shock/SlowShock-NotoRegular.otf')).size)
      .toBeGreaterThan(10000);
    expect(statSync(resolve(root, 'public/pv/2023SpringEd_2.mp4')).size).toBeGreaterThan(1000000);
  });
});

describe('Slow Shock credits runtime contract', () => {
  it('occupies the shared media gate and releases it exactly once on finish', async () => {
    const runtime = new StoryVideoRuntime();
    const media = runtime.startSlowShock(1000, 6000);
    expect(media).toEqual({
      key: 'slow-shock:2023Spring_Credit',
      kind: 'slow-shock',
      songStartedAt: 1000,
      creditsStartedAt: 6000,
    });
    expect(runtime.slowShock).toBe(media);
    expect(runtime.media).toBe(media);
    expect(runtime.blocksNextLine).toBe(true);
    expect(runtime.isIdle).toBe(false);
    let released = 0;
    const pending = runtime.wait().then(() => { released += 1; });
    runtime.finish();
    await pending;
    expect(released).toBe(1);
    expect(runtime.slowShock).toBeNull();
    expect(runtime.media).toBeNull();
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.isIdle).toBe(true);
  });

  it('starts the background film only after the 16.13s logo sequence and uses native line metrics', () => {
    const component = readFileSync(resolve(root, 'src/components/viewer/SlowShockCreditsLayer.vue'), 'utf8');
    expect(component).toContain('+ SLOW_SHOCK_FILM_START * 1000');
    expect(component).toContain('const delayMs = SLOW_SHOCK_FILM_START * 1000;');
    expect(component).toContain('filmStartPosition.value = 0;');
    expect(component).toContain('video.currentTime = 0;');
    expect(component).toContain('slowShockLineHeightPx(family, fontSize, lineSpacing)');
    expect(component).toContain('lyricTime.value');
    expect(component).toContain('DATA.cv.rootX');
    expect(component).toContain('DATA.ed.rootX');
    expect(component).toContain('filmEndToThankAgainSeconds');
    // The double-centering regression (margins plus translate) stays gone.
    expect(component).not.toContain('margin-left: -1024px');
    expect(component).not.toContain('margin-top: -576px');
  });

  it('is started from the story song-clock and video cue, hidden before the film', () => {
    const teller = readFileSync(resolve(root, 'src/components/viewer/StoryTeller.vue'), 'utf8');
    expect(teller).toContain('slowShockSongStartedAt.value = performance.now();');
    expect(teller).toContain("request?.video === '2023SpringEd_2' && isSlowShockStory(loadedStoryKey.value)");
    expect(teller).toContain('videoRuntime.startSlowShock(songStartedAt, now);');
    expect(teller).toContain('showSlowShockEarlyLyrics');
    expect(teller).toContain(':song-started-at="slowShockSongStartedAt"');
  });
});
