import { describe, expect, it } from 'vitest';
import {
  OLD_ED_LYRIC_CLOCKS,
  POINCARE_OPENING_LYRIC_GATE,
  evaluateOldEdNode,
  getNativeOldEd,
  isNativeOldEdStorySong,
  oldEdLyricTimelineTime,
  poincareLyricRevealOpacity,
  poincareLyricRevealStartSeconds,
  poincareOpeningGapSeconds,
} from '../src/story/nativeOldEd';

describe('native older ending lyric clocks', () => {
  it('identifies the ED song from both its main story and its post-credits script', () => {
    expect(isNativeOldEdStorySong('-48-6-12.txt', '/audio/bgm/GF_21summer_song.m4a')).toBe('2021summer');
    expect(isNativeOldEdStorySong('-48-6-12-postcredits.txt', '/audio/bgm/GF_21summer_song.m4a'))
      .toBe('2021summer');
    expect(isNativeOldEdStorySong('-51-4-14.txt', '/audio/bgm/GF_22W_ED.m4a')).toBe('2022winter');
    expect(isNativeOldEdStorySong('-51-4-14-postcredits.txt', '/audio/bgm/GF_22W_ED.m4a'))
      .toBe('2022winter');
    expect(isNativeOldEdStorySong('-54-o-15.txt', '/audio/bgm/GF_2022_Summer_ED.m4a')).toBe('2022summer');
    expect(isNativeOldEdStorySong('-54-o-15-postcredits.txt', '/audio/bgm/GF_2022_Summer_ED.m4a'))
      .toBe('2022summer');
    // Post-credits prose switches to other BGM; that update must relinquish ED ownership.
    expect(isNativeOldEdStorySong('-54-o-15-postcredits.txt', '/audio/bgm/BGM_Empty.m4a')).toBeNull();
    expect(isNativeOldEdStorySong('-51-4-14-postcredits.txt', '/audio/bgm/GF_2022_Summer_ED.m4a')).toBeNull();
  });

  it('declares an explicit lyric clock for each ending', () => {
    expect(OLD_ED_LYRIC_CLOCKS).toEqual({
      '2021summer': { nativeFirstLyricStartSeconds: 59.98333, songElapsedStartSeconds: 6 },
      '2022winter': { nativeFirstLyricStartSeconds: 48.1, songElapsedStartSeconds: 46 },
      '2022summer': { nativeFirstLyricStartSeconds: 0.58333, songElapsedStartSeconds: 1.58333 },
    });
  });

  it('tracks Poincaré lyrics from 6 seconds into the audible song and keeps native line timing', () => {
    expect(oldEdLyricTimelineTime('2021summer', 6)).toBeCloseTo(59.98333, 5);
    expect(oldEdLyricTimelineTime('2021summer', 7.13334)).toBeCloseTo(61.11667, 5);

    const poincare = getNativeOldEd('2021summer');
    const byPath = new Map(poincare.nodes.map((node) => [node.path, node]));
    const first = byPath.get('Lyrics/Tex_Lyrics1')!;
    const second = byPath.get('Lyrics/Tex_Lyrics2')!;
    const third = byPath.get('Lyrics/Tex_Lyrics3')!;
    const seventh = byPath.get('Lyrics/Tex_Lyrics7')!;
    // The first lyric fade begins at song elapsed 6s, exactly at native 59.98333.
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2021summer', 5.5)).color[3]).toBe(0);
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2021summer', 6)).color[3])
      .toBeCloseTo(0, 6);
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2021summer', 6.56)).color[3])
      .toBeGreaterThan(0.4);
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2021summer', 7.2)).color[3]).toBe(1);
    expect(evaluateOldEdNode(second, oldEdLyricTimelineTime('2021summer', 15)).color[3]).toBe(1);

    // Native lyric 7 crossfades in as lyric 6 leaves, now at song elapsed 63.5s.
    const seventhStartSong = 6 + 117.48333 - 59.98333;
    expect(evaluateOldEdNode(seventh, oldEdLyricTimelineTime('2021summer', seventhStartSong)).color[3])
      .toBeCloseTo(0, 6);
    expect(evaluateOldEdNode(seventh, oldEdLyricTimelineTime('2021summer', seventhStartSong + 0.5)).color[3])
      .toBe(1);

    // At the prefab's reveal gate (song elapsed 27s on a direct replay), the
    // tracked position is already lyric 3, not a restarted lyric 1.
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2021summer', 27)).color[3]).toBe(0);
    expect(evaluateOldEdNode(second, oldEdLyricTimelineTime('2021summer', 27)).color[3]).toBe(0);
    expect(evaluateOldEdNode(third, oldEdLyricTimelineTime('2021summer', 27)).color[3]).toBe(1);
  });

  it('places Longitudinal lyrics one second earlier on the song clock', () => {
    expect(oldEdLyricTimelineTime('2022summer', 1.58333)).toBeCloseTo(0.58333, 5);
    expect(oldEdLyricTimelineTime('2022summer', 2.5)).toBeCloseTo(1.5, 5);
    const longitudinal = getNativeOldEd('2022summer');
    const opening = longitudinal.nodes.find((node) => node.path === 'Lyrics/Tex_Lyrics1')!;
    expect(evaluateOldEdNode(opening, oldEdLyricTimelineTime('2022summer', 1.5)).color[3]).toBe(0);
    expect(evaluateOldEdNode(opening, oldEdLyricTimelineTime('2022summer', 1.58333)).color[3])
      .toBeCloseTo(0, 6);
    expect(evaluateOldEdNode(opening, oldEdLyricTimelineTime('2022summer', 2.2)).color[3])
      .toBeGreaterThan(0.5);
    expect(evaluateOldEdNode(opening, oldEdLyricTimelineTime('2022summer', 2.5)).color[3])
      .toBeGreaterThan(0.8);
    expect(evaluateOldEdNode(opening, 2.2 - 2).color[3]).toBe(0);
  });

  it('anchors Fixed Point to its audible 46-second entry while retaining native gaps and repeats', () => {
    expect(oldEdLyricTimelineTime('2022winter', 46)).toBeCloseTo(48.1, 6);
    expect(oldEdLyricTimelineTime('2022winter', 47.13333)).toBeCloseTo(49.23333, 5);
    expect(oldEdLyricTimelineTime('2022winter', 59)).toBeCloseTo(61.1, 5);

    const fixed = getNativeOldEd('2022winter');
    const byPath = new Map(fixed.nodes.map((node) => [node.path, node]));
    const first = byPath.get('Lyrics/Tex_Lyrics1')!;
    const second = byPath.get('Lyrics/Tex_Lyrics2')!;
    const sixth = byPath.get('Lyrics/Tex_Lyrics6')!;
    const seventh = byPath.get('Lyrics/Tex_Lyrics7')!;
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2022winter', 45.5)).color[3]).toBe(0);
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2022winter', 46)).color[3])
      .toBeCloseTo(0, 6);
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2022winter', 46.5667)).color[3])
      .toBeGreaterThan(0.45);
    expect(evaluateOldEdNode(first, oldEdLyricTimelineTime('2022winter', 47.2)).color[3]).toBe(1);
    expect(evaluateOldEdNode(second, oldEdLyricTimelineTime('2022winter', 59)).color[3]).toBe(1);

    // Native silent gap between stanzas 6 and 7 is preserved on the rebased clock.
    const nativeSixthEnd = 119.68333;
    const nativeSeventhStart = 139.817;
    const songAtSixthEnd = 46 + nativeSixthEnd - 48.1;
    const songAtSeventhStart = 46 + nativeSeventhStart - 48.1;
    expect(evaluateOldEdNode(sixth, oldEdLyricTimelineTime('2022winter', songAtSixthEnd + 0.1)).color[3])
      .toBe(0);
    expect(evaluateOldEdNode(seventh, oldEdLyricTimelineTime('2022winter', songAtSeventhStart - 0.1)).color[3])
      .toBe(0);
    expect(evaluateOldEdNode(seventh, oldEdLyricTimelineTime('2022winter', songAtSeventhStart + 0.25)).color[3])
      .toBeGreaterThan(0.8);
    expect(evaluateOldEdNode(
      seventh,
      oldEdLyricTimelineTime('2022winter', (songAtSixthEnd + songAtSeventhStart) / 2),
    ).color[3]).toBeCloseTo(0, 6);
  });

  it('gates Poincaré lyric visibility until cast and ED credits fade out plus their native spacing', () => {
    expect(POINCARE_OPENING_LYRIC_GATE).toEqual({
      voiceFadeOutEndSeconds: 17.317,
      edFadeInStartSeconds: 20.117,
      edFadeOutEndSeconds: 24.2,
    });
    const gap = poincareOpeningGapSeconds();
    const revealStart = poincareLyricRevealStartSeconds();
    expect(gap).toBeCloseTo(2.8, 6);
    expect(revealStart).toBeCloseTo(27.0, 6);
    expect(poincareLyricRevealOpacity(0)).toBe(0);
    expect(poincareLyricRevealOpacity(10)).toBe(0);
    expect(poincareLyricRevealOpacity(20.117)).toBe(0);
    expect(poincareLyricRevealOpacity(24.2)).toBe(0);
    expect(poincareLyricRevealOpacity(revealStart)).toBe(0);
    expect(poincareLyricRevealOpacity(revealStart + gap / 2)).toBeCloseTo(0.5, 5);
    expect(poincareLyricRevealOpacity(revealStart + gap)).toBe(1);
    expect(poincareLyricRevealOpacity(40)).toBe(1);
  });

  it('retains the raw BGM and post-END Credits2 anchors of all three installed endings', () => {
    const poincare = getNativeOldEd('2021summer');
    const fixed = getNativeOldEd('2022winter');
    const longitudinal = getNativeOldEd('2022summer');
    expect([poincare.songStartRawLine, poincare.creditsRawLine]).toEqual([113, 119]);
    expect([fixed.songStartRawLine, fixed.creditsRawLine]).toEqual([112, 131]);
    expect([longitudinal.songStartRawLine, longitudinal.creditsRawLine]).toEqual([53, 58]);
    expect([poincare.creditsStory, fixed.creditsStory, longitudinal.creditsStory]).toEqual([
      '-48-6-12-postcredits.txt', '-51-4-14-postcredits.txt', '-54-o-15-postcredits.txt',
    ]);
  });
});
