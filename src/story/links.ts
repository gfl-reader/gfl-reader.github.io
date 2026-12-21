/**
 * Reader URL routes. Hash routes keep deep links working on static hosting
 * (GitHub Pages) without needing server-side rewrite rules, while legacy
 * `?story=<key>` links are still recognised and upgraded on load.
 */
export type ReaderRoute = { name: 'home' } | { name: 'story'; key: string };

export function storyHash(key: string): string {
  return `#/story/${encodeURIComponent(key)}`;
}

export function parseReaderRoute(search: string, hash: string): ReaderRoute {
  const hashMatch = /^#\/story\/(.+)$/.exec(hash);
  if (hashMatch) {
    try {
      return { name: 'story', key: decodeURIComponent(hashMatch[1]) };
    } catch {
      return { name: 'home' };
    }
  }
  const legacy = new URLSearchParams(search).get('story');
  return legacy ? { name: 'story', key: legacy } : { name: 'home' };
}
