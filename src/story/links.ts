/**
 * Reader URL routes. Hash routes keep deep links working on static hosting
 * (GitHub Pages) without needing server-side rewrite rules, while legacy
 * `?story=<key>` links are still recognised and upgraded on load.
 *
 * Optional hash query parameters:
 * - `line=<N>`: open at a 1-based raw story script line.
 * - `debug`: show the hidden reader debug controls.
 * The same `debug` flag is also accepted in the normal URL query.
 */
export type ReaderRoute =
  | { name: 'home'; debug: boolean }
  | { name: 'story'; key: string; line?: number; debug: boolean };

export interface StoryHashOptions {
  /** 1-based raw story script line. */
  line?: number;
}

function parseLineNumber(value: string | null): number | undefined {
  if (value === null || !/^[1-9]\d*$/.test(value)) {
    return undefined;
  }
  const line = Number(value);
  return Number.isSafeInteger(line) ? line : undefined;
}

export function storyHash(key: string, options: StoryHashOptions = {}): string {
  const base = `#/story/${encodeURIComponent(key)}`;
  const { line } = options;
  if (line === undefined || !Number.isSafeInteger(line) || line < 1) {
    return base;
  }
  return `${base}?line=${line}`;
}

export function parseReaderRoute(search: string, hash: string): ReaderRoute {
  const searchParams = new URLSearchParams(search);
  const hashMatch = /^#\/story\/([^?]+)(?:\?(.*))?$/.exec(hash);
  if (hashMatch) {
    const hashParams = new URLSearchParams(hashMatch[2] ?? '');
    const debug = searchParams.has('debug') || hashParams.has('debug');
    try {
      const key = decodeURIComponent(hashMatch[1]);
      const line = parseLineNumber(hashParams.get('line') ?? searchParams.get('line'));
      if (line === undefined) {
        return { name: 'story', key, debug };
      }
      return {
        name: 'story',
        key,
        line,
        debug,
      };
    } catch {
      return { name: 'home', debug };
    }
  }
  const debug = searchParams.has('debug');
  const legacy = searchParams.get('story');
  if (legacy) {
    const line = parseLineNumber(searchParams.get('line'));
    if (line === undefined) {
      return { name: 'story', key: legacy, debug };
    }
    return {
      name: 'story',
      key: legacy,
      line,
      debug,
    };
  }
  return { name: 'home', debug };
}
