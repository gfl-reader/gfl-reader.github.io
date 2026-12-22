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

/** Resolve mirrored `/images` and `/audio` paths to the configured asset host. */
export function resolveMediaUrl(url: string): string {
  if (CORRECTED_MEDIA[url]) {
    return CORRECTED_MEDIA[url];
  }
  if (!USE_REMOTE_MEDIA) {
    return url;
  }
  if (url.startsWith('/images/') || url.startsWith('/audio/')) {
    return `${REMOTE_MEDIA_ORIGIN}${url}`;
  }
  return url;
}
