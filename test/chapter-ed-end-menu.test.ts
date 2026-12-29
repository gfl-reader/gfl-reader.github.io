import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

import { navigation } from '../src/story/navigation';
import {
  eventEndLinks, eventStartLinks, type EventMediaLink,
} from '../src/story/eventMedia';
import eventMediaEndsChapter from '../src/story/eventMediaEnding';
import { readingEntryIsOptional } from '../src/story/readingOrder';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const eventMediaView = read('../src/components/viewer/EventMediaView.vue');
const chapterEndCard = read('../src/components/viewer/ChapterEndCard.vue');
const teller = read('../src/components/viewer/StoryTeller.vue');

function nextReadingStartKey(chapterName: string): string | undefined {
  const chapter = navigation.chapterOrder.find((entry) => entry.name === chapterName);
  const reading = chapter ? navigation.readingEntryForChapter(chapter) : undefined;
  if (!reading) return undefined;
  for (let i = navigation.readingOrder.indexOf(reading) + 1;
    i < navigation.readingOrder.length; i += 1) {
    const next = navigation.readingOrder[i];
    if (!readingEntryIsOptional(next)) {
      return next.keys[0];
    }
  }
  return undefined;
}

describe('chapter-ending event EDs', () => {
  test('only EDs whose next target leaves the chapter end the chapter', () => {
    const [shattered] = eventEndLinks('EP. 11.75 Shattered Connexion');
    expect(shattered?.kind).toBe('song');
    const nextShattered = nextReadingStartKey('EP. 11.75 Shattered Connexion');
    expect(nextShattered).toBeDefined();
    expect(navigation.getEntry(nextShattered!)?.chapter.name)
      .not.toBe('EP. 11.75 Shattered Connexion');
    expect(eventMediaEndsChapter(shattered, nextShattered)).toBe(true);
    // A next chapter that opens with a start PV is still the next chapter.
    const nextChapter = navigation.getEntry(nextShattered!)?.chapter;
    const [pv] = nextChapter ? eventStartLinks(nextChapter.name) : [];
    if (pv) {
      expect(eventMediaEndsChapter(shattered, pv.key)).toBe(true);
    }

    const [quantum] = eventEndLinks('EP. 15.9 Quantum Fluctuation');
    expect(quantum?.key).toBe('event-media:EP. 15.9 Quantum Fluctuation:song:0');
    const postCredits = navigation.getEntry('-77-a-46-postcredits.txt');
    expect(postCredits?.chapter.name).toBe('EP. 15.9 Quantum Fluctuation');
    // Quantum Fluctuation's ED sits before its post-credits scene in the same chapter.
    expect(eventMediaEndsChapter(quantum, postCredits?.key)).toBe(false);

    // Start PVs and trailing non-chapter media never use the ED path.
    const fakePv: EventMediaLink = { ...shattered!, key: 'event-media:fake:pv', kind: 'pv' };
    expect(eventMediaEndsChapter(fakePv, undefined)).toBe(false);

    // While another ED in the same chapter follows, keep chaining EDs.
    const chained: EventMediaLink = {
      ...shattered!,
      key: 'event-media:EP. 11.75 Shattered Connexion:song:fake-first',
    };
    expect(eventMediaEndsChapter(chained, shattered!.key)).toBe(false);
    expect(eventMediaEndsChapter(shattered, undefined)).toBe(true);
  });

  test('the reader and ED page share the same end-of-chapter card', () => {
    expect(teller).toContain("import ChapterEndCard from './ChapterEndCard.vue';");
    expect(teller).toContain('<chapter-end-card v-else-if="ended && !endPanelDismissed && !autoContinues');
    expect(teller).toContain(':next-unread-chapter="nextUnreadChapter"');
    expect(teller).not.toContain('Next unread chapter');
    expect(eventMediaView).toContain("import ChapterEndCard from './ChapterEndCard.vue';");
    expect(eventMediaView).toContain('<chapter-end-card v-if="showEndMenu && endMenu"');
    expect(chapterEndCard).toContain('<p class="end-action-label">Next unread chapter</p>');
    expect(chapterEndCard).toContain('<span class="btn-title">Next unread chapter</span>');
    expect(chapterEndCard).toContain('<p class="end-action-label">Next chapter in reading order</p>');
    expect(chapterEndCard).toContain('<span class="btn-title">Next chapter</span>');
    expect(chapterEndCard).toContain('@click="emit(\'navigate\', nextUnreadChapter.key)"');
    expect(chapterEndCard).toContain('@click="emit(\'navigate\', nextChapter.key)"');
    expect(chapterEndCard).toContain('@click="emit(\'home\')"');
    expect(chapterEndCard).toContain('@click="emit(\'stay\')"');
  });

  test('a finished ED opens the card instead of auto-continuing', () => {
    const markPlayed = eventMediaView.indexOf('markMediaPlayed(props.media.key);');
    const endMenu = eventMediaView.indexOf('if (props.endMenu) {');
    const autoContinue = eventMediaView.indexOf('if (props.autoContinue !== false && props.next) {');
    expect(markPlayed).toBeGreaterThan(-1);
    expect(endMenu).toBeGreaterThan(markPlayed);
    expect(autoContinue).toBeGreaterThan(endMenu);
    expect(eventMediaView).toContain('showEndMenu.value = true;');
    expect(eventMediaView).toContain("emit('open-map')");
    expect(eventMediaView).toContain('if (key === props.media.key)');
    expect(eventMediaView).toContain('replayMedia();');
  });

  test('the simulator captures the chapter card only for chapter-reached EDs', () => {
    expect(simulator).toContain(
      'const mediaEndMenuContext = ref<ChapterEndCardProps | undefined>(undefined);',
    );
    expect(simulator).toContain(
      'eventMediaEndsChapter(currentMedia.value, currentMediaNavigation.value.next?.key)',
    );
    const autoContinueStart = simulator.indexOf('const mediaAutoContinueForView = computed');
    const autoContinueBlock = simulator.slice(
      autoContinueStart,
      simulator.indexOf('const mediaEndMenu', autoContinueStart),
    );
    expect(autoContinueStart).toBeGreaterThan(-1);
    expect(autoContinueBlock).toContain('if (standaloneMedia.value) {');
    expect(autoContinueBlock).toContain(
      "currentMedia.value?.kind === 'song' && currentMediaAtChapterEnd.value",
    );
    expect(autoContinueBlock).toContain('return mediaAutoContinue.value;');
    expect(simulator).toContain(':end-menu="mediaEndMenu"');
    expect(simulator).toContain(':auto-continue="mediaAutoContinueForView"');
    expect(simulator).toContain(':track-progress="!standaloneMedia"');
    expect(simulator).toContain('@open-map="openMediaMap"');

    // End-panel and timeline clicks capture the exact suggestions shown there.
    expect(simulator).toContain('mediaEndMenuContext.value = captureChapterEndMenu();');
    expect(simulator).toContain('nextUnreadChapter: nextUnreadSuggestion.value,');
    expect(simulator).toContain('nextChapter: nextChapterSuggestion.value,');
    expect(simulator).toContain('nextNightStage: nightStageSuggestion.value,');
    expect(simulator).toContain('eventEndMedia: [...chapterEndMedia.value],');
    expect(simulator).toContain('if (media?.kind === \'song\') {');
    expect(simulator).toContain('mediaAutoContinue.value = media?.kind !== \'pv\';');

    // Home/direct routes never adopt a chapter card, and dedicated home EDs
    // return home rather than advancing into the next chapter.
    expect(simulator).toMatch(
      /function openMediaFromMenu\(key: string\) \{[\s\S]*?mediaEndMenuContext\.value = undefined;/,
    );
    expect(simulator).toMatch(
      /function openStoryKeyDirect\(key: string\) \{[\s\S]*?mediaEndMenuContext\.value = undefined;/,
    );
    expect(simulator).toMatch(
      /function updateFromLocation\(\) \{[\s\S]*?mediaEndMenuContext\.value = undefined;/,
    );
    expect(simulator).toMatch(
      /function goHome\(\) \{[\s\S]*?mediaEndMenuContext\.value = undefined;/,
    );
  });

  test('end-card chapter handoff resumes only when unread is not the next chapter', () => {
    expect(simulator).toContain('chapterPopupResumeAllowed(popupTargets.unread, popupTargets.next)');
    expect(simulator).toContain(
      'mediaEndMenuContext.value.nextUnreadChapter?.key',
    );
    expect(simulator).toContain('keys.forEach((entryKey) => clearSavedPosition(entryKey));');
    expect(simulator).toContain('openStory(key, preservesRoute, preserveProgress);');
    expect(simulator).toContain('pendingPopupChapterResume = { chapter: targetChapterName, resume: true };');
    expect(simulator).toMatch(
      /const unread = nextUnreadSuggestion\.value\?\.key|unread: nextUnreadSuggestion\.value\?\.key/,
    );
  });
});
