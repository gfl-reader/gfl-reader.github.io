import fs from 'node:fs';

import { assert, describe, test } from 'vitest';

import {
  allCreditsSequences, chapterCreditsLinks, creditsTimelineKey, getCreditsSequence,
  getStoryCreditsCues, injectStoryCreditsTags, parseCreditsLines,
  parseCreditsTimelineKey,
} from '../src/story/storyCredits';
import { navigation } from '../src/story/navigation';
import {
  StoryVideoRuntime, isEmbeddedStoryMedia, isNativeStoryVideo, isStoryCreditsMedia,
} from '../src/story/storyVideoRuntime';

describe('in-chapter credits sequences', () => {
  test('all five recovered native credits blocks are present', () => {
    const singularity = getCreditsSequence('10087');
    const isomer = getCreditsSequence('10252');
    const polarized = getCreditsSequence('10473');
    const dual = getCreditsSequence('10579');
    const mirror = getCreditsSequence('10741');
    if (!singularity) throw new Error('missing Singularity credits sequence');
    if (!isomer) throw new Error('missing Isomer credits sequence');
    if (!polarized) throw new Error('missing Polarized Light credits sequence');
    if (!dual) throw new Error('missing Dual Randomness credits sequence');
    if (!mirror) throw new Error('missing Mirror Stage credits sequence');
    assert.ok(singularity.lines.length > 40);
    assert.ok(isomer.lines.length > 40);
    assert.ok(polarized.lines.length > 40);
    assert.ok(dual.lines.length > 40);
    assert.ok(mirror.lines.length > 100);
    assert.ok(singularity.raw.includes('What am I fighting for'));
    assert.ok(isomer.raw.includes('GAME DESIGN'));
    assert.ok(polarized.raw.includes('Polaris'));
    assert.ok(dual.raw.includes('rainfall'));
    assert.ok(mirror.raw.includes('A Moment of My Nightmare'));
    assert.equal(singularity.bgm, '/audio/bgm/GF_Song.m4a');
    assert.equal(isomer.bgm, '/audio/bgm/GF_EV6_ED.m4a');
    assert.equal(polarized.bgm, '/audio/bgm/m_20winter_end1.m4a');
    assert.equal(dual.bgm, '/audio/bgm/GF_EV9_ED.m4a');
    assert.equal(mirror.bgm, '/audio/bgm/GF_21winter_song.m4a');
    assert.equal(singularity.bgmDurationSeconds, 288);
    assert.equal(isomer.bgmDurationSeconds, 307);
    assert.equal(polarized.bgmDurationSeconds, 518.883);
    assert.equal(dual.bgmDurationSeconds, 309.855);
    assert.equal(mirror.bgmDurationSeconds, 242.858);
    assert.equal(allCreditsSequences().length, 5);
  });

  test('credits markup parses into styled spans and blank lines', () => {
    const lines = parseCreditsLines(
      "<color=#FFD200FF><size=80>Girls' Frontline</size></color>//n//n<size=45>  M4A1 &amp; Haruka</size>",
    );
    assert.equal(lines.length, 3);
    assert.deepEqual(lines[0].spans, [{
      text: "Girls' Frontline", color: '#FFD200FF', size: 80,
    }]);
    assert.deepEqual(lines[1].spans, []);
    assert.deepEqual(lines[2].spans, [{ text: '  M4A1 & Haruka', size: 45 }]);
  });

  test('color and size tags persist across //n breaks (whole lyric block is gray)', () => {
    const lines = parseCreditsLines(
      '<color=#ACACACFF><size=36>First lyric</size>//n//n<size=36>Second lyric</size>//n<size=36>Third lyric</size></color>//n//nAfter',
    );
    assert.deepEqual(lines[0].spans, [{ text: 'First lyric', color: '#ACACACFF', size: 36 }]);
    assert.deepEqual(lines[1].spans, []);
    assert.deepEqual(lines[2].spans, [{ text: 'Second lyric', color: '#ACACACFF', size: 36 }]);
    assert.deepEqual(lines[3].spans, [{ text: 'Third lyric', color: '#ACACACFF', size: 36 }]);
    assert.deepEqual(lines[4].spans, []);
    assert.deepEqual(lines[5].spans, [{ text: 'After' }]);
    // Real Mirror Stage lyric lines all inherit the gray lyric colour.
    const mirror = getCreditsSequence('10741');
    if (!mirror) throw new Error('missing Mirror Stage credits');
    const lyric = mirror.lines.find((line) => line.spans.some((span) => (
      span.text.includes('Overnight, I dreamed of the girl')
    )));
    const second = mirror.lines.find((line) => line.spans.some((span) => (
      span.text.includes('Who brought me fresh flowers before')
    )));
    assert.equal(lyric?.spans[0].color, '#ACACACFF');
    assert.equal(second?.spans[0].color, '#ACACACFF');
    assert.equal(second?.spans[0].size, 36);
  });

  test('cues sit where the game starts <名单> in both EN and CN scripts', () => {
    assert.deepEqual(getStoryCreditsCues('-44-b4-4-2.txt'), [
      { line: 372, missionId: '10741' },
    ]);
    assert.deepEqual(getStoryCreditsCues('-18-6-2first.txt'), [
      { line: 58, missionId: '10087' },
    ]);
    assert.deepEqual(getStoryCreditsCues('-31-3c62-1.txt'), [
      { line: 60, missionId: '10252' },
    ]);
    assert.deepEqual(getStoryCreditsCues('-36-5-6end.txt'), [
      { line: 56, missionId: '10473', cnLine: 58 },
    ]);
    assert.deepEqual(getStoryCreditsCues('-41-6-2.txt'), [
      { line: 540, missionId: '10579' },
    ]);
    // Path normalization works for the CN mirror too.
    assert.deepEqual(getStoryCreditsCues('public/stories-cn/-44-b4-4-2.txt'), [
      { line: 372, missionId: '10741' },
    ]);
    const en = fs.readFileSync('public/stories/-44-b4-4-2.txt', 'utf8').split('\n');
    assert.ok(en[371].includes('<p></p>'), 'EN cue is the empty staging line after Mirror Stage - END');
    const cn = fs.readFileSync('public/stories-cn/-44-b4-4-2.txt', 'utf8').split('\n');
    assert.ok(cn[369].includes('END'));
    const singular = fs.readFileSync('public/stories/-18-6-2first.txt', 'utf8').split('\n');
    assert.ok(singular[57].includes('To Be Continued'));
    assert.ok(singular[57].includes('Singularity END'));
    const isomerEn = fs.readFileSync('public/stories/-31-3c62-1.txt', 'utf8').split('\n');
    const isomerCn = fs.readFileSync('public/stories-cn/-31-3c62-1.txt', 'utf8').split('\n');
    assert.ok(isomerEn[59].includes('Isomer END'));
    assert.ok(isomerCn[59].includes('END'));
    const polarizedEn = fs.readFileSync('public/stories/-36-5-6end.txt', 'utf8').split('\n');
    const polarizedCn = fs.readFileSync('public/stories-cn/-36-5-6end.txt', 'utf8').split('\n');
    assert.ok(polarizedEn[55].includes('Polarized Light - END'));
    assert.ok(polarizedCn[57].includes('END'));
    const dualEn = fs.readFileSync('public/stories/-41-6-2.txt', 'utf8').split('\n');
    const dualCn = fs.readFileSync('public/stories-cn/-41-6-2.txt', 'utf8').split('\n');
    assert.ok(dualEn[537].includes('Dual Randomness - END'));
    assert.ok(dualCn[537].includes('END'));
    assert.ok(dualEn[539].includes('<p></p>'));
    assert.ok(dualCn[539].includes('<p></p>'));
  });

  test('CN injection uses the shifted CN line for Polarized Light credits', () => {
    const cn = fs.readFileSync('public/stories-cn/-36-5-6end.txt', 'utf8');
    const injected = injectStoryCreditsTags(cn, '-36-5-6end.txt', 'zh').split('\n');
    assert.ok(injected[57].startsWith(':cg_effect[credits:10473] '));
    assert.ok(!injected[55].includes('credits:10473'));
    assert.ok(injected[57].includes('END'));
    // EN keeps its EN line and default language.
    const en = fs.readFileSync('public/stories/-36-5-6end.txt', 'utf8');
    const enInjected = injectStoryCreditsTags(en, '-36-5-6end.txt').split('\n');
    assert.ok(enInjected[55].startsWith(':cg_effect[credits:10473] '));
    assert.equal(enInjected.length, 56);
  });

  test('injection merges a credits token into existing cg_effect prefixes idempotently', () => {
    const source = fs.readFileSync('public/stories/-44-b4-4-2.txt', 'utf8');
    const once = injectStoryCreditsTags(source, '-44-b4-4-2.txt');
    const twice = injectStoryCreditsTags(once, '-44-b4-4-2.txt');
    assert.equal(once, twice);
    const lines = once.split('\n');
    assert.ok(lines[371].startsWith(':cg_effect[credits:10741] '));
    // Existing line 372 payload is preserved after the prefix.
    assert.ok(lines[371].endsWith(source.split('\n')[371]));
    // A line that already has an effect keeps both tokens.
    const custom = `${source.split('\n').slice(0, 371).join('\n')}`
      + '\n:cg_effect[frame-start] some-line\n';
    const injected = injectStoryCreditsTags(custom, '-44-b4-4-2.txt').split('\n');
    assert.equal(injected[371], ':cg_effect[frame-start;credits:10741] some-line');
    // Stories without a cue are returned untouched.
    assert.equal(injectStoryCreditsTags(source, '-44-a1-1-1.txt'), source);
  });

  test('timeline keys round-trip to their mission cue', () => {
    const key = creditsTimelineKey('-18-6-2first.txt', 0);
    assert.deepEqual(parseCreditsTimelineKey(key), {
      storyKey: '-18-6-2first.txt',
      index: 0,
      cue: { line: 58, missionId: '10087' },
    });
    assert.equal(parseCreditsTimelineKey('event-media:EP. 13.5 Mirror Stage:pv:0'), undefined);
  });

  test('credits run on the shared PV video runtime and block until skipped/ended', async () => {
    const mirror = getCreditsSequence('10741');
    if (!mirror) throw new Error('missing Mirror Stage credits sequence');
    const runtime = new StoryVideoRuntime();
    const request = runtime.startCredits(mirror);
    assert.equal(request.key, 'credits:10741');
    assert.equal(request.kind, 'credits');
    assert.equal(request.credits, mirror);
    assert.equal(runtime.media, request);
    assert.equal(runtime.blocksNextLine, true);
    assert.equal(runtime.waiting, false);
    assert.equal(runtime.isIdle, false);
    assert.equal(runtime.creditsAtEnd, false);
    assert.equal(isStoryCreditsMedia(runtime.media!), true);
    assert.equal(isNativeStoryVideo(runtime.media!), false);
    assert.equal(isEmbeddedStoryMedia(runtime.media!), false);
    runtime.markCreditsAtEnd();
    assert.equal(runtime.creditsAtEnd, true);
    let released = 0;
    const wait = runtime.wait().then(() => { released += 1; });
    await Promise.resolve();
    assert.equal(released, 0);
    runtime.finish();
    await wait;
    assert.equal(released, 1);
    assert.equal(runtime.credits, null);
    assert.equal(runtime.media, null);
    assert.equal(runtime.blocksNextLine, false);
    assert.equal(runtime.waiting, false);
    assert.equal(runtime.isIdle, true);
    assert.equal(runtime.creditsAtEnd, false);
  });

  test('the credits song starts before the roll and keeps playing through it', () => {
    const singular = fs.readFileSync('public/stories/-18-6-2first.txt', 'utf8').split('\n');
    const singularSong = singular.findIndex((line) => line.includes('/audio/bgm/GF_Song.m4a'));
    const singularCue = getStoryCreditsCues('-18-6-2first.txt')[0].line - 1;
    assert.ok(singularSong >= 0 && singularSong < singularCue);
    const mirror = fs.readFileSync('public/stories/-44-b4-4-2.txt', 'utf8').split('\n');
    const mirrorSong = mirror.findIndex((line) => line.includes('/audio/bgm/GF_21winter_song.m4a'));
    const mirrorCue = getStoryCreditsCues('-44-b4-4-2.txt')[0].line - 1;
    assert.ok(mirrorSong >= 0 && mirrorSong < mirrorCue);
    // The parent script ends at the roll; the post-roll BGM cue belongs to the
    // restored post-credits epilogue node instead.
    assert.ok(!mirror.slice(mirrorCue + 1).some((line) => line.includes('/audio/bgm/')));
    const mirrorPost = fs.readFileSync('public/stories/-44-b4-4-2-postcredits.txt', 'utf8')
      .split('\n');
    assert.ok(mirrorPost.some((line) => line.includes('/audio/bgm/BGM_Empty.m4a')));
  });

  test('credits render through the shared PV overlay with the same Skip button', () => {
    const videoLayer = fs.readFileSync('src/components/viewer/StoryVideoLayer.vue', 'utf8');
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    const creditsLayer = fs.readFileSync('src/components/viewer/StoryCreditsLayer.vue', 'utf8');
    assert.ok(videoLayer.includes('<story-credits-layer v-if="credits"'));
    assert.ok(videoLayer.includes('class="timeline-toggle video-skip"'));
    assert.ok(videoLayer.includes("credits ? 'Skip credits'"));
    assert.ok(teller.includes('videoRuntime.startCredits(sequence, remaining, songEndsAt)'));
    assert.ok(!teller.includes('<story-credits-layer'));
    // Native AVGCreditsController styling: centered serif text on black.
    assert.ok(creditsLayer.includes('text-align: center;'));
    assert.ok(creditsLayer.includes("font-family: 'Times New Roman', 'Tinos', serif;"));
    assert.ok(creditsLayer.includes('white-space: pre;'));
  });

  test('rolling credits auto-advance at end; Skip still dismisses, click/Space do not', () => {
    const videoLayer = fs.readFileSync('src/components/viewer/StoryVideoLayer.vue', 'utf8');
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    const creditsLayer = fs.readFileSync('src/components/viewer/StoryCreditsLayer.vue', 'utf8');
    assert.ok(videoLayer.includes('<story-credits-layer v-if="credits"'));
    assert.ok(videoLayer.includes('class="timeline-toggle video-skip"'));
    assert.ok(videoLayer.includes("credits ? 'Skip credits'"));
    assert.ok(teller.includes('videoRuntime.startCredits(sequence, remaining, songEndsAt)'));
    assert.ok(!teller.includes('<story-credits-layer'));
    // Native AVGCreditsController styling: centered serif text on black.
    assert.ok(creditsLayer.includes('text-align: center;'));
    assert.ok(creditsLayer.includes("font-family: 'Times New Roman', 'Tinos', serif;"));
    assert.ok(creditsLayer.includes('white-space: pre;'));
    // The roll emits 'end' when it reaches the natural end, in every mode.
    assert.ok(creditsLayer.includes("(event: 'end'): void;"));
    assert.ok(creditsLayer.includes("emit('end')"));
    // Skip still dismisses credits through StoryTeller's fade transition.
    const skipClick = videoLayer.slice(
      videoLayer.indexOf('function onSkipClick'),
      videoLayer.indexOf('function listenToPlayer'),
    );
    assert.ok(skipClick.includes("emit('credits-dismiss')"));
    // Clicking the credits stage never dismisses them (auto-advance only).
    const onOverlayClick = videoLayer.slice(
      videoLayer.indexOf('function onOverlayClick'),
      videoLayer.indexOf('function onSkipClick'),
    );
    assert.ok(!onOverlayClick.includes("emit('credits-dismiss')"));
    // requestNextLine returns early for credits: input never dismisses them.
    const requestNextLine = teller.slice(
      teller.indexOf('function requestNextLine'),
      teller.indexOf('async function getGlobalStory'),
    );
    assert.ok(requestNextLine.includes('if (videoRuntime.credits) {'));
    assert.ok(!requestNextLine.includes('creditsAtEnd'));
    assert.ok(!requestNextLine.includes('dismissCreditsWithFade'));
    // Movies never close on Space/click; the credits branch stays first.
    assert.ok(!requestNextLine.includes('closeStoryVideo();'));
    // Clicking the credits stage is disabled in CSS too.
    assert.ok(creditsLayer.includes('cursor: default;'));
    assert.ok(!creditsLayer.includes('cursor: pointer;'));
  });

  test('every scrolling credits cue starts its song before the roll and anchors to the absolute song end', () => {
    const sequences = allCreditsSequences();
    [
      '-18-6-2first.txt', '-31-3c62-1.txt', '-36-5-6end.txt', '-41-6-2.txt', '-44-b4-4-2.txt',
    ].forEach((storyKey) => {
      ['stories', 'stories-cn'].forEach((lang) => {
        const lines = fs.readFileSync(`public/${lang}/${storyKey}`, 'utf8').split('\n');
        const cue = getStoryCreditsCues(storyKey)[0];
        const cueLine = lang === 'stories-cn' ? (cue.cnLine ?? cue.line) : cue.line;
        const sequence = sequences.find((item) => item.id === cue.missionId);
        if (!sequence?.bgm) throw new Error(`missing credits song for ${storyKey}`);
        const songLine = lines.findIndex(
          (line) => line.startsWith(':audio[]') && line.includes(sequence.bgm as string),
        );
        assert.ok(
          songLine >= 0 && songLine < cueLine - 1,
          `${storyKey} (${lang}) song line must precede credits cue`,
        );
      });
    });
    const creditsLayer = fs.readFileSync('src/components/viewer/StoryCreditsLayer.vue', 'utf8');
    assert.ok(creditsLayer.includes('songEndsAt?: number;'));
    assert.ok(creditsLayer.includes("typeof props.songEndsAt === 'number'"));
    assert.ok(creditsLayer.includes('scrollEndsAt = typeof props.songEndsAt'));
  });

  test('credits scroll for the whole song and end naturally (no centering/pause)', () => {
    const creditsLayer = fs.readFileSync('src/components/viewer/StoryCreditsLayer.vue', 'utf8');
    const videoLayer = fs.readFileSync('src/components/viewer/StoryVideoLayer.vue', 'utf8');
    assert.ok(creditsLayer.includes("emit('hold')"));
    assert.ok(!creditsLayer.includes("@animationend=\"emit('finish')\""));
    assert.ok(!creditsLayer.includes("(event: 'finish'): void"));
    assert.ok(!creditsLayer.includes('measureStopDistance'));
    assert.ok(!creditsLayer.includes('data-credits-thanks'));
    assert.ok(!creditsLayer.includes('thanksIndex'));
    assert.ok(creditsLayer.includes('props.credits.bgmDurationSeconds'));
    assert.ok(creditsLayer.includes('scrollDistance = (stage.clientHeight || window.innerHeight) + roll.offsetHeight;'));
    assert.ok(creditsLayer.includes('translateY('));
    assert.ok(creditsLayer.includes('(-scrollDistance * progress).toFixed(2)'));
    assert.ok(videoLayer.includes('@hold="runtime.markCreditsAtEnd()"'));
    assert.ok(creditsLayer.includes('markHeld();'));
    assert.ok(creditsLayer.includes('cursor: default;'));
  });

  test('credits dismissal fades to black and returns to the remaining story', () => {
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    assert.ok(teller.includes('async function dismissCreditsWithFade'));
    assert.ok(teller.includes('let creditsDismissing = false;'));
    assert.ok(teller.includes('const nextKey = pendingCreditsNextKey;'));
    assert.ok(teller.includes('videoRuntime.finish();'));
    assert.ok(teller.includes('if (!navigationPending.value) {\n      nodeTransitionActive.value = false;'));
    assert.ok(teller.includes('@credits-dismiss="dismissCreditsWithFade"'));
    // Existing fade system: coverNodeTransition keeps an already-opaque veil.
    assert.ok(teller.includes('if (!nodeTransitionActive.value) {'));
  });

  test('credits ensure their BGM starts and timeline skip continues to the next node', () => {
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    const simulator = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    assert.ok(teller.includes('async function ensureCreditsMusic'));
    assert.ok(teller.includes('await ensureCreditsMusic(sequence);'));
    assert.ok(teller.indexOf('await ensureCreditsMusic(sequence);')
      < teller.indexOf('videoRuntime.startCredits(sequence, remaining, songEndsAt);'));
    assert.ok(teller.includes('function creditsRemainingSeconds'));
    assert.ok(teller.includes('return Math.max(0, total - current);'));
    const videoLayer = fs.readFileSync('src/components/viewer/StoryVideoLayer.vue', 'utf8');
    assert.ok(videoLayer.includes(':duration-seconds="credits.durationSeconds"'));
    assert.ok(videoLayer.includes(':song-ends-at="credits.songEndsAt"'));
    assert.ok(teller.includes('performance.now() + remaining * 1000'));
    assert.ok(teller.includes('backgroundMusic.loop = false'));
    assert.ok(teller.includes('lastAudioPlay'));
    assert.ok(teller.includes('await pendingCreditsStart;'));
    assert.ok(teller.includes('const waitedCredits = videoRuntime.credits !== null;'));
    assert.ok(teller.includes('pendingCreditsNextKey'));
    assert.ok(teller.includes('function onStoryVideoFinish'));
    assert.ok(teller.includes('@finish="onStoryVideoFinish"'));
    assert.ok(simulator.includes(
      'teller.value?.playCredits(creditsTarget.cue.missionId, nextKey);',
    ));
    // Credits share the ED media-node style and colour; PV has its own
    // non-gold colour.
    const pvStyle = teller.slice(
      teller.indexOf('.timeline-node.media.pv .timeline-node-dot'),
      teller.indexOf('.timeline-node.media.song .timeline-node-dot'),
    );
    assert.ok(pvStyle.includes('background: #64b5f6;'));
    assert.ok(pvStyle.includes('color: #90caf9;'));
    assert.ok(!pvStyle.includes('#fdb300'));
    const creditsStyle = teller.slice(
      teller.indexOf('.timeline-node.media.credits .timeline-node-dot'),
      teller.indexOf('.timeline-node.media:hover'),
    );
    assert.ok(creditsStyle.includes('background: #ff8a65;'));
    assert.ok(creditsStyle.includes('color: #ffab91;'));
  });

  test('Singularity puts Post-credits directly after Endgame and advances there after the roll', () => {
    const chapters = JSON.parse(
      fs.readFileSync('src/assets/chapters.json', 'utf8'),
    ) as { main: { name: string; stories: { name: string; files: string[] }[] }[] };
    const singularity = chapters.main.find((chapter) => chapter.name === 'EP. 10.5 Singularity');
    if (!singularity) throw new Error('missing Singularity chapter');
    const names = singularity.stories.map((story) => story.name);
    assert.equal(names.filter((name) => name === 'Endgame').length, 1);
    const creditsNode = singularity.stories.find((story) => (
      story.files.includes('-18-6-2first.txt')
    ));
    const postCredits = singularity.stories.find((story) => (
      story.files.includes('battleavg/-18-day3-6b.txt')
    ));
    assert.equal(creditsNode?.name, 'Endgame');
    assert.equal(postCredits?.name, 'Post-credits');
    assert.deepEqual(postCredits?.files, [
      'battleavg/-18-day3-6b.txt', 'battleavg/-18-day3-6c.txt',
    ]);
    assert.equal(names.indexOf('Post-credits'), names.indexOf('Endgame') + 1);
    assert.equal(names[names.indexOf('Post-credits') + 1], 'Goodbye, Dragon Palace');
    assert.equal(names[names.length - 1], "Hornet's Nest");

    // The canonical flow reads Endgame's two files (credits at the end of the
    // second), then the train Post-credits episode, then the two epilogue scenes.
    const { chapter } = navigation.getEntry('-18-6-2first.txt')!;
    const flowKeys = navigation.readingEntryFlowKeys(navigation.readingEntryForChapter(chapter)!);
    const postIndex = flowKeys.indexOf('battleavg/-18-day3-6b.txt');
    assert.deepEqual(flowKeys.slice(postIndex - 3, postIndex + 4), [
      '-18-5-2first.txt', '-18-6-1.txt', '-18-6-2first.txt',
      'battleavg/-18-day3-6b.txt', 'battleavg/-18-day3-6c.txt',
      '-18-7-1.txt', '-18-8-1.txt',
    ]);
    // After Endgame finishes (its last file is the credits cue) the next
    // suggestion in the normal reading flow is Post-credits, not Goodbye.
    const route = navigation.routeForEntry('-18-6-2first.txt')!;
    const currentStep = route.steps.findIndex((step) => step.nodeKey === '-18-6-1.txt');
    assert.ok(currentStep >= 0);
    assert.equal(route.steps[currentStep + 1]?.nodeKey, 'battleavg/-18-day3-6b.txt');
    const edges = navigation.edgesForChapter(chapter).map((edge) => (
      `${edge.source}->${edge.target}`
    ));
    assert.ok(edges.includes('-16-16-1.txt->-17-1-1.txt'));
    assert.ok(edges.includes('-18-6-1.txt->battleavg/-18-day3-6b.txt'));
    assert.ok(edges.includes('battleavg/-18-day3-6b.txt->-18-7-1.txt'));
    assert.equal(edges.includes('-16-16-1.txt->battleavg/-18-day3-6b.txt'), false);
  });

  test('every chapter with a credits cue exposes a home credits link, with or without an ED', () => {
    const chapterNames = [
      'EP. 10.5 Singularity', 'EP. 11.5 Isomer', 'EP. 12.5 Polarized Light',
      'EP. 13.25 Dual Randomness', 'EP. 13.5 Mirror Stage',
      'EP. 13.75 Poincaré Recurrence', 'EP. 13.8 Fixed Point',
      'EP. 13.9 Longitudinal Strain', 'EP. 14 Slow Shock',
    ];
    chapterNames.forEach((name) => {
      const chapter = navigation.chapterOrder.find((entry) => entry.name === name);
      assert.ok(chapter, `missing ${name}`);
      const links = chapterCreditsLinks(chapter!);
      assert.equal(links.length, 1, name);
      assert.ok(parseCreditsTimelineKey(links[0].key));
      assert.equal(links[0].label, 'Credits');
    });
    const awakening = navigation.chapterOrder.find((entry) => (
      entry.name === 'EP. 1 Awakening'
    ));
    assert.deepEqual(awakening ? chapterCreditsLinks(awakening) : [], []);
  });

  test('home cards show credits after media and return home without marking read', () => {
    const read = (path: string) => fs.readFileSync(path, 'utf8');
    const card = read('src/components/simulator/StoryCard.vue');
    const orderView = read('src/components/simulator/ReadingOrderView.vue');
    const simulator = read('src/components/simulator/StorySimulator.vue');
    const teller = read('src/components/viewer/StoryTeller.vue');
    assert.ok(card.includes('credits?: ChapterCreditsLink[]'));
    assert.ok(card.indexOf('v-for="item in credits"') > card.indexOf('v-for="item in media"'));
    assert.ok(orderView.includes(':credits="entryCredits(entry)"'));
    assert.ok(orderView.includes(':credits="chapterCredits(chapter)"'));
    assert.ok(orderView.includes('@open-credits="emit(\'open-media\', $event)"'));
    assert.ok(simulator.includes('playCreditsFromStageMap(key, true)'));
    assert.ok(simulator.includes('pending.returnHome'));
    assert.ok(simulator.includes('@home="onStoryTellerHome"'));
    assert.ok(simulator.includes('const preserveProgress = preserveProgressOnHome;'));
    assert.ok(teller.includes("emit('home', { preserveProgress: true })"));
  });
});
