import { canonicalCacheUrl } from './offlineCache';

/** Homepage artwork cached by ensureHomeArtwork; preserved when downloads are deleted. */
const protectedUrls = new Set<string>();

export function protectHomeArtworkUrls(urls: readonly string[]): void {
  urls.forEach((url) => {
    if (url !== '') {
      protectedUrls.add(canonicalCacheUrl(url));
    }
  });
}

export function isProtectedHomeArtworkUrl(url: string): boolean {
  return protectedUrls.has(canonicalCacheUrl(url));
}
