import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  IN_GAME_ED_MARKERS, findInGameEdMarker, getInGameEdMarkers,
  injectInGameEdMarkerTags,
} from '../src/story/inGameEdMarkers';
import {
  STORY_VIDEO_CUE_DATA, getStoryVideoCues,
} from '../src/story/pvCues';
import { eventEndLinks } from '../src/story/eventMedia';
import { StoryVideoRuntime } from '../src/story/storyVideoRuntime';

const read = (path: string) => fs.readFileSync(path, 'utf8');
const simulator = read('src/components/simulator/StorySimulator.vue');
const teller = read('src/components/viewer/StoryTeller.vue');
const videoLayer = read('src/components/viewer/StoryVideoLayer.vue');

describe('local markers for missing in-game ending films', () => {
  test('no pending markers remain after the three older Credits2 endings were recovered', () => {
    expect(IN_GAME_ED_MARKERS).toEqual([]);
    expect(findInGameEdMarker('202407Activity_Credit')).toBeUndefined();
    expect(getInGameEdMarkers('-70-a-22.txt')).toEqual([]);
    expect(STORY_VIDEO_CUE_DATA.unresolvedCredits2.map((cue) => cue.video))
      .toEqual(['202407Activity_Credit']);
    // The three recovered endings no longer receive local status-card tags.
    ['-48-6-12.txt', '-51-4-14.txt', '-54-o-15.txt'].forEach((story) => {
      expect(findInGameEdMarker(story)).toBeUndefined();
      expect(getInGameEdMarkers(story)).toEqual([]);
      const unresolved = STORY_VIDEO_CUE_DATA.unresolvedCredits2
        .some((cue) => cue.story === story);
      expect(unresolved).toBe(false);
    });
    expect(getInGameEdMarkers('public/stories-cn/-48-6-12.txt')).toEqual([]);
    expect(getInGameEdMarkers('-74-a-38.txt')).toEqual([]);
    const recoveredSource = read('public/stories/-48-6-12.txt');
    expect(injectInGameEdMarkerTags(recoveredSource, '-48-6-12.txt')).toBe(recoveredSource);
  });

  test('hosted YouTube Event ED links remain separate and untouched', () => {
    const expectedLinks: Record<string, string> = {
      'EP. 13.75 Poincaré Recurrence': 'https://www.youtube.com/watch?v=qRpIoanxNp0',
      'EP. 13.8 Fixed Point': 'https://www.youtube.com/watch?v=-B1QmRolqc0',
      'EP. 13.9 Longitudinal Strain': 'https://www.youtube.com/watch?v=VoWvzCecyWg',
      'EP. 14 Slow Shock': 'https://www.youtube.com/watch?v=w6nmtr-bgAY',
      'EP. 15.3 Zero Charge': 'https://www.youtube.com/watch?v=OIp7ivwFUjU',
      'EP. 15.6 Convolutional Kernel': 'https://www.youtube.com/watch?v=8suwMsMSAOk',
    };
    Object.entries(expectedLinks).forEach(([chapter, url]) => {
      expect(eventEndLinks(chapter).map((link) => link.url)).toEqual([url]);
    });
  });

  test('Convolutional Kernel no longer injects or ships its local ED film', () => {
    expect(getStoryVideoCues('-74-a-38.txt')).toEqual([]);
    expect(fs.existsSync('public/pv/202412Activity_ED.mp4')).toBe(false);
    // The activity-film archive definition is retained like other unused film
    // definitions, but it is no longer an active story cue.
    expect(STORY_VIDEO_CUE_DATA.videos['202412Activity_ED']?.opcode).toBe('Credits2');
    expect(Object.values(STORY_VIDEO_CUE_DATA.stories).flat().some(
      (cue) => cue.video === '202412Activity_ED',
    )).toBe(false);
  });

  test('the marker is a real local blocking overlay, not a missing video request', async () => {
    const runtime = new StoryVideoRuntime();
    const marker = {
      asset: 'SyntheticTest_Credit',
      chapter: 'Local test',
      title: 'Local test ending marker',
      story: '-99-test.txt',
      line: 6,
      rawLine: 1,
    };
    const active = runtime.startEndingMarker(marker);
    expect(active).toMatchObject({
      key: `ed-marker:${marker.asset}`,
      kind: 'ending-marker',
      asset: marker.asset,
      title: marker.title,
      chapter: marker.chapter,
      reason: 'In-game ED video not available locally yet',
    });
    expect(runtime.endingMarker).toEqual(active);
    expect(runtime.active).toBeNull();
    expect(runtime.embedded).toBeNull();
    expect(runtime.media).toEqual(active);
    expect(runtime.isIdle).toBe(false);
    expect(runtime.blocksNextLine).toBe(true);
    let released = false;
    const waiting = runtime.wait().then(() => { released = true; });
    expect(runtime.waiting).toBe(true);
    runtime.finish();
    await waiting;
    expect(released).toBe(true);
    expect(runtime.endingMarker).toBeNull();
    expect(runtime.media).toBeNull();
    expect(runtime.isIdle).toBe(true);
    expect(runtime.blocksNextLine).toBe(false);
  });

  test('reader compiles baked scripts in both languages and renders the local status card', () => {
    expect(simulator).toContain("const { compileMarkdown } = await import('../../story/compiler');");
    expect(simulator).toContain('chunk.value = await compileMarkdown(readableMarkdown);');
    expect(simulator).not.toContain('annotateStory');
    ['public/stories/-48-6-12.txt', 'public/stories-cn/-48-6-12.txt'].forEach((script) => {
      expect(read(script)).not.toContain('ed-marker:');
    });
    expect(teller).toContain("kind.startsWith('ed-marker:')");
    expect(teller).toContain('videoRuntime.startEndingMarker(marker)');
    expect(teller).toContain('videoRuntime.endingMarker !== null');
    expect(videoLayer).toContain(
      'const endingMarker = computed(() => props.runtime.endingMarker);',
    );
    expect(videoLayer).toContain('v-else-if="endingMarker"');
    expect(videoLayer).toContain('{{ endingMarker.title }}');
    expect(videoLayer).toContain('{{ endingMarker.reason }}');
    expect(videoLayer).toContain('LOCAL ED MARKER');
    expect(videoLayer).toContain("finish('skip');");
    expect(videoLayer).toContain("'Continue past ED marker'");
  });
});
