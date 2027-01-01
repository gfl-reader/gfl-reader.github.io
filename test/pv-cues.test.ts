import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NATIVE_VIDEO_END_BACKGROUND_PATHS,
  STORY_VIDEO_CUE_DATA,
  findStoryVideoDefinition,
  getStoryPvCues,
  getStoryVideoCues,
  isStoryPvCue,
  normalizeStoryKey,
  storyVideoEndBackground,
  storyVideoEndBackgroundPath,
} from '../src/story/pvCues';

const storiesDir = resolve(process.cwd(), 'public/stories');
const hasLocalImages = existsSync(resolve(process.cwd(), 'public/images/background/black.png'));

function mirroredLines(story: string): string[] {
  return readFileSync(resolve(storiesDir, story), 'utf8').split('\n');
}

interface CutsceneAnchor {
  story: string;
  rawLine: number;
  line: number;
  textLine: number | null;
}

describe('native AVG story video cues', () => {
  it('accounts for every confirmed raw AVG movie-triggering common_effect and Credits2 cue', () => {
    const all = Object.values(STORY_VIDEO_CUE_DATA.stories).flat();
    expect(STORY_VIDEO_CUE_DATA.counts).toEqual({
      totalCues: 48,
      stories: 41,
      distinctVideosUsed: 28,
      cutsceneCues: 25,
      cutsceneStories: 25,
      transitionCues: 7,
      overlayCues: 16,
      installedAvgVideoPrefabs: 19,
      credits2Cues: 13,
      credits2Stories: 13,
      credits2Videos: 11,
      unresolvedCredits2Cues: 1,
      excludedTestCredits2Cues: 1,
    });
    expect(all).toHaveLength(48);
    expect(all.filter((cue) => cue.kind === 'cutscene')).toHaveLength(25);
    expect(all.filter((cue) => cue.kind === 'transition')).toHaveLength(7);
    expect(all.filter((cue) => cue.kind === 'overlay')).toHaveLength(16);
    expect(new Set(all.map((cue) => cue.video))).toHaveLength(28);
    expect(Object.keys(STORY_VIDEO_CUE_DATA.videos)).toHaveLength(31);
  });

  it('maps every cue onto an existing compiled chunk and a known installed movie', () => {
    Object.entries(STORY_VIDEO_CUE_DATA.stories).forEach(([story, cues]) => {
      const lines = mirroredLines(story);
      const seen = new Set<number>();
      let previousLine = 0;
      cues.forEach((cue) => {
        expect(cue.line).toBeGreaterThanOrEqual(6);
        expect(cue.line).toBeLessThanOrEqual(lines.length);
        expect(cue.line).toBeGreaterThanOrEqual(previousLine);
        expect(lines[cue.line - 1]?.trim()).toBeTruthy();
        expect(cue.rawLine).toBeGreaterThanOrEqual(1);
        expect(seen.has(cue.rawLine)).toBe(false);
        seen.add(cue.rawLine);
        previousLine = cue.line;
        if (cue.textLine !== null) {
          expect(cue.textLine).toBeGreaterThanOrEqual(cue.line);
          expect(cue.textLine).toBeLessThanOrEqual(lines.length);
          expect(lines[cue.textLine - 1]).toMatch(/<p>.*<\/p>/);
        }
        const definition = STORY_VIDEO_CUE_DATA.videos[cue.code];
        expect(definition).toBeDefined();
        expect(definition.videoCode).toBe(cue.video);
        expect(definition.kind).toBe(cue.kind);
        expect(definition.endBackgroundId).toBe(cue.endBackgroundId);
        if (cue.runtime === 'native-old-ed') {
          expect(definition.runtime).toBe('native-old-ed');
          expect(definition.file).toBe('');
          expect(definition.endBackgroundId).toBeNull();
          expect(cue.wait).toBe(true);
        } else {
          expect(definition.file).toBe(`${cue.video}.usm.bytes`);
        }
        expect(typeof cue.wait).toBe('boolean');
      });
    });
  });

  it('records the stage-only M4OGAScutin movie after All-Devouring Sea of Flowers', () => {
    expect(getStoryVideoCues('-33-42-1first.txt')).toEqual([{
      line: 314,
      rawLine: 90,
      textLine: 314,
      code: 'M4OGAScutin',
      video: 'M4OGAScutin',
      kind: 'cutscene',
      wait: true,
      afterStory: true,
      source: 'battle_action_config:9999',
      endBackgroundId: null,
    }]);
    expect(STORY_VIDEO_CUE_DATA.videos.M4OGAScutin).toMatchObject({
      prefab: null,
      videoCode: 'M4OGAScutin',
      kind: 'cutscene',
      file: 'M4OGAScutin.usm.bytes',
      bytes: 3770080,
      width: 1280,
      height: 720,
      frameRate: '24/1',
      frames: 140,
      durationSeconds: 5.8333,
      embeddedAudio: null,
      prefabAudioTrigger: null,
      playerLua: null,
      endBackgroundId: null,
      stageTrigger: {
        source: 'battle_action_config.hjson id 9999',
        campaign: -33,
        missionIds: [10337, 10362],
        avgOrder: '-33-44-1First',
        soundOrder: 'cutin_m4shot_19summer',
        cutinSoundCue: {
          cueName: 'cutin_m4shot_19summer',
          sequenceIndex: 216,
          trackIndex: 240,
          events: [
            {
              atMs: 1100,
              kind: 'ui',
              synthIndex: 240,
              waveformIndex: 228,
              memoryAwbId: 378,
              vgmstreamSubsong: 379,
              samples: 127890,
              durationSeconds: 2.9,
              asset: 'cutin_m4shot_19summer_ui.m4a',
            },
            {
              atMs: 4000,
              kind: 'shot',
              synthIndex: 241,
              waveformIndex: 229,
              memoryAwbId: 377,
              vgmstreamSubsong: 378,
              samples: 133799,
              durationSeconds: 3.034,
              asset: 'cutin_m4shot_19summer_shot.m4a',
            },
          ],
        },
        bgmOrder: 'm_19summer_song',
        afterStory: '-33-42-1first.txt',
      },
    });
    expect(mirroredLines('-33-42-1first.txt')[313]).toContain('wrapped up this absurd farce');
  });

  it('anchors the AllSeeingEye cutscene at the start of each chapter 51 part', () => {
    [1, 2, 3, 4].forEach((part) => {
      const story = `-51-${part}-1.txt`;
      const cues = getStoryPvCues(story);
      expect(cues).toHaveLength(1);
      expect(cues[0]).toMatchObject({
        line: 12,
        rawLine: 2,
        textLine: 12,
        code: `AllSeeingEye0${part}`,
        video: `AllSeeingEye0${part}`,
        kind: 'cutscene',
        wait: false,
        endBackgroundId: null,
      });
      expect(getStoryVideoCues(story)).toHaveLength(1);
    });
  });

  it('anchors all seven DoomsdayClock cutscenes at their exact compiled lines', () => {
    expect(getStoryPvCues('-48-1-0.txt')).toEqual([{
      line: 262,
      rawLine: 67,
      textLine: 262,
      code: 'DoomsdayClock01',
      video: 'DoomsdayClock01',
      kind: 'cutscene',
      wait: true,
      endBackgroundId: 9,
    }]);
    expect(getStoryPvCues('-48-1-1.txt')).toEqual([{
      line: 16,
      rawLine: 3,
      textLine: 16,
      code: 'DoomsdayClock02',
      video: 'DoomsdayClock02',
      kind: 'cutscene',
      wait: true,
      endBackgroundId: 9,
    }]);
    const expected: Record<string, CutsceneAnchor> = {
      DoomsdayClock03: {
        story: '-48-1-14.txt', rawLine: 25, line: 86, textLine: 86,
      },
      DoomsdayClock04: {
        story: '-48-2-15.txt', rawLine: 145, line: 462, textLine: 462,
      },
      DoomsdayClock05: {
        story: '-48-3-14.txt', rawLine: 70, line: 216, textLine: 216,
      },
      DoomsdayClock06: {
        story: '-48-4-13.txt', rawLine: 65, line: 250, textLine: 250,
      },
      DoomsdayClock07: {
        story: '-48-6-12-postcredits.txt', rawLine: 129, line: 44, textLine: 46,
      },
    };
    Object.entries(expected).forEach(([code, anchor]) => {
      const cue = getStoryPvCues(anchor.story).filter((item) => item.code === code);
      expect(cue).toEqual([{
        line: anchor.line,
        rawLine: anchor.rawLine,
        textLine: anchor.textLine,
        code,
        video: code,
        kind: 'cutscene',
        wait: true,
        endBackgroundId: 9,
      }]);
    });
  });

  it('anchors the active installed Credits2 ending films at their exact compiled lines', () => {
    const expected: Record<string, (CutsceneAnchor & {
      code: string; wait: boolean; endBackgroundId: null;
    })[]> = {
      '-74-s-1.txt': [{
        story: '-74-s-1.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video2',
        wait: true,
        endBackgroundId: null,
      }],
      '-74-s-2.txt': [{
        story: '-74-s-2.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video3',
        wait: true,
        endBackgroundId: null,
      }],
      '-74-s-3.txt': [{
        story: '-74-s-3.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video1',
        wait: true,
        endBackgroundId: null,
      }],
      '-74-s-4.txt': [{
        story: '-74-s-4.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video2',
        wait: true,
        endBackgroundId: null,
      }],
      '-74-s-5.txt': [{
        story: '-74-s-5.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video3',
        wait: true,
        endBackgroundId: null,
      }],
      '-74-s-6.txt': [{
        story: '-74-s-6.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video4',
        wait: true,
        endBackgroundId: null,
      }],
      '-74-s-7.txt': [{
        story: '-74-s-7.txt',
        rawLine: 2,
        line: 12,
        textLine: 14,
        code: '202412Activity_Video4',
        wait: true,
        endBackgroundId: null,
      }],
      '-77-a-46.txt': [
        {
          story: '-77-a-46.txt',
          rawLine: 76,
          line: 296,
          textLine: null,
          code: '202509Activity_ED1',
          wait: true,
          endBackgroundId: null,
        },
      ],
      '-77-a-46-postcredits.txt': [
        {
          story: '-77-a-46-postcredits.txt',
          rawLine: 90,
          line: 56,
          textLine: null,
          code: '202509Activity_ED2',
          wait: true,
          endBackgroundId: null,
        },
      ],
    };
    Object.entries(expected).forEach(([story, anchors]) => {
      expect(getStoryPvCues(story), story).toEqual(anchors.map((anchor) => ({
        line: anchor.line,
        rawLine: anchor.rawLine,
        textLine: anchor.textLine,
        code: anchor.code,
        video: anchor.code,
        kind: 'cutscene',
        wait: anchor.wait,
        endBackgroundId: anchor.endBackgroundId,
      })));
    });
    // Audio-bearing native endings are PV cues (blocking, no endBG), while
    // the ink/noise effect rows stay outside getStoryPvCues().
    expect(getStoryPvCues('-44-a1-1-1.txt')).toEqual([]);
    expect(getStoryPvCues('-77-a-46.txt').map((cue) => cue.video))
      .toEqual(['202509Activity_ED1']);
    expect(getStoryPvCues('-77-a-46-postcredits.txt').map((cue) => cue.video))
      .toEqual(['202509Activity_ED2']);
  });

  it('keeps ink transitions, noise overlays and unused test prefabs out of PV cues', () => {
    expect(getStoryPvCues('-44-a1-1-1.txt')).toEqual([]);
    expect(getStoryVideoCues('-44-a1-1-1.txt')).toEqual([{
      line: 18,
      rawLine: 3,
      textLine: 20,
      code: 'AVG_ink1',
      video: 'ink1',
      kind: 'transition',
      wait: false,
      endBackgroundId: 9,
    }]);
    expect(getStoryPvCues('-58-1-a7.txt')).toEqual([]);
    expect(getStoryVideoCues('-58-1-a7.txt')).toEqual([{
      line: 706,
      rawLine: 218,
      textLine: 708,
      code: 'NoiseVideo',
      video: 'NoiseVideo',
      kind: 'overlay',
      wait: true,
      endBackgroundId: 183,
    }]);
    expect(getStoryVideoCues('memoir/127_1.txt')).toEqual([{
      line: 58,
      rawLine: 15,
      textLine: 60,
      code: 'NoiseVideo',
      video: 'NoiseVideo',
      kind: 'overlay',
      wait: false,
      endBackgroundId: 183,
    }]);
    expect(getStoryVideoCues('-48-1-0.txt').every(isStoryPvCue)).toBe(true);
    expect(getStoryVideoCues('-44-a1-1-1.txt').some(isStoryPvCue)).toBe(false);
    expect(STORY_VIDEO_CUE_DATA.videos.AVGVideo_Test01).toMatchObject({
      videoCode: 'GLN_GC_white', kind: 'test', endBackgroundId: 61,
    });
    expect(STORY_VIDEO_CUE_DATA.videos.AVG_ink5.kind).toBe('transition');
  });

  it('records the installed AVG movie durations, streams, and sound triggers', () => {
    expect(STORY_VIDEO_CUE_DATA.videos.DoomsdayClock01).toMatchObject({
      file: 'DoomsdayClock01.usm.bytes',
      width: 1280,
      height: 720,
      frames: 170,
      frameRate: '24/1',
      durationSeconds: 7.0833,
      embeddedAudio: null,
      prefabAudioTrigger: 'AVG_Bell_CountDown',
      playerLua: 'Scripts/AVGVideoPlayer80',
    });
    expect(STORY_VIDEO_CUE_DATA.videos.DoomsdayClock02).toMatchObject({
      frames: 122,
      durationSeconds: 5.0833,
      prefabAudioTrigger: 'AVG_Bell_CountDown_Reverse',
    });
    expect(STORY_VIDEO_CUE_DATA.videos.AllSeeingEye01).toMatchObject({
      frames: 121,
      durationSeconds: 5.0417,
      embeddedAudio: null,
      prefabAudioTrigger: 'UI_Omnivision_Eye_00',
      playerLua: 'Scripts/AVGVideoPlayer80',
      endBackgroundId: null,
    });
    expect(STORY_VIDEO_CUE_DATA.videos.NoiseVideo).toMatchObject({
      frames: 69,
      durationSeconds: 2.875,
      embeddedAudio: null,
      playerLua: 'Scripts/AVGVideoPlayer80',
      endBackgroundId: 183,
    });
    expect(STORY_VIDEO_CUE_DATA.videos.AVG_ink1).toMatchObject({
      videoCode: 'ink1',
      frames: 120,
      durationSeconds: 5,
      embeddedAudio: { codec: 'adpcm_adx', sampleRate: 48000, channels: 2 },
      prefabAudioTrigger: null,
      playerLua: 'Scripts/AVGVideoPlayer',
      endBackgroundId: 9,
    });
    expect(STORY_VIDEO_CUE_DATA.videos.AVG_ink6).toMatchObject({
      frames: 144, durationSeconds: 6,
    });
  });

  it('records the Credits2 ending films with preserved embedded audio and no prefab/endBG', () => {
    const credits2 = Object.fromEntries(
      Object.entries(STORY_VIDEO_CUE_DATA.videos)
        .filter(([, definition]) => definition.opcode === 'Credits2' && !definition.runtime),
    );
    expect(Object.keys(credits2).sort()).toEqual([
      '2023SpringEd_2',
      '202412Activity_ED', '202412Activity_Video1', '202412Activity_Video2',
      '202412Activity_Video3', '202412Activity_Video4',
      '202509Activity_ED1', '202509Activity_ED2',
    ]);
    Object.values(credits2).forEach((definition) => {
      expect(definition).toMatchObject({
        prefab: null,
        opcode: 'Credits2',
        kind: 'cutscene',
        file: `${definition.videoCode}.usm.bytes`,
        relativePath: `StreamingAssets/Res/Pc/${definition.videoCode}.usm.bytes`,
        container: 'CRI USM (CRID)',
        videoCodec: 'mpeg1video',
        width: 1280,
        height: 720,
        displayAspectRatio: '16:9',
        frameRate: '24/1',
        prefabAudioTrigger: null,
        playerLua: null,
        endBackgroundId: null,
      });
    });
    expect(credits2['202412Activity_ED']).toMatchObject({
      bytes: 105927168,
      frames: 5300,
      durationSeconds: 220.8333,
      embeddedAudio: {
        codec: 'hca', sampleRate: 48000, channels: 2, durationSeconds: 220.7787,
      },
    });
    expect(credits2['202509Activity_ED1']).toMatchObject({
      bytes: 114435328,
      frames: 5781,
      durationSeconds: 240.875,
      embeddedAudio: {
        codec: 'hca', sampleRate: 48000, channels: 2, durationSeconds: 240.8533,
      },
    });
    expect(credits2['202509Activity_ED2']).toMatchObject({
      frames: 509,
      durationSeconds: 21.2083,
      embeddedAudio: {
        codec: 'hca', sampleRate: 48000, channels: 2, durationSeconds: 21.184,
      },
    });
    // Video-only activity clips keep no fabricated audio stream metadata.
    expect(credits2['202412Activity_Video1']).toMatchObject({
      frames: 291, durationSeconds: 12.125, embeddedAudio: null,
    });
    expect(credits2['202412Activity_Video4']).toMatchObject({
      frames: 361, durationSeconds: 15.0417, embeddedAudio: null,
    });
    expect(credits2['202412Activity_Video2'].embeddedAudio).toMatchObject({
      codec: 'hca', sampleRate: 48000, channels: 2,
    });
    expect(credits2['202412Activity_Video3'].embeddedAudio).toMatchObject({
      codec: 'hca', sampleRate: 48000, channels: 2,
    });
  });

  it('records the three older Credits2 prefabs as native UI timelines, not movies', () => {
    const native = Object.fromEntries(
      Object.entries(STORY_VIDEO_CUE_DATA.videos)
        .filter(([, definition]) => definition.runtime === 'native-old-ed'),
    );
    expect(Object.keys(native).sort()).toEqual([
      '2021Summer_Credit', '2022Summer_Credit', '2022Winter_Credit',
    ]);
    const expected = {
      '2021Summer_Credit': ['-48-6-12.txt', 380, 119, 155.6833, 153],
      '2022Winter_Credit': ['-51-4-14.txt', 454, 131, 271.0833, 266],
      '2022Summer_Credit': ['-54-o-15.txt', 220, 58, 209.4993, 180],
    } as const;
    Object.entries(native).forEach(([code, definition]) => {
      const [story, line, rawLine, duration, endButton] = expected[code as keyof typeof expected];
      const cue = STORY_VIDEO_CUE_DATA.stories[story]?.find((item) => item.code === code);
      expect(cue).toMatchObject({
        line,
        rawLine,
        textLine: line,
        code,
        video: code,
        kind: 'cutscene',
        wait: true,
        endBackgroundId: null,
        runtime: 'native-old-ed',
      });
      expect(definition).toMatchObject({
        prefab: null,
        opcode: 'Credits2',
        videoCode: code,
        kind: 'cutscene',
        file: '',
        bytes: 0,
        embeddedAudio: null,
        prefabAudioTrigger: null,
        playerLua: null,
        endBackgroundId: null,
        runtime: 'native-old-ed',
        endingId: definition.endingId,
      });
      expect(definition.width).toBe(2048);
      expect(definition.height).toBe(1152);
      expect(definition.durationSeconds).toBe(duration);
      expect(definition.nativeTimeline).toMatchObject({
        endButtonTime: endButton,
        visibleEndSeconds: duration,
        songStart: { clock: expect.stringContaining('actual song') },
      });
      expect(mirroredLines(story)[line - 1]?.trim()).toBeTruthy();
    });
  });

  it('documents unresolved legacy Credits2 cues without fabricating definitions', () => {
    const unresolved = STORY_VIDEO_CUE_DATA.unresolvedCredits2;
    expect(unresolved).toHaveLength(1);
    expect(unresolved.map((cue) => [cue.story, cue.line, cue.rawLine, cue.textLine, cue.video]))
      .toEqual([
        ['-70-a-22.txt', 338, 95, 338, '202407Activity_Credit'],
      ]);
    unresolved.forEach((cue) => {
      expect(cue.reason).toContain('No exact-name USM installed');
      expect(mirroredLines(cue.story)[cue.line - 1]?.trim(), `${cue.story}:${cue.line}`)
        .toBeTruthy();
      expect(mirroredLines(cue.story)[cue.textLine - 1]).toMatch(/<p>.*<\/p>/);
      expect(STORY_VIDEO_CUE_DATA.videos[cue.video]).toBeUndefined();
      expect(findStoryVideoDefinition(cue.video)).toBeUndefined();
      expect(getStoryVideoCues(cue.story).some((mapped) => mapped.rawLine === cue.rawLine))
        .toBe(false);
    });
    const excluded = STORY_VIDEO_CUE_DATA.excludedTestCredits2;
    expect(excluded).toEqual([expect.objectContaining({
      story: '-99-1-1.txt',
      line: 26,
      rawLine: 7,
      textLine: 28,
      video: '2022Winter_Credit',
    })]);
    expect(excluded[0]?.reason).toContain('unused development Credits2 test file');
    expect(STORY_VIDEO_CUE_DATA.stories['-99-1-1.txt']).toBeUndefined();
    expect(getStoryVideoCues('-99-1-1.txt')).toEqual([]);
    // The development test file reuses a real native ending name, but its
    // unused script itself is never mapped or injected.
    expect(findStoryVideoDefinition('2022Winter_Credit')).toBeDefined();
  });

  it('resolves native endBackgroundId values to existing reader background assets', () => {
    expect(NATIVE_VIDEO_END_BACKGROUND_PATHS).toEqual({
      9: '/images/background/black.png',
      183: '/images/background/fullwhite.png',
    });
    expect(storyVideoEndBackgroundPath(9)).toBe('/images/background/black.png');
    expect(storyVideoEndBackgroundPath(183)).toBe('/images/background/fullwhite.png');
    expect(storyVideoEndBackgroundPath(null)).toBeNull();
    expect(storyVideoEndBackgroundPath(undefined)).toBeNull();
    // Id 61 belongs only to the unused AVGVideo_Test01 prefab.
    expect(storyVideoEndBackgroundPath(61)).toBeNull();
    expect(storyVideoEndBackground('DoomsdayClock01')).toBe('/images/background/black.png');
    expect(storyVideoEndBackground('ink2')).toBe('/images/background/black.png');
    expect(storyVideoEndBackground('NoiseVideo')).toBe('/images/background/fullwhite.png');
    expect(storyVideoEndBackground('AllSeeingEye01')).toBeNull();
    expect(storyVideoEndBackground('202412Activity_ED')).toBeNull();
    expect(storyVideoEndBackground('unknown')).toBeNull();
    expect(storyVideoEndBackground(null)).toBeNull();
    expect(findStoryVideoDefinition('ink1')?.prefab).toBe('AVG_ink1');
    const referencedBackgrounds = new Set<string>();
    Object.values(STORY_VIDEO_CUE_DATA.videos)
      .filter((definition) => definition.kind !== 'test')
      .forEach((definition) => {
        const path = storyVideoEndBackgroundPath(definition.endBackgroundId);
        if (definition.endBackgroundId === null) {
          expect(path, definition.videoCode).toBeNull();
          return;
        }
        expect(path, definition.videoCode).not.toBeNull();
        const file = resolve(process.cwd(), 'public', path!.replace(/^\//, ''));
        if (hasLocalImages) expect(existsSync(file), file).toBe(true);
        referencedBackgrounds.add(path!);
      });
    expect([...referencedBackgrounds].sort()).toEqual([
      '/images/background/black.png',
      '/images/background/fullwhite.png',
    ]);
  });

  it('normalizes mirror keys the same way as the existing cue injector', () => {
    expect(normalizeStoryKey('/public/stories/-48-1-0.txt')).toBe('-48-1-0.txt');
    expect(normalizeStoryKey('\\-48-1-0')).toBe('-48-1-0.txt');
    expect(getStoryVideoCues('public/stories/-48-1-0.txt')).toHaveLength(1);
    expect(getStoryVideoCues('-48-1-0')).toHaveLength(1);
    expect(getStoryVideoCues('missing.txt')).toEqual([]);
  });
});
