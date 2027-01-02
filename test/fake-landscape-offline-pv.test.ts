import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { rotatedScreenToLogicalPoint } from '../src/story/viewport';

const read = (path: string) => fs.readFileSync(path, 'utf8');
const simulator = read('src/components/simulator/StorySimulator.vue');
const list = read('src/components/simulator/StoryList.vue');
const search = read('src/components/simulator/StorySearch.vue');
const likes = read('src/story/tololoLikes.ts');

describe('fake-landscape simulator popups', () => {
  test('Turnstile challenge mounts inside rotated #app with logical coordinates', () => {
    expect(likes).toContain(
      "  forceLandscapeActive, logicalViewportSize, rotatedScreenToLogicalPoint,\n} from './viewport';",
    );
    expect(likes).toContain(
      "(document.getElementById('app') ?? document.body).appendChild(container);",
    );
    expect(likes).toContain('const viewport = logicalViewportSize();');
    expect(likes).toContain(
      'rotatedScreenToLogicalPoint(rect.right, rect.top, appRect, viewport.height);',
    );
    expect(likes).toContain('const safeLeft = safe(\'--stage-safe-left\');');
    expect(likes).toContain(
      'const maxLeft = Math.max(minLeft, viewport.width - 316 - safeRight);',
    );
    expect(likes).toContain(
      'const maxTop = Math.max(minTop, viewport.height - 72 - safeBottom);',
    );
    expect(likes).not.toContain('window.innerWidth');
    expect(likes).not.toContain('window.innerHeight');
    expect(simulator).toContain(
      'html .tololo-turnstile-host {\n  max-width: calc(var(--viewport-width, 100vw)\n'
      + '    - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px) - 16px);',
    );
  });

  test('full-text search modal sizes from logical viewport vars only', () => {
    expect(search).toContain(
      'max-width:calc(var(--viewport-width, 100vw) * 0.9\n'
      + '        - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px));',
    );
    expect(search).toContain(
      'max-height:calc(var(--viewport-height, 100vh) * 0.9\n'
      + '        - var(--stage-safe-top, 0px) - var(--stage-safe-bottom, 0px));',
    );
    expect(search).not.toContain('min(90vw');
    expect(search).not.toContain('min(90vh');
    expect(search).toContain('to="#app"');
  });
});

describe('offline mode skips chapter-start PVs', () => {
  test('reading entry start and next-chapter fallback skip PVs offline', () => {
    expect(simulator).toContain("import { offlineMode } from '../../story/onlineStatus';");
    expect(simulator).toContain(
      'const fallbackKey = navigation.firstKeyOfReadingEntry(reading, isStoryRead)\n    ?? reading.keys[0];\n  if (offlineMode.value) {\n    return fallbackKey;\n  }',
    );
    expect(simulator).toContain(
      'const start = offlineMode.value\n      ? undefined\n      : eventStartLinks(nextChapter.name)[0];',
    );
    expect(simulator).toContain(
      'let nextUnplayedStart = nextLink;\n  if (media.start) {\n'
      + '    nextUnplayedStart = offlineMode.value\n      ? undefined\n'
      + '      : group.slice(index + 1).find((link) => !isMediaPlayed(link.key));\n  }',
    );
    expect(simulator).toContain(
      'const finale = offlineMode.value ? undefined : finaleMediaLinks()[0];',
    );
  });

  test('story list chapter opens skip the start PV offline', () => {
    expect(list).toContain("import { offlineMode } from '../../story/onlineStatus';");
    expect(list).toContain('const startMedia = chapter && !offlineMode.value');
  });
});

describe('fake-landscape coordinate mapping', () => {
  test('rotated screen point maps back to the logical top-left', () => {
    const appRect = {
      left: 0,
      top: 0,
      right: 390,
      bottom: 844,
    };
    // Logical (20, 30) on an 844x390 rotated box appears at screen (390 - 30, 20).
    expect(rotatedScreenToLogicalPoint(360, 20, appRect, 390)).toEqual({
      x: 20,
      y: 30,
    });
  });
});
