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
import { BOSS_CUTIN_DEFINITIONS } from '../src/story/bossCutins';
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
  it('emits one video directive on every line-anchored cue (47 of 48 cues)', () => {
    let checked = 0;
    Object.entries(STORY_VIDEO_CUE_DATA.stories).forEach(([story, cues]) => {
      const source = readFileSync(resolve(storiesDir, story), 'utf8');
      const sourceLines = source.split('\n');
      const injectedLines = injectCgEffectTags(source, story).split('\n');
      expect(injectedLines).toHaveLength(sourceLines.length);
      const expectedByLine = new Map(
        cues.filter((cue) => !cue.afterStory).map((cue) => [cue.line, videoDirectiveFor(cue)]),
      );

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
    expect(checked).toBe(47);
    expect(allCues).toHaveLength(48);
    expect(allCues.filter((cue) => cue.afterStory)).toHaveLength(1);
  });

  it('leaves the after-story M4OGAScutin cue out of line directives', () => {
    const injected = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-33-42-1first.txt'), 'utf8'),
      '-33-42-1first.txt',
    ).split('\n');
    const videos = injected.flatMap((line) => (
      (effectPrefix(line) ?? []).filter((entry) => entry.startsWith('video:'))
    ));
    expect(videos).toEqual([]);
    expect(injected).toHaveLength(314);
    expect(injected[313]).toContain('wrapped up this absurd farce');
    const teller = readFileSync(
      resolve(process.cwd(), 'src/components/viewer/StoryTeller.vue'),
      'utf8',
    );
    expect(teller).toContain('.find((cue) => cue.afterStory);');
    expect(teller).toContain('postStoryVideoPlayed = true;');
    expect(teller).toContain('postStoryVideoPlayed = false;');
    expect(teller).not.toContain('m_19summer_song');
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

  it('injects Credits2 ending films as blocking cutscene cues at their audio/staging chunks', () => {
    // Convolutional Kernel's local in-game ED was removed; its hosted YouTube
    // Event ED remains separate and this script no longer injects a local cue.
    const ending = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-74-a-38.txt'), 'utf8'),
      '-74-a-38.txt',
    ).split('\n');
    expect(ending.flatMap((line) => (
      (effectPrefix(line) ?? []).filter((entry) => entry.startsWith('video:'))
    ))).toEqual([]);
    expect((effectPrefix(ending[91]) ?? []).filter((entry) => entry.startsWith('video:')))
      .toEqual([]);
    const story = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-74-s-3.txt'), 'utf8'),
      '-74-s-3.txt',
    ).split('\n');
    expect(effectPrefix(story[11])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:202412Activity_Video1:cutscene:1']);
    const perfectWorld = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-77-a-46.txt'), 'utf8'),
      '-77-a-46.txt',
    ).split('\n');
    expect(effectPrefix(perfectWorld[295])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:202509Activity_ED1:cutscene:1']);
    const injectedVideos = perfectWorld.flatMap((line) => (
      (effectPrefix(line) ?? []).filter((entry) => entry.startsWith('video:'))
    ));
    expect(injectedVideos).toEqual(['video:202509Activity_ED1:cutscene:1']);
    const postCredits = injectCgEffectTags(
      readFileSync(resolve(storiesDir, '-77-a-46-postcredits.txt'), 'utf8'),
      '-77-a-46-postcredits.txt',
    ).split('\n');
    // Activity ED2 is its own native inline film inside Post-credits after
    // the final narrator line, not the hosted Event ED stage node.
    expect(postCredits[45]).toContain('All we need to do is keep living');
    expect((effectPrefix(postCredits[45]) ?? []).filter((entry) => entry.startsWith('video:')))
      .toEqual([]);
    expect(postCredits[47]).toContain('Perhaps, one day in the future');
    expect(postCredits[53]).toContain('The place that filled us all with warmth');
    expect((effectPrefix(postCredits[53]) ?? []).filter((entry) => entry.startsWith('video:')))
      .toEqual([]);
    expect(effectPrefix(postCredits[55])?.filter((entry) => entry.startsWith('video:')))
      .toEqual(['video:202509Activity_ED2:cutscene:1']);
    expect(postCredits[55]).toContain(':audio[] /audio/bgm/BGM_Empty.m4a');
    expect(postCredits.flatMap((line) => (
      (effectPrefix(line) ?? []).filter((entry) => entry.startsWith('video:'))
    ))).toEqual(['video:202509Activity_ED2:cutscene:1']);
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
    expect(allCues.filter((cue) => cue.kind === 'cutscene')).toHaveLength(25);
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
    expect(parseStoryVideoDirective('video:202412Activity_ED:cutscene:1')).toEqual({
      video: '202412Activity_ED', kind: 'cutscene', wait: true,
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
      if (definition.runtime === 'native-old-ed') {
        expect(definition.file).toBe('');
        let expectedCode = '2022Summer_Credit';
        if (definition.endingId === '2021summer') {
          expectedCode = '2021Summer_Credit';
        } else if (definition.endingId === '2022winter') {
          expectedCode = '2022Winter_Credit';
        }
        expect(definition.videoCode).toBe(expectedCode);
      } else {
        expect(definition.file).toBe(`${definition.videoCode}.usm.bytes`);
      }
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
    const hostedOnYouTube = new Set(['202412Activity_ED', '202509Activity_ED1']);
    allCues.forEach((cue) => {
      if (cue.runtime === 'native-old-ed') {
        expect(cue.kind).toBe('cutscene');
        return;
      }
      expect(storyVideoSrc(cue.video)).toBe(`/pv/${cue.video}.mp4`);
      if (hostedOnYouTube.has(cue.video)) return;
      const file = resolve(pvDir, `${cue.video}.mp4`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1024);
      const header = readFileSync(file).subarray(0, 12);
      expect(header.subarray(4, 8).toString('latin1'), `${cue.video}.mp4 ftyp`).toBe('ftyp');
    });
  });

  it('ships the active AVG movies and 29 boss cut-ins as H.264 MP4 mirrors', () => {
    // Two activity EDs are hosted on YouTube and deliberately not mirrored;
    // their archive definitions stay for provenance but are not active cues.
    const removedLocalFilms = ['202412Activity_ED', '202509Activity_ED1'];
    const expected = [
      ...Object.values(STORY_VIDEO_DEFINITIONS)
        .filter((definition) => definition.kind !== 'test'
          && definition.runtime !== 'native-old-ed'
          && !removedLocalFilms.includes(definition.videoCode))
        .map((definition) => `${definition.videoCode}.mp4`),
      ...Object.keys(BOSS_CUTIN_DEFINITIONS).map((code) => `${code}.mp4`),
    ].sort();
    const mirrored = readdirSync(pvDir).filter((name) => name.endsWith('.mp4')).sort();
    expect(expected).toHaveLength(54);
    expect(mirrored).toEqual(expected);
    removedLocalFilms.forEach((film) => {
      expect(STORY_VIDEO_DEFINITIONS[film]).toBeDefined();
      expect(mirrored).not.toContain(`${film}.mp4`);
    });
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
    // Credits2 ending films are long enough for the reader's Skip control.
    expect(isStoryVideoSkippable('202412Activity_Video1', STORY_VIDEO_DEFINITIONS)).toBe(true);
    expect(isStoryVideoSkippable('202412Activity_ED', STORY_VIDEO_DEFINITIONS)).toBe(true);
    expect(isStoryVideoSkippable('202509Activity_ED1', STORY_VIDEO_DEFINITIONS)).toBe(true);
    expect(isStoryVideoSkippable('202509Activity_ED2', STORY_VIDEO_DEFINITIONS)).toBe(true);
    expect(isStoryVideoSkippable('unknown', STORY_VIDEO_DEFINITIONS)).toBe(false);
    expect(isStoryVideoSkippable(null, STORY_VIDEO_DEFINITIONS)).toBe(false);
  });
});

describe('story-video waiting gate runtime', () => {
  it('starts a blocking boss cut-in with its known width/duration and white-tail flag', () => {
    const runtime = new StoryVideoRuntime();
    const request = runtime.startBossCutin({
      code: 'AgentTest',
      durationSeconds: 3.75,
      endsWhite: false,
    });
    expect(request).toMatchObject({
      video: 'AgentTest',
      kind: 'cutscene',
      wait: true,
      durationSeconds: 3.75,
      skippable: true,
      endsWhite: false,
    });
    expect(runtime.blocksNextLine).toBe(true);
    runtime.finish();
    expect(runtime.isIdle).toBe(true);
  });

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

  it('holds a blocking Credits2 ending film until finish releases the gate', async () => {
    const runtime = new StoryVideoRuntime();
    const request = runtime.startFromDirective('video:202509Activity_ED2:cutscene:1');
    expect(request).toEqual({
      video: '202509Activity_ED2', kind: 'cutscene', wait: true,
    });
    expect(runtime.blocksNextLine).toBe(true);
    let released = false;
    const waiting = runtime.wait().then(() => { released = true; });
    await flushPromises();
    expect(released).toBe(false);
    expect(runtime.active?.video).toBe('202509Activity_ED2');
    runtime.finish();
    await waiting;
    expect(released).toBe(true);
    expect(runtime.blocksNextLine).toBe(false);
    expect(runtime.active).toBeNull();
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

  it('unmutes native movies only when their definition carries embedded audio', () => {
    const layer = readFileSync(
      resolve(process.cwd(), 'src/components/viewer/StoryVideoLayer.vue'),
      'utf8',
    );
    expect(layer).toContain('findStoryVideoDefinition(requested)?.embeddedAudio');
    expect(layer).toContain('const nativeMuted = computed(() => {');
    expect(layer).toContain(':muted="nativeMuted"');
    expect(layer).not.toContain(':muted="native.kind !== \'transition\'"');
    expect(layer).not.toContain("video.muted = request.kind !== 'transition'");
    // Ink transitions and audio-bearing Credits2 endings play unmuted.
    expect(STORY_VIDEO_DEFINITIONS.AVG_ink1.embeddedAudio).toBeTruthy();
    expect(STORY_VIDEO_DEFINITIONS['202412Activity_ED'].embeddedAudio).toBeTruthy();
    expect(STORY_VIDEO_DEFINITIONS['202509Activity_ED1'].embeddedAudio).toBeTruthy();
    // Silent movies keep relying on their separate prefab AudioTriggers.
    expect(STORY_VIDEO_DEFINITIONS.AllSeeingEye01.embeddedAudio).toBeNull();
    expect(STORY_VIDEO_DEFINITIONS.DoomsdayClock01.embeddedAudio).toBeNull();
    expect(STORY_VIDEO_DEFINITIONS['202412Activity_Video1'].embeddedAudio).toBeNull();
  });

  it('wires native endBackgroundId restore into every shared-overlay close path', () => {
    const teller = readFileSync(
      resolve(process.cwd(), 'src/components/viewer/StoryTeller.vue'),
      'utf8',
    );
    expect(teller).toContain(
      "import {\n  STORY_VIDEO_DEFINITIONS, getStageCutinSoundEvents, getStoryVideoCues,\n  storyVideoEndBackground,\n} from '../../story/pvCues';",
    );
    expect(teller).toContain('nativeVideoRestoreBackground = storyVideoEndBackground(request.video);');
    expect(teller).toContain('function applyNativeVideoEndBackground() {');
    expect(teller).toContain('background.value = nativeVideoRestoreBackground;');
    expect(teller).toContain("style.value = '';");
    const close = teller.slice(
      teller.indexOf('function closeStoryVideo'),
      teller.indexOf('function onNativeVideoStart'),
    );
    expect(close).toContain('applyNativeVideoEndBackground();');
    const finish = teller.slice(
      teller.indexOf('function onStoryVideoFinish'),
      teller.indexOf('function clearFxGate'),
    );
    expect(finish).toContain('applyNativeVideoEndBackground();');
    const resetStart = teller.indexOf('function resetCgEffects');
    expect(teller.indexOf('nativeVideoRestoreBackground = null;', resetStart))
      .toBeLessThan(teller.indexOf('closeStoryVideo();', resetStart));
  });
});
