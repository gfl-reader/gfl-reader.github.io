/**
 * Compact runtime subset of the whole-corpus SFX ledger.
 *
 * The full `global-sfx-coverage.json` audit (30,525 cues / 645 KiB) is only
 * needed by build/test tooling. The reader only needs the 13 native prefab
 * AudioTriggers and the 583 dropped-same-line cues (~82 KiB total), so keeping
 * this separate avoids parsing and freezing the full ledger at startup.
 */
import sfxRuntimeJson from '../data/sfx-runtime-cues.json';
import type {
  GlobalSfxCue, GlobalSfxPrefabAudioTrigger,
} from './globalSfxCoverage';
import { normalizeGlobalSfxStoryKey } from './sfxStoryKey';

const data = sfxRuntimeJson as unknown as {
  readonly prefabAudioTriggers: readonly GlobalSfxPrefabAudioTrigger[];
  readonly droppedCues: readonly GlobalSfxCue[];
};

const droppedByStory = new Map<string, readonly GlobalSfxCue[]>();
data.droppedCues.forEach((cue) => {
  const key = normalizeGlobalSfxStoryKey(cue.story);
  const list = droppedByStory.get(key);
  if (list) {
    (list as GlobalSfxCue[]).push(cue);
  } else {
    droppedByStory.set(key, [cue]);
  }
});

/** Authored raw occurrences omitted from the compiled mirror on a multi-sound raw line. */
export function getDroppedGlobalSfxCues(storyKey: string): readonly GlobalSfxCue[] {
  return droppedByStory.get(normalizeGlobalSfxStoryKey(storyKey)) ?? [];
}

/** Native prefab AudioTrigger records that are enabled and should run on playOnStart. */
export function getEnabledPrefabAudioTriggers(): readonly GlobalSfxPrefabAudioTrigger[] {
  return data.prefabAudioTriggers.filter((trigger) => trigger.enabled);
}

/** Native prefab AudioTrigger records attached to a raw common_effect code. */
export function getPrefabAudioTriggers(effect: string): readonly GlobalSfxPrefabAudioTrigger[] {
  return data.prefabAudioTriggers.filter((trigger) => trigger.effect === effect);
}
