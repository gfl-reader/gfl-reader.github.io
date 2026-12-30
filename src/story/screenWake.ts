/**
 * Screen Wake Lock helper for long-running story media and credits overlays.
 *
 * The Screen Wake Lock API is absent on some browsers (and in TypeScript 5.2's
 * DOM lib), so the API shape is feature-detected and cast locally. Multiple
 * overlay owners share one sentinel; the lock is released when the last owner
 * releases it and re-acquired when the document becomes visible again.
 */

export interface ScreenWakeLock {
  release(): void;
}

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

interface WakeLockApiLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

interface NavigatorWithWakeLock {
  wakeLock?: WakeLockApiLike;
}

let activeOwners = 0;
let sentinel: WakeLockSentinelLike | null = null;
let inFlight: Promise<void> | null = null;
let visibilityListening = false;

function getWakeLockApi(): WakeLockApiLike | null {
  if (typeof navigator === 'undefined') {
    return null;
  }
  const wakeLockApi = (navigator as unknown as NavigatorWithWakeLock).wakeLock;
  return wakeLockApi && typeof wakeLockApi.request === 'function' ? wakeLockApi : null;
}

function handleBrowserRelease(): void {
  const current = sentinel;
  if (!current) {
    return;
  }
  sentinel = null;
  current.removeEventListener?.('release', handleBrowserRelease);
}

function releaseSentinel(current: WakeLockSentinelLike): void {
  current.removeEventListener?.('release', handleBrowserRelease);
  try {
    const result = current.release();
    if (result && typeof result.catch === 'function') {
      result.catch(() => undefined);
    }
  } catch {
    // Ignore synchronous release failures too.
  }
}

function acquireSentinel(): void {
  const wakeLockApi = getWakeLockApi();
  if (activeOwners <= 0 || inFlight || sentinel || !wakeLockApi) {
    return;
  }
  let requestPromise: Promise<WakeLockSentinelLike>;
  try {
    requestPromise = wakeLockApi.request('screen');
  } catch {
    // Denied or unsupported: playback continues without a wake lock.
    return;
  }
  inFlight = requestPromise
    .then((acquired) => {
      inFlight = null;
      if (activeOwners <= 0) {
        releaseSentinel(acquired);
        return;
      }
      sentinel = acquired;
      acquired.addEventListener?.('release', handleBrowserRelease);
      if (acquired.released) {
        handleBrowserRelease();
      }
    })
    .catch(() => {
      // Denied or unsupported: playback continues without a wake lock.
      inFlight = null;
    });
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'visible' && activeOwners > 0 && !sentinel) {
    acquireSentinel();
  }
}

/** Add one wake-lock owner; safe to call repeatedly or without Wake Lock support. */
export function acquireScreenWake(): void {
  if (!getWakeLockApi() || typeof document === 'undefined'
    || typeof document.addEventListener !== 'function') {
    return;
  }
  activeOwners += 1;
  if (!visibilityListening) {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityListening = true;
  }
  acquireSentinel();
}

/** Release one owner; the sentinel and visibility listener drop with the last owner. */
export function releaseScreenWake(): void {
  if (activeOwners <= 0) {
    return;
  }
  activeOwners -= 1;
  if (activeOwners > 0) {
    return;
  }
  if (visibilityListening && typeof document !== 'undefined'
    && typeof document.removeEventListener === 'function') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    visibilityListening = false;
  }
  const current = sentinel;
  handleBrowserRelease();
  if (current) {
    releaseSentinel(current);
  }
}

/** Handle-based wrapper for a single owner; returns null when unavailable. */
export function requestScreenWake(): ScreenWakeLock | null {
  if (!getWakeLockApi() || typeof document === 'undefined'
    || typeof document.addEventListener !== 'function') {
    return null;
  }
  acquireScreenWake();
  let released = false;
  return {
    release(): void {
      if (released) {
        return;
      }
      released = true;
      releaseScreenWake();
    },
  };
}
