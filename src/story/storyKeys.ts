/**
 * Shared story-key normalization for cue, asset and progress lookups.
 *
 * Mirrored scripts are keyed by paths relative to `public/stories` (EN) or
 * `public/stories-cn` (CN), sometimes with a leading slash, `./`, Windows
 * separators or a `.txt` suffix. Cue tables use either the suffix-free form
 * (most EN ledgers) or the canonical `.txt` form (CN ledgers and video/PV
 * tables). One helper keeps those forms consistent across modules.
 */
export interface StoryKeyOptions {
  /** Also strip `public/stories-cn/` and `stories-cn/` prefixes. */
  cn?: boolean;
  /** `strip` (default) removes `.txt`; `keep` ensures `.txt`. */
  extension?: 'strip' | 'keep';
}

export function normalizeStoryKey(storyKey: string, options: StoryKeyOptions = {}): string {
  const { cn = false, extension = 'strip' } = options;
  let key = storyKey.trim().replace(/\\/g, '/');
  key = key.replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  const prefixPattern = cn
    ? /^(?:(?:public\/)?stories(?:-cn)?\/)+/
    : /^(?:(?:public\/)?stories\/)+/;
  key = key.replace(prefixPattern, '');
  if (extension === 'keep') {
    return key.endsWith('.txt') ? key : `${key}.txt`;
  }
  return key.toLowerCase().endsWith('.txt') ? key.slice(0, -4) : key;
}

/** Canonical `.txt` key, stripping EN mirror prefixes. */
export function normalizeStoryKeyWithExtension(storyKey: string): string {
  return normalizeStoryKey(storyKey, { extension: 'keep' });
}

/** Canonical `.txt` key, stripping EN and CN mirror prefixes. */
export function normalizeCnStoryKey(storyKey: string): string {
  return normalizeStoryKey(storyKey, { cn: true, extension: 'keep' });
}

/** Alias kept for the background-move cue table. */
export const normalizeBackgroundStoryKey = normalizeStoryKey;
/** Alias kept for the global SFX cue ledgers. */
export const normalizeGlobalSfxStoryKey = normalizeStoryKey;
/** Alias kept for the common-effect cue table. */
export const normalizeCommonEffectStoryKey = normalizeStoryKey;
