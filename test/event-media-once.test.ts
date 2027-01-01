import { readFileSync } from 'node:fs';
import {
  beforeEach, describe, expect, it,
} from 'vitest';

import {
  exportProgress, importProgress, isMediaPlayed, loadProgress, markMediaPlayed,
  progress,
} from '../src/story/progress';
import { navigation } from '../src/story/navigation';
import { eventStartLinks } from '../src/story/eventMedia';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const orderView = read('../src/components/simulator/ReadingOrderView.vue');
const eventMediaView = read('../src/components/viewer/EventMediaView.vue');

describe('chapter-start PV played state', () => {
  beforeEach(async () => {
    await loadProgress();
    progress.playedMedia = [];
  });

  it('marks a PV played, deduplicates it, and restores it through backups', async () => {
    const key = 'event-media:EP. 13.5 Mirror Stage:pv:0';
    markMediaPlayed(key);
    markMediaPlayed(key);
    expect(isMediaPlayed(key)).toBe(true);
    expect(progress.playedMedia).toEqual([key]);

    const backup = exportProgress();
    progress.playedMedia = [];
    expect(await importProgress(backup)).toBe(true);
    expect(isMediaPlayed(key)).toBe(true);

    // Older backups without playedMedia stay importable and clear the list.
    expect(await importProgress(JSON.stringify({ version: 1, stories: {} }))).toBe(true);
    expect(progress.playedMedia).toEqual([]);
  });

  it('opens home chapter cards at the first unplayed PV or the first stage node', () => {
    expect(orderView).toContain('import {\n  isMediaPlayed, isStoryRead');
    expect(orderView).toContain('eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))');
    expect(orderView).toContain('const start = startMedia && (untouched || wasAllRead) ? startMedia.key : undefined;');
    expect(orderView).toContain('navigation.chapterStartKey(chapter)');
    expect(simulator).toContain('navigation.firstKeyOfReadingEntry(reading, isStoryRead)');
  });

  it('starts zero-PV chapters at their canonical first node, not catalog order', () => {
    const entry = navigation.readingOrder.find(
      (candidate) => candidate.title === 'Continuum Turbulence',
    );
    expect(entry).toBeDefined();
    const chapter = entry!.chapters[0];
    expect(eventStartLinks(chapter.name)).toEqual([]);
    // Catalog order puts -24-2-1 first; the stage graph's canonical flow opens
    // with the -24-1-1 prologue node.
    expect(entry!.keys[0]).toBe('-24-2-1.txt');
    expect(navigation.flowOrderForChapter(chapter)[0].key).toBe('-24-1-1.txt');
    expect(navigation.chapterStartKey(chapter)).toBe('-24-1-1.txt');
    expect(navigation.firstKeyOfReadingEntry(entry!, () => false)).toBe('-24-1-1.txt');
    // A finished first node rolls into the next canonical node, not -24-2-1.
    expect(navigation.firstKeyOfReadingEntry(
      entry!,
      (key) => key === '-24-1-1.txt' || key === '-24-1-2first.txt',
    )).toBe('-24-2-1.txt');
  });

  it('plays the next chapter\'s unplayed start PV even when its stories were opened', () => {
    expect(simulator).toContain('const start = chapter\n    ? eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))');
    // Next chapter / next unread must route through an unplayed PV regardless
    // of whether the chapter's story nodes were already opened.
    expect(simulator).toContain('if (start) {\n    return start.key;');
    expect(simulator).not.toContain('if (start && !hasRead) {');
  });

  it('plays home PV/ED/credits standalone without chapter or progress changes', () => {
    expect(orderView).toContain("(event: 'open-media', key: string): void");
    expect(orderView).toContain('@open-media="emit(\'open-media\', $event.key)"');
    expect(orderView).toContain('@click="openFinaleMedia(media)"');
    expect(orderView).toContain("emit('open-media', media.key);");
    expect(simulator).toContain('@open-media="openMediaFromMenu"');
    expect(simulator).toContain('const standaloneMedia = ref(false);');
    const menuStart = simulator.indexOf('function openMediaFromMenu(key: string) {');
    const menuBody = simulator.slice(menuStart, simulator.indexOf('\n}', menuStart));
    expect(menuBody).toContain('playCreditsFromStageMap(key, true)');
    expect(menuBody).toContain('openStory(key, false, false, true)');
    expect(menuBody).not.toContain("eventMediaByKey(key)?.kind !== 'pv'");
    expect(simulator).toContain('openStory(storyKey, false, true, returnHome);');
    const openStart = simulator.indexOf('function openStory(');
    const openBody = simulator.slice(openStart, simulator.indexOf('\n}', openStart));
    expect(openBody).toContain('standaloneMedia.value = homeMedia;');
    expect(openBody).toContain('trackReadingProgress.value = !homeMedia;');
    expect(openBody).toContain('resumePromptAllowed.value = !homeMedia;');
    expect(openBody).toContain('mediaAutoContinue.value = false;');
    expect(openBody).toContain('if (!homeMedia) {');
    expect(simulator).toContain(':auto-continue="mediaAutoContinueForView"');
    expect(simulator).toContain(':track-progress="!standaloneMedia"');
    expect(eventMediaView).toContain('if (props.trackProgress !== false) {');
    expect(eventMediaView).toContain('if (props.autoContinue !== false && props.next) {');
    expect(eventMediaView).toContain("emit('home');");
  });

  it('treats timeline media nodes as manual replays too', () => {
    expect(simulator).toContain('// Timeline PV/ED buttons are replays, not a chapter-start handoff.');
    expect(simulator).toContain("mediaAutoContinue.value = eventMediaByKey(targetKey)?.kind !== 'pv';");
  });

  it('never auto-chains into another already played start PV', () => {
    expect(simulator).toContain('const nextUnplayedStart = media.start');
    expect(simulator).toContain('group.slice(index + 1).find((link) => !isMediaPlayed(link.key))');
  });
});
