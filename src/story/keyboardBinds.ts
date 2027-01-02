/**
 * Reader keyboard bindings shared by the reader handler and the menu list.
 *
 * Space/Enter advance and Escape are core reading behaviour and stay active
 * even when the "Disable keyboard binds" setting is on; the remaining button
 * shortcuts are optional.
 */
export type ReaderKeyboardAction =
  | 'advance'
  | 'choice'
  | 'auto'
  | 'log'
  | 'hide'
  | 'timeline'
  | 'stages'
  | 'menu'
  | 'display'
  | 'back';

export interface ReaderKeyboardBind {
  action: ReaderKeyboardAction;
  keys: readonly string[];
  label: string;
  /** False for Space/Enter and Escape, which stay active when binds are off. */
  toggleable: boolean;
}

export const READER_KEYBOARD_BINDS: readonly ReaderKeyboardBind[] = Object.freeze([
  {
    action: 'advance', keys: ['Space', 'Enter'], label: 'Next line / hold to skim', toggleable: false,
  },
  {
    action: 'choice', keys: ['1–9'], label: 'Select a choice', toggleable: true,
  },
  {
    action: 'auto', keys: ['A'], label: 'Auto', toggleable: true,
  },
  {
    action: 'log', keys: ['L'], label: 'Log', toggleable: true,
  },
  {
    action: 'hide', keys: ['H'], label: 'Hide / show UI', toggleable: true,
  },
  {
    action: 'timeline', keys: ['T'], label: 'Timeline', toggleable: true,
  },
  {
    action: 'stages', keys: ['S'], label: 'Stage selection', toggleable: true,
  },
  {
    action: 'menu', keys: ['M'], label: 'Menu', toggleable: true,
  },
  {
    action: 'display', keys: ['F'], label: 'Fullscreen / landscape', toggleable: true,
  },
  {
    action: 'back',
    keys: ['Esc'],
    label: 'Close timeline, stage selector or log',
    toggleable: false,
  },
]);

/**
 * Resolves a physical key to a toggleable button shortcut. Returns null for
 * Space/Enter and Escape (handled separately and always active) and for keys
 * that are not bindings.
 */
export function readerKeyboardAction(key: string): ReaderKeyboardAction | null {
  const normalized = key.length === 1 ? key.toLowerCase() : key;
  switch (normalized) {
    case 'a': return 'auto';
    case 'l': return 'log';
    case 'h': return 'hide';
    case 't': return 'timeline';
    case 's': return 'stages';
    case 'm': return 'menu';
    case 'f': return 'display';
    default:
      return /^[1-9]$/.test(normalized) ? 'choice' : null;
  }
}
