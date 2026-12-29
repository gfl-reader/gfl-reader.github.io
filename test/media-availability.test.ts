import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  audioFileStem, isAudioControlPath, isLoopingSeAudio, normalizeAudioPath, seAudioControl,
} from '../src/story/audio';
import { collectNodeAssetManifest } from '../src/story/nodeAssets';
import { VENDORED_MEDIA_PATHS } from '../src/story/remote';
import { hasDeployedAsset } from './assetAvailability';

describe('audio asset availability normalization and vendoring', () => {
  it('normalizes mirrored case and accent variants to the available file', () => {
    expect(normalizeAudioPath('/audio/se/Runstep.m4a')).toBe('/audio/se/RunStep.m4a');
    expect(normalizeAudioPath('/audio/se/AVG_Gray_Hand_Mech.m4a'))
      .toBe('/audio/se/AVG_Grey_Hand_Mech.m4a');
    expect(normalizeAudioPath('/audio/bgm/GF_Café.m4a')).toBe('/audio/bgm/GF_Cafe.m4a');
    expect(normalizeAudioPath('/audio/bgm/GF_café.m4a')).toBe('/audio/bgm/GF_Cafe.m4a');
    expect(normalizeAudioPath('/audio/bgm/GF_Cafe.m4a')).toBe('/audio/bgm/GF_Cafe.m4a');
    expect(normalizeAudioPath('/audio/se/AVG_tinnitus.m4a')).toBe('/audio/se/AVG_Tinnitus.m4a');
    expect(normalizeAudioPath('/audio/se/AVG_tinnitus_0.m4a')).toBe('/audio/se/AVG_tinnitus_0.m4a');
    expect(normalizeAudioPath('/audio/se/<SE2>Gunfight.m4a')).toBe('/audio/se/Gunfight.m4a');
    expect(normalizeAudioPath('/audio/bgm/GF_Daily.m4a')).toBe('/audio/bgm/GF_Daily_01_loop.m4a');
    expect(normalizeAudioPath('/audio/bgm/GF_Daily_01_loop.m4a')).toBe('/audio/bgm/GF_Daily_01_loop.m4a');
    expect(normalizeAudioPath('/audio/bgm/GF_Daily02_loop.m4a')).toBe('/audio/bgm/GF_Daily02_loop.m4a');
  });

  it('treats pause and unpause as transport controls, not preloaded files', () => {
    expect(isAudioControlPath('/audio/bgm/bgm_pause.m4a')).toBe(true);
    expect(isAudioControlPath('/audio/bgm/BGM_Pause.m4a')).toBe(true);
    expect(isAudioControlPath('/audio/bgm/BGM_UNPAUSE.m4a')).toBe(true);
    expect(isAudioControlPath('/audio/bgm/BGM_Empty.m4a')).toBe(false);
    const manifest = collectNodeAssetManifest([
      ':audio[] /audio/bgm/BGM_Pause.m4a',
      ':audio[] /audio/bgm/BGM_UnPause.m4a',
      ':audio[] /audio/bgm/GF_Café.m4a',
      ':audio[] /audio/bgm/GF_Daily.m4a',
    ].join('\n'));
    expect(manifest.audio).toEqual(['/audio/bgm/GF_Cafe.m4a', '/audio/bgm/GF_Daily_01_loop.m4a']);
    expect(hasDeployedAsset('/audio/bgm/GF_Daily_01_loop.m4a')).toBe(true);
  });

  it('recognizes looping SE files and stop-loop control tokens', () => {
    expect(audioFileStem('/audio/se/GF_Halloween_Wind_loop.m4a'))
      .toBe('gf_halloween_wind_loop');
    expect(isLoopingSeAudio('/audio/se/GF_Halloween_Wind_loop.m4a')).toBe(true);
    expect(isLoopingSeAudio('/audio/se/AVG_20Winter_Burnfire_Loop.m4a')).toBe(true);
    expect(isLoopingSeAudio('/audio/se/AVG_Rain2.m4a')).toBe(false);
    expect(isLoopingSeAudio('/audio/se/Stop_AVG_loop.m4a')).toBe(false);
    expect(seAudioControl('/audio/se/Stop_AVG_loop.m4a')).toEqual({ stopAllLoops: true });
    expect(seAudioControl('/audio/se/stop_AVG_applause_indoor.m4a'))
      .toEqual({ target: 'avg_applause_indoor' });
    expect(isAudioControlPath('/audio/se/Stop_AVG_loop.m4a')).toBe(true);
    const manifest = collectNodeAssetManifest([
      ':se[] /audio/se/Stop_AVG_loop.m4a',
      ':se[] /audio/se/GF_Halloween_Wind_loop.m4a',
    ].join('\n'));
    expect(manifest.audio).toEqual(['/audio/se/GF_Halloween_Wind_loop.m4a']);
  });

  it('vendors every remote-missing valid media file with real bytes', () => {
    expect(VENDORED_MEDIA_PATHS.size).toBe(29);
    Array.from(VENDORED_MEDIA_PATHS).forEach((url) => {
      const file = path.join('public', url.slice(1));
      expect(fs.existsSync(file), file).toBe(true);
      const bytes = fs.readFileSync(file);
      expect(bytes.subarray(0, 1).toString('latin1'), file).not.toBe('<');
      if (url.endsWith('.m4a')) {
        expect(bytes.subarray(4, 8).toString('latin1'), file).toBe('ftyp');
      } else if (url.endsWith('.png')) {
        expect(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), file)
          .toBe(true);
      } else if (url.endsWith('.webp')) {
        expect(bytes.subarray(0, 4).toString('latin1'), file).toBe('RIFF');
        expect(bytes.subarray(8, 12).toString('latin1'), file).toBe('WEBP');
      }
    });
    const remote = fs.readFileSync(new URL('../src/story/remote.ts', import.meta.url), 'utf8');
    expect(remote).toContain('VENDORED_MEDIA_PATHS.has(url)');
  });
});

describe('effect cue media reference completeness', () => {
  it('every local path referenced by PV, boss cut-in, credits and old-ED data exists with real bytes', () => {
    const files = [
      'pv-cues.json', 'boss-cutins.json', 'story-credits.json',
      'native-old-ed.json', 'slow-shock-credits.json',
    ];
    const pattern = /"\/((?:images|audio|pv|credits|common-fx|fonts|live2d|vendor)\/[^"\\]+)"/g;
    const refs = new Set<string>();
    files.forEach((file) => {
      const text = fs.readFileSync(path.resolve('src/data', file), 'utf8');
      let match: RegExpExecArray | null = pattern.exec(text);
      while (match) {
        refs.add(match[1]);
        match = pattern.exec(text);
      }
      pattern.lastIndex = 0;
    });
    expect(refs.size).toBeGreaterThanOrEqual(110);
    refs.forEach((rel) => {
      const url = `/${rel}`;
      expect(hasDeployedAsset(url), rel).toBe(true);
      // Roots other than the mirrored /images and /audio must be tracked locally.
      if (!url.startsWith('/images/') && !url.startsWith('/audio/')) {
        const target = path.resolve('public', rel);
        expect(fs.existsSync(target), rel).toBe(true);
        const bytes = fs.readFileSync(target);
        expect(bytes.length, rel).toBeGreaterThan(50);
        expect(bytes.subarray(0, 1).toString('latin1'), rel).not.toBe('<');
      }
    });
  });
});
