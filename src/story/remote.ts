/**
 * Deployment switches for mirrored game assets.
 *
 * The repository stays lightweight: when `VITE_REMOTE_MEDIA=1` (set by the
 * Pages workflow), images and audio are loaded from the existing community
 * mirrors instead of being bundled. To move to Cloudflare R2 later, set
 * `VITE_MEDIA_ORIGIN` to the R2 public bucket URL; no component changes needed.
 */
const {
  VITE_MEDIA_ORIGIN, VITE_ZH_STORY_ORIGIN, VITE_REMOTE_MEDIA,
} = import.meta.env;

export const REMOTE_MEDIA_ORIGIN = (VITE_MEDIA_ORIGIN as string | undefined)
  || 'https://gfstory-o3o.pages.dev';

export const REMOTE_CHINESE_STORY_ORIGIN = (VITE_ZH_STORY_ORIGIN as string | undefined)
  || 'https://gfstory.pages.dev';

export const USE_REMOTE_MEDIA = VITE_REMOTE_MEDIA === '1';

/**
 * Locally corrected artwork overrides the mirrored original. CG5 was mirrored
 * vertically squashed into a 450px strip inside a black 2048x1024 canvas; the
 * tracked copy is the restored 3:1 panorama (2048x683).
 */
const CORRECTED_MEDIA: Record<string, string> = {
  '/images/background/storycg5.png': '/covers/storycg5-fixed.png',
};

/**
 * Valid mirrored audio and image files that are absent from the community
 * remote media host, plus locally corrected portraits (G11). These files are
 * vendored in Git so GitHub Pages serves them locally even when
 * VITE_REMOTE_MEDIA=1; the deployed resolver must not prefix them with the
 * remote origin.
 */
export const VENDORED_MEDIA_PATHS: ReadonlySet<string> = new Set([
  '/audio/bgm/Room.m4a',
  '/audio/se/AVG_20Winter_Error.m4a',
  '/audio/se/AVG_20Winter_Open_Light.m4a',
  '/audio/se/AVG_Division_Camera.m4a',
  '/audio/se/AVG_Division_Flare_Gun.m4a',
  '/audio/se/AVG_The_Division_Grenade_Explosion.m4a',
  '/audio/se/Gunfire.m4a',
  '/audio/se/UI_Omnivision_Eye_00.m4a',
  '/audio/se/UI_Omnivision_Eye_01.m4a',
  '/audio/se/UI_Omnivision_Eye_02.m4a',
  '/audio/se/UI_Omnivision_Eye_03.m4a',
  '/audio/se/cutin_m4shot_19summer_shot.m4a',
  '/audio/se/cutin_m4shot_19summer_ui.m4a',
  '/images/eye-open/Blink_00001.png',
  '/images/eye-open/Blink_00002.png',
  '/images/eye-open/Blink_00012.png',
  '/images/eye-open/Blink_00017_18.png',
  '/images/eye-open/Blink_00704.png',
  '/images/gameplay/poincare/ops5_y.webp',
  '/images/gameplay/poincare/ops68_y.webp',
  '/images/gameplay/poincare/ops71_y.webp',
  '/images/gameplay/poincare/ops72_y.webp',
  '/images/gameplay/poincare/ops78_y.webp',
  '/images/gameplay/poincare/ops79_y.webp',
  '/images/gameplay/poincare/ops80_y.webp',
  '/images/gameplay/poincare/ops81_y.webp',
  '/images/gameplay/poincare/ops82_y.webp',
  '/images/gameplay/poincare/ops83_y.webp',
  '/images/gameplay/poincare/ops84_y.webp',
  // Locally corrected G11 portraits (bare dead pixel removed from pic_G11.png).
  '/images/g11/pic_G11.png',
  '/images/g11/pic_G11_1.png',
  '/images/g11/pic_G11_2.png',
  '/images/g11/pic_G11_1602.png',
  '/images/g11/pic_G11_9.png',
  '/images/g11/pic_G11_9_D.png',
]);

/**
 * Reject malformed compiled asset paths whose basename has no stem, such as
 * `/images/background/.png`. These come from stray closing tags in raw scripts
 * (e.g. a lone `</BIN>` in `-20-3-2end.txt` raw line 15) that the native
 * decoder ignores; dev/static hosts answer the resulting request with an HTML
 * SPA fallback, so it must never be preloaded or applied as a background.
 */
export function isUsableAssetPath(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') {
    return false;
  }
  const path = trimmed.split(/[?#]/, 1)[0].replace(/\\/g, '/');
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (name === '' || name === '.' || name === '..') {
    return false;
  }
  const stem = name.replace(/\.[^.]*$/, '');
  return stem !== '' && !/^\.+$/.test(stem);
}

/** Resolve mirrored `/images` and `/audio` paths to the configured asset host. */
export function resolveMediaUrl(url: string): string {
  if (CORRECTED_MEDIA[url]) {
    return CORRECTED_MEDIA[url];
  }
  if (!USE_REMOTE_MEDIA || VENDORED_MEDIA_PATHS.has(url)) {
    return url;
  }
  if (url.startsWith('/images/') || url.startsWith('/audio/')) {
    return `${REMOTE_MEDIA_ORIGIN}${url}`;
  }
  return url;
}
