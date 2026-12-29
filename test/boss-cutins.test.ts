import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import BOSS_CUTIN_JSON from '../src/data/boss-cutins.json';
import {
  BOSS_CUTIN_DEFINITIONS,
  BOSS_CUTIN_LINE_CUES,
  BOSS_CUTIN_STORY_PLACEMENTS,
  findBossCutinDefinition,
  getBossCutinLineCues,
  getBossCutinSoundEvents,
  getBossCutinsForStory,
} from '../src/story/bossCutins';
import { injectCgEffectTags } from '../src/story/cgEffects';
import { hasDeployedAsset } from './assetAvailability';

const publicDir = resolve(process.cwd(), 'public');

describe('boss battle cut-ins', () => {
  it('serves all 29 boss movies and their SFX assets', () => {
    expect(Object.keys(BOSS_CUTIN_DEFINITIONS)).toHaveLength(29);
    expect(findBossCutinDefinition('M4OGAScutin')).toBeUndefined();
    Object.entries(BOSS_CUTIN_DEFINITIONS).forEach(([code, definition]) => {
      expect(definition.code).toBe(code);
      expect(definition.durationSeconds).toBeGreaterThan(0);
      expect(existsSync(resolve(publicDir, 'pv', definition.file))).toBe(true);
      (definition.cutinSoundCue?.events ?? []).forEach((event) => {
        expect(event.atMs).toBeGreaterThanOrEqual(0);
        expect(hasDeployedAsset(`/audio/se/${event.asset}`)).toBe(true);
      });
    });
  });

  it('places each boss cut-in exactly once on existing story lines or nodes', () => {
    const placed = new Map<string, number>();
    const bump = (code: string) => placed.set(code, (placed.get(code) ?? 0) + 1);
    Object.entries(BOSS_CUTIN_STORY_PLACEMENTS).forEach(([story, codes]) => {
      expect(existsSync(resolve(publicDir, 'stories', story))).toBe(true);
      codes.forEach(bump);
    });
    Object.entries(BOSS_CUTIN_LINE_CUES).forEach(([story, entries]) => {
      const storyPath = resolve(publicDir, 'stories', story);
      expect(existsSync(storyPath)).toBe(true);
      const lines = readFileSync(storyPath, 'utf8').split('\n');
      entries.forEach(({ video, triggerLine, line }) => {
        expect(triggerLine).toBeLessThan(line);
        expect(lines[triggerLine - 1]).toContain('<p>');
        expect(lines[line - 1]).toContain('<p>');
        bump(video);
      });
    });
    expect(new Set(placed.keys())).toEqual(new Set(Object.keys(BOSS_CUTIN_DEFINITIONS)));
    Object.values(placed).forEach((count) => expect(count).toBe(1));
    expect(BOSS_CUTIN_JSON.counts.placements).toBe(29);
    expect(BOSS_CUTIN_JSON.counts.placements).toBe(
      Object.values(BOSS_CUTIN_STORY_PLACEMENTS).reduce((sum, codes) => sum + codes.length, 0)
      + Object.values(BOSS_CUTIN_LINE_CUES)
        .reduce((sum, entries) => sum + entries.length, 0),
    );
  });

  it('exposes ordered mid-node and after-story cut-ins with native sound events', () => {
    const lineCues = getBossCutinLineCues('6-1-2.txt');
    expect(lineCues.map((cue) => cue.video)).toEqual(['AlchemistTest']);
    expect(lineCues[0].triggerLine).toBe(96);
    expect(lineCues[0].line).toBe(98);
    expect(getBossCutinsForStory('1-4-2.txt').map((cue) => cue.video))
      .toEqual(['SangvisScarecrow_test']);
    const executioner = getBossCutinLineCues('2-3-2.txt');
    expect(executioner.map((cue) => cue.video)).toEqual(['ExcutionerTest']);
    expect([executioner[0].triggerLine, executioner[0].line]).toEqual([46, 48]);
    const cutins = getBossCutinsForStory('-34-4-1first.txt');
    expect(cutins.map((cue) => cue.video)).toEqual([
      'Dreamer_Halloween',
      'Excutioner_Halloween',
      'Intruder_Halloween',
    ]);
    expect(getBossCutinSoundEvents('Excutioner_Halloween').map((event) => event.atMs))
      .toEqual([133, 800, 867, 967, 1467, 2633, 3300, 4300]);
    expect(getBossCutinSoundEvents('BossCerberus')).toEqual([]);
  });

  it('injects every inline boss cue on the reaction line after its trigger line', () => {
    Object.entries(BOSS_CUTIN_LINE_CUES).forEach(([story, entries]) => {
      const raw = readFileSync(resolve(publicDir, 'stories', story), 'utf8');
      const lines = injectCgEffectTags(raw, story).split('\n');
      entries.forEach(({ video, triggerLine, line }) => {
        expect(lines[triggerLine - 1], `${story}:${triggerLine}`).not.toContain('boss-cutin:');
        expect(lines[line - 1], `${story}:${line}`).toContain(`boss-cutin:${video}`);
      });
    });
  });

  it('marks cut-ins by their final white frame and keeps a silent one distinct', () => {
    expect(findBossCutinDefinition('BossCerberus')?.endsWhite).toBe(true);
    expect(findBossCutinDefinition('AgentTest')?.endsWhite).toBe(false);
    expect(findBossCutinDefinition('Hunter_WhiteDay')?.endsWhite).toBe(true);
  });
});
