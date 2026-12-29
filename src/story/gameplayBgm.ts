import rawFallbacks from '../data/story-gameplay-bgm.json';

/**
 * Gameplay-stage music used when an AVG script was extracted from a gameplay
 * section and carries no BGM directive of its own. Native battle maps play
 * mission music separately, so in-stage dialogue scripts (point/round,
 * prologue tutorial overlay parts, battle tips) have no :audio BGM cue.
 * Mapping is derived from stc/story_util + stc/mission + audiotemplate.txt.
 */
const fallbacks = rawFallbacks as Record<string, string>;

function storyKeyCandidates(storyKey: string): string[] {
  const normalized = storyKey
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/\.txt$/i, '')
    .toLowerCase();
  const basename = normalized.replace(/^.*\//, '');
  return normalized === basename ? [normalized] : [normalized, basename];
}

/** Audio URL for the gameplay BGM fallback of this story, if known. */
export function getGameplayBgmFallback(storyKey: string): string | undefined {
  const key = storyKeyCandidates(storyKey)
    .find((candidate) => fallbacks[candidate] !== undefined);
  const bgm = key ? fallbacks[key] : undefined;
  return bgm ? `/audio/bgm/${bgm}.m4a` : undefined;
}

/** Exposed for data validation tests. */
export function gameplayBgmFallbackMap(): Readonly<Record<string, string>> {
  return fallbacks;
}
