import { readFileSync } from 'node:fs';
import { computed } from 'vue';
import { describe, expect, test } from 'vitest';

import { navigation } from '../src/story/navigation';
import {
  offlineChapters, offlineSlotByteProgress, offlineSlotDownloadBytes,
} from '../src/story/offlineState';
import { slotSavedSizeLabel } from '../src/story/offlineSizes';
import { slotOfflineProgress, slotOfflineStatus } from '../src/story/offlineStatus';
import {
  atomicUnitsForKey, chapterSlotKey, entrySlotKey,
} from '../src/story/offlineSlots';

describe('connected offline download states', () => {
  test('chapter, reading entry, arc and tab share atomic units', () => {
    const chapter = navigation.chapters.main.find(
      (item) => item.name === 'EP. 15.9 Quantum Fluctuation',
    );
    expect(chapter).toBeDefined();
    const chapterKey = chapterSlotKey('main', chapter!);
    const entry = navigation.readingOrder.find(
      (candidate) => candidate.chapters[0] === chapter,
    );
    expect(entry).toBeDefined();
    const entryKey = entrySlotKey(entry!);
    expect(atomicUnitsForKey(entryKey)).toEqual([chapterKey]);
    expect(atomicUnitsForKey(`reading-arc:${entry!.saga}`)).toContain(chapterKey);
    expect(atomicUnitsForKey('tab:main')).toContain(chapterKey);
    expect(atomicUnitsForKey('tab:reading')).toContain(chapterKey);
    expect(atomicUnitsForKey('tab:skin')).not.toContain(chapterKey);
  });

  test('saved chapter updates entry but leaves partial arc/tab downloadable', () => {
    const chapter = navigation.chapters.main.find(
      (item) => item.name === 'EP. 15.9 Quantum Fluctuation',
    );
    const chapterKey = chapterSlotKey('main', chapter!);
    const entry = navigation.readingOrder.find(
      (candidate) => candidate.chapters[0] === chapter,
    )!;
    const entryKey = entrySlotKey(entry);
    const sagaKey = `reading-arc:${entry.saga}`;
    offlineChapters[chapterKey] = {
      status: 'saved', done: 1, total: 1, urls: ['/x'],
    };
    expect(slotOfflineStatus(chapterKey)).toBe('saved');
    expect(slotOfflineStatus(entryKey)).toBe('saved');
    expect(slotOfflineStatus(sagaKey)).not.toBe('saved');
    expect(slotOfflineStatus('tab:main')).not.toBe('saved');
    delete offlineChapters[chapterKey];
  });

  test('offline button blurs after click and switches to a delete control', () => {
    const src = readFileSync('src/components/simulator/OfflineButton.vue', 'utf8');
    expect(src).toContain('buttonEl.value?.blur();');
    expect(src).toContain("return 'Delete download';");
    expect(src).toContain('DeleteOutlineOutlined');
  });

  test('remaining size subtracts manifest assets already present locally', () => {
    const src = readFileSync('src/story/offlineSizes.ts', 'utf8');
    expect(src).toContain('slotRemainingBytes');
    expect(src).toContain('isUrlPresentLocally(url)');
    expect(src).toContain('atomicUnitsForKey(slotKey)');
  });

  test('saved size reports bytes downloaded for that click, not the full slot total', () => {
    const key = 'reading-arc:Sangvis Ferri Arc';
    offlineSlotDownloadBytes[key] = Math.round(40.5 * 1024 * 1024);
    expect(slotSavedSizeLabel(key, 'en')).toBe('40.5 MB');
    delete offlineSlotDownloadBytes[key];
  });

  test('delete tooltip is just click to delete and warms sizes only on hover', () => {
    const src = readFileSync('src/components/simulator/OfflineButton.vue', 'utf8');
    expect(src).toContain('Downloaded');
    expect(src).toContain('– click to delete');
    expect(src).toContain('warmOnHover');
  });

  test('saving progress shows downloaded/total megabytes', () => {
    const key = 'reading-arc:Sangvis Ferri Arc';
    offlineSlotByteProgress[key] = {
      done: 10 * 1024 * 1024,
      total: Math.round(40.5 * 1024 * 1024),
    };
    expect(slotOfflineProgress(key)).toBe('10.0 MB/40.5 MB');
    delete offlineSlotByteProgress[key];
  });

  test('computed parent progress follows active arc click without resetting', () => {
    const chapter = navigation.chapters.main.find(
      (item) => item.name === 'EP. 15.9 Quantum Fluctuation',
    )!;
    const chapterKey = chapterSlotKey('main', chapter);
    const entry = navigation.readingOrder.find(
      (candidate) => candidate.chapters[0] === chapter,
    )!;
    const sagaKey = `reading-arc:${entry.saga}`;
    const progress = computed(() => slotOfflineProgress('tab:reading'));
    expect(progress.value).toBeUndefined();
    offlineChapters[chapterKey] = {
      status: 'saving',
      done: 0,
      total: 2,
      bytesTotal: 100 * 1024 * 1024,
      bytesDone: 0,
    };
    offlineSlotByteProgress[sagaKey] = {
      done: 0,
      total: 100 * 1024 * 1024,
      units: [chapterKey],
      id: 7,
    };
    expect(progress.value).toBe('0 B/100 MB');
    const active = offlineSlotByteProgress[sagaKey];
    active.done = 10 * 1024 * 1024;
    expect(progress.value).toBe('10.0 MB/100 MB');
    delete offlineChapters[chapterKey];
    offlineChapters[chapterKey] = {
      status: 'saved',
      done: 2,
      total: 2,
      bytes: 30 * 1024 * 1024,
    };
    active.done = 30 * 1024 * 1024;
    expect(progress.value).toBe('30.0 MB/100 MB');
    delete offlineSlotByteProgress[sagaKey];
    delete offlineChapters[chapterKey];
  });

  test('overlapping parent buttons reuse active click byte totals without double counting', () => {
    const chapter = navigation.chapters.main.find(
      (item) => item.name === 'EP. 15.9 Quantum Fluctuation',
    )!;
    const chapterKey = chapterSlotKey('main', chapter);
    const entry = navigation.readingOrder.find(
      (candidate) => candidate.chapters[0] === chapter,
    )!;
    const sagaKey = `reading-arc:${entry.saga}`;
    offlineChapters[chapterKey] = {
      status: 'saving', done: 0, total: 1,
    };
    offlineSlotByteProgress[sagaKey] = {
      done: 10 * 1024 * 1024,
      total: Math.round(40.5 * 1024 * 1024),
      units: [chapterKey],
      id: 1,
    };
    expect(slotOfflineProgress('tab:reading')).toBe('10.0 MB/40.5 MB');
    delete offlineSlotByteProgress[sagaKey];
    delete offlineChapters[chapterKey];
  });
});
