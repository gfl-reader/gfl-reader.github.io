import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  getDroppedGlobalSfxCues, getEnabledPrefabAudioTriggers, getPrefabAudioTriggers,
} from '../src/story/sfxRuntimeCues';
import { getDroppedGlobalSfxCues as getFullDropped } from '../src/story/globalSfxCoverage';

const read = (path: string) => fs.readFileSync(path, 'utf8');

describe('compact runtime SFX cues', () => {
  it('matches the full audit ledger for prefab triggers and dropped cues', () => {
    const full = JSON.parse(read('src/data/global-sfx-coverage.json'));
    const runtime = JSON.parse(read('src/data/sfx-runtime-cues.json'));
    expect(runtime.prefabAudioTriggers).toEqual(full.prefabAudioTriggers);
    expect(runtime.droppedCues.length).toBeLessThan(1000);
    expect(read('src/data/sfx-runtime-cues.json').length).toBeLessThan(120000);
    expect(read('src/data/sfx-runtime-cues.json').length)
      .toBeLessThan(read('src/data/global-sfx-coverage.json').length * 0.2);
    expect(getEnabledPrefabAudioTriggers().length)
      .toBe(full.prefabAudioTriggers.filter((t: { enabled: boolean }) => t.enabled).length);
    expect(getPrefabAudioTriggers('DoomsdayClock07')).toHaveLength(1);
    ['startavg/start0.txt', '0-4-1.txt', '8-1-2e.txt'].forEach((key) => {
      expect(getDroppedGlobalSfxCues(key)).toEqual(getFullDropped(key));
    });
  });

  it('does not bundle the full 30k-cue audit ledger into the reader', () => {
    const story = read('src/story/globalSfxCoverage.ts');
    const runtime = read('src/story/sfxRuntimeCues.ts');
    expect(runtime).toContain("import sfxRuntimeJson from '../data/sfx-runtime-cues.json';");
    expect(runtime).toContain('import type {');
    expect(story).toContain("import sfxData from '../data/global-sfx-coverage.json';");
    ['src/story/cgEffects.ts', 'src/story/nodeAssets.ts', 'src/components/viewer/StoryTeller.vue']
      .forEach((file) => {
        expect(read(file)).not.toContain('from \'./globalSfxCoverage\'');
        expect(read(file)).not.toContain("from '../../story/globalSfxCoverage'");
      });
  });
});
