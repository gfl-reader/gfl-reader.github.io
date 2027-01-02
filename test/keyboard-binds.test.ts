import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  READER_KEYBOARD_BINDS, readerKeyboardAction,
} from '../src/story/keyboardBinds';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('reader keyboard binds', () => {
  it('lists every bind once and keeps core advance/escape always active', () => {
    const actions = READER_KEYBOARD_BINDS.map((bind) => bind.action);
    expect(new Set(actions).size).toBe(actions.length);
    expect(READER_KEYBOARD_BINDS.find((bind) => bind.action === 'advance'))
      .toMatchObject({ keys: ['Space', 'Enter'], toggleable: false });
    expect(READER_KEYBOARD_BINDS.find((bind) => bind.action === 'back'))
      .toMatchObject({ keys: ['Esc'], toggleable: false });
    expect(READER_KEYBOARD_BINDS.find((bind) => bind.action === 'choice'))
      .toMatchObject({ keys: ['1–9'], toggleable: true });
  });

  it('resolves the toggleable shortcut keys case-insensitively', () => {
    const resolved = Object.fromEntries(
      READER_KEYBOARD_BINDS
        .filter((bind) => bind.toggleable && bind.action !== 'choice')
        .map((bind) => [bind.keys[0], bind.action]),
    );
    Object.entries(resolved).forEach(([key, action]) => {
      expect(readerKeyboardAction(key)).toBe(action);
      expect(readerKeyboardAction(key.toLowerCase())).toBe(action);
      expect(readerKeyboardAction(key.toUpperCase())).toBe(action);
    });
    for (let digit = 1; digit <= 9; digit += 1) {
      expect(readerKeyboardAction(String(digit))).toBe('choice');
    }
    expect(readerKeyboardAction('0')).toBeNull();
    expect(readerKeyboardAction(' ')).toBeNull();
    expect(readerKeyboardAction('Enter')).toBeNull();
    expect(readerKeyboardAction('Escape')).toBeNull();
  });

  it('wires the reader listener, always-on escape, and the menu toggle/list', () => {
    const teller = read('src/components/viewer/StoryTeller.vue');
    expect(teller).toContain("import { readerKeyboardAction } from '../../story/keyboardBinds';");
    expect(teller).toContain("document.addEventListener('keydown', handleReaderShortcutKeyDown);");
    expect(teller).toContain("document.removeEventListener('keydown', handleReaderShortcutKeyDown);");
    const handler = teller.slice(
      teller.indexOf('function handleReaderShortcutKeyDown('),
      teller.indexOf('const currentTitle = computed'),
    );
    expect(handler.indexOf("event.key === 'Escape'"))
      .toBeLessThan(handler.indexOf('if (settings.disableKeyboardBinds) {'));
    expect(handler).toContain('showHistory();');
    expect(handler).toContain('timelineOpen.value = false;');
    expect(handler).toContain('endPanelDismissed.value = true;');
    expect(handler).toContain('chooseDisplayedOption(entry.key);');
    // Space/Enter keep advancing even while optional keyboard binds are off.
    const advance = teller.slice(
      teller.indexOf('function handleAdvanceKeyDown('),
      teller.indexOf('function handleAdvanceKeyUp('),
    );
    expect(advance).not.toContain('disableKeyboardBinds');

    const simulator = read('src/components/simulator/StorySimulator.vue');
    expect(simulator).toContain("import { READER_KEYBOARD_BINDS } from '../../story/keyboardBinds';");
    expect(simulator).toContain('v-model="settings.disableKeyboardBinds"');
    expect(simulator).toContain('<span>Disable keyboard binds</span>');
    expect(simulator).toContain('v-for="bind in READER_KEYBOARD_BINDS"');
    expect(simulator.indexOf('drawer-appearance-heading">Keyboard</div>'))
      .toBeLessThan(simulator.indexOf('<story-list :value="value"'));
    expect(simulator).toContain('showStageMap.value = false;');
    expect(simulator).toContain('showMenu.value = false;');
  });
});
