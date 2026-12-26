import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildStageChartGraph } from '../src/components/simulator/stageChartGraph';
import { eventEndLinks, eventMediaForChapter } from '../src/story/eventMedia';
import eventMediaEndsChapter from '../src/story/eventMediaEnding';
import { navigation } from '../src/story/navigation';
import {
  RELOCATED_EVENT_EDS, relocatedEventEdForChapter,
} from '../src/story/relocatedEventEd';

const read = (path: string) => fs.readFileSync(path, 'utf8');
const simulator = read('src/components/simulator/StorySimulator.vue');

const POSITIONS = [
  {
    chapter: 'EP. 15.9 Quantum Fluctuation',
    before: '-77-a-46.txt',
    after: '-77-a-46-postcredits.txt',
    sourceTitle: 'Post-credits',
    endOffer: 'finale',
  },
  {
    chapter: 'EP. 15.3 Zero Charge',
    before: '-70-a-22.txt',
    after: '-70-e-1.txt',
    sourceTitle: 'Steppenwolf',
    endOffer: 'none',
  },
] as const;

describe('hosted Event EDs relocated inside a chapter', () => {
  test('configuration names the exact story boundary for each chapter', () => {
    expect(RELOCATED_EVENT_EDS).toEqual(POSITIONS.map((position) => ({
      chapter: position.chapter,
      beforeKey: position.before,
      afterKey: position.after,
      endOffer: position.endOffer,
    })));
    POSITIONS.forEach((position) => {
      expect(relocatedEventEdForChapter(position.chapter)).toEqual({
        chapter: position.chapter,
        beforeKey: position.before,
        afterKey: position.after,
        endOffer: position.endOffer,
      });
      const before = navigation.getEntry(position.before);
      const after = navigation.getEntry(position.after);
      expect(before?.chapter.name).toBe(position.chapter);
      expect(after?.chapter.name).toBe(position.chapter);
      expect(after?.story.name).toBe(position.sourceTitle);
    });
    expect(relocatedEventEdForChapter('EP. 1 Awakening')).toBeUndefined();
  });

  test('Zero Charge YouTube ED sits between Eye of the Times and Steppenwolf', () => {
    const chapterName = 'EP. 15.3 Zero Charge';
    const chapter = navigation.chapters.main.find((item) => item.name === chapterName);
    if (!chapter) throw new Error('Zero Charge missing');
    const edKey = 'event-media:EP. 15.3 Zero Charge:song:0';
    expect(eventEndLinks(chapterName).map((link) => ({
      key: link.key, url: link.url, label: link.label, kind: link.kind,
    }))).toEqual([{
      key: edKey,
      url: 'https://www.youtube.com/watch?v=OIp7ivwFUjU',
      label: 'Event ED',
      kind: 'song',
    }]);
    // Relocating the ED does not touch the separately configured start PV.
    expect(eventMediaForChapter(chapterName).start.map((link) => link.url))
      .toEqual(['https://www.youtube.com/watch?v=XUay4S16ugo']);
    const graph = buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
    const edges = graph.edges.map((edge) => `${edge.source}->${edge.target}`);
    const before = '-70-a-22.txt';
    const after = '-70-e-1.txt';
    expect(edges).toContain(`${before}->${edKey}`);
    expect(edges).toContain(`${edKey}->${after}`);
    expect(edges).not.toContain(`${before}->${after}`);
    expect(edges).not.toContain(`${after}->${edKey}`);
    expect(graph.nodes.find((node) => node.id === edKey)).toMatchObject({
      label: 'Event ED', media: 'song',
    });
    expect(graph.nodes.find((node) => node.id === before)?.label).toBe('Eye of the Times');
    expect(graph.nodes.find((node) => node.id === after)?.label).toBe('Steppenwolf');
    // The ED route node is media, never an extra story in the catalog.
    expect(chapter.stories.some((story) => story.files.some((file) => (
      /event-media|Zero Charge Event ED/.test(String(file))
    )))).toBe(false);
    expect(navigation.routeForEntry(after)?.terminal).toBe(true);
  });

  test('finishing or skipping Zero Charge ED continues to Steppenwolf, not home or next chapter', () => {
    const [ed] = eventEndLinks('EP. 15.3 Zero Charge');
    // The following key belongs to the same chapter, so this is a mid-chapter
    // film rather than a chapter-closing ED that opens the end card.
    expect(eventMediaEndsChapter(ed, '-70-e-1.txt')).toBe(false);
    expect(simulator).toContain('const relocatedEd = relocatedEventEdForChapter(chapter.name);');
    expect(simulator).toContain('const following = navigation.getEntry(relocatedEd.afterKey);');
    expect(simulator).toContain('key: following.key,');
    expect(simulator).toMatch(/label: `Continue to \$\{storyNodeTitle\(/);
    // The timeline inserts every configured hosted ED just after its beforeKey.
    expect(simulator).toContain('const before = itemsWithEd.findIndex((item) => item.key === relocatedEd.beforeKey);');
    expect(simulator).toContain('itemsWithEd.splice(before + 1, 0, ...media.end.map(mediaPart));');
    // End-card slot: Zero Charge has none because its ED moved inside; Quantum
    // retains its Bonus finale behavior. No other chapter changes.
    expect(simulator).toMatch(
      /if \(relocatedEd\.endOffer === 'finale'\) \{[\s\S]*?return \[\];/,
    );
    expect(simulator).toContain('return eventMediaForChapter(entry.chapter.name).end;');
    // The former local native placeholder is gone; its raw cue archive remains.
    expect(read('src/data/in-game-ed-markers.json')).not.toContain('202407Activity_Credit');
    expect(read('src/data/pv-cues.json')).toContain('"unresolvedCredits2"');
  });
});
