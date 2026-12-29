/* eslint-disable max-classes-per-file */
import {
  afterEach, beforeEach, describe, expect, test, vi,
} from 'vitest';

import {
  disposeNodeAssets, getCachedImage, loadNodeAssets, preloadedVideoUrl,
} from '../src/story/assetCache';
import { getPreloadedAudio, preloadAudio } from '../src/story/audio';
import { compileMarkdown } from '../src/story/compiler';
import { getEnabledPrefabAudioTriggers } from '../src/story/globalSfxCoverage';
import { StoryInterpreter } from '../src/story/interpreter';
import { NATIVE_FX, nativeFxFileUrl } from '../src/story/nativeCommonFx';
import { collectNodeAssetManifest } from '../src/story/nodeAssets';
import { resolveMediaUrl } from '../src/story/remote';

type FakeListener = { fn: () => void; once: boolean };

function luaGlobal(...lines: string[]) {
  return ['```lua global', ...lines, '```'].join('\n');
}

function luaDeclaration(name: string, value: unknown) {
  return `extern.${name}(${JSON.stringify(JSON.stringify(value))})`;
}

interface TestSprite {
  name: string | number;
  url: string;
  scale: number;
  center: number[];
}

interface TestCharacter {
  name: string;
  sprites: TestSprite[];
}

const chars = (entries: Record<string, { url: string }[]>): TestCharacter[] => (
  Object.entries(entries).map(([name, sprites]) => ({
    name,
    sprites: sprites.map((sprite, index) => ({
      ...sprite,
      name: String(index),
      scale: -1,
      center: [-1, -1],
    })),
  }))
);

function storyMarkdown(
  characters: ReturnType<typeof chars>,
  resources: string[],
  body: string[],
) {
  return [
    luaGlobal(
      luaDeclaration('defineCharacters', characters),
      luaDeclaration('preloadResources', resources),
    ),
    '',
    ...body.flatMap((line) => [line, '']),
  ].join('\n');
}

class FakeImage {
  static requests: string[] = [];

  static instances: FakeImage[] = [];

  decoding = '';

  onload: (() => void) | null = null;

  onerror: (() => void) | null = null;

  complete = false;

  naturalWidth = 0;

  naturalHeight = 0;

  classList = {
    values: new Set<string>(),
    add: (name: string) => this.classList.values.add(name),
    contains: (name: string) => this.classList.values.has(name),
  };

  private source = '';

  constructor() {
    FakeImage.instances.push(this);
  }

  get src() {
    return this.source;
  }

  set src(value: string) {
    this.source = value;
    if (value === '') {
      return;
    }
    FakeImage.requests.push(value);
    queueMicrotask(() => {
      if (this.source !== value) {
        return;
      }
      this.complete = true;
      this.naturalWidth = 1;
      this.naturalHeight = 1;
      this.onload?.();
    });
  }

  decode() {
    return this.complete ? Promise.resolve() : Promise.reject(new Error('not loaded'));
  }

  removeAttribute(name: string) {
    if (name === 'src') {
      this.source = '';
      this.complete = false;
      this.naturalWidth = 0;
      this.naturalHeight = 0;
    }
  }
}

class FakeAudio {
  static requests: string[] = [];

  static instances: FakeAudio[] = [];

  preload = '';

  loop = false;

  volume = 1;

  paused = true;

  readyState = 0;

  currentTime = 0;

  aborted = false;

  private source = '';

  private listeners = new Map<string, FakeListener[]>();

  constructor() {
    FakeAudio.instances.push(this);
  }

  get src() {
    return this.source;
  }

  set src(value: string) {
    this.source = value;
  }

  addEventListener(type: string, fn: () => void, options?: { once?: boolean }) {
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, once: options?.once === true });
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: () => void) {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(type, list.filter((entry) => entry.fn !== fn));
  }

  emit(type: string) {
    const list = (this.listeners.get(type) ?? []).slice();
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((entry) => !entry.once));
    list.forEach((entry) => entry.fn());
  }

  load() {
    if (this.source === '') {
      this.aborted = true;
      this.emit('abort');
      return;
    }
    const expected = this.source;
    FakeAudio.requests.push(expected);
    queueMicrotask(() => {
      if (this.source !== expected) {
        return;
      }
      this.readyState = 4;
      this.emit('canplaythrough');
    });
  }

  pause() {
    this.paused = true;
  }

  play() {
    this.paused = false;
    return Promise.resolve();
  }

  removeAttribute(name: string) {
    if (name === 'src') {
      this.source = '';
    }
  }

  cloneNode() {
    const clone = new FakeAudio();
    clone.src = this.source;
    return clone;
  }
}

beforeEach(() => {
  FakeImage.requests = [];
  FakeImage.instances = [];
  FakeAudio.requests = [];
  FakeAudio.instances = [];
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('Audio', FakeAudio);
});

afterEach(() => {
  disposeNodeAssets();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('node asset manifest collection', () => {
  test('includes referenced sprites, scenes, effects, audio, and videos only', () => {
    const characters: TestCharacter[] = [
      ...chars({
        Hero: [{ url: '/images/hero/used.png' }, { url: '/images/hero/unused.png' }],
        Mate: [{ url: '/images/mate/used.png' }],
        Branch: [{ url: '/images/branch/conditional.png' }],
      }),
      {
        name: '',
        sprites: [{
          name: 0,
          url: '',
          scale: -1,
          center: [-1, -1],
        }],
      },
    ];
    const markdown = storyMarkdown(
      characters,
      [
        '/images/background/shared.png',
        '/audio/bgm/theme.m4a',
        '/audio/se/Runstep.m4a',
        '/audio/se/<SE2>Gunfight.m4a',
      ],
      [
        ':background[] :classes[night] /images/background/shared.png',
        ':audio[] /audio/bgm/theme.m4a',
        ':se[] /audio/se/Alarm.m4a',
        ':sprites[Hero/0/|Mate/0/] :remote[] :narrator[Test] :color[#fff] <p>Hi</p>',
        '`branch == 0` :sprites[Branch/0/] :remote[] :narrator[Test] :color[#fff] <p>Branch</p>',
        ':cg_effect[se:extra\\_sfx,0;sfx\\_drop:bgm:dripTheme;sfx\\_drop:loud;common\\_fx\\:202406\\_Hit;common\\_fx\\:202412\\_Jet\\_a;common\\_fx\\:CJX\\_yanhua\\_bf;video:DoomsdayClock01:cutscene:1;credits:10087;scratch-start;frame-start;clip:BlackPoint1] :sprites[Hero/0/] :remote[] <p>Effect</p>',
      ],
    );
    const manifest = collectNodeAssetManifest(markdown);
    expect(manifest.images).toEqual(expect.arrayContaining([
      '/images/background/shared.png',
      '/images/hero/used.png',
      '/images/mate/used.png',
      '/images/branch/conditional.png',
      '/common-fx/202406_hit.png',
      '/common-fx/202412_jet_a.png',
      '/cg-fx/CGframe.png',
      '/cg-fx/Transition0.25.png',
      ...Array.from([0, 2, 3, 4], (index) => `/cg-fx/scratch-plate-${index}.png`),
    ]));
    expect(manifest.images).not.toContain('/images/hero/unused.png');
    expect(manifest.audio).toEqual([
      '/audio/bgm/GF_Song.m4a',
      '/audio/bgm/dripTheme.m4a',
      '/audio/bgm/theme.m4a',
      '/audio/se/AVG_Bell_CountDown.m4a',
      '/audio/se/AVG_Firework.m4a',
      '/audio/se/Alarm.m4a',
      '/audio/se/Gunfight.m4a',
      '/audio/se/RunStep.m4a',
      '/audio/se/extra_sfx.m4a',
      '/audio/se/loud.m4a',
    ]);
    expect(manifest.videos).toEqual(['/pv/DoomsdayClock01.mp4']);
  });

  test('covers every texture and prefab audio trigger of native common effects', () => {
    Object.entries(NATIVE_FX).forEach(([code, descriptor]) => {
      const manifest = collectNodeAssetManifest(
        `:cg_effect[common_fx:${code}:1] :classes[blank] <p></p>`,
      );
      const files = new Set<string>();
      descriptor.layers.forEach((layer) => {
        if (layer.file) files.add(nativeFxFileUrl(layer.file));
      });
      descriptor.particles.forEach((particle) => files.add(nativeFxFileUrl(particle.file)));
      descriptor.meshes.forEach((mesh) => files.add(nativeFxFileUrl(mesh.file)));
      descriptor.extraFiles?.forEach((file) => files.add(nativeFxFileUrl(file)));
      expect(manifest.images, code).toEqual(expect.arrayContaining([...files]));
      const triggers = getEnabledPrefabAudioTriggers()
        .filter((trigger) => trigger.effect === code && trigger.playOnStart
          && trigger.assetStatus === 'played')
        .map((trigger) => `/audio/se/${trigger.code}.m4a`);
      triggers.forEach((url) => expect(manifest.audio, code).toContain(url));
    });
  });
});

describe('node asset lifecycle', () => {
  test('fetches complete audio bytes into a blob before playback', async () => {
    const resolvedUrl = resolveMediaUrl('/audio/se/prefetched.m4a');
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(resolvedUrl);
      expect(init?.signal).toBeDefined();
      return {
        ok: true,
        blob: async () => new Blob(['complete-audio']),
      };
    });
    vi.stubGlobal('fetch', fetchMock);
    const url = '/audio/se/prefetched.m4a';
    const element = await preloadAudio(url);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(resolvedUrl);
    expect(element).toBeDefined();
    expect(getPreloadedAudio(url)).toBe(element);
    expect(FakeAudio.requests).toHaveLength(1);
    expect(FakeAudio.requests[0].startsWith('blob:')).toBe(true);
    expect(element?.src).toBe(FakeAudio.requests[0]);
    disposeNodeAssets();
    expect(getPreloadedAudio(url)).toBeUndefined();
    expect(FakeAudio.instances[0].aborted).toBe(true);
  });

  const nodeA = storyMarkdown(
    chars({ Hero: [{ url: '/images/hero/used.png' }, { url: '/images/hero/unused.png' }] }),
    ['/images/background/shared.png', '/audio/bgm/theme.m4a'],
    [
      ':background[] /images/background/shared.png',
      ':audio[] /audio/bgm/theme.m4a',
      ':sprites[Hero/0/] :remote[] :narrator[Hero] :color[#fff] <p>First</p>',
    ],
  );
  const nodeB = storyMarkdown(
    chars({ Mate: [{ url: '/images/mate/new.png' }] }),
    [
      '/images/background/shared.png',
      '/images/background/new.png',
      '/audio/bgm/theme.m4a',
      '/audio/se/new.m4a',
    ],
    [
      ':background[] /images/background/new.png',
      ':audio[] /audio/bgm/theme.m4a',
      ':cg_effect[video:DoomsdayClock01:cutscene:1] :sprites[Mate/0/] :remote[] :narrator[Mate] :color[#fff] <p>Second</p>',
    ],
  );
  const nodeC = storyMarkdown(
    chars({}),
    ['/images/background/shared.png', '/audio/bgm/theme.m4a'],
    [
      ':background[] /images/background/shared.png',
      ':audio[] /audio/bgm/theme.m4a',
      '<p>Third</p>',
    ],
  );

  test('awaits the whole node, keeps shared assets, and unloads only stale ones', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.startsWith('/pv/')) {
        return {
          ok: true,
          blob: async () => new Blob(['video']),
        };
      }
      // Exercise the non-fetch media fallback for the synthetic audio in this
      // test so FakeAudio records the original URL's request order.
      throw new Error('audio fetch disabled in lifecycle fixture');
    }));
    const chunks = await Promise.all([nodeA, nodeB, nodeC].map(compileMarkdown));
    expect(chunks[0]).toContain('extern.defineNodeAssets(');

    const interpreter = new StoryInterpreter();
    await interpreter.reload(chunks[0]);
    const sharedImage = getCachedImage('/images/background/shared.png');
    const heroImage = getCachedImage('/images/hero/used.png');
    const sharedAudio = getPreloadedAudio('/audio/bgm/theme.m4a');
    expect(sharedImage).toBeDefined();
    expect(heroImage).toBeDefined();
    expect(interpreter.getImage('Hero/0')?.image).toBe(heroImage);
    expect(interpreter.getImage('Hero/1')).toBeUndefined();
    expect(getCachedImage('/images/hero/unused.png')).toBeUndefined();
    expect(sharedAudio).toBeDefined();
    expect(getPreloadedAudio('/audio/bgm/theme.m4a')).toBe(sharedAudio);
    expect(FakeImage.requests).toEqual(expect.arrayContaining([
      resolveMediaUrl('/images/background/shared.png'),
      resolveMediaUrl('/images/hero/used.png'),
    ]));
    expect(FakeImage.requests).not.toContain(resolveMediaUrl('/images/hero/unused.png'));
    expect(FakeAudio.requests).toEqual([resolveMediaUrl('/audio/bgm/theme.m4a')]);
    expect(preloadedVideoUrl('/pv/DoomsdayClock01.mp4')).toBe('/pv/DoomsdayClock01.mp4');

    const imageRequestsBeforePlay = FakeImage.requests.length;
    const audioRequestsBeforePlay = FakeAudio.requests.length;
    interpreter.next();
    interpreter.getImage('Hero/0');
    expect(FakeImage.requests.length).toBe(imageRequestsBeforePlay);
    expect(FakeAudio.requests.length).toBe(audioRequestsBeforePlay);

    const audioElement = sharedAudio;
    await interpreter.reload(chunks[1]);
    expect(getCachedImage('/images/background/shared.png')).toBe(sharedImage);
    expect(getPreloadedAudio('/audio/bgm/theme.m4a')).toBe(audioElement);
    expect(getCachedImage('/images/hero/used.png')).toBeUndefined();
    expect(FakeImage.requests.filter(
      (url) => url === resolveMediaUrl('/images/background/shared.png'),
    )).toHaveLength(1);
    expect(FakeAudio.requests.filter(
      (url) => url === resolveMediaUrl('/audio/bgm/theme.m4a'),
    )).toHaveLength(1);
    expect(getCachedImage('/images/background/new.png')).toBeDefined();
    expect(getPreloadedAudio('/audio/se/new.m4a')).toBeDefined();
    expect(interpreter.getImage('Mate/0')?.image).toBe(getCachedImage('/images/mate/new.png'));
    const video = preloadedVideoUrl('/pv/DoomsdayClock01.mp4');
    expect(video.startsWith('blob:')).toBe(true);

    await interpreter.reload(chunks[2]);
    expect(getCachedImage('/images/background/shared.png')).toBe(sharedImage);
    expect(getPreloadedAudio('/audio/bgm/theme.m4a')).toBe(audioElement);
    expect(getCachedImage('/images/background/new.png')).toBeUndefined();
    expect(getPreloadedAudio('/audio/se/new.m4a')).toBeUndefined();
    expect(preloadedVideoUrl('/pv/DoomsdayClock01.mp4')).toBe('/pv/DoomsdayClock01.mp4');
    expect(interpreter.getImage('Mate/0')).toBeUndefined();

    interpreter.dispose();
    expect(getCachedImage('/images/background/shared.png')).toBeUndefined();
    expect(getPreloadedAudio('/audio/bgm/theme.m4a')).toBeUndefined();
  });
});

test('streams large videos instead of buffering whole MP4s in RAM', async () => {
  const blob = vi.fn(async () => new Blob(['video']));
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    headers: { get: (name: string) => (name === 'content-length' ? '46976205' : null) },
    body: { cancel: vi.fn(async () => undefined) },
    blob,
  })));
  await loadNodeAssets({ images: [], audio: [], videos: ['/pv/2023SpringEd_2.mp4'] });
  expect(blob).not.toHaveBeenCalled();
  expect(preloadedVideoUrl('/pv/2023SpringEd_2.mp4')).toBe('/pv/2023SpringEd_2.mp4');
  disposeNodeAssets();
});
