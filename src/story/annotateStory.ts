/**
 * Shared story-node annotation pipeline used by both the reader and offline
 * chapter downloads. Every injected effect cue (CG effects, global visual
 * effects, CN effects, shakes, BGM delays, in-game ED markers, credits) is
 * applied before `collectNodeAssetManifest` so downloaded chapters contain
 * every asset the live reader can request from start to end.
 */
import type { StoryLanguage } from './settings';

// eslint-disable-next-line import/prefer-default-export
export async function annotateStoryMarkdown(
  source: string,
  key: string,
  language: StoryLanguage,
  includeCredits = false,
): Promise<string> {
  const [
    { applySpriteScaleOverrides, applySpriteScaleOverridesCn },
    { injectBackgroundMoveTags },
    { injectCgEffectTags },
    { injectGlobalVisualEffectTags },
    { injectGlobalAvgEffectTags },
    { injectCgDelayTags },
    { injectControllerShakeTags, injectControllerShakeTagsCn },
    { injectNewShakeTags, injectNewShakeTagsCn },
    { injectCnEffectTags },
    { injectInGameEdMarkerTags },
    { injectStoryCreditsTags },
  ] = await Promise.all([
    import('./spriteTransforms'),
    import('./backgroundMoves'),
    import('./cgEffects'),
    import('./globalVisualEffects'),
    import('./globalAvgMotionCues'),
    import('./cgDelayCues'),
    import('./controllerShake'),
    import('./newShake'),
    import('./cnEffectInjection'),
    import('./inGameEdMarkers'),
    import('./storyCredits'),
  ]);
  const scaled = language === 'en'
    ? applySpriteScaleOverrides(source, key)
    : applySpriteScaleOverridesCn(source, key);
  const baseAnnotated = language === 'en'
    ? injectCgEffectTags(injectBackgroundMoveTags(scaled, key), key) : scaled;
  const cgAnnotated = language === 'en'
    ? injectGlobalVisualEffectTags(baseAnnotated, key) : scaled;
  const annotated = language === 'en'
    ? injectNewShakeTags(injectGlobalAvgEffectTags(cgAnnotated, key), key)
    : injectNewShakeTagsCn(scaled, key);
  const cgDelayAnnotated = language === 'en'
    ? injectControllerShakeTags(injectCgDelayTags(annotated, key), key)
    : injectControllerShakeTagsCn(injectCnEffectTags(annotated, key), key);
  const creditsAnnotated = includeCredits
    ? injectStoryCreditsTags(cgDelayAnnotated, key, language)
    : cgDelayAnnotated;
  return injectInGameEdMarkerTags(creditsAnnotated, key);
}
