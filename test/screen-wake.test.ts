import fs from 'node:fs';

import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

import {
  acquireScreenWake, releaseScreenWake,
} from '../src/story/screenWake';

type Listener = () => void;

interface SentinelStub {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: Listener) => void;
  removeEventListener?: (type: string, listener: Listener) => void;
  dispatchRelease: () => void;
  listenerCount: () => number;
}

function makeSentinel(): SentinelStub {
  const listeners = new Set<Listener>();
  const sentinel: SentinelStub = {
    released: false,
    release: vi.fn(() => {
      sentinel.released = true;
      return Promise.resolve();
    }),
    dispatchRelease: () => {
      sentinel.released = true;
      [...listeners].forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
  sentinel.addEventListener = vi.fn((type: string, listener: Listener) => {
    if (type === 'release') listeners.add(listener);
  });
  sentinel.removeEventListener = vi.fn((type: string, listener: Listener) => {
    if (type === 'release') listeners.delete(listener);
  });
  return sentinel;
}

interface DocumentStub {
  visibilityState: string;
  addEventListener: (type: string, listener: Listener) => void;
  removeEventListener: (type: string, listener: Listener) => void;
  dispatchVisibility: (state: string) => void;
  listenerCount: () => number;
}

function stubEnvironment(request?: (type: 'screen') => Promise<SentinelStub>): DocumentStub {
  const listeners = new Set<Listener>();
  const doc: DocumentStub = {
    visibilityState: 'visible',
    addEventListener: vi.fn((type: string, listener: Listener) => {
      if (type === 'visibilitychange') listeners.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: Listener) => {
      if (type === 'visibilitychange') listeners.delete(listener);
    }),
    dispatchVisibility: (state: string) => {
      doc.visibilityState = state;
      [...listeners].forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', request ? { wakeLock: { request } } : {});
  return doc;
}

async function flushMicrotasks() {
  await Promise.resolve()
    .then(() => Promise.resolve())
    .then(() => Promise.resolve())
    .then(() => Promise.resolve());
}

describe('acquireScreenWake / releaseScreenWake', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shares one wake lock across owners and releases on the last owner', async () => {
    const sentinel = makeSentinel();
    const request = vi.fn(() => Promise.resolve(sentinel));
    const doc = stubEnvironment(request);

    acquireScreenWake();
    acquireScreenWake();
    await flushMicrotasks();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('screen');
    expect(doc.listenerCount()).toBe(1);

    releaseScreenWake();
    expect(sentinel.release).not.toHaveBeenCalled();
    expect(doc.listenerCount()).toBe(1);

    releaseScreenWake();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(sentinel.listenerCount()).toBe(0);
    expect(doc.listenerCount()).toBe(0);
    // Extra releases stay no-ops instead of going negative.
    expect(() => releaseScreenWake()).not.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('re-acquires after a browser release when the document becomes visible', async () => {
    const first = makeSentinel();
    const second = makeSentinel();
    const request = vi.fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const doc = stubEnvironment(request);

    acquireScreenWake();
    await flushMicrotasks();
    first.dispatchRelease();
    doc.dispatchVisibility('hidden');
    expect(request).toHaveBeenCalledTimes(1);

    doc.dispatchVisibility('visible');
    await flushMicrotasks();
    expect(request).toHaveBeenCalledTimes(2);

    releaseScreenWake();
    expect(second.release).toHaveBeenCalledTimes(1);
    expect(doc.listenerCount()).toBe(0);
  });

  it('tolerates missing API, synchronous throws, and rejected requests', async () => {
    stubEnvironment();
    expect(() => acquireScreenWake()).not.toThrow();
    expect(() => releaseScreenWake()).not.toThrow();

    const doc = stubEnvironment(vi.fn(() => Promise.reject(new Error('denied'))));
    acquireScreenWake();
    await flushMicrotasks();
    releaseScreenWake();
    expect(doc.listenerCount()).toBe(0);

    const throwing = stubEnvironment(vi.fn(() => {
      throw new Error('blocked');
    }));
    acquireScreenWake();
    releaseScreenWake();
    expect(throwing.listenerCount()).toBe(0);
  });

  it('releases a sentinel that arrives after all owners released', async () => {
    let resolveRequest!: (sentinel: SentinelStub) => void;
    const request = vi.fn(() => new Promise<SentinelStub>((resolve) => {
      resolveRequest = resolve;
    }));
    const doc = stubEnvironment(request);

    acquireScreenWake();
    releaseScreenWake();
    expect(doc.listenerCount()).toBe(0);
    const sentinel = makeSentinel();
    resolveRequest(sentinel);
    await flushMicrotasks();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(sentinel.listenerCount()).toBe(0);
  });
});

describe('StoryVideoLayer integration', () => {
  const layer = fs.readFileSync(
    new URL('../src/components/viewer/StoryVideoLayer.vue', import.meta.url),
    'utf8',
  );

  it('keeps the wake lock active for every overlay media kind and releases it on unmount', () => {
    expect(layer).toContain("import { requestScreenWake, type ScreenWakeLock } from '../../story/screenWake';");
    expect(layer).toContain('watch(overlayMedia, (active) => {');
    expect(layer).toContain('screenWake = requestScreenWake();');
    const runtimeFields = [
      'embedded', 'active', 'slowShock', 'nativeOldEd', 'credits', 'endingMarker',
    ];
    runtimeFields.forEach((field) => {
      expect(layer).toContain(`props.runtime.${field}`);
    });
    const unmounted = layer.slice(
      layer.indexOf('onUnmounted(() => {'),
      layer.indexOf('</script>'),
    );
    expect(unmounted).toContain('releaseScreenWake();');
  });

  it('hides the volume widget on compact layouts and keeps desktop styling', () => {
    expect(layer).toContain('html[data-logical-compact="true"] .video-volume-widget {');
    expect(layer).toContain('  display: none;');
    const compact = layer.slice(
      layer.indexOf('@media (max-width: 900px), (max-height: 540px) {'),
      layer.indexOf('html[data-logical-compact="true"] .video-volume-widget {'),
    );
    expect(compact).toContain('html:not([data-timeline-compact="false"]) .video-volume-widget {');
    expect(compact).toContain('    display: none;');
    expect(layer).toContain('.video-volume-widget {');
    expect(layer).toContain('  --volume-chamfer: 7px;');
  });

  it('bounds native media error retries instead of closing credits on transient errors', () => {
    expect(layer).toContain('@error="onNativeVideoError"');
    expect(layer).not.toContain("@error=\"finish('error')\"");
    expect(layer).toContain('const NATIVE_LOAD_RETRIES = 2;');
    expect(layer).toContain('const NATIVE_PLAY_RETRIES = 2;');
    expect(layer).toContain('function onNativeVideoError()');
    expect(layer).toContain("if (video.src.startsWith('blob:')) {");
    expect(layer).toContain('video.src = storyVideoSrc(requested);');
    expect(layer).toContain('video.load();');
  });
});
