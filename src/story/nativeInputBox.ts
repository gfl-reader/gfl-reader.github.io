import DATA from '../data/native-input-box-cues.json';

export interface NativeInputBoxCue {
  readonly story: string;
  readonly rawLine: number;
  readonly compiledLine: number;
  readonly textPrefix: string;
  readonly password: string;
  /** Reminder shown after three failed submissions; both clues occur in-story. */
  readonly hint: string;
  readonly errors: readonly string[];
}

const CUES = (DATA.cues as unknown as NativeInputBoxCue[]).map((cue) => Object.freeze({
  ...cue,
  errors: Object.freeze([...cue.errors]),
}));

function normalizedKey(key: string): string {
  const slash = key.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^public\/stories\//, '');
  return slash.endsWith('.txt') ? slash : `${slash}.txt`;
}

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

/** Match the two localized puzzle lines carrying a native InputBox cue. */
export function getNativeInputBoxCue(storyKey: string, html: string): NativeInputBoxCue | null {
  const story = normalizedKey(storyKey);
  const text = plainText(html);
  // Compiled lines keep branch/class directives before the paragraph HTML.
  return CUES.find((cue) => cue.story === story && text.includes(cue.textPrefix)) ?? null;
}

export const NATIVE_INPUT_BOX_CUES = CUES;
export const NATIVE_INPUT_BOX_KEYS = Object.freeze([
  '7', '8', '9', '4', '5', '6', '1', '2', '3', 'del', '0', 'confirm',
]);
