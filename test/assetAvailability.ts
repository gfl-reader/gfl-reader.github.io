import fs from 'node:fs';
import path from 'node:path';

import { VENDORED_MEDIA_PATHS } from '../src/story/remote';

/**
 * Whether a deployed static asset is available.
 *
 * `public/images` and `public/audio` are gitignored local mirrors: on a clean
 * checkout only the small vendored subset is tracked and the rest resolves to
 * the community remote host (VITE_REMOTE_MEDIA=1). When a local mirror is
 * present (sentinel background/BGM file), require real local bytes.
 */
const IMAGE_MIRROR_SENTINEL = path.resolve('public/images/background/13cg1.png');
const AUDIO_MIRROR_SENTINEL = path.resolve('public/audio/bgm/BGM_Frontline.m4a');

// eslint-disable-next-line import/prefer-default-export
export function hasDeployedAsset(url: string): boolean {
  const clean = url.split(/[?#]/)[0];
  const local = path.resolve('public', clean.replace(/^\//, ''));
  if (fs.existsSync(local)) {
    const bytes = fs.readFileSync(local);
    if (bytes.length > 50 && bytes.subarray(0, 1).toString('latin1') !== '<') {
      return true;
    }
  }
  if (VENDORED_MEDIA_PATHS.has(clean)) {
    return false;
  }
  if (clean.startsWith('/images/')) {
    return !fs.existsSync(IMAGE_MIRROR_SENTINEL);
  }
  if (clean.startsWith('/audio/')) {
    return !fs.existsSync(AUDIO_MIRROR_SENTINEL);
  }
  return false;
}
