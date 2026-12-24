import {
  existsSync, readFileSync, readdirSync, statSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';
import {
  STORY_VIDEO_CUE_DATA,
  STORY_VIDEO_DEFINITIONS,
  type StoryVideoCue,
} from '../src/story/pvCues';
import {
  StoryVideoRuntime,
  isStoryVideoSkippable,
  isValidStoryVideoName,
  parseStoryVideoDirective,
  storyVideoSrc,
} from '../src/story/storyVideoRuntime';

const storiesDir = resolve(process.cwd(), 'public/stories');
const pvDir = resolve(process.cwd(), 'public/pv');
const allCues = Object.values(STORY_VIDEO_CUE_DATA.stories).flat();

function videoDirectiveFor(cue: StoryVideoCue): string {
  return `video:${cue.video}:${cue.kind}:${cue.wait ? '1' : '0'}`;
}

function effectPrefix(line: string): string[] | null {
  const match = /^:cg_effect\[([^\]]*)\] /.exec(line);
  return match ? match[1].split(';') : null;
}

function flushPromises(): Promise<void> {
  return new Promise((resolveFlush) => { setTimeout(resolveFlush, 0); });
}

describe('injected story-video directives', () => {
  it('emits one video directive on every mirrored cue line for all 34 cues', () => {
    let checked = 0;
    Object.entries(STORY_VIDEO_CUE_DATA.stories).forEach(([story, cues]) => {
      const source = readFileSync(resolve(storiesDir, story), 'utf8');
      const sourceLines = source.split('\n');
      const injectedLines = injectCgEffectTags(source, story).split('\n');
      expect(injectedLines).toHaveLength(sourceLines.length);
      const expectedByLine = new Map(cues.map((cue) => [cue.line, videoDirectiveFor(cue)]));

      injectedLines.forEach((line, index) => {
        const lineNumber = index + 1;
        const directives = effectPrefix(line);
        const videoDirectives = (directives ?? []).filter((entry) => entry.startsWith('video:'));
        const expected = expectedByLine.get(lineNumber);
        if (videoDirectives.length === 0 && expected === undefined) {
          return;
        }
        expect(videoDirectives, `${story}:${lineNumber}`)
          .toEqual(expected === undefined ? [] : [expected]);
        if (expected !== undefined) {
          expect(line.endsWith(sourceLines[index]), `${story}:${lineNumber} original line`)
            .toBe(true);
          checked += 1;
        }
      });
    });
    expect(checked).toBe(allCues.length);
    expect(checked).toBe(34);
  });

  it('injects cutscene, transition and overlay kinds with their native wait flags', () => {
    const cutscene = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-48-1-1.txt'), 'utf8'),
      '-48-1-1.txt',
    ).split('\n');
    expect(effectPrefix(cutscene[15])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:DoomsdayClock02:cutscene:1']);
    expect((effectPrefix(cutscene[14]) ?? []).some((entry) => entry.startsWith('video:')))
      .toBe(false);
    const eye = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-51-1-1.txt'), 'utf8'),
      'public/stories/-51-1-1.txt',
    ).split('\n');
    expect(effectPrefix(eye[11])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:AllSeeingEye01:cutscene:0']);
    const ink = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-44-a1-1-1.txt'), 'utf8'),
      '-44-a1-1-1.txt',
    ).split('\n');
    expect(effectPrefix(ink[17])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:ink1:transition:0']);
    const noise = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-58-1-a7.txt'), 'utf8'),
      '-58-1-a7.txt',
    ).split('\n');
    expect(effectPrefix(noise[707])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:NoiseVideo:overlay:1']);
  });
});

describe('story-video directive parsing', () => {
  it('round-trips every data cue name, kind and wait flag', () => {
    allCues.forEach((cue) => {
      expect(parseStoryVideoDirective(videoDirectiveFor(cue))).toEqual({
        video: cue.video,
        kind: cue.kind,
        wait: cue.wait,
      });
      expect(isValidStoryVideoName(cue.video)).toBe(true);
    });
    expect(allCues.filter((cue) => cue.kind === 'cutscene')).toHaveLength(11);
    expect(allCues.filter((cue) => cue.kind === 'transition')).toHaveLength(7);
    expect(allCues.filter((cue) => cue.kind === 'overlay')).toHaveLength(16);
  });

  it('restores each installed kind instead of collapsing it to cutscene', () => {
    expect(parseStoryVideoDirective('video:ink6:transition:0')).toEqual({
      video: 'ink6', kind: 'transition', wait: false,
    });
    expect(parseStoryVideoDirective('video:NoiseVideo:overlay:1')).toEqual({
      video: 'NoiseVideo', kind: 'overlay', wait: true,
    });
    expect(parseStoryVideoDirective('video:AllSeeingEye04:cutscene:0')).toEqual({
      video: 'AllSeeingEye04', kind: 'cutscene', wait: false,
    });
    // Unknown kinds fail closed to the muted cutscene presentation.
    expect(parseStoryVideoDirective('video:ink1:garbage:0')?.kind).toBe('cutscene');
    // Only the literal '0' is non-blocking; a missing wait cannot let a movie
    // race past its following lines.
    expect(parseStoryVideoDirective('video:DoomsdayClock01:cutscene:1')?.wait).toBe(true);
    expect(parseStoryVideoDirective('video:DoomsdayClock01:cutscene:0')?.wait).toBe(false);
    expect(parseStoryVideoDirective('video:DoomsdayClock01:cutscene')?.wait).toBe(true);
  });

  it('accepts every installed videoCode and rejects path-like or suffixed names', () => {
    Object.values(STORY_VIDEO_DEFINITIONS).forEach((definition) => {
      expect(definition.videoCode).not.toContain('.usm');
      expect(definition.file).toBe(`${definition.videoCode}.usm.bytes`);
      expect(isValidStoryVideoName(definition.videoCode)).toBe(true);
    });
    const rejected = [
      'video::cutscene:1',
      'video:AllSeeingEye01.usm.bytes:cutscene:0',
      'video:AllSeeingEye01.mp4:cutscene:0',
      'video:../AllSeeingEye01:cutscene:0',
      'video:..\\AllSeeingEye01:cutscene:0',
      'video:pv/AllSeeingEye01:cutscene:0',
      'video:All Seeing Eye:cutscene:0',
      'video:ink-1:transition:0',
      'video:ink1:extra:transition:0',
      'video:ink1\u0000:transition:0',
      'video:\u00e9ye:cutscene:0',
    ];
    rejected.forEach((entry) => {
      expect(parseStoryVideoDirective(entry), entry).toBeNull();
    });
    expect(parseStoryVideoDirective('common_fx:CJ_rain:1')).toBeNull();
    expect(parseStoryVideoDirective('video')).toBeNull();
  });
});

describe('mirrored /pv media mapping', () => {
  it('maps every cue videoCode to an existing non-empty /pv/<video>.mp4 file', () => {
    allCues.forEach((cue) => {
      expect(storyVideoSrc(cue.video)).toBe(`/pv/${cue.video}.mp4`);
      const file = resolve(pvDir, `${cue.video}.mp4`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1024);
      const header = readFileSync(file).subarray(0, 12);
      expect(header.subarray(4, 8).toString('latin1'), `${cue.video}.mp4 ftyp`).toBe('ftyp');
    });
  });

  it('ships exactly the 18 non-test installed movies as H.264 MP4 mirrors', () => {
    const expected = Object.values(STORY_VIDEO_DEFINITIONS)
      .filter((definition) => definition.kind !== 'test')
      .map((definition) => `${definition.videoCode}.mp4`)
      .sort();
    const mirrored = readdirSync(pvDir).filter((name) => name.endsWith('.mp4')).sort();
    expect(expected).toHaveLength(18);
    expect(mirrored).toEqual(expected);
    // AVGVideo_Test01 is a documented test prefab and intentionally has no mirror.
    expect(STORY_VIDEO_DEFINITIONS.AVGVideo_Test01).toMatchObject({
      videoCode: 'GLN_GC_white', kind: 'test',
    });
    expect(expected).not.toContain('GLN_GC_white.mp4');
  });

  it('advertises Skip only for movies longer than five seconds', () => {
    const cutscenes = allCues.filter((cue) => cue.kind === 'cutscene');
    cutscenes.forEach((cue) => {
      expect(isStoryVideoSkippable(cue.video, STORY_VIDEO_DEFINITIONS), cue.video).toBe(true);
    });
    expect(isStoryVideoSkippable('NoiseVideo', STORY_VIDEO_DEFINITIONS)).toBe(false);
    expect(isStoryVideoSkippable('ink1', STORY_VIDEO_DEFINITIONS)).toBe(false);
    expect(isStoryVideoSkippable('ink6', STORY_VIDEO_DEFINITIONS)).toBe(true);
    expect(isStoryVideoSkippable('unknown', STORY_VIDEO_DEFINITIONS)).toBe(false);
    expect(isStoryVideoSkippable(null, STORY_VIDEO_DEFINITIONS)).toBe(false);
  });
});

describe('story-video waiting gate runtime', () => {
  it('starts idle and ignores malformed directives', () => {
    const runtime = new StoryVideoRuntime();
    expect(runtime.active).toBeNull();
    expect(runtime.waiting).toBe(false);
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.startFromDirective('video:../../evil.mp4:cutscene:1')).toBeNull();
    expect(runtime.active).toBeNull();
    expect(() => runtime.finish()).not.toThrow();
    expect(runtime.active).toBeNull();
  });

  it('keeps AllSeeingEye non-blocking while its opaque overlay is active', async () => {
    const runtime = new StoryVideoRuntime();
    const request = runtime.startFromDirective('video:AllSeeingEye01:cutscene:0');
    expect(request).toEqual({ video: 'AllSeeingEye01', kind: 'cutscene', wait: false });
    expect(runtime.active).toEqual(request);
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.waiting).toBe(false);

    // nextLine() must not await anything for wait=0: the tagged line commits
    // while the movie is still up.
    const committed: string[] = [];
    if (runtime.blocksNextLine) {
      await runtime.wait();
    }
    committed.push('...');
    expect(committed).toEqual(['...']);
    expect(runtime.active?.video).toBe('AllSeeingEye01');
    // Reset/unmount still has to tear the non-blocking overlay down even
    // though no waiter exists.
    runtime.finish();
    expect(runtime.active).toBeNull();
    expect(runtime.waiting).toBe(false);
  });

  it('holds a DoomsdayClock wait=1 line until finish releases it exactly once', async () => {
    const runtime = new StoryVideoRuntime();
    runtime.startFromDirective('video:DoomsdayClock02:cutscene:1');
    expect(runtime.blocksNextLine).toBe(true);

    let releases = 0;
    const committed: string[] = [];
    const pending = (async () => {
      const wait = runtime.wait();
      expect(runtime.waiting).toBe(true);
      expect(runtime.wait()).toBe(wait);
      wait.then(() => { releases += 1; });
      await wait;
      committed.push('...');
    })();
    await flushPromises();
    expect(releases).toBe(0);
    expect(committed).toEqual([]);
    expect(runtime.active?.video).toBe('DoomsdayClock02');

    runtime.finish();
    await pending;
    expect(releases).toBe(1);
    expect(committed).toEqual(['...']);
    expect(runtime.active).toBeNull();
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.waiting).toBe(false);

    // Repeated close signals from late events are harmless.
    runtime.finish();
    runtime.finish();
    await flushPromises();
    expect(releases).toBe(1);
    expect(committed).toEqual(['...']);
  });

  it('does not leave a stale completion behind when a movie errors before the gate', async () => {
    const runtime = new StoryVideoRuntime();
    runtime.startFromDirective('video:DoomsdayClock01:cutscene:1');
    // The error/ended event can arrive before nextLine reaches wait().
    runtime.finish();
    expect(runtime.blocksNextLine).toBe(false);

    runtime.startFromDirective('video:DoomsdayClock03:cutscene:1');
    let secondReleased = false;
    const second = runtime.wait().then(() => { secondReleased = true; });
    await flushPromises();
    expect(secondReleased).toBe(false);
    runtime.finish();
    await second;
    expect(secondReleased).toBe(true);
  });

  it('uses a fresh gate for the next blocking movie after close', async () => {
    const runtime = new StoryVideoRuntime();
    const checkFreshGate = async (video: string) => {
      runtime.startFromDirective(`video:${video}:cutscene:1`);
      let released = false;
      const wait = runtime.wait().then(() => { released = true; });
      await flushPromises();
      expect(released).toBe(false);
      runtime.finish();
      await wait;
      expect(released).toBe(true);
      expect(runtime.waiting).toBe(false);
    };
    await checkFreshGate('DoomsdayClock01');
    await checkFreshGate('DoomsdayClock04');
  });

  it('deduplicates start audio per movie and resets it on close', () => {
    const runtime = new StoryVideoRuntime();
    runtime.startFromDirective('video:NoiseVideo:overlay:1');
    expect(runtime.claimAudioTriggers('NoiseVideo')).toBe(true);
    expect(runtime.claimAudioTriggers('NoiseVideo')).toBe(false);
    expect(runtime.claimAudioTriggers('DoomsdayClock02')).toBe(true);
    runtime.finish();
    expect(runtime.active).toBeNull();
    expect(runtime.claimAudioTriggers('DoomsdayClock02')).toBe(true);
    // Same reset path also clears the shared prefab-audio dedupe for common_fx.
    expect(runtime.claimAudioTriggers('CJ_fire')).toBe(true);
    runtime.finish();
    expect(runtime.claimAudioTriggers('CJ_fire')).toBe(true);
  });
});
