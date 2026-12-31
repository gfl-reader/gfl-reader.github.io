import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  MISSING_MIRROR_SFX,
  NATIVE_ANIMATOR,
  NATIVE_CLIPS,
  NATIVE_FX_CUES,
  PROLOGUE_AUDIO_CUES,
  PROLOGUE_RAW_EFFECT_TABLE,
  RAW_0_4_1_DELTA,
  nativeClipLocalTime,
  nativeClipWallDuration,
  nativeKeyValues,
  quaternionZDegrees,
  sampleNativeClip,
  sampleNativeCurve,
} from '../src/story/prologueEffects';
import {
  PROLOGUE_EFFECT_CUES,
  PROLOGUE_SECONDARY_SE_CUES,
} from '../src/story/cgEffects';

const hasLocalAudio = existsSync(resolve(process.cwd(), 'public/audio/se/AVG_Tinnitus.m4a'));
const hasLocalImages = existsSync(resolve(process.cwd(), 'public/images/background/black.png'));

const close = (value: number, expected: number, digits = 4) => {
  expect(value).toBeCloseTo(expected, digits);
};

describe('native AVGEffectController clips', () => {
  it('pins the single root Animator and clip identities', () => {
    expect(NATIVE_ANIMATOR).toMatchObject({
      gameObject: 'NewAVG',
      gameObjectPid: 13910,
      animatorPid: 86660,
      controllerPid: 3094,
      controllerName: 'AVGEffectController',
    });
    expect(NATIVE_ANIMATOR.statePids).toMatchObject({
      RunFast: 2834, Fire: 2826, Shake: 2829, BlackScale: 2820, BlackPoint1: 2818,
    });
    expect(Object.keys(NATIVE_CLIPS).sort()).toEqual([
      'BlackMask1', 'BlackMask2', 'BlackPoint1', 'BlackPoint2',
      'BlackScale', 'Fire', 'RunFast', 'Shake',
    ]);
    Object.values(NATIVE_CLIPS).forEach((clip) => {
      expect(clip.loop).toBe(false);
      expect(clip.sampleRate).toBe(30);
      expect(clip.events).toHaveLength(1);
      expect(clip.events[0].functionName).toBe('AnimationEventBackgoundEffectFinish');
    });
  });

  it('evaluates the baked cubic exactly and clamps outside keys', () => {
    const keys = nativeKeyValues('BlackMask1', 'BlackMask', 'm_Color.a');
    expect(sampleNativeCurve(NATIVE_CLIPS.BlackMask1.channels[0].keys, -1)).toBe(0);
    close(sampleNativeCurve(NATIVE_CLIPS.BlackMask1.channels[0].keys, 0.5), 0.5);
    expect(sampleNativeCurve(NATIVE_CLIPS.BlackMask1.channels[0].keys, 2)).toBe(1);
    expect(keys).toEqual([[-3.4e38, 0], [0, 0], [1, 1]]);
  });

  it('RunFast: 1.033333s zoom to 2.9x with drift/jitter and black fade-in', () => {
    const clip = NATIVE_CLIPS.RunFast;
    expect(clip.duration).toBe(1.033333);
    expect(clip.events[0]).toMatchObject({
      time: 1.033333, data: 'RunFast',
    });
    const at0 = sampleNativeClip('RunFast', 0);
    expect(at0['backGroundController.localScale.x']).toBe(1);
    expect(at0['backGroundController.localScale.y']).toBe(1);
    expect(at0['backGroundController.localScale.z']).toBe(0);
    expect(at0['backGroundController.anchoredPosition.x']).toBe(0);
    expect(at0['backGroundController.anchoredPosition.y']).toBe(0);
    expect(at0['BlackMask.m_Color.a']).toBe(0);
    expect(at0['suduxian.m_IsActive']).toBe(1);

    const peak = sampleNativeClip('RunFast', 0.9);
    close(peak['backGroundController.localScale.x'], 2.5);
    close(peak['backGroundController.localScale.y'], 2.5);
    close(peak['backGroundController.anchoredPosition.x'], 705.7000122, 3);
    close(peak['backGroundController.anchoredPosition.y'], -614.2999878, 3);

    const settled = sampleNativeClip('RunFast', 1);
    close(settled['backGroundController.localScale.x'], 2.9);
    close(settled['backGroundController.localScale.y'], 2.9);
    close(settled['backGroundController.anchoredPosition.x'], 70.3000031, 3);
    close(settled['backGroundController.anchoredPosition.y'], -284.1000061, 3);
    const end = sampleNativeClip('RunFast', clip.duration);
    close(end['BlackMask.m_Color.a'], 1);
    expect(end['suduxian.m_IsActive']).toBe(1);
    expect(nativeClipWallDuration('RunFast')).toBeCloseTo(1.033333, 6);
    expect(nativeClipLocalTime(0.5, 2)).toBe(1);
    expect(nativeClipLocalTime(0.5, 0)).toBe(0.5);
  });

  it('Shake: 0.3s background rotation + scale only, no translation', () => {
    const clip = NATIVE_CLIPS.Shake;
    expect(clip.duration).toBe(0.3);
    expect(clip.events[0]).toMatchObject({ time: 0.3, data: 'Shake' });
    expect(clip.channels.some((ch) => ch.property.startsWith('anchoredPosition'))).toBe(false);

    const at0 = sampleNativeClip('Shake', 0);
    expect(at0['backGroundController.localScale.x']).toBe(1);
    expect(at0['backGroundController.localRotation.w']).toBe(1);
    expect(at0['backGroundController.localRotation.z']).toBe(0);

    const peak = sampleNativeClip('Shake', 0.066667);
    expect(peak['backGroundController.localScale.x']).toBeCloseTo(1.06, 5);
    expect(peak['backGroundController.localScale.y']).toBeCloseTo(1.06, 5);
    expect(peak['backGroundController.localScale.z']).toBeCloseTo(1.06, 5);
    expect(peak['backGroundController.localRotation.z']).toBeCloseTo(0.0130896, 6);
    expect(peak['backGroundController.localRotation.w']).toBeCloseTo(0.9999143, 6);
    close(quaternionZDegrees(
      peak['backGroundController.localRotation.z'],
      peak['backGroundController.localRotation.w'],
    ), 1.5, 3);

    const swingBack = sampleNativeClip('Shake', 0.133333);
    expect(swingBack['backGroundController.localScale.x']).toBeCloseTo(1.025, 5);
    close(quaternionZDegrees(
      swingBack['backGroundController.localRotation.z'],
      swingBack['backGroundController.localRotation.w'],
    ), -1, 3);
    const atEnd = sampleNativeClip('Shake', 0.3);
    expect(atEnd['backGroundController.localScale.x']).toBe(1);
    expect(atEnd['backGroundController.localRotation.w']).toBe(1);
    expect(atEnd['backGroundController.localRotation.z']).toBe(0);
  });

  it('Fire: 0.2s background recoil (rotation, scale, position), not a particle', () => {
    const clip = NATIVE_CLIPS.Fire;
    expect(clip.duration).toBe(0.2);
    expect(clip.events[0]).toMatchObject({ time: 0.2, data: 'Fire' });
    expect(clip.channels.map((ch) => ch.property)).not.toContain('m_IsActive');

    const at0 = sampleNativeClip('Fire', 0);
    expect(at0['backGroundController.localRotation.w']).toBe(1);
    expect(at0['backGroundController.localRotation.z']).toBe(0);
    expect(at0['backGroundController.localScale.x']).toBe(1);
    expect(at0['backGroundController.localScale.y']).toBe(1);
    expect(at0['backGroundController.localScale.z']).toBe(0);
    expect(at0['backGroundController.anchoredPosition.x']).toBe(0);
    expect(at0['backGroundController.anchoredPosition.y']).toBe(0);

    const kick = sampleNativeClip('Fire', 0.066667);
    expect(kick['backGroundController.localRotation.z']).toBeCloseTo(0.0130896, 6);
    expect(kick['backGroundController.localRotation.w']).toBeCloseTo(0.9999143, 6);
    close(quaternionZDegrees(
      kick['backGroundController.localRotation.z'],
      kick['backGroundController.localRotation.w'],
    ), 1.5, 3);
    expect(kick['backGroundController.localScale.x']).toBeCloseTo(1.063, 5);
    expect(kick['backGroundController.localScale.y']).toBeCloseTo(1.063, 5);
    expect(kick['backGroundController.localScale.z']).toBe(0);
    expect(kick['backGroundController.anchoredPosition.x']).toBe(42);
    expect(kick['backGroundController.anchoredPosition.y']).toBe(2);

    const left = sampleNativeClip('Fire', 0.1);
    expect(left['backGroundController.localRotation.z']).toBeCloseTo(0, 6);
    expect(left['backGroundController.localScale.x']).toBeCloseTo(1.03, 5);
    expect(left['backGroundController.anchoredPosition.x']).toBe(-10);
    expect(left['backGroundController.anchoredPosition.y']).toBe(-2);

    const late = sampleNativeClip('Fire', 0.166667);
    expect(late['backGroundController.localRotation.z']).toBeCloseTo(-0.00872654, 7);
    close(quaternionZDegrees(
      late['backGroundController.localRotation.z'],
      late['backGroundController.localRotation.w'],
    ), -1, 3);
    expect(late['backGroundController.anchoredPosition.x']).toBe(8.5);
    expect(late['backGroundController.anchoredPosition.y']).toBe(1.5);

    const rest = sampleNativeClip('Fire', 0.2);
    expect(rest['backGroundController.localRotation.w']).toBe(1);
    expect(rest['backGroundController.localScale.x']).toBe(1);
    expect(rest['backGroundController.anchoredPosition.x']).toBe(0);
    expect(rest['backGroundController.anchoredPosition.y']).toBe(0);
  });

  it('BlackScale (`<拉伸>`) zooms the background 4.125x -> 1x and lifts the dim', () => {
    const at0 = sampleNativeClip('BlackScale', 0);
    expect(at0['backGroundController.localScale.x']).toBe(4.125);
    expect(at0['backGroundController.localScale.y']).toBe(4.125);
    expect(at0['backGroundController.localScale.z']).toBe(0);
    expect(at0['backGroundController.m_Color.r']).toBe(0);
    expect(at0['backGroundController.m_Color.g']).toBe(0);
    expect(at0['backGroundController.m_Color.b']).toBe(0);
    expect(at0['backGroundController.anchoredPosition.y']).toBe(-481.5);
    const mid = sampleNativeClip('BlackScale', 1.233333);
    close(mid['backGroundController.localScale.x'], 1, 5);
    close(mid['backGroundController.anchoredPosition.y'], 0, 4);
    const end = sampleNativeClip('BlackScale', NATIVE_CLIPS.BlackScale.duration);
    close(end['backGroundController.localScale.x'], 1, 5);
    close(end['backGroundController.m_Color.r'], 1, 4);
    close(end['backGroundController.m_Color.g'], 1, 4);
    close(end['backGroundController.m_Color.b'], 1, 4);
  });

  it('BlackMask / BlackPoint clips have exact native fade and sweep keys', () => {
    expect(sampleNativeClip('BlackMask1', 0)['BlackMask.m_Color.a']).toBe(0);
    expect(sampleNativeClip('BlackMask1', 1)['BlackMask.m_Color.a']).toBe(1);
    expect(sampleNativeClip('BlackMask2', 0)['BlackMask.m_Color.a']).toBe(1);
    expect(sampleNativeClip('BlackMask2', 0.5)['BlackMask.m_Color.a']).toBeCloseTo(0.835294, 4);
    expect(sampleNativeClip('BlackMask2', 1)['BlackMask.m_Color.a']).toBe(0);
    expect(NATIVE_CLIPS.BlackPoint1.events[0].time).toBe(0.833333);
    expect(NATIVE_CLIPS.BlackPoint1.duration).toBe(0.866667);
    expect(sampleNativeClip('BlackPoint1', 0)['BlackPointController.anchoredPosition.x'])
      .toBe(1911);
    expect(sampleNativeClip('BlackPoint1', 0.533333)['BlackPointController.anchoredPosition.x'])
      .toBe(-1062);
    expect(sampleNativeClip('BlackPoint1', 0.866667)['BlackPointController.anchoredPosition.x'])
      .toBe(-1920);
    expect(sampleNativeClip('BlackPoint2', 0)['BlackPointController.anchoredPosition.x'])
      .toBe(-1920);
    expect(sampleNativeClip('BlackPoint2', 0.866667)['BlackPointController.anchoredPosition.x'])
      .toBe(-5751);
  });
});

describe('installed raw prologue cues', () => {
  it.skipIf(!hasLocalImages)('tables all 20 raw lines and background BIN targets', () => {
    expect(PROLOGUE_RAW_EFFECT_TABLE.map((row) => row.rawLine))
      .toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    const bins = new Map(PROLOGUE_RAW_EFFECT_TABLE.flatMap((row) => (
      row.bin ? [[row.rawLine, row.bin] as const] : []
    )));
    expect(bins.get(1)).toMatchObject({ id: 9, profile: 'black' });
    expect(bins.get(2)).toMatchObject({ id: 11, profile: '掐脖子' });
    expect(bins.get(5)).toMatchObject({ id: 12, profile: '打海猫' });
    expect(bins.get(7)).toMatchObject({ id: 20, profile: 'StoryCG5' });
    expect(bins.get(8)).toMatchObject({ id: 12, profile: '打海猫' });
    expect(bins.get(12)).toMatchObject({ id: 14, profile: 'M16开枪' });
    expect(bins.get(14)).toMatchObject({ id: 15, profile: '室内战斗' });
    expect(PROLOGUE_RAW_EFFECT_TABLE[6].frame).toBe(2);
    PROLOGUE_RAW_EFFECT_TABLE.forEach((row) => {
      if (row.bin) {
        expect(existsSync(resolve(process.cwd(), `public${row.bin.mirror}`))).toBe(true);
      }
    });
  });

  it('orders the post-66 animator triggers exactly as DecodeLine does', () => {
    expect(NATIVE_FX_CUES.filter((cue) => cue.rawLine >= 11).map((cue) => [
      cue.rawLine, cue.phase, cue.clip, cue.speed, cue.delaySeconds,
    ])).toEqual([
      [11, 'dialogueBoxDisappear', 'RunFast', 1, 0],
      [12, 'lineStart', 'BlackMask2', 4, 0],
      [12, 'lineStart', 'Fire', 1, 0],
      [13, 'lineStart', 'Fire', 1, 0],
      [13, 'dialogueBoxDisappear', 'BlackPoint1', 1, 0],
      [14, 'lineStart', 'BlackPoint2', 1, 0],
    ]);
    expect(NATIVE_FX_CUES.filter((cue) => cue.rawLine < 11).map((cue) => cue.clip))
      .toEqual([
        'BlackMask1', 'Shake', 'BlackMask1', 'BlackScale', 'Shake', 'BlackMask1',
        'BlackMask2', 'BlackMask2',
      ]);
    expect(NATIVE_FX_CUES.filter((cue) => cue.rawLine === 12 && cue.clip === 'BlackMask2')[0])
      .toMatchObject({ tag: '<黑屏2>0,4</黑屏2>', compiledLine: 78 });
    const raw11 = PROLOGUE_RAW_EFFECT_TABLE[10];
    expect(raw11.listEffect1.map((fx) => fx.tag)).toEqual(['<快跑>', '<关闭火花>']);
    expect(PROLOGUE_RAW_EFFECT_TABLE[12].listEffect2[0].tag).toBe('<开火>');
  });

  it.skipIf(!hasLocalAudio)('records every SFX/BGM cue and the 3 SE2 assets missing from the mirror', () => {
    const counts = PROLOGUE_AUDIO_CUES.reduce<Record<string, number>>((acc, cue) => {
      acc[cue.channel] = (acc[cue.channel] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ BGM: 4, SE1: 10, SE2: 3 });
    expect(PROLOGUE_AUDIO_CUES).toHaveLength(17);
    expect(MISSING_MIRROR_SFX.map((cue) => ({
      rawLine: cue.rawLine, compiledLine: cue.compiledLine, name: cue.name, url: cue.url,
    }))).toEqual([
      {
        rawLine: 4, compiledLine: 26, name: 'm4a1_013a', url: '/audio/se/m4a1_013a.m4a',
      },
      {
        rawLine: 6, compiledLine: 38, name: 'm4a1_013b', url: '/audio/se/m4a1_013b.m4a',
      },
      {
        rawLine: 13, compiledLine: 82, name: 'TiexueDie', url: '/audio/se/TiexueDie.m4a',
      },
    ]);
    PROLOGUE_AUDIO_CUES.forEach((cue) => {
      const disk = resolve(process.cwd(), `public${cue.url}`);
      expect(existsSync(disk), disk).toBe(true);
      expect(statSync(disk).size).toBeGreaterThan(1000);
    });
  });

  it('matches what the baked compiled script exposes and drops', () => {
    const mirrored = readFileSync(resolve(process.cwd(), 'public/stories/startavg/start0.txt'), 'utf8');
    const lines = mirrored.split('\n');
    PROLOGUE_AUDIO_CUES.forEach((cue) => {
      const tag = `:${cue.channel === 'BGM' ? 'audio' : 'se'}[] ${cue.url}`;
      if (cue.mirrored) {
        expect(lines[cue.compiledLine - 1]).toContain(tag);
      } else {
        expect(lines[cue.compiledLine - 1]).not.toContain(tag);
      }
    });
    // SE2 triggers dropped from :se[] are baked as :cg_effect[se:...] layers.
    PROLOGUE_SECONDARY_SE_CUES['startavg/start0.txt'].forEach((cue) => {
      expect(lines[cue.compiledLine - 1]).toContain(`se:${cue.file}`);
    });
    PROLOGUE_EFFECT_CUES.forEach((cue) => {
      expect(lines[cue.compiledLine - 1]).toContain(`${cue.kind},${cue.delaySeconds}`);
    });
  });

  it('documents why raw 0-4-1 is not identical to raw start0', () => {
    expect(RAW_0_4_1_DELTA.map((row) => row.rawLine))
      .toEqual([20, 21, 22, 23, 24, 25, 26]);
    expect(RAW_0_4_1_DELTA[0].listEffect1[0]).toMatchObject({
      tag: '<黑屏1>', state: 'BlackMask1',
    });
    expect(RAW_0_4_1_DELTA[1]).toMatchObject({
      bin: { id: 10, profile: 'White' },
      listEffect2: [{ tag: '<黑屏2>', state: 'BlackMask2' }],
    });
    expect(RAW_0_4_1_DELTA[2].commBox).toBe('<通讯框>');
    expect(RAW_0_4_1_DELTA[4].commBox).toBe('<通讯框>');
  });
});
