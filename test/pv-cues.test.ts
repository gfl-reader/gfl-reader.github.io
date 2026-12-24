import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  STORY_VIDEO_CUE_DATA,
  getStoryPvCues,
  getStoryVideoCues,
  isStoryPvCue,
  normalizeStoryKey,
} from '../src/story/pvCues';

const storiesDir = resolve(process.cwd(), 'public/stories');

function mirroredLines(story: string): string[] {
  return readFileSync(resolve(storiesDir, story), 'utf8').split('\n');
}

interface CutsceneAnchor {
  story: string;
  rawLine: number;
  line: number;
  textLine: number;
}

describe('native AVG story video cues', () => {
  it('accounts for every confirmed raw AVG movie-triggering common_effect', () => {
    const all = Object.values(STORY_VIDEO_CUE_DATA.stories).flat();
    expect(STORY_VIDEO_CUE_DATA.counts).toEqual({
      totalCues: 34,
      stories: 27,
      distinctVideosUsed: 17,
      cutsceneCues: 11,
      cutsceneStories: 11,
      transitionCues: 7,
      overlayCues: 16,
      installedAvgVideoPrefabs: 19,
    });
    expect(all).toHaveLength(34);
    expect(all.filter((cue) => cue.kind === 'cutscene')).toHaveLength(11);
    expect(all.filter((cue) => cue.kind === 'transition')).toHaveLength(7);
    expect(all.filter((cue) => cue.kind === 'overlay')).toHaveLength(16);
    expect(new Set(all.map((cue) => cue.video))).toHaveLength(17);
    expect(Object.keys(STORY_VIDEO_CUE_DATA.videos)).toHaveLength(19);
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
        expect(definition.file).toBe(`${cue.video}.usm.bytes`);
        expect(typeof cue.wait).toBe('boolean');
      });
    });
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
        story: '-48-6-12.txt', rawLine: 129, line: 420, textLine: 422,
      },
    };
    Object.entries(expected).forEach(([code, anchor]) => {
      const cue = getStoryPvCues(anchor.story);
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
      line: 708,
      rawLine: 218,
      textLine: 710,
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

  it('normalizes mirror keys the same way as the existing cue injector', () => {
    expect(normalizeStoryKey('/public/stories/-48-1-0.txt')).toBe('-48-1-0.txt');
    expect(normalizeStoryKey('\\-48-1-0')).toBe('-48-1-0.txt');
    expect(getStoryVideoCues('public/stories/-48-1-0.txt')).toHaveLength(1);
    expect(getStoryVideoCues('-48-1-0')).toHaveLength(1);
    expect(getStoryVideoCues('missing.txt')).toEqual([]);
  });
});
