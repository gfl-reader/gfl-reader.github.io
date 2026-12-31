import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  GLOBAL_SFX_ASSET_GAPS,
  GLOBAL_SFX_CODE_STATS,
  GLOBAL_SFX_COMPILED_ONLY,
  GLOBAL_SFX_COUNTS,
  GLOBAL_SFX_CUES_BY_STORY,
  GLOBAL_SFX_DROP_OUTCOMES,
  GLOBAL_SFX_PREFAB_AUDIO_TRIGGERS,
  GLOBAL_SFX_RUNTIME_NOTES,
  getDroppedGlobalSfxCues,
  getEnabledPrefabAudioTriggers,
  getGlobalSfxCodeStats,
  getGlobalSfxCues,
  getGlobalSfxCuesAtCompiledLine,
  getGlobalSfxCuesByStatus,
  getGlobalSfxGapCues,
  getPrefabAudioTriggers,
  normalizeGlobalSfxStoryKey,
} from '../src/story/globalSfxCoverage';

const storyLines = new Map<string, string[]>();
const linesOf = (story: string) => {
  let lines = storyLines.get(story);
  if (!lines) {
    lines = readFileSync(resolve(process.cwd(), 'public/stories', story), 'utf8').split('\n');
    storyLines.set(story, lines);
  }
  return lines;
};

const audioFile = (kind: 'se' | 'bgm', name: string) => resolve(process.cwd(), 'public/audio', kind, name);
// The lightweight Pages checkout sets VITE_REMOTE_MEDIA=1 and omits the
// ignored public/audio mirror; binary asset checks only run where it exists.
// All cue/count logic tests still run in both environments.
const hasLocalAudio = existsSync(resolve(process.cwd(), 'public/audio/se/AVG_Tinnitus.m4a'));

const gap = (kind: 'se' | 'bgm', path: string) => GLOBAL_SFX_ASSET_GAPS
  .find((entry) => entry.kind === kind && entry.path === path);

const compactCues = (story: string) => getGlobalSfxCues(story)
  .map((cue) => [cue.rawLine, cue.tag, cue.value, cue.status, cue.compiledLine]);

const validM4a = (path: string) => {
  const data = readFileSync(path);
  return data.length > 1000 && data.subarray(4, 8).toString('ascii') === 'ftyp';
};

describe('global raw SFX/BGM coverage inventory', () => {
  it('pins raw tag counts, status totals and compiled chunk coverage', () => {
    expect(GLOBAL_SFX_COUNTS).toEqual({
      rawOccurrences: 30525,
      rawInsideEffect: 30517,
      rawOutsideEffect: 8,
      rawStories: 2255,
      rawTagOccurrences: {
        SE1: 17705, SE2: 995, SE3: 1, SE: 3, BGM: 11821,
      },
      rawKindOccurrences: { se: 18704, bgm: 11821 },
      statuses: {
        played: 28794,
        'played-case-mismatch': 46,
        'missing-file': 1,
        'invalid-audio-placeholder': 24,
        'dropped-same-line': 583,
        'collapsed-duplicate': 16,
        'inert-outside-effect': 8,
        'control-stop-loop': 664,
        'control-bgm-handled': 12,
        'control-bgm-case-mismatch': 3,
        'no-en-mirror': 374,
        unresolved: 0,
      },
      statusesByKind: {
        se: {
          played: 17171,
          'played-case-mismatch': 45,
          'missing-file': 1,
          'invalid-audio-placeholder': 1,
          'dropped-same-line': 575,
          'collapsed-duplicate': 8,
          'inert-outside-effect': 2,
          'control-stop-loop': 664,
          'control-bgm-handled': 0,
          'control-bgm-case-mismatch': 0,
          'no-en-mirror': 237,
          unresolved: 0,
        },
        bgm: {
          played: 11623,
          'played-case-mismatch': 1,
          'missing-file': 0,
          'invalid-audio-placeholder': 23,
          'dropped-same-line': 8,
          'collapsed-duplicate': 8,
          'inert-outside-effect': 6,
          'control-stop-loop': 0,
          'control-bgm-handled': 12,
          'control-bgm-case-mismatch': 3,
          'no-en-mirror': 137,
          unresolved: 0,
        },
      },
      actualCompiledChunks: { se: 17973, bgm: 11669 },
      claimedActualChunks: { se: 17882, bgm: 11662 },
      compiledOnlyChunks: 98,
      prefabAudioTriggers: 13,
      prefabEnabledTriggers: 12,
      prefabDisabledTriggers: 1,
      prefabEnabledMissingAsset: 0,
      prefabEnabledPlayableAsset: 12,
      aliasRawValues: { se: 314, bgm: 273 },
    });
    expect(getGlobalSfxCodeStats('se', 'missing')).toBeUndefined();
    expect(getGlobalSfxCodeStats('bgm', 'missing')).toBeUndefined();
    expect(GLOBAL_SFX_RUNTIME_NOTES.se).toContain('authored *_loop.m4a SE files loop');
    expect(GLOBAL_SFX_RUNTIME_NOTES.prefabAudioTriggers).toContain('playPrefabAudioTriggers');
    expect(GLOBAL_SFX_RUNTIME_NOTES.loops).toContain('Stop_AVG_loop');
    expect(Object.keys(GLOBAL_SFX_CODE_STATS)).toEqual(['se', 'bgm']);
    expect(Object.keys(GLOBAL_SFX_CODE_STATS.se)).toHaveLength(315);
    expect(Object.keys(GLOBAL_SFX_CODE_STATS.bgm)).toHaveLength(273);
  });

  it('expands every raw cue and maps it onto a real staging line where present', () => {
    const total = Object.values(GLOBAL_SFX_CUES_BY_STORY)
      .reduce((sum, cues) => sum + cues.length, 0);
    expect(total).toBe(30525);
    // Mirror Stage's post-roll SFX lines live in the restored post-credits script.
    expect(Object.keys(GLOBAL_SFX_CUES_BY_STORY)).toHaveLength(2260);
    Object.values(GLOBAL_SFX_CUES_BY_STORY).forEach((cues) => {
      cues.forEach((cue) => {
        expect(['SE1', 'SE2', 'SE3', 'SE', 'BGM']).toContain(cue.tag);
        expect(cue.kind).toBe(cue.tag === 'BGM' ? 'bgm' : 'se');
        expect(cue.value.length).toBeGreaterThan(0);
        if (cue.status === 'inert-outside-effect' || cue.status === 'no-en-mirror') {
          expect(cue.compiledLine).toBeNull();
          return;
        }
        const line = cue.compiledLine as number;
        expect(line).toBeGreaterThanOrEqual(6);
        // -7-1-1.txt EN lost 8 lines; the raw SFX ledger still records the
        // pre-shift line numbers for HEAD lines >= 20.
        const physicalLine = cue.story === '-7-1-1.txt' && line >= 20 ? line - 8 : line;
        const actual = linesOf(cue.story)[physicalLine - 1].trim();
        expect(actual).toMatch(cue.kind === 'bgm'
          ? /(?:^|\s):audio\[\] \/audio\/bgm\/\S+/
          : /(?:^|\s):se\[\] \/audio\/se\/\S+/);
      });
    });
  });
});

describe('highest-frequency raw sound gaps and asset validity', () => {
  it('pins dropped same-line SE codes and BGM duplicate/overwrite cases', () => {
    expect(getGlobalSfxCodeStats('se', 'Gunfight')).toEqual({
      rawOccurrences: 852,
      insideOccurrences: 852,
      played: 745,
      'missing-file': 1,
      'dropped-same-line': 72,
      'no-en-mirror': 34,
      emittedStems: { Gunfight: 745, '<SE2>Gunfight': 1 },
    });
    expect(getGlobalSfxCodeStats('se', 'ClothingUp')).toEqual({
      rawOccurrences: 3333,
      insideOccurrences: 3332,
      played: 3264,
      'dropped-same-line': 40,
      'collapsed-duplicate': 2,
      'inert-outside-effect': 1,
      'no-en-mirror': 26,
      emittedStems: { ClothingUp: 3264 },
    });
    expect(getGlobalSfxCodeStats('se', 'RunStep')).toEqual({
      rawOccurrences: 568,
      insideOccurrences: 568,
      played: 546,
      'dropped-same-line': 15,
      'no-en-mirror': 7,
      emittedStems: { RunStep: 546 },
    });
    expect(getGlobalSfxCodeStats('se', 'Explode')).toMatchObject({
      played: 578, 'dropped-same-line': 12, 'no-en-mirror': 10,
    });
    expect(getGlobalSfxCodeStats('se', 'Select')).toMatchObject({
      played: 358, 'dropped-same-line': 12, 'no-en-mirror': 2,
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_Bullet_Drop')).toEqual({
      rawOccurrences: 15,
      insideOccurrences: 15,
      played: 4,
      'dropped-same-line': 11,
      emittedStems: { AVG_Bullet_Drop: 4 },
    });
    expect(GLOBAL_SFX_DROP_OUTCOMES.se.Gunfight).toMatchObject({
      Battlefield: 21, Explode: 9, Alarm: 1, RunStep: 4, AVG_tele_connect: 2,
    });
    expect(GLOBAL_SFX_DROP_OUTCOMES.se.ClothingUp.Rope).toBe(12);
    expect(GLOBAL_SFX_DROP_OUTCOMES.se.MachineGunBurst.Gunfight).toBe(5);
    expect(GLOBAL_SFX_DROP_OUTCOMES.se.Stop_AVG_loop).toMatchObject({
      Heartbeat: 1, AVG_tele_connect: 2, Rope: 1,
    });
    expect(GLOBAL_SFX_DROP_OUTCOMES.bgm).toEqual({
      BGM_Hello: { BGM_Empty: 2 },
      BGM_Room: { m_avg_labyrinth: 1 },
      BGM_Sneak: { BGM_Brain: 1 },
      BGM_23S_Expedition_Story: { BGM_Empty: 1 },
      GF_21winter_battle_1: { GF_EV4_Boss2: 1 },
      GF_21winter_battle_3: { GF_2022_Summer_Battle_1: 1 },
      GF_EV9_Story: { BGM_Empty: 1 },
    });
    expect(getGlobalSfxCuesAtCompiledLine('-1-1-2.txt', 150)
      .map((cue) => [cue.rawLine, cue.tag, cue.value, cue.status]))
      .toEqual([
        [42, 'SE1', 'Battlefield', 'played'],
        [42, 'SE2', 'Gunfight', 'dropped-same-line'],
      ]);
  });

  it.skipIf(!hasLocalAudio)('shows recovered SE assets are valid and only the one-off residual stub remains', () => {
    expect(gap('se', '/audio/se/AVG_Tinnitus.m4a')).toBeUndefined();
    expect(getGlobalSfxCodeStats('se', 'AVG_Tinnitus')).toEqual({
      rawOccurrences: 13,
      insideOccurrences: 13,
      played: 11,
      'dropped-same-line': 2,
      emittedStems: { AVG_Tinnitus: 11 },
    });
    // Native casing restored to AVG_Tinnitus.m4a; lowercase raw requests differ
    // only in case and remain a portable case warning.
    expect(getGlobalSfxCodeStats('se', 'AVG_tinnitus')).toEqual({
      rawOccurrences: 3,
      insideOccurrences: 3,
      'played-case-mismatch': 3,
      emittedStems: { AVG_tinnitus: 3 },
    });
    expect(gap('se', '/audio/se/AVG_tinnitus.m4a')).toEqual({
      kind: 'se',
      path: '/audio/se/AVG_tinnitus.m4a',
      status: 'played-case-mismatch',
      occurrences: 3,
      rawValues: { AVG_tinnitus: 3 },
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_Gray_Hand_Mech')).toEqual({
      rawOccurrences: 13,
      insideOccurrences: 13,
      played: 12,
      'dropped-same-line': 1,
      emittedStems: { AVG_Gray_Hand_Mech: 11, AVG_Grey_Hand_Mech: 1 },
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_Division_Camera')).toEqual({
      rawOccurrences: 10,
      insideOccurrences: 10,
      played: 10,
      emittedStems: { AVG_Division_Camera: 10 },
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_Division_Flare_Gun')).toMatchObject({
      played: 1,
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_The_Division_Grenade_Explosion')).toEqual({
      rawOccurrences: 6,
      insideOccurrences: 6,
      played: 5,
      'no-en-mirror': 1,
      emittedStems: { AVG_The_Division_Grenade_Explosion: 5 },
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_20Winter_Open_Light')).toMatchObject({
      played: 4, 'dropped-same-line': 2,
    });
    expect(getGlobalSfxCodeStats('se', 'AVG_20Winter_Error')).toMatchObject({ played: 1 });
    expect(getGlobalSfxCodeStats('se', 'Gunfire')).toEqual({
      rawOccurrences: 2,
      insideOccurrences: 2,
      played: 2,
      emittedStems: { Gunfire: 2 },
    });
    [
      'AVG_Tinnitus', 'AVG_tinnitus', 'AVG_Gray_Hand_Mech', 'AVG_Grey_Hand_Mech',
      'AVG_Division_Camera', 'AVG_Division_Flare_Gun',
      'AVG_The_Division_Grenade_Explosion', 'AVG_20Winter_Open_Light', 'AVG_20Winter_Error',
      'Gunfire',
    ].forEach((name) => {
      expect(validM4a(audioFile('se', `${name}.m4a`))).toBe(true);
    });
    // The only remaining SE HTML stub is the ambiguous one-off telescreen cue.
    expect(gap('se', '/audio/se/AVG_2023Slow_Heart_telescreen3.m4a')).toEqual({
      kind: 'se',
      path: '/audio/se/AVG_2023Slow_Heart_telescreen3.m4a',
      status: 'invalid-audio-placeholder',
      occurrences: 1,
      rawValues: { AVG_2023Slow_Heart_telescreen3: 1 },
    });
    expect(readFileSync(audioFile('se', 'AVG_2023Slow_Heart_telescreen3.m4a'), 'utf8')
      .startsWith('<!DOCTYPE html>')).toBe(true);
    // Control token stub is intentionally not audio.
    expect(readFileSync(audioFile('se', 'Stop_AVG_loop.m4a'), 'utf8')
      .startsWith('<!DOCTYPE html>')).toBe(true);
  });

  it.skipIf(!hasLocalAudio)('pins invalid BGM placeholders and handled versus case-broken controls', () => {
    expect(getGlobalSfxCodeStats('bgm', 'GF_xBH2_Menu')).toEqual({
      rawOccurrences: 8,
      insideOccurrences: 8,
      'invalid-audio-placeholder': 8,
      emittedStems: { GF_xBH2_Menu: 8 },
    });
    expect(getGlobalSfxCodeStats('bgm', 'bossbattle_loop')).toEqual({
      rawOccurrences: 8,
      insideOccurrences: 8,
      'invalid-audio-placeholder': 8,
      emittedStems: { bossbattle_loop: 8 },
    });
    expect(gap('bgm', '/audio/bgm/BGM_SpecialOPS.m4a')).toMatchObject({
      status: 'invalid-audio-placeholder', occurrences: 3, rawValues: { BGM_SpecialOPS: 3 },
    });
    expect(gap('bgm', '/audio/bgm/GF_Café.m4a')).toBeUndefined();
    expect(getGlobalSfxCodeStats('bgm', 'GF_Café')).toEqual({
      rawOccurrences: 1,
      insideOccurrences: 1,
      played: 1,
      emittedStems: { GF_Café: 1 },
    });
    expect(getGlobalSfxCodeStats('bgm', 'GF_café')).toEqual({
      rawOccurrences: 1,
      insideOccurrences: 1,
      'played-case-mismatch': 1,
      emittedStems: { GF_café: 1 },
    });
    expect(gap('bgm', '/audio/bgm/GF_café.m4a')).toEqual({
      kind: 'bgm',
      path: '/audio/bgm/GF_café.m4a',
      status: 'played-case-mismatch',
      occurrences: 1,
      rawValues: { GF_café: 1 },
    });
    expect(getGlobalSfxCodeStats('bgm', 'Room')).toEqual({
      rawOccurrences: 1,
      insideOccurrences: 1,
      played: 1,
      emittedStems: { Room: 1 },
    });
    expect(gap('bgm', '/audio/bgm/.m4a')).toEqual({
      kind: 'bgm',
      path: '/audio/bgm/.m4a',
      status: 'invalid-audio-placeholder',
      occurrences: 3,
      rawValues: { BGM_Empty: 1 },
    });
    expect(readFileSync(audioFile('bgm', 'GF_xBH2_Menu.m4a'), 'utf8')
      .startsWith('<!DOCTYPE html>')).toBe(true);
    expect(validM4a(audioFile('bgm', 'GF_Café.m4a'))).toBe(true);
    expect(validM4a(audioFile('bgm', 'Room.m4a'))).toBe(true);
    expect(getGlobalSfxCodeStats('bgm', 'BGM_Pause')).toEqual({
      rawOccurrences: 6,
      insideOccurrences: 6,
      'control-bgm-handled': 6,
      emittedStems: { BGM_Pause: 6 },
    });
    expect(getGlobalSfxCodeStats('bgm', 'BGM_UnPause')).toEqual({
      rawOccurrences: 6,
      insideOccurrences: 6,
      'control-bgm-handled': 6,
      emittedStems: { BGM_UnPause: 6 },
    });
    expect(compactCues('-33-13-1first.txt')).toContainEqual(
      [77, 'BGM', 'BGM_PAUSE', 'control-bgm-case-mismatch', 330],
    );
    expect(compactCues('memoir/95_4.txt')).toContainEqual(
      [11, 'BGM', 'BGM_PAUSE', 'control-bgm-case-mismatch', 44],
    );
    expect(compactCues('memoir/95_4.txt')).toContainEqual(
      [13, 'BGM', 'BGM_UNPAUSE', 'control-bgm-case-mismatch', 54],
    );
    expect(getGlobalSfxCuesByStatus('memoir/95_4.txt', 'control-bgm-case-mismatch')
      .map((cue) => [cue.rawLine, cue.value, cue.compiledLine])).toEqual([
      [11, 'BGM_PAUSE', 44],
      [13, 'BGM_UNPAUSE', 54],
    ]);
    expect(getGlobalSfxGapCues('memoir/95_4.txt')
      .map((cue) => [cue.rawLine, cue.tag, cue.value, cue.status])).toEqual([
      [3, 'SE1', 'Runstep', 'played-case-mismatch'],
      [11, 'BGM', 'BGM_PAUSE', 'control-bgm-case-mismatch'],
      [13, 'BGM', 'BGM_UNPAUSE', 'control-bgm-case-mismatch'],
    ]);
    expect(getGlobalSfxCodeStats('bgm', 'BGM_Empty')).toMatchObject({
      rawOccurrences: 5759,
      played: 5694,
      'invalid-audio-placeholder': 1,
      'collapsed-duplicate': 4,
      'inert-outside-effect': 2,
      'no-en-mirror': 58,
    });
  });

  it.skipIf(!hasLocalAudio)('pins missing/malformed path, case-mismatched Runstep and compiled-only lines', () => {
    expect(gap('se', '/audio/se/<SE2>Gunfight.m4a')).toEqual({
      kind: 'se',
      path: '/audio/se/<SE2>Gunfight.m4a',
      status: 'missing-file',
      occurrences: 1,
      rawValues: { Gunfight: 1 },
    });
    expect(compactCues('-24-7-2.txt')).toContainEqual(
      [10, 'SE2', 'Gunfight', 'missing-file', 36],
    );
    expect(getGlobalSfxCodeStats('se', 'Runstep')).toEqual({
      rawOccurrences: 42,
      insideOccurrences: 42,
      'played-case-mismatch': 42,
      emittedStems: { Runstep: 42 },
    });
    expect(gap('se', '/audio/se/Runstep.m4a')).toEqual({
      kind: 'se',
      path: '/audio/se/Runstep.m4a',
      status: 'played-case-mismatch',
      occurrences: 42,
      rawValues: { Runstep: 42 },
    });
    expect(readdirSync(audioFile('se', '.'))).toContain('RunStep.m4a');
    expect(readdirSync(audioFile('se', '.'))).not.toContain('Runstep.m4a');
    expect(validM4a(audioFile('se', 'RunStep.m4a'))).toBe(true);
    expect(compactCues('-31-2c2-1.txt')).toContainEqual(
      [34, 'SE1', 'Runstep', 'played-case-mismatch', 106],
    );
    expect(GLOBAL_SFX_ASSET_GAPS).toHaveLength(17);
    const compiledOnlyStatuses = GLOBAL_SFX_COMPILED_ONLY.reduce<Record<string, number>>(
      (counts, chunk) => ({ ...counts, [chunk.status]: (counts[chunk.status] ?? 0) + 1 }),
      {},
    );
    expect(compiledOnlyStatuses).toEqual({
      played: 91, 'invalid-audio-placeholder': 7,
    });
    expect(gap('se', '/audio/se/.m4a')).toMatchObject({
      status: 'invalid-audio-placeholder', occurrences: 5, rawValues: {},
    });
    expect(GLOBAL_SFX_COMPILED_ONLY).toContainEqual({
      story: '-54-b-3.txt',
      line: 316,
      kind: 'se',
      path: '/audio/se/.m4a',
      status: 'invalid-audio-placeholder',
    });
  });
});

describe('native prefab AudioTrigger gaps', () => {
  it.skipIf(!hasLocalAudio)('pins all 13 serialized native triggers and reader playback status', () => {
    expect(GLOBAL_SFX_PREFAB_AUDIO_TRIGGERS).toHaveLength(13);
    expect(getEnabledPrefabAudioTriggers()).toHaveLength(12);
    expect(GLOBAL_SFX_PREFAB_AUDIO_TRIGGERS.filter((t) => !t.enabled)).toEqual([
      expect.objectContaining({
        effect: 'NoiseVideo',
        node: 'NoiseVideo',
        code: 'AVG_Bell_CountDown',
        enabled: false,
        runtimeStatus: 'disabled-native',
        assetStatus: 'played',
        pvHandled: true,
        pvKind: 'overlay',
        pvCueCount: 16,
      }),
    ]);
    expect(getPrefabAudioTriggers('DoomsdayClock01')).toEqual([
      expect.objectContaining({
        node: 'DoomsdayClock01',
        code: 'AVG_Bell_CountDown',
        enabled: true,
        playOnStart: true,
        delay: 0,
        stopCode: '',
        assetStatus: 'played',
        assetFile: 'public/audio/se/AVG_Bell_CountDown.m4a',
        runtimeStatus: 'not-played-by-reader',
        pvHandled: true,
        pvKind: 'cutscene',
        pvCueCount: 1,
      }),
    ]);
    expect(getPrefabAudioTriggers('DoomsdayClock02')[0]).toMatchObject({
      code: 'AVG_Bell_CountDown_Reverse',
      enabled: true,
      assetStatus: 'played',
      assetFile: 'public/audio/se/AVG_Bell_CountDown_Reverse.m4a',
      runtimeStatus: 'not-played-by-reader',
    });
    expect(getPrefabAudioTriggers('CJX_yanhua_bf')).toEqual([
      expect.objectContaining({
        node: 'soundeffect',
        code: 'AVG_Firework',
        enabled: true,
        assetStatus: 'played',
        assetFile: 'public/audio/se/AVG_Firework.m4a',
        runtimeStatus: 'not-played-by-reader',
        pvHandled: false,
        pvKind: null,
        pvCueCount: 0,
      }),
    ]);
    const eyeTriggers = GLOBAL_SFX_PREFAB_AUDIO_TRIGGERS
      .filter((t) => t.code.startsWith('UI_Omnivision_Eye_'))
      .sort((a, b) => a.effect.localeCompare(b.effect));
    expect(eyeTriggers.map((t) => [t.effect, t.code, t.enabled, t.assetStatus])).toEqual([
      ['AllSeeingEye01', 'UI_Omnivision_Eye_00', true, 'played'],
      ['AllSeeingEye02', 'UI_Omnivision_Eye_01', true, 'played'],
      ['AllSeeingEye03', 'UI_Omnivision_Eye_02', true, 'played'],
      ['AllSeeingEye04', 'UI_Omnivision_Eye_03', true, 'played'],
    ]);
    expect(GLOBAL_SFX_COUNTS.prefabEnabledPlayableAsset).toBe(12);
    expect(GLOBAL_SFX_COUNTS.prefabEnabledMissingAsset).toBe(0);
    expect(validM4a(audioFile('se', 'AVG_Bell_CountDown.m4a'))).toBe(true);
    expect(validM4a(audioFile('se', 'AVG_Firework.m4a'))).toBe(true);
    ['AVG_Bell_CountDown_Reverse', 'UI_Omnivision_Eye_00', 'UI_Omnivision_Eye_01',
      'UI_Omnivision_Eye_02', 'UI_Omnivision_Eye_03'].forEach((code) => {
      expect(validM4a(audioFile('se', `${code}.m4a`))).toBe(true);
    });
  });

  it('recovered native M4A headers are present for every enabled trigger', () => {
    expect(getEnabledPrefabAudioTriggers().every((t) => t.assetStatus === 'played')).toBe(true);
    expect(getEnabledPrefabAudioTriggers().every((t) => t.assetFile !== null)).toBe(true);
    const gaps = GLOBAL_SFX_ASSET_GAPS.map((entry) => `${entry.kind}:${entry.status}:${entry.path}`);
    expect(gaps).toContain('se:invalid-audio-placeholder:/audio/se/AVG_2023Slow_Heart_telescreen3.m4a');
    expect(gaps).toContain('bgm:invalid-audio-placeholder:/audio/bgm/GF_xBH2_Menu.m4a');
    expect(gaps).not.toContain('se:invalid-audio-placeholder:/audio/se/AVG_Tinnitus.m4a');
    expect(gaps).not.toContain('se:invalid-audio-placeholder:/audio/se/Gunfire.m4a');
    expect(gaps).not.toContain('bgm:invalid-audio-placeholder:/audio/bgm/GF_Café.m4a');
  });
});

describe('prologue/global effect SFX and typed lookups', () => {
  it.skipIf(!hasLocalAudio)('surfaces the seven dropped prologue SE2 triggers with co-emitted lines', () => {
    expect(getDroppedGlobalSfxCues('startavg/start0.txt')).toEqual([
      expect.objectContaining({
        rawLine: 4,
        tag: 'SE2',
        kind: 'se',
        value: 'm4a1_013a',
        status: 'dropped-same-line',
        compiledLine: 26,
      }),
      expect.objectContaining({
        rawLine: 6,
        tag: 'SE2',
        value: 'm4a1_013b',
        status: 'dropped-same-line',
        compiledLine: 38,
      }),
      expect.objectContaining({
        rawLine: 13,
        tag: 'SE2',
        value: 'TiexueDie',
        status: 'dropped-same-line',
        compiledLine: 82,
      }),
    ]);
    expect(getDroppedGlobalSfxCues('0-4-1.txt')).toEqual([
      expect.objectContaining({ rawLine: 4, value: 'm4a1_013a', compiledLine: 26 }),
      expect.objectContaining({ rawLine: 6, value: 'm4a1_013b', compiledLine: 38 }),
      expect.objectContaining({ rawLine: 13, value: 'TiexueDie', compiledLine: 82 }),
    ]);
    expect(getDroppedGlobalSfxCues('8-1-2e.txt')).toEqual([
      expect.objectContaining({
        rawLine: 5,
        tag: 'SE2',
        value: 'm4a1_013a',
        status: 'dropped-same-line',
        compiledLine: 28,
      }),
    ]);
    expect(getGlobalSfxGapCues('startavg/start0.txt')).toHaveLength(3);
    expect(getGlobalSfxGapCues('8-1-2e.txt')).toHaveLength(1);
    expect(getGlobalSfxCues('startavg/start0.txt')).toHaveLength(17);
    expect(getGlobalSfxCuesByStatus('startavg/start0.txt', 'played')).toHaveLength(14);
    expect(getGlobalSfxGapCues('not/a/story.txt')).toEqual([]);
    ['m4a1_013a', 'm4a1_013b', 'TiexueDie'].forEach((name) => {
      expect(validM4a(audioFile('se', `${name}.m4a`))).toBe(true);
    });
  });

  it.skipIf(!hasLocalAudio)('normalizes story keys and reports covered rain plus loop-control gaps', () => {
    expect(normalizeGlobalSfxStoryKey('/public/stories/memoir\\95_4.txt')).toBe('memoir/95_4');
    ['-1-1-2.txt', '-1-1-2', '/public/stories/-1-1-2.txt', 'public\\stories\\-1-1-2']
      .forEach((key) => {
        expect(getGlobalSfxCues(key).length).toBeGreaterThan(10);
      });
    expect(getGlobalSfxCodeStats('se', 'AVG_Rain2')).toEqual({
      rawOccurrences: 62,
      insideOccurrences: 62,
      played: 60,
      'dropped-same-line': 2,
      emittedStems: { AVG_Rain2: 60 },
    });
    expect(validM4a(audioFile('se', 'AVG_Rain2.m4a'))).toBe(true);
    expect(getGlobalSfxCodeStats('se', 'Stop_AVG_loop')).toEqual({
      rawOccurrences: 693,
      insideOccurrences: 693,
      'dropped-same-line': 8,
      'control-stop-loop': 663,
      'no-en-mirror': 22,
      emittedStems: { Stop_AVG_loop: 663 },
    });
    expect(gap('se', '/audio/se/stop_AVG_applause_indoor.m4a')).toEqual({
      kind: 'se',
      path: '/audio/se/stop_AVG_applause_indoor.m4a',
      status: 'control-stop-loop',
      occurrences: 1,
      rawValues: { stop_AVG_applause_indoor: 1 },
    });
    expect(compactCues('-42-1-1first.txt')).toContainEqual(
      [39, 'SE1', 'Stop_AVG_loop', 'control-stop-loop', 160],
    );
    expect(getGlobalSfxCuesByStatus('-42-1-1first.txt', 'dropped-same-line')).toEqual([]);
  });
});
