import rawEventMediaJson from '../data/event-media.json';
import { chapterShortTitle } from './display';

export type EventMediaKind = 'pv' | 'song';

/** Reserved chapter key for standalone media after the last reading-order entry. */
export const FINALE_CHAPTER = 'Finale PV';

export interface EventMediaLink {
  kind: EventMediaKind;
  /** Short label used in timelines and menus. */
  label: string;
  /** Normalized external link (currently YouTube). */
  url: string;
  /** Longer card title, e.g. "Shattered Connexion PV". */
  title: string;
  /** True for videos placed before reading an event, false for ending songs. */
  start: boolean;
  /** Chapter whose event owns this media node. */
  chapter: string;
  /** Index among links of the same kind. */
  kindIndex: number;
  /** Stable SPA route key for this embedded media node. */
  key: string;
}

export type EventMediaItem = {
  label?: string;
  url?: string;
};

export type EventMediaRecord = {
  pv?: EventMediaItem | EventMediaItem[];
  song?: EventMediaItem | EventMediaItem[];
};

const rawEventMedia = rawEventMediaJson as Record<string, EventMediaRecord>;

export function normalizeEventMediaUrl(url: string | undefined): string | undefined {
  const value = (url ?? '').trim();
  return /^https?:\/\//i.test(value) ? value : undefined;
}

export function eventMediaKey(
  chapterName: string,
  kind: EventMediaKind,
  index: number,
): string {
  return `event-media:${chapterName}:${kind}:${index}`;
}

function itemsOf(
  value: EventMediaItem | EventMediaItem[] | undefined,
): EventMediaItem[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function defaultLabel(kind: EventMediaKind, index: number, total: number): string {
  if (kind === 'pv') {
    return total > 1 ? `PV ${index + 1}` : 'PV';
  }
  return total > 1 ? `Event ED ${index + 1}` : 'Event ED';
}

function makeLink(
  chapterName: string,
  kind: EventMediaKind,
  item: EventMediaItem | undefined,
  index: number,
  total: number,
): EventMediaLink | undefined {
  const url = normalizeEventMediaUrl(item?.url);
  if (!url) {
    return undefined;
  }
  const label = (item?.label ?? '').trim() || defaultLabel(kind, index, total);
  const title = chapterName === FINALE_CHAPTER
    ? chapterName
    : `${chapterShortTitle(chapterName)} ${label}`;
  return {
    kind,
    label,
    url,
    title,
    start: kind === 'pv',
    chapter: chapterName,
    kindIndex: index,
    key: eventMediaKey(chapterName, kind, index),
  };
}

/** Builds the start (PVs) and end (songs) links from one chapter's data record. */
export function buildEventMediaLinks(
  chapterName: string,
  record: EventMediaRecord | undefined,
): { start: EventMediaLink[]; end: EventMediaLink[] } {
  const build = (kind: EventMediaKind) => {
    const items = itemsOf(kind === 'pv' ? record?.pv : record?.song);
    return items
      .map((item, index) => makeLink(chapterName, kind, item, index, items.length))
      .filter((link): link is EventMediaLink => link !== undefined);
  };
  return {
    start: build('pv'),
    end: build('song'),
  };
}

const mediaByChapter = new Map<string, {
  start: EventMediaLink[];
  end: EventMediaLink[];
}>();
const mediaByKey = new Map<string, EventMediaLink>();

function chapterMedia(chapterName: string): {
  start: EventMediaLink[];
  end: EventMediaLink[];
} {
  const cached = mediaByChapter.get(chapterName);
  if (cached) {
    return cached;
  }
  const built = buildEventMediaLinks(chapterName, rawEventMedia[chapterName]);
  mediaByChapter.set(chapterName, built);
  [...built.start, ...built.end].forEach((link) => mediaByKey.set(link.key, link));
  return built;
}

/** Links to watch before reading an event: PVs, in the configured order. */
export function eventStartLinks(chapterName: string): EventMediaLink[] {
  return chapterMedia(chapterName).start;
}

/** Links to show after finishing an event: its ending song(s), in order. */
export function eventEndLinks(chapterName: string): EventMediaLink[] {
  return chapterMedia(chapterName).end;
}

export function eventMediaForChapter(chapterName: string): {
  start: EventMediaLink[];
  end: EventMediaLink[];
} {
  return chapterMedia(chapterName);
}

export function allEventMediaForChapter(chapterName: string): EventMediaLink[] {
  const { start, end } = chapterMedia(chapterName);
  return [...start, ...end];
}

/** Standalone finale media shown at the end of the reading order. */
export function finaleMediaLinks(): EventMediaLink[] {
  return allEventMediaForChapter(FINALE_CHAPTER);
}

export function eventMediaByKey(key: string): EventMediaLink | undefined {
  if (mediaByKey.size === 0) {
    Object.keys(rawEventMedia).forEach((chapterName) => chapterMedia(chapterName));
  }
  return mediaByKey.get(key);
}

/** Whether a chapter has any configured PV or event ED. */
export function hasEventMedia(chapterName: string): boolean {
  const { start, end } = chapterMedia(chapterName);
  return start.length > 0 || end.length > 0;
}

/** Extracts a YouTube video id from watch/youtu.be/embed/shorts URLs. */
export function youtubeVideoId(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const validId = (value: string | null | undefined) => {
      const id = (value ?? '').trim();
      return /^[A-Za-z0-9_-]{6,}$/.test(id) ? id : undefined;
    };
    if (host === 'youtu.be') {
      return validId(parsed.pathname.split('/').filter(Boolean)[0]);
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.searchParams.has('v')) {
        return validId(parsed.searchParams.get('v'));
      }
      const match = /^\/(?:embed|shorts|live)\/([^/?#]+)/.exec(parsed.pathname);
      if (match) {
        return validId(match[1]);
      }
    }
  } catch {
    // Not a valid URL; caller falls back to the external link.
  }
  return undefined;
}

export function youtubeEmbedUrl(url: string): string | undefined {
  const id = youtubeVideoId(url);
  return id
    ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&cc_load_policy=0&enablejsapi=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&rel=0`
    : undefined;
}

/**
 * Embed player-control levers applied to every hosted PV/ED:
 *
 * - `cc_load_policy=0` — closed captions/subtitles are not loaded by default.
 * - `controls=0` — hides YouTube's control bar, including the pause button.
 * - `disablekb=1`, `fs=0` — keyboard and fullscreen are disabled.
 * - `iv_load_policy=3` — in-video cards/annotations are hidden.
 * - `modestbranding=1`, `rel=0` — YouTube logo and related-video endscreen hidden.
 *
 * What remains outside our control: the `<iframe>` is cross-origin
 * (youtube-nocookie.com), so its DOM cannot be styled or scripted from the
 * reader, and YouTube's own center play/pause spinner overlay shown before
 * playback starts cannot be suppressed by any embed parameter. The reader's
 * overlay iframe already carries `pointer-events: none` (StoryVideoLayer.vue)
 * so the viewer cannot interact with the player at all; the app-level Skip
 * button closes the overlay instead.
 */
