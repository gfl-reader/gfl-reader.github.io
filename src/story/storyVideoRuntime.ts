import type { StoryVideoDefinition, StoryVideoKind } from './pvCues';

export interface StoryVideoRequest {
  video: string;
  kind: StoryVideoKind;
  /** Native AVG `wait=1`: hold following lines until the movie closes. */
  wait: boolean;
}

export type EmbeddedStoryMediaKind = 'pv' | 'song';

/**
 * A hosted event PV or ending song. Event media lives at chapter boundaries
 * (reading order / timeline media nodes), never on a story dialogue line, so
 * it shares the movie runtime and overlay but never gates `wait=1`.
 */
export interface EmbeddedStoryMedia {
  /** Stable `event-media:*` route key. */
  key: string;
  title: string;
  label: string;
  kind: EmbeddedStoryMediaKind;
  /** Normalized external media URL. */
  url: string;
}

export type StoryMedia = StoryVideoRequest | EmbeddedStoryMedia;

/** Why the shared overlay closed; event media navigates on ended/skip only. */
export type StoryVideoFinishReason = 'ended' | 'error' | 'skip' | 'dismissed';

export function isNativeStoryVideo(media: StoryMedia): media is StoryVideoRequest {
  return 'video' in media;
}

export function isEmbeddedStoryMedia(media: StoryMedia): media is EmbeddedStoryMedia {
  return !isNativeStoryVideo(media);
}

/** Movie names are file stems under `public/pv`; no dots, slashes or spaces. */
const VIDEO_NAME_PATTERN = /^[A-Za-z0-9_]+$/;

export function isValidStoryVideoName(name: string): boolean {
  return VIDEO_NAME_PATTERN.test(name);
}

/**
 * Parse the `video:<video>:<kind>:<wait>` directive emitted by
 * `injectCgEffectTags`. Invalid movie names are ignored rather than reaching
 * the `/pv/<video>.mp4` URL.
 */
export function parseStoryVideoDirective(entry: string): StoryVideoRequest | null {
  if (!entry.startsWith('video:')) {
    return null;
  }
  const fields = entry.split(':');
  // `<video>:<kind>:<wait>`; a missing wait flag is treated as blocking.
  if (fields.length !== 4 && fields.length !== 3) {
    return null;
  }
  const [, video, rawKind, waitFlag] = fields;
  if (!video || !isValidStoryVideoName(video)) {
    return null;
  }
  return {
    video,
    kind: rawKind === 'transition' || rawKind === 'overlay' ? rawKind : 'cutscene',
    wait: waitFlag !== '0',
  };
}

/** Reader-hosted H.264 copy of a native movie (`videoCode`, not `.usm.bytes`). */
export function storyVideoSrc(video: string): string {
  return `/pv/${video}.mp4`;
}

/**
 * Long movies advertise the reader's Skip control. Durations come from the
 * installed movie metadata, the same source as the cue anchors.
 */
export function isStoryVideoSkippable(
  video: string | null | undefined,
  definitions: Readonly<Record<string, StoryVideoDefinition>>,
): boolean {
  if (!video) {
    return false;
  }
  const definition = Object.values(definitions)
    .find((entry) => entry.videoCode === video);
  return (definition?.durationSeconds ?? 0) > 5;
}

/**
 * State behind the shared `.pv-overlay`. Native in-chapter AVG movies and
 * hosted event PV/ED nodes both run through this one runtime; every close
 * path (ended, error, skip, reset, unmount, route change) goes through
 * `finish`, which clears both active media and releases a pending native
 * `wait=1` gate exactly once. Event media never creates or releases a gate.
 */
export class StoryVideoRuntime {
  /** Active native AVG movie (StoryTeller in-chapter cues only). */
  active: StoryVideoRequest | null = null;

  /** Active hosted event PV/ED node (EventMediaView route only). */
  embedded: EmbeddedStoryMedia | null = null;

  /** Last prefab whose start AudioTriggers were queued; cleared on finish. */
  audioRequestedFor: string | null = null;

  private waitResolver: (() => void) | null = null;

  private waitPromise: Promise<void> | null = null;

  get waiting(): boolean {
    return this.waitResolver !== null;
  }

  /** True only for native `wait=1` movies; ink/eye inserts keep running through. */
  get blocksNextLine(): boolean {
    return this.active?.wait === true;
  }

  /** The single media item owning the overlay, if any. */
  get media(): StoryMedia | null {
    return this.embedded ?? this.active;
  }

  get isIdle(): boolean {
    return this.active === null && this.embedded === null;
  }

  startFromDirective(entry: string): StoryVideoRequest | null {
    const request = parseStoryVideoDirective(entry);
    if (!request) {
      return null;
    }
    // One overlay owner at a time: a native cue replaces hosted media.
    this.embedded = null;
    this.active = request;
    return request;
  }

  /**
   * Put an event PV/ED node on the shared overlay. It is always non-blocking:
   * `wait()` is never called for it, and native `active`/gate state is cleared
   * rather than left to race with the hosted player.
   */
  startEmbeddedMedia(media: EmbeddedStoryMedia): EmbeddedStoryMedia {
    if (this.active !== null || this.waiting) {
      this.finish();
    }
    const request: EmbeddedStoryMedia = {
      key: media.key,
      title: media.title,
      label: media.label,
      kind: media.kind,
      url: media.url,
    };
    this.embedded = request;
    return request;
  }

  claimAudioTriggers(video: string): boolean {
    if (this.audioRequestedFor === video) {
      return false;
    }
    this.audioRequestedFor = video;
    return true;
  }

  /** Begin (or join) the wait for the active blocking movie to close. */
  wait(): Promise<void> {
    if (!this.waitPromise) {
      this.waitPromise = new Promise((resolve) => {
        this.waitResolver = resolve;
      });
    }
    return this.waitPromise;
  }

  finish(): void {
    this.active = null;
    this.embedded = null;
    this.audioRequestedFor = null;
    const resolve = this.waitResolver;
    this.waitResolver = null;
    this.waitPromise = null;
    resolve?.();
  }
}

/**
 * Public reactive surface consumed by the shared overlay. Vue's `reactive()`
 * unwraps class instances into structural objects, so components accept this
 * handle instead of the class with its private gate fields.
 */
export interface StoryVideoRuntimeHandle {
  active: StoryVideoRequest | null;
  embedded: EmbeddedStoryMedia | null;
  readonly media: StoryMedia | null;
  readonly isIdle: boolean;
  finish(): void;
}
