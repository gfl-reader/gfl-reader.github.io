import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isAudioControlPath, normalizeAudioPath,
} from '../src/story/audio';
import { collectNodeAssetManifest } from '../src/story/nodeAssets';
import { VENDORED_MEDIA_PATHS } from '../src/story/remote';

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
    ].join('\n'));
    expect(manifest.audio).toEqual(['/audio/bgm/GF_Cafe.m4a']);
  });

  it('vendors every remote-missing valid audio file with real M4A bytes', () => {
    expect(VENDORED_MEDIA_PATHS.size).toBe(11);
    Array.from(VENDORED_MEDIA_PATHS).forEach((url) => {
      const file = path.join('public', url.slice(1));
      expect(fs.existsSync(file), file).toBe(true);
      const bytes = fs.readFileSync(file).subarray(0, 12);
      expect(bytes.subarray(4, 8).toString('latin1'), file).toBe('ftyp');
      expect(bytes.subarray(0, 1).toString('latin1')).not.toBe('<');
    });
    const remote = fs.readFileSync(new URL('../src/story/remote.ts', import.meta.url), 'utf8');
    expect(remote).toContain('VENDORED_MEDIA_PATHS.has(url)');
  });
});
