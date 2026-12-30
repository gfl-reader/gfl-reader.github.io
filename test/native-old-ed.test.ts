import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  OLD_ED_LYRIC_CLOCKS,
  POINCARE_OPENING_LYRIC_GATE,
  evaluateOldEdNode,
  getNativeOldEd,
  isNativeOldEdStorySong,
  oldEdLyricNodeTimelineTime,
  oldEdLyricTimelineTime,
  oldEdSongEndTimelineSeconds,
  poincareLyricRevealOpacity,
  poincareLyricRevealStartSeconds,
  poincareOpeningGapSeconds,
  poincareLyricOpacity,
  poincareLyricsBranchActive,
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
      '2021summer': { nativeFirstLyricStartSeconds: 59.98333, songElapsedStartSeconds: 59.98333 },
      '2022winter': { nativeFirstLyricStartSeconds: 48.1, songElapsedStartSeconds: 48 },
      '2022summer': { nativeFirstLyricStartSeconds: 0.58333, songElapsedStartSeconds: 1.58333 },
    });
  });

  it('anchors Poincaré lyric blocks to the manually timed audible song entries', () => {
    const poincare = getNativeOldEd('2021summer');
    const byPath = new Map(poincare.nodes.map((node) => [node.path, node]));
    const first = byPath.get('Lyrics/Tex_Lyrics1')!;
    const second = byPath.get('Lyrics/Tex_Lyrics2')!;
    const third = byPath.get('Lyrics/Tex_Lyrics3')!;
    const fourth = byPath.get('Lyrics/Tex_Lyrics4')!;
    const fifth = byPath.get('Lyrics/Tex_Lyrics5')!;
    const sixth = byPath.get('Lyrics/Tex_Lyrics6')!;
    const seventh = byPath.get('Lyrics/Tex_Lyrics7')!;
    const eighth = byPath.get('Lyrics/Tex_Lyrics8')!;
    const time = (node: typeof first, song: number) => oldEdLyricNodeTimelineTime('2021summer', node.path, song);

    expect(evaluateOldEdNode(first, time(first, 5.5)).color[3]).toBe(0);
    expect(evaluateOldEdNode(first, time(first, 6)).color[3]).toBeCloseTo(0, 6);
    expect(evaluateOldEdNode(first, time(first, 6.6)).color[3]).toBeGreaterThan(0.4);
    expect(evaluateOldEdNode(first, time(first, 7.3)).color[3]).toBe(1);
    const laterLines = [
      [second, 33], [third, 61], [fourth, 88], [fifth, 124],
      [sixth, 152], [seventh, 191], [eighth, 203],
    ] as const;
    laterLines.forEach(([node, song]) => {
      expect(evaluateOldEdNode(node, time(node, song - 0.1)).color[3]).toBe(0);
      expect(evaluateOldEdNode(node, time(node, song + 0.5)).color[3]).toBeGreaterThan(0.5);
    });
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

  it('keeps lyric-branch song titles on the same song-time clock as lyric lines', () => {
    const poincareName = oldEdLyricNodeTimelineTime('2021summer', 'Lyrics/Tex_Name', 6);
    const poincareLine1 = oldEdLyricNodeTimelineTime('2021summer', 'Lyrics/Tex_Lyrics1', 6);
    expect(poincareName).toBeCloseTo(poincareLine1, 5);
    expect(poincareLyricOpacity(getNativeOldEd('2021summer').nodes
      .find((node) => node.path === 'Lyrics/Tex_Name')!, 5.2)).toBe(0);
    expect(poincareLyricOpacity(getNativeOldEd('2021summer').nodes
      .find((node) => node.path === 'Lyrics/Tex_Name')!, 5.5)).toBeGreaterThan(0);
    expect(poincareLyricOpacity(getNativeOldEd('2021summer').nodes
      .find((node) => node.path === 'Lyrics/Tex_Name')!, 6)).toBeGreaterThan(0.3);

    const fixedName = oldEdLyricNodeTimelineTime('2022winter', 'Lyrics/Tex_Name', 46);
    const fixedLine1 = oldEdLyricNodeTimelineTime('2022winter', 'Lyrics/Tex_Lyrics1', 46);
    expect(fixedName).toBeCloseTo(fixedLine1, 5);
  });

  it('keeps Poincaré lyrics and Schicksal visible across retimed batches', () => {
    const poincare = getNativeOldEd('2021summer');
    const byPath = new Map(poincare.nodes.map((node) => [node.path, node]));
    const first = byPath.get('Lyrics/Tex_Lyrics1')!;
    const second = byPath.get('Lyrics/Tex_Lyrics2')!;
    const last = byPath.get('Lyrics/Tex_Lyrics8')!;
    const name = byPath.get('Lyrics/Tex_Name')!;
    expect(poincareLyricsBranchActive(5.9)).toBe(false);
    expect(poincareLyricsBranchActive(6)).toBe(true);
    expect(poincareLyricsBranchActive(203)).toBe(true);
    expect(poincareLyricOpacity(first, 5.5)).toBe(0);
    expect(poincareLyricOpacity(first, 6.6)).toBeGreaterThan(0.4);
    expect(poincareLyricOpacity(first, 20)).toBe(1);
    expect(poincareLyricOpacity(first, 32.2)).toBeGreaterThan(0);
    expect(poincareLyricOpacity(first, 32.5)).toBe(0);
    expect(poincareLyricOpacity(second, 33.5)).toBeGreaterThan(0.5);
    expect(poincareLyricOpacity(name, 6.6)).toBeGreaterThan(0.3);
    expect(poincareLyricOpacity(name, 7.1)).toBeGreaterThan(0.8);
    expect(poincareLyricOpacity(name, 100)).toBe(1);
    expect(poincareLyricOpacity(last, 203.5)).toBeGreaterThan(0.5);
    expect(poincareLyricOpacity(last, 220)).toBe(1);
  });

  it('anchors each Fixed Point lyric line to the supplied song timings', () => {
    expect(oldEdLyricTimelineTime('2022winter', 48)).toBeCloseTo(48.1, 6);
    const fixed = getNativeOldEd('2022winter');
    const byPath = new Map(fixed.nodes.map((node) => [node.path, node]));
    const first = byPath.get('Lyrics/Tex_Lyrics1')!;
    const second = byPath.get('Lyrics/Tex_Lyrics2')!;
    const sixth = byPath.get('Lyrics/Tex_Lyrics6')!;
    const seventh = byPath.get('Lyrics/Tex_Lyrics7')!;
    const firstTime = (song: number) => oldEdLyricNodeTimelineTime('2022winter', first.path, song);
    const lineTime = (node: typeof first, song: number) => oldEdLyricNodeTimelineTime('2022winter', node.path, song);

    // First lyric now starts at song 46s instead of 48s.
    expect(evaluateOldEdNode(first, firstTime(45.9)).color[3]).toBe(0);
    expect(evaluateOldEdNode(first, firstTime(46)).color[3]).toBeCloseTo(0, 6);
    expect(evaluateOldEdNode(first, firstTime(46.6)).color[3]).toBeGreaterThan(0.4);
    expect(evaluateOldEdNode(first, firstTime(47.2)).color[3]).toBe(1);

    // Second line appears at 0:58 with its native fade-in shape.
    expect(evaluateOldEdNode(second, lineTime(second, 57.9)).color[3]).toBe(0);
    expect(evaluateOldEdNode(second, lineTime(second, 58.2)).color[3]).toBeGreaterThan(0.4);
    expect(evaluateOldEdNode(second, lineTime(second, 58.8)).color[3]).toBe(1);

    // Each stanza keeps its own native hold/fade around the supplied entries.
    const songAtSixthEnd = 103 + (119.68333 - 104.41666);
    const songAtSeventhStart = 138;
    expect(evaluateOldEdNode(sixth, lineTime(sixth, songAtSixthEnd + 0.1)).color[3]).toBe(0);
    expect(evaluateOldEdNode(seventh, lineTime(seventh, songAtSeventhStart - 0.1)).color[3])
      .toBe(0);
    expect(evaluateOldEdNode(seventh, lineTime(seventh, songAtSeventhStart + 0.25)).color[3])
      .toBeGreaterThan(0.8);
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

  it('renders train-pass portraits through the exact WebGL LightMove material', () => {
    const light = readFileSync('src/components/viewer/NativeOldEdLightCanvas.vue', 'utf8');
    expect(light).toContain('UI/UI-LightMove');
    expect(light).toContain('const float SPEED = 150.0;');
    expect(light).toContain('const float SPECGLOSS = 5.0;');
    expect(light).toContain('const float SPECPOWER = 1.5;');
    expect(light).toContain('const vec3 SPECCOLOR = vec3(0.7573529481887817);');
    expect(light).toContain('uCanvasHeight - gl_FragCoord.y');
    expect(light).not.toContain('grayscale');
    const node = readFileSync('src/components/viewer/NativeOldEdNode.vue', 'utf8');
    expect(node).toContain('native-old-ed-light-canvas');
    expect(node).toContain('slicedBorders');
    expect(node).not.toContain('grayscale(1)');
    expect(node).not.toContain('brightness(0.22)');
    const layer = readFileSync('src/components/viewer/NativeOldEdCreditsLayer.vue', 'utf8');
    expect(layer).toContain('poincare-logo-ring.png');
    expect(layer).toContain('samplePoincareLogoFrame');
  });

  it('maps a non-looping song end onto the credits-prefab timeline', () => {
    expect(oldEdSongEndTimelineSeconds(100_000, 350_000)).toBeCloseTo(250, 6);
    const layer = readFileSync('src/components/viewer/NativeOldEdCreditsLayer.vue', 'utf8');
    expect(layer).toContain('songEndsAt');
    expect(layer).toContain('effectiveEndSeconds');
  });

  it('shows Many thanks for eight seconds and fades the closing card out', () => {
    const expectedStarts: Record<string, number> = {
      '2021summer': 150.683333,
      '2022winter': 266.083333,
      '2022summer': 204.499325,
    };
    Object.entries(expectedStarts).forEach(([id, start]) => {
      const ending = getNativeOldEd(id as '2021summer' | '2022winter' | '2022summer');
      const english = ending.nodes.find((node) => node.path.endsWith('/Tex_ThankEn'));
      expect(english?.text?.enabled).toBe(0);
      const thanks = ending.nodes.find((node) => node.path.endsWith('/Tex_Thank'));
      expect(thanks?.text?.text).toBe('Many thanks.');
      expect(thanks?.text?.textZh).toBe('感    谢');
      expect(thanks?.text?.enabled).toBe(1);
      expect(thanks?.text?.font.key).toBe('noto');
      const closing = ending.nodes.find((node) => node.path === 'ThankAgain');
      expect(closing?.act?.[0]?.[1] ?? 0).toBeCloseTo(start + 8, 5);
      expect(ending.native.visibleEndSeconds).toBeCloseTo(start + 8, 4);
      const thank = ending.nodes.find((node) => node.path.endsWith('/Anime/Thank'))!;
      const opacityAt = (elapsed: number) => evaluateOldEdNode(thank, start + elapsed).groupOpacity;
      expect(opacityAt(0)).toBe(0);
      expect(opacityAt(0.25)).toBeCloseTo(0.5, 5);
      expect(opacityAt(1)).toBe(1);
      expect(opacityAt(7)).toBe(1);
      expect(opacityAt(7.5)).toBeCloseTo(0.5, 5);
      expect(opacityAt(8)).toBeCloseTo(0, 5);
    });
  });

  it('uses native UGUI slice/gun-prefab metadata and restores the 0be2403 Fixed Point logo', () => {
    const longitudinal = getNativeOldEd('2022summer');
    const left = longitudinal.nodes.find((node) => node.path === 'leftbackground');
    expect(left?.image?.flipX).toBe(true);
    expect(left?.image?.slicedBorders).toEqual({ left: 181, right: 3 });
    const oldlady = longitudinal.nodes.find((node) => node.path === 'oldlady');
    expect(oldlady?.image?.flipX).toBe(true);
    const trainPass = longitudinal.nodes.filter(
      (node) => node.image?.lightEffect === 'train-pass',
    );
    expect(trainPass).toHaveLength(12);
    expect(trainPass.every((node) => node.image?.rawWidth === 1024)).toBe(true);

    const fixed = getNativeOldEd('2022winter');
    ['Img_Dian', 'Img_Feng', 'Img_Jing'].forEach((name) => {
      const node = fixed.nodes.find((item) => item.path.endsWith(`/${name}`));
      expect(node).toBeTruthy();
      expect(node?.image).toBeTruthy();
    });
    const logo = fixed.nodes.find((node) => node.path === 'Logo')!;
    expect(logo.rect.pos).toEqual([71.2, 173.6]);
    expect((logo as unknown as { presentationCentering?: { dx: number; dy: number } })
      .presentationCentering).toEqual({ dx: 71.2, dy: 173.6 });
    const dimmer = fixed.nodes.find((node) => node.path === 'Background1')!;
    expect(dimmer.image?.kind).toBe('solid');
    expect(dimmer.image?.color.r).toBeCloseTo(0.094117, 5);

    // LoadGunPic overrides the authored prefab position/scale with item
    // offset (0,400) and scale 1; all installed gun big prefabs share the
    // 1024² top-centre-pivot root, so every column must use that geometry.
    fixed.nodes.filter((node) => node.runtimeChild?.kind === 'gunpic').forEach((node) => {
      expect(node.runtimeChild?.width).toBe(1024);
      expect(node.runtimeChild?.height).toBe(1024);
      expect(node.runtimeChild?.pivot).toEqual([0.5, 1]);
    });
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
    const creditsData = JSON.parse(readFileSync('src/data/story-credits.json', 'utf8')) as {
      cues: Record<string, { nativeEndingId?: string; cueStory?: string; line: number }[]>;
    };
    expect(creditsData.cues['-54-o-15.txt'][0]).toMatchObject({
      nativeEndingId: '2022summer',
      cueStory: '-54-o-15-postcredits.txt',
      line: 220,
    });
    expect(creditsData.cues['-58-3-f20.txt'][0]).toMatchObject({
      nativeEndingId: '2023spring',
      cueStory: '-58-3-f20-postcredits.txt',
      line: 322,
    });
    const simulator = readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    expect(simulator).toContain('function nativeCreditsNextKey(');
    expect(simulator).toContain('nativeCreditsNextKey(creditsTarget.cue, nextKey)');
  });
});
