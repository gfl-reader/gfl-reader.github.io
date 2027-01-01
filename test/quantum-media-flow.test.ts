import fs, { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  eventEndLinks, finaleMediaLinks,
} from '../src/story/eventMedia';
import { navigation } from '../src/story/navigation';
import { getStoryPvCues } from '../src/story/pvCues';
import { injectCgEffectTags } from '../src/story/cgEffects';
import { StoryVideoRuntime } from '../src/story/storyVideoRuntime';

const QUANTUM = 'EP. 15.9 Quantum Fluctuation';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const eventMediaView = read('../src/components/viewer/EventMediaView.vue');

describe('Quantum Fluctuation ED and ending offers', () => {
  test('Activity ED2 plays inline after Tokarev and is not a stage node', () => {
    const [ed1] = getStoryPvCues('-77-a-46.txt');
    expect(getStoryPvCues('-77-a-46.txt')).toHaveLength(1);
    expect(ed1?.video).toBe('202509Activity_ED1');
    expect(ed1).toMatchObject({ rawLine: 76, line: 296, textLine: null });
    const [ed2] = getStoryPvCues('-77-a-46-postcredits.txt');
    expect(getStoryPvCues('-77-a-46-postcredits.txt')).toHaveLength(1);
    expect(ed2).toMatchObject({
      video: '202509Activity_ED2',
      rawLine: 90,
      line: 56,
      textLine: null,
      kind: 'cutscene',
      wait: true,
    });
    expect(fs.existsSync('public/pv/202509Activity_ED2.mp4')).toBe(true);
    ['stories', 'stories-cn'].forEach((lang) => {
      const perfectWorld = fs.readFileSync(`public/${lang}/-77-a-46.txt`, 'utf8');
      const postCredits = fs.readFileSync(`public/${lang}/-77-a-46-postcredits.txt`, 'utf8');
      const worldLines = perfectWorld.split('\n');
      const postLines = postCredits.split('\n');
      // All post-ED1 material (TRUE ENDING title, Tokarev speech, Activity
      // ED2, and the phone epilogue) lives in Post-credits, not Perfect World.
      expect(worldLines[293]).toMatch(/<p>.*(?:good morning|早上好).*<\/p>/);
      expect(worldLines[295]).toBe(':cg_effect[video:202509Activity_ED1:cutscene:1] :audio[] /audio/bgm/BGM_Empty.m4a');
      expect(perfectWorld.split('\n').slice(297).join('\n').trim()).toBe('');
      expect(perfectWorld).not.toContain('TRUE ENDING');
      expect(perfectWorld).not.toContain('All we need to do is keep living');
      expect(perfectWorld).not.toContain('我们只需要耐心等待');
      expect(postCredits).toContain('TRUE ENDING');
      if (lang === 'stories') {
        expect(postCredits).toContain('The Commander traded their own existence for our future.');
        expect(postCredits.split('\n')[45]).toContain('All we need to do is keep living');
        expect(postCredits.split('\n')[47]).toContain('Perhaps, one day in the future');
        expect(postCredits).toContain('The place that filled us all with warmth');
      } else {
        expect(postCredits).toContain('指挥官用自己的');
        expect(postCredits).toContain('也许，在未来的某一天');
        expect(postCredits).toContain('那个，让我们所有人都感到温暖的');
      }
      const injectedWorld = injectCgEffectTags(perfectWorld, '-77-a-46.txt').split('\n');
      expect(injectedWorld).toHaveLength(worldLines.length);
      expect(injectedWorld[295]).toContain(':cg_effect[video:202509Activity_ED1:cutscene:1]');
      expect(injectedWorld.flatMap((line) => (
        /video:([A-Za-z0-9_]+):/.exec(line)?.[1] ?? []
      ))).toEqual(['202509Activity_ED1']);
      const injectedPost = injectCgEffectTags(postCredits, '-77-a-46-postcredits.txt').split('\n');
      expect(injectedPost).toHaveLength(postLines.length);
      expect(injectedPost[45]).not.toContain('video:');
      expect(injectedPost[47]).not.toContain('video:');
      // The narrator's final line completes before the native ED2 staging line.
      expect(postLines[53]).toMatch(/<p>.*(?:place that filled|让我们所有人).*<\/p>/);
      expect(injectedPost[53]).not.toContain('video:');
      expect(postLines[55]).toBe(':cg_effect[video:202509Activity_ED2:cutscene:1] :audio[] /audio/bgm/BGM_Empty.m4a');
      expect(injectedPost[55]).toContain(':cg_effect[video:202509Activity_ED2:cutscene:1]');
      expect(injectedPost[55].endsWith(postLines[55])).toBe(true);
      expect(injectedPost.flatMap((line) => (
        /video:([A-Za-z0-9_]+):/.exec(line)?.[1] ?? []
      ))).toEqual(['202509Activity_ED2']);
    });
    // Activity ED2 is a local inline cue only; the separate hosted Event ED
    // stage node and its midpoint placement remain untouched.
    const media = eventEndLinks(QUANTUM);
    expect(media.map((link) => link.key)).toEqual([
      'event-media:EP. 15.9 Quantum Fluctuation:song:0',
    ]);
    const chapter = navigation.chapters.main.find((item) => item.name === QUANTUM);
    expect(chapter?.stories.find((story) => story.name === '"Perfect World"')?.files)
      .toEqual(['-77-a-46.txt']);
    expect(chapter?.stories.find((story) => story.name === 'Post-credits')?.files)
      .toEqual(['-77-a-46-postcredits.txt']);
    expect(chapter?.stories.some((story) => /202509Activity_ED2|Activity ED2/.test(story.name)))
      .toBe(false);
  });

  test('hosted Activity ED1 plays inline and continues to Post-credits', () => {
    const teller = read('../src/components/viewer/StoryTeller.vue');
    expect(teller).toContain("request?.video === '202509Activity_ED1'");
    expect(teller).toContain("pendingCreditsNextKey = '-77-a-46-postcredits.txt';");
    expect(teller).toContain('videoRuntime.startEmbeddedMedia({');
    expect(teller).toContain('wait: true,');
    const [ed] = eventEndLinks(QUANTUM);
    const runtime = new StoryVideoRuntime();
    runtime.startEmbeddedMedia({
      key: ed!.key,
      title: ed!.title,
      label: ed!.label,
      kind: ed!.kind,
      url: ed!.url,
      wait: true,
    });
    expect(runtime.blocksNextLine).toBe(true);
    runtime.finish();
    expect(runtime.blocksNextLine).toBe(false);
  });

  test('the midpoint Event ED continues into Post-credits, not the bonus finale', () => {
    const [ed] = eventEndLinks(QUANTUM);
    const [finale] = finaleMediaLinks();
    expect(ed?.key).toBe('event-media:EP. 15.9 Quantum Fluctuation:song:0');
    expect(finale?.key).toBe('event-media:Finale PV:pv:0');
    const postCredits = navigation.getEntry('-77-a-46-postcredits.txt');
    expect(postCredits?.chapter.name).toBe(QUANTUM);
    expect(postCredits?.story.name).toBe('Post-credits');
    // The ED is no longer offered as a terminal event link: its only place is
    // the midpoint chain, where the relocated-ED rule supplies the next target.
    const overrideStart = simulator.indexOf('if (!media.start && relocatedEd) {');
    const genericReading = simulator.indexOf(
      'const reading = navigation.readingEntryForChapter(chapter);',
      overrideStart,
    );
    expect(overrideStart).toBeGreaterThan(-1);
    expect(genericReading).toBeGreaterThan(overrideStart);
    const midpoint = simulator.slice(overrideStart, genericReading);
    expect(midpoint).toContain('navigation.getEntry(relocatedEd.afterKey)');
    expect(midpoint).toContain('key: following.key');
    expect(midpoint).toContain('title: storyNodeTitle(following.chapter.name, following.story)');
    expect(midpoint).toContain('label: `Continue to ${storyNodeTitle(');
    expect(midpoint).not.toContain('finaleMediaLinks');
  });

  test('finished or skipped event media advances through its next target', () => {
    expect(eventMediaView).toContain("if (reason !== 'ended' && reason !== 'skip') {");
    expect(eventMediaView).toContain("emit('navigate', props.next.key);");
    // StorySimulator sends event-media navigation through handleNavigate, which
    // opens the real Post-credits story (or the finale media route) by key.
    expect(simulator).toContain('@navigate="handleNavigate"');
    expect(simulator).toContain('const target = eventMediaByKey(key) ? key : prepareStoryKey(key);');
  });

  test('finishing Re; offers the bonus finale through the normal ending-media links', () => {
    const endStart = simulator.indexOf('const chapterEndMedia = computed');
    const quantumEnd = simulator.indexOf(
      "if (relocatedEd.endOffer === 'finale') {",
      endStart,
    );
    const noFinaleEnd = simulator.indexOf(
      'return [];',
      quantumEnd,
    );
    expect(endStart).toBeGreaterThan(-1);
    expect(quantumEnd).toBeGreaterThan(endStart);
    expect(noFinaleEnd).toBeGreaterThan(quantumEnd);
    const offer = simulator.slice(quantumEnd, noFinaleEnd);
    expect(offer).toContain('return finaleMediaLinks().map((link) => ({');
    expect(offer).toMatch(/title: `Bonus: \$\{link\.title\}`/);
    expect(simulator).toContain(':event-end-media="chapterEndMedia"');
    expect(finaleMediaLinks()[0]?.title).toBe('Finale PV');
  });
});
