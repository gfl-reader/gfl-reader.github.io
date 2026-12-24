import type { StoryVideoDefinition, StoryVideoKind } from './pvCues';

export interface StoryVideoRequest {
  video: string;
  kind: StoryVideoKind;
  /** Native AVG `wait=1`: hold following lines until the movie closes. */
  wait: boolean;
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
 * State behind StoryTeller's `.pv-overlay`. Every close path (ended, error,
 * skip, reset, unmount) goes through `finish`, which clears the active movie
 * and releases a pending native `wait=1` gate exactly once.
 */
export class StoryVideoRuntime {
  active: StoryVideoRequest | null = null;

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

  startFromDirective(entry: string): StoryVideoRequest | null {
    const request = parseStoryVideoDirective(entry);
    if (!request) {
      return null;
    }
    this.active = request;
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
    this.audioRequestedFor = null;
    const resolve = this.waitResolver;
    this.waitResolver = null;
    this.waitPromise = null;
    resolve?.();
  }
}
