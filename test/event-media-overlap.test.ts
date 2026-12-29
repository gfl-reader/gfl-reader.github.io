import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { chapters } from '../src/story/chapterData';
import {
  allEventMediaForChapter,
  eventEndLinks,
  eventMediaByKey,
  eventStartLinks,
  finaleMediaLinks,
  type EventMediaLink,
} from '../src/story/eventMedia';
import { navigation } from '../src/story/navigation';
import {
  STORY_VIDEO_CUES_BY_STORY,
  STORY_VIDEO_DEFINITIONS,
  getStoryVideoCues,
  normalizeStoryKey,
  type StoryVideoCue,
} from '../src/story/pvCues';
import { injectCgEffectTags } from '../src/story/cgEffects';
import {
  StoryVideoRuntime,
  isEmbeddedStoryMedia,
  isNativeStoryVideo,
} from '../src/story/storyVideoRuntime';

const storiesDir = resolve(process.cwd(), 'public/stories');
const allChapterList = Object.values(chapters).flat();
// Catalog chapters that own at least one boundary event PV/ED link. The
// standalone Finale PV and the memoir cue (Type 79) have no event chapter.
const configuredChapters = allChapterList
  .filter((chapter) => allEventMediaForChapter(chapter.name).length > 0)
  .map((chapter) => chapter.name);

function configuredEventLinks(): EventMediaLink[] {
  const links = [
    ...Object.keys(
      JSON.parse(readFileSync('src/data/event-media.json', 'utf8')) as Record<string, unknown>,
    ).flatMap((chapter) => allEventMediaForChapter(chapter)),
    ...finaleMediaLinks(),
  ];
  return [...new Map(links.map((link) => [link.key, link])).values()];
}

function chapterStoryFiles(chapterName: string): string[] {
  const chapter = allChapterList.find((item) => item.name === chapterName);
  expect(chapter, chapterName).toBeDefined();
  return chapter!.stories.flatMap(
    (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
  );
}

function effectPrefix(line: string): string[] | null {
  const match = /^:cg_effect\[([^\]]*)\] /.exec(line);
  return match ? match[1].split(';') : null;
}

function videoDirectiveFor(cue: StoryVideoCue): string {
  return `video:${cue.video}:${cue.kind}:${cue.wait ? '1' : '0'}`;
}

function findEmbeddedLink(chapterName: string, kind: 'pv' | 'song'): EventMediaLink {
  const links = kind === 'pv' ? eventStartLinks(chapterName) : eventEndLinks(chapterName);
  const link = links[0];
  expect(link, `${chapterName} ${kind}`).toBeDefined();
  return link!;
}

interface OverlapSummary {
  videos: string[];
  kinds: Record<string, number>;
  cueFiles: string[];
}

function flushPromises(): Promise<void> {
  return new Promise((resolveFlush) => { setTimeout(resolveFlush, 0); });
}

describe('event PV/ED boundaries vs native in-chapter PV cues', () => {
  it('audits the overlapping event chapters without merging either source', () => {
    // These event chapters own both a boundary YouTube PV/ED and native AVG
    // in-chapter movies. They are different media at different positions.
    const overlaps: Record<string, {
      videos: string[];
      kinds: Record<string, number>;
      cueFiles: string[];
    }> = {
      'EP. 11.75 Shattered Connexion': {
        videos: ['M4OGAScutin'],
        kinds: { cutscene: 1 },
        cueFiles: ['-33-42-1first.txt'],
      },
      'EP. 13.5 Mirror Stage': {
        videos: ['ink1', 'ink2', 'ink3', 'ink4', 'ink4', 'ink6'],
        kinds: { transition: 6 },
        cueFiles: [
          '-44-a1-1-1.txt', '-44-a2-1.txt', '-44-a2-5-2.txt',
          '-44-a3-2-2.txt', '-44-a3-3.txt', '-44-a4-4.txt',
        ],
      },
      'EP. 13.75 Poincaré Recurrence': {
        videos: [
          'DoomsdayClock01', 'DoomsdayClock02', 'DoomsdayClock03',
          'DoomsdayClock04', 'DoomsdayClock05', 'DoomsdayClock06', '2021Summer_Credit',
          'DoomsdayClock07',
        ],
        kinds: { cutscene: 8 },
        cueFiles: [
          '-48-1-0.txt', '-48-1-1.txt', '-48-1-14.txt', '-48-2-15.txt',
          '-48-3-14.txt', '-48-4-13.txt', '-48-6-12.txt',
          '-48-6-12-postcredits.txt',
        ],
      },
      'EP. 13.8 Fixed Point': {
        videos: [
          'AllSeeingEye01', 'AllSeeingEye02', 'AllSeeingEye03', 'AllSeeingEye04',
          '2022Winter_Credit',
        ],
        kinds: { cutscene: 5 },
        cueFiles: [
          '-51-1-1.txt', '-51-2-1.txt', '-51-3-1.txt', '-51-4-1.txt',
          '-51-4-14.txt',
        ],
      },
      'EP. 13.9 Longitudinal Strain': {
        videos: ['2022Summer_Credit'],
        kinds: { cutscene: 1 },
        cueFiles: ['-54-o-15.txt'],
      },
      'EP. 14 Slow Shock': {
        videos: [
          'NoiseVideo', 'NoiseVideo', 'NoiseVideo', 'NoiseVideo', 'ink2',
          'NoiseVideo', '2023SpringEd_2',
          'NoiseVideo', 'NoiseVideo', 'NoiseVideo', 'NoiseVideo', 'NoiseVideo',
          'NoiseVideo', 'NoiseVideo', 'NoiseVideo', 'NoiseVideo', 'NoiseVideo',
        ],
        kinds: { cutscene: 1, transition: 1, overlay: 15 },
        cueFiles: [
          '-58-start.txt', '-58-1-a7.txt', '-58-1-b6.txt', '-58-1-c8.txt',
          '-58-1-d2.txt', '-58-1-d7.txt', '-58-3-f20.txt',
          '-58-s3-2.txt', '-58-s3-4.txt', '-58-s6.txt',
        ],
      },
      'EP. 15.6 Convolutional Kernel': {
        videos: [
          '202412Activity_Video2', '202412Activity_Video3', '202412Activity_Video1',
          '202412Activity_Video2', '202412Activity_Video3', '202412Activity_Video4',
          '202412Activity_Video4',
        ],
        kinds: { cutscene: 7 },
        cueFiles: [
          '-74-s-1.txt', '-74-s-2.txt', '-74-s-3.txt', '-74-s-4.txt',
          '-74-s-5.txt', '-74-s-6.txt', '-74-s-7.txt',
        ],
      },
      'EP. 15.9 Quantum Fluctuation': {
        videos: ['202509Activity_ED1', '202509Activity_ED2'],
        kinds: { cutscene: 2 },
        cueFiles: ['-77-a-46.txt', '-77-a-46-postcredits.txt'],
      },
    };
    const actualOverlaps: Record<string, OverlapSummary> = {};
    configuredChapters.forEach((chapterName) => {
      const files = chapterStoryFiles(chapterName);
      const cueFiles = files.filter((file) => getStoryVideoCues(file).length > 0);
      const cues = cueFiles.flatMap((file) => [...getStoryVideoCues(file)]);
      if (cues.length === 0) {
        return;
      }
      const kinds: Record<string, number> = {};
      cues.forEach((cue) => {
        kinds[cue.kind] = (kinds[cue.kind] ?? 0) + 1;
      });
      actualOverlaps[chapterName] = {
        videos: cues.map((cue) => cue.video),
        kinds,
        cueFiles,
      };
    });
    expect(actualOverlaps).toEqual(overlaps);
    // The remaining native cue story (memoir) is outside event media chapters.
    expect(Object.keys(STORY_VIDEO_CUES_BY_STORY)).toHaveLength(41);
  });

  it('keeps event media keys out of story keys and native cue tables', () => {
    const storyKeys = new Set(navigation.getAllKeys());
    const links = configuredEventLinks();
    expect(links.length).toBeGreaterThan(20);
    links.forEach((link) => {
      expect(link.key.startsWith('event-media:')).toBe(true);
      expect(storyKeys.has(link.key), link.key).toBe(false);
      expect(navigation.getEntry(link.key), link.key).toBeUndefined();
      expect(eventMediaByKey(link.key)).toBe(link);
      expect(getStoryVideoCues(link.key)).toEqual([]);
      expect(STORY_VIDEO_CUES_BY_STORY[link.key]).toBeUndefined();
      expect(normalizeStoryKey(link.key)).not.toBe(link.key);
      // Event nodes are hosted YouTube links, not local /pv native movie stems.
      expect(link.url).toMatch(/^https:\/\/(www\.)?youtube\.com\/watch\?v=/);
      expect(link.url).not.toContain('/pv/');
    });
    // Every native cue story remains a real story elsewhere in the reader.
    Object.keys(STORY_VIDEO_CUES_BY_STORY).forEach((story) => {
      expect(storyKeys.has(story), story).toBe(true);
      expect(eventMediaByKey(story)).toBeUndefined();
      expect(eventMediaByKey(normalizeStoryKey(story))).toBeUndefined();
    });
  });

  it('never injects event PV/ED nodes onto story lines that carry native cues', () => {
    configuredChapters.forEach((chapterName) => {
      const chapter = allChapterList.find((item) => item.name === chapterName);
      if (!chapter) {
        return;
      }
      const files = chapter.stories.flatMap(
        (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
      );
      const eventKeys = allEventMediaForChapter(chapterName).map((link) => link.key);
      const eventUrls = allEventMediaForChapter(chapterName).map((link) => link.url);
      files.forEach((file) => {
        if (getStoryVideoCues(file).length === 0) {
          return;
        }
        const source = readFileSync(resolve(storiesDir, file), 'utf8');
        // The mirrored script itself must never contain event media nodes/URLs.
        eventKeys.forEach((key) => expect(source).not.toContain(key));
        eventUrls.forEach((url) => expect(source).not.toContain(url));
        const injectedLines = injectCgEffectTags(source, file).split('\n');
        const expectedByLine = new Map(
          getStoryVideoCues(file)
            .filter((cue) => !cue.afterStory)
            .map((cue) => [cue.line, videoDirectiveFor(cue)]),
        );
        let seen = 0;
        injectedLines.forEach((line, index) => {
          const lineNumber = index + 1;
          const videoDirectives = (effectPrefix(line) ?? [])
            .filter((entry) => entry.startsWith('video:'));
          const expected = expectedByLine.get(lineNumber);
          expect(videoDirectives, `${chapterName} ${file}:${lineNumber}`)
            .toEqual(expected === undefined ? [] : [expected]);
          if (expected !== undefined) {
            seen += 1;
            // Only native AVG movie stems are injected, never an event key/URL.
            expect(videoDirectives[0]).toMatch(/^video:[A-Za-z0-9_]+:(cutscene|transition|overlay):[01]$/);
            expect(videoDirectives[0]).not.toContain('event-media');
            expect(videoDirectives[0]).not.toContain('http');
          }
          expect(line).not.toContain('event-media:');
          expect(line).not.toContain('youtube.com');
          expect(line).not.toContain('youtu.be');
        });
        expect(seen).toBe(getStoryVideoCues(file).filter((cue) => !cue.afterStory).length);
      });
    });
  });

  it('keeps native cue videos distinct from hosted event media URLs and ids', () => {
    const eventUrls = new Set(configuredEventLinks().map((link) => link.url));
    Object.values(STORY_VIDEO_DEFINITIONS).forEach((definition) => {
      expect(definition.videoCode).not.toMatch(/^https?:/);
      expect(eventUrls.has(definition.videoCode)).toBe(false);
      expect(definition.file).not.toContain('event-media');
    });
    // Same-event start PV and ending ED stay separate nodes, even when both are present.
    const mirror = allEventMediaForChapter('EP. 13.5 Mirror Stage');
    expect(mirror.map((link) => [link.start, link.kind, link.kindIndex])).toEqual([
      [true, 'pv', 0], [true, 'pv', 1], [false, 'song', 0],
    ]);
    expect(new Set(mirror.map((link) => link.key)).size).toBe(mirror.length);
    expect(new Set(configuredEventLinks().map((link) => link.key)).size)
      .toBe(configuredEventLinks().length);
  });
});

describe('shared story-video runtime for native and hosted event media', () => {
  it('hosts an event PV/ED without creating a native wait gate', async () => {
    const runtime = new StoryVideoRuntime();
    const link = findEmbeddedLink('EP. 13.75 Poincaré Recurrence', 'pv');
    const embedded = runtime.startEmbeddedMedia(link);
    expect(embedded).toEqual({
      key: link.key, title: link.title, label: link.label, kind: link.kind, url: link.url,
    });
    expect(runtime.embedded).toEqual(embedded);
    expect(runtime.active).toBeNull();
    expect(runtime.media).toEqual(embedded);
    expect(runtime.isIdle).toBe(false);
    expect(isEmbeddedStoryMedia(runtime.media!)).toBe(true);
    expect(isNativeStoryVideo(runtime.media!)).toBe(false);
    // Hosted event media is standalone: it never blocks story lines or resolves waits.
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.waiting).toBe(false);
    await flushPromises();
    expect(runtime.blocksNextLine).toBe(false);
    runtime.finish();
    expect(runtime.embedded).toBeNull();
    expect(runtime.active).toBeNull();
    expect(runtime.media).toBeNull();
    expect(runtime.isIdle).toBe(true);
  });

  it('releases an active native wait once when a hosted event replaces it', async () => {
    const runtime = new StoryVideoRuntime();
    runtime.startFromDirective('video:DoomsdayClock02:cutscene:1');
    expect(runtime.blocksNextLine).toBe(true);
    let releases = 0;
    const waiting = runtime.wait().then(() => { releases += 1; });
    await flushPromises();
    expect(releases).toBe(0);
    runtime.startEmbeddedMedia(findEmbeddedLink('EP. 13.8 Fixed Point', 'pv'));
    await waiting;
    expect(releases).toBe(1);
    expect(runtime.active).toBeNull();
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.waiting).toBe(false);
    expect(runtime.embedded?.kind).toBe('pv');
    // Late close events are still idempotent and do not re-release.
    runtime.finish();
    runtime.finish();
    await flushPromises();
    expect(releases).toBe(1);
  });

  it('keeps native cutscene wait/skip behaviour after hosted media closes', async () => {
    const runtime = new StoryVideoRuntime();
    runtime.startEmbeddedMedia(findEmbeddedLink('EP. 13.75 Poincaré Recurrence', 'song'));
    expect(runtime.embedded?.kind).toBe('song');
    expect(runtime.blocksNextLine).toBe(false);
    runtime.finish();
    // Next native in-chapter cutscene uses the untouched native path.
    const request = runtime.startFromDirective('video:DoomsdayClock03:cutscene:1');
    expect(request).toEqual({ video: 'DoomsdayClock03', kind: 'cutscene', wait: true });
    expect(runtime.media).toEqual(request);
    expect(isNativeStoryVideo(runtime.media!)).toBe(true);
    expect(runtime.blocksNextLine).toBe(true);
    let releases = 0;
    const waiting = runtime.wait().then(() => { releases += 1; });
    await flushPromises();
    expect(releases).toBe(0);
    // User skip / ended / error all call finish() exactly like StoryTeller does.
    runtime.finish();
    await waiting;
    expect(releases).toBe(1);
    expect(runtime.active).toBeNull();
    expect(runtime.embedded).toBeNull();
    expect(runtime.blocksNextLine).toBe(false);
    // A non-blocking native cutscene stays active without a gate.
    runtime.startFromDirective('video:AllSeeingEye01:cutscene:0');
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.waiting).toBe(false);
    runtime.finish();
  });

  it('keeps hosted event nodes non-blocking alongside non-blocking native inserts', async () => {
    const runtime = new StoryVideoRuntime();
    runtime.startFromDirective('video:ink1:transition:0');
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.waiting).toBe(false);
    runtime.startEmbeddedMedia(findEmbeddedLink('EP. 13.5 Mirror Stage', 'pv'));
    // One overlay owner: starting hosted media supersedes the native insert.
    expect(runtime.active).toBeNull();
    expect(runtime.embedded?.key).toBe(findEmbeddedLink('EP. 13.5 Mirror Stage', 'pv').key);
    expect(runtime.blocksNextLine).toBe(false);
    await flushPromises();
    runtime.finish();
    expect(runtime.isIdle).toBe(true);
  });
});
