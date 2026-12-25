import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  eventEndLinks, finaleMediaLinks,
} from '../src/story/eventMedia';
import { navigation } from '../src/story/navigation';

const QUANTUM = 'EP. 15.9 Quantum Fluctuation';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const eventMediaView = read('../src/components/viewer/EventMediaView.vue');

describe('Quantum Fluctuation ED and ending offers', () => {
  test('the midpoint Event ED continues into Post-credits, not the bonus finale', () => {
    const [ed] = eventEndLinks(QUANTUM);
    const [finale] = finaleMediaLinks();
    expect(ed?.key).toBe('event-media:EP. 15.9 Quantum Fluctuation:song:0');
    expect(finale?.key).toBe('event-media:Finale PV:pv:0');
    const postCredits = navigation.getEntry('-77-a-46-postcredits.txt');
    expect(postCredits?.chapter.name).toBe(QUANTUM);
    expect(postCredits?.story.name).toBe('Post-credits');
    // The ED is no longer offered as a terminal event link: its only place is
    // the midpoint chain, where this override supplies the next route target.
    const overrideStart = simulator.indexOf(
      "if (!media.start && chapter.name === 'EP. 15.9 Quantum Fluctuation') {",
    );
    const genericReading = simulator.indexOf(
      'const reading = navigation.readingEntryForChapter(chapter);',
      overrideStart,
    );
    expect(overrideStart).toBeGreaterThan(-1);
    expect(genericReading).toBeGreaterThan(overrideStart);
    const midpoint = simulator.slice(overrideStart, genericReading);
    expect(midpoint).toContain("navigation.getEntry('-77-a-46-postcredits.txt')");
    expect(midpoint).toContain('key: postCredits.key');
    expect(midpoint).toContain('title: storyNodeTitle(postCredits.chapter.name, postCredits.story)');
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
      "if (entry.chapter.name === 'EP. 15.9 Quantum Fluctuation') {",
      endStart,
    );
    const regularEnd = simulator.indexOf(
      'return eventMediaForChapter(entry.chapter.name).end;',
      quantumEnd,
    );
    expect(endStart).toBeGreaterThan(-1);
    expect(quantumEnd).toBeGreaterThan(endStart);
    expect(regularEnd).toBeGreaterThan(quantumEnd);
    const offer = simulator.slice(quantumEnd, regularEnd);
    expect(offer).toContain('return finaleMediaLinks().map((link) => ({');
    expect(offer).toMatch(/title: `Bonus: \$\{link\.title\}`/);
    expect(offer).not.toContain('return [];');
    expect(simulator).toContain(':event-end-media="chapterEndMedia"');
    expect(finaleMediaLinks()[0]?.title).toBe('Finale PV');
  });
});
