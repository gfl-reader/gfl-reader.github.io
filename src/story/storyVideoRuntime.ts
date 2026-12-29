import type { StoryVideoDefinition, StoryVideoKind } from './pvCues';
import type { CreditsSequence } from './storyCredits';
import type { InGameEdMarker } from './inGameEdMarkers';

export interface StoryVideoRequest {
  video: string;
  kind: StoryVideoKind;
  /** Native AVG `wait=1`: hold following lines until the movie closes. */
  wait: boolean;
  /** Installed/known duration for skip visibility (stage boss cut-ins). */
  durationSeconds?: number;
  /** Explicit skip flag; when omitted, `isStoryVideoSkippable` uses definitions. */
  skippable?: boolean;
  /** Stage boss cut-in whose final frame is white (next story part fades in). */
  endsWhite?: boolean;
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
  /** Inline hosted ED substitution: hold script flow until finished/skipped. */
  wait?: boolean;
}

/** Native in-chapter `<名单>` credits roll, rendered by the shared PV overlay. */
export interface StoryCreditsMedia {
  key: string;
  kind: 'credits';
  credits: CreditsSequence;
  /** Remaining credit-song time when the roll starts; defaults to full song. */
  durationSeconds?: number;
  /** performance.now() timestamp when the already-playing credit song ends. */
  songEndsAt?: number;
}

/** Local, non-playable stand-in at a missing native in-game ending film. */
export interface EndingMarkerMedia {
  key: string;
  kind: 'ending-marker';
  asset: string;
  title: string;
  chapter: string;
  reason: string;
}

/**
 * Native 2023Spring_Credit ending presentation. Its background movie is
 * already mirrored locally; this media owns the synchronized web overlay
 * (opening cards, cast/ED credits, bottom lyrics and closing cards).
 */
export interface SlowShockMedia {
  key: 'slow-shock:2023Spring_Credit';
  kind: 'slow-shock';
  /** Wall-clock performance.now() when compiled line 284 started BGM_23S_ED. */
  songStartedAt: number;
  /** Wall-clock performance.now() when the Credits2 cue opened the prefab. */
  creditsStartedAt: number;
}

/**
 * Native older Credits2 prefab (Unity UI Timeline composition, not a movie).
 * The ED song starts on an earlier raw BGM line and is never restarted here.
 */
export interface NativeOldEdMedia {
  key: string;
  kind: 'native-old-ed';
  endingId: '2021summer' | '2022winter' | '2022summer';
  songStartedAt: number;
  creditsStartedAt: number;
  /** performance.now() timestamp when a non-looping ED song ends naturally. */
  songEndsAt?: number;
}

export type StoryMedia = (
  StoryVideoRequest | EmbeddedStoryMedia | StoryCreditsMedia | EndingMarkerMedia | SlowShockMedia
  | NativeOldEdMedia
);

/** Why the shared overlay closed; event media navigates on ended/skip only. */
export type StoryVideoFinishReason = 'ended' | 'error' | 'skip' | 'dismissed';

export function isNativeStoryVideo(media: StoryMedia): media is StoryVideoRequest {
  return 'video' in media;
}

export function isEmbeddedStoryMedia(media: StoryMedia): media is EmbeddedStoryMedia {
  return 'url' in media;
}

export function isStoryCreditsMedia(media: StoryMedia): media is StoryCreditsMedia {
  return 'credits' in media;
}

export function isEndingMarkerMedia(media: StoryMedia): media is EndingMarkerMedia {
  return 'asset' in media;
}

export function isSlowShockMedia(media: StoryMedia): media is SlowShockMedia {
  return media.kind === 'slow-shock';
}

export function isNativeOldEdMedia(media: StoryMedia): media is NativeOldEdMedia {
  return media.kind === 'native-old-ed';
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

  /** Active in-chapter `<名单>` credits roll. */
  credits: StoryCreditsMedia | null = null;

  /** Local marker occupying a missing native in-game ending film. */
  endingMarker: EndingMarkerMedia | null = null;

  /** Native Slow Shock credits presentation, prepared from song-start line 284. */
  slowShock: SlowShockMedia | null = null;

  /** Native older Credits2 UI/Timeline ending at its blocking story cue. */
  nativeOldEd: NativeOldEdMedia | null = null;

  /** True once the roll has stopped with the thank-you section centered. */
  creditsAtEnd = false;

  /** Last prefab whose start AudioTriggers were queued; cleared on finish. */
  audioRequestedFor: string | null = null;

  private waitResolver: (() => void) | null = null;

  private waitPromise: Promise<void> | null = null;

  get waiting(): boolean {
    return this.waitResolver !== null;
  }

  /** Native `wait=1` movies and credits hold following lines; ink inserts do not. */
  get blocksNextLine(): boolean {
    return this.credits !== null
      || this.slowShock !== null
      || this.nativeOldEd !== null
      || this.endingMarker !== null
      || this.active?.wait === true
      || this.embedded?.wait === true;
  }

  /** The single media item owning the overlay, if any. */
  get media(): StoryMedia | null {
    return this.embedded ?? this.active ?? this.slowShock ?? this.nativeOldEd
      ?? this.credits ?? this.endingMarker;
  }

  get isIdle(): boolean {
    return this.active === null && this.embedded === null
      && this.credits === null && this.endingMarker === null && this.slowShock === null
      && this.nativeOldEd === null;
  }

  startFromDirective(entry: string): StoryVideoRequest | null {
    const request = parseStoryVideoDirective(entry);
    if (!request) {
      return null;
    }
    // One overlay owner at a time: a native cue replaces hosted media.
    this.embedded = null;
    this.credits = null;
    this.endingMarker = null;
    this.slowShock = null;
    this.nativeOldEd = null;
    this.creditsAtEnd = false;
    this.active = request;
    return request;
  }

  /** Start a gameplay-stage boss cut-in movie (installed USM converted to mp4). */
  startBossCutin(cutin: {
    code: string;
    durationSeconds: number;
    endsWhite: boolean;
  }): StoryVideoRequest {
    if (this.active !== null || this.credits !== null || this.waiting) {
      this.finish();
    }
    this.embedded = null;
    this.credits = null;
    this.endingMarker = null;
    this.slowShock = null;
    this.nativeOldEd = null;
    this.creditsAtEnd = false;
    const request: StoryVideoRequest = {
      video: cutin.code,
      kind: 'cutscene',
      wait: true,
      durationSeconds: cutin.durationSeconds,
      // Boss cut-ins are always skippable, including short ones.
      skippable: true,
      endsWhite: cutin.endsWhite,
    };
    this.active = request;
    return request;
  }

  /**
   * Put an event PV/ED node on the shared overlay. It is always non-blocking:
   * `wait()` is never called for it, and native `active`/gate state is cleared
   * rather than left to race with the hosted player.
   */
  startEmbeddedMedia(media: EmbeddedStoryMedia): EmbeddedStoryMedia {
    if (this.active !== null || this.credits !== null || this.waiting) {
      this.finish();
    }
    const request: EmbeddedStoryMedia = {
      key: media.key,
      title: media.title,
      label: media.label,
      kind: media.kind,
      url: media.url,
      ...(media.wait ? { wait: true } : {}),
    };
    this.embedded = request;
    this.creditsAtEnd = false;
    this.endingMarker = null;
    this.slowShock = null;
    this.nativeOldEd = null;
    return request;
  }

  /**
   * Put an in-chapter credits roll on the shared overlay. It blocks following
   * lines until finished/skipped, exactly like a native `wait=1` movie.
   */
  startCredits(
    credits: CreditsSequence,
    durationSeconds?: number,
    songEndsAt?: number,
  ): StoryCreditsMedia {
    if (this.active !== null || this.embedded !== null || this.credits !== null || this.waiting) {
      this.finish();
    }
    const request: StoryCreditsMedia = {
      key: `credits:${credits.id}`,
      kind: 'credits',
      credits,
      ...(durationSeconds !== undefined && Number.isFinite(durationSeconds)
        ? { durationSeconds: Math.max(0, durationSeconds) }
        : {}),
      ...(songEndsAt !== undefined && Number.isFinite(songEndsAt)
        ? { songEndsAt }
        : {}),
    };
    this.credits = request;
    this.creditsAtEnd = false;
    this.endingMarker = null;
    this.slowShock = null;
    this.nativeOldEd = null;
    return request;
  }

  /**
   * Put the native Slow Shock ending sequence on the shared overlay. The
   * song-start timestamp comes from the earlier BGM_23S_ED line; the second
   * timestamp is this Credits2 line, where the blocking card/film stage opens.
   */
  startSlowShock(songStartedAt: number, creditsStartedAt: number): SlowShockMedia {
    if (this.active !== null || this.embedded !== null || this.credits !== null
      || this.endingMarker !== null || this.slowShock !== null || this.nativeOldEd !== null
      || this.waiting) {
      this.finish();
    }
    const request: SlowShockMedia = {
      key: 'slow-shock:2023Spring_Credit',
      kind: 'slow-shock',
      songStartedAt,
      creditsStartedAt,
    };
    this.slowShock = request;
    this.creditsAtEnd = false;
    return request;
  }

  /**
   * Open an older native Credits2 UI/Timeline ending at its story cue. The ED
   * song is already playing from an earlier BGM line; only timestamps are
   * passed so the overlay can synchronise lyric graphics without restarting it.
   */
  startNativeOldEd(
    endingId: NativeOldEdMedia['endingId'],
    songStartedAt: number,
    creditsStartedAt: number,
    songEndsAt?: number,
  ): NativeOldEdMedia {
    if (!this.isIdle || this.waiting) {
      this.finish();
    }
    const request: NativeOldEdMedia = {
      key: `native-old-ed:${endingId}`,
      kind: 'native-old-ed',
      endingId,
      songStartedAt,
      creditsStartedAt,
      ...(songEndsAt !== undefined && Number.isFinite(songEndsAt) ? { songEndsAt } : {}),
    };
    this.nativeOldEd = request;
    this.creditsAtEnd = false;
    return request;
  }

  /**
   * Hold the native ending-film position with a local marker when the USM is
   * absent. It is blocking like the real movie and clears through finish().
   */
  startEndingMarker(marker: InGameEdMarker): EndingMarkerMedia {
    this.finish();
    const request: EndingMarkerMedia = {
      key: `ed-marker:${marker.asset}`,
      kind: 'ending-marker',
      asset: marker.asset,
      title: marker.title,
      chapter: marker.chapter,
      reason: 'In-game ED video not available locally yet',
    };
    this.endingMarker = request;
    return request;
  }

  /** The credits scroll reached its held thank-you state. */
  markCreditsAtEnd(): void {
    if (this.credits !== null) {
      this.creditsAtEnd = true;
    }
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
    this.credits = null;
    this.endingMarker = null;
    this.slowShock = null;
    this.nativeOldEd = null;
    this.creditsAtEnd = false;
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
  credits: StoryCreditsMedia | null;
  endingMarker: EndingMarkerMedia | null;
  slowShock: SlowShockMedia | null;
  nativeOldEd: NativeOldEdMedia | null;
  creditsAtEnd: boolean;
  readonly media: StoryMedia | null;
  readonly isIdle: boolean;
  markCreditsAtEnd(): void;
  finish(): void;
}
