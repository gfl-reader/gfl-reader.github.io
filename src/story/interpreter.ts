import { StoryRunner } from '@brocatel/mdc';

import type { Character, CharacterSprite } from '../types/character';
import {
  disposeNodeAssets, getCachedImage, loadNodeAssets,
} from './assetCache';
import {
  fallbackNodeAssetManifest, type NodeAssetManifest,
} from './nodeAssets';
import { isUsableAssetPath, resolveMediaUrl } from './remote';
import { isAudioControlPath } from './audio';

export type Tags = {
  classes?: string,

  narrator?: string,
  speaker_sprite?: string,
  color?: string,

  background?: string,
  style?: string,

  audio?: string,

  se?: string;

  sprites?: string,
  remote?: string,
};

export interface SpriteImage extends CharacterSprite {
  image: HTMLImageElement;
  effects?: string[];
  /** Original scripted `<Position>x,y</Position>` layout offset. */
  layoutPosition?: [number, number];
}

export type HistoryLine = {
  narrator: string,
  narratorColor?: string,
  line: string,
  /** 1-based raw story script line when known. */
  sourceLine?: number,
};

export class StoryInterpreter {
  story: StoryRunner;

  characters: Character[];

  resources: string[];

  preloadedImages: Record<string, SpriteImage>;

  private nodeAssets?: NodeAssetManifest;

  private reloadToken = 0;

  constructor() {
    this.characters = [];
    this.resources = [];
    this.preloadedImages = {};

    this.story = new StoryRunner();
  }

  async reload(chunk: string, preload: boolean = true) {
    const token = this.reloadToken + 1;
    this.reloadToken = token;
    this.nodeAssets = undefined;
    this.preloadedImages = {};
    await this.story.loadStory(chunk, undefined, {
      defineCharacters: (characters: string) => {
        this.characters = JSON.parse(characters);
        this.characters.forEach((character) => {
          const c = character;
          c.id = c.name;
          c.sprites.forEach((sprite) => {
            const s = sprite;
            s.id = `${c.name}/${s.name}`;
            s.url = resolveMediaUrl(s.url);
          });
        });
      },
      preloadResources: (resources: string) => {
        const parsed: unknown = JSON.parse(resources);
        this.resources = Array.isArray(parsed)
          ? parsed.filter((item): item is string => (
            typeof item === 'string' && isUsableAssetPath(item)
              && !isAudioControlPath(item)
          ))
          : [];
      },
      defineNodeAssets: (assets: string) => {
        try {
          const parsed = JSON.parse(assets) as NodeAssetManifest;
          this.nodeAssets = {
            images: Array.isArray(parsed.images) ? parsed.images : [],
            audio: Array.isArray(parsed.audio) ? parsed.audio : [],
            videos: Array.isArray(parsed.videos) ? parsed.videos : [],
          };
        } catch {
          this.nodeAssets = undefined;
        }
      },
    });
    if (token !== this.reloadToken || !preload) {
      return;
    }
    const manifest = this.nodeAssets
      ?? fallbackNodeAssetManifest(this.characters, this.resources);
    const applied = await loadNodeAssets(manifest);
    if (!applied || token !== this.reloadToken) {
      return;
    }
    const images: Record<string, SpriteImage> = {};
    this.characters.forEach((character) => {
      character.sprites.forEach((sprite) => {
        if (!sprite.url) {
          return;
        }
        const image = getCachedImage(sprite.url);
        if (!image) {
          return;
        }
        images[`${character.name}/${sprite.name}`] = {
          ...sprite,
          image,
        } as SpriteImage;
      });
    });
    this.preloadedImages = images;
  }

  getImage(s: string): SpriteImage {
    return this.preloadedImages[s];
  }

  /** Close the Lua engine and release all node assets when unmounting. */
  dispose() {
    this.reloadToken += 1;
    this.preloadedImages = {};
    this.nodeAssets = undefined;
    try {
      this.story.close();
    } catch {
      // The engine may already have been closed by a superseded load.
    }
    disposeNodeAssets();
  }

  next(option?: number) {
    if (!this.story.isLoaded()) {
      return null;
    }
    const line = this.story.next(option);
    return line;
  }

  /** Source line about to be yielded by the next `next()` call, when known. */
  currentSourceLine(): number | undefined {
    if (!this.story.isLoaded()) {
      return undefined;
    }
    try {
      const info = this.story.currentDebugInfo();
      const match = /^(\d+)(?::|$)/.exec(info?.source ?? '');
      return match ? Number(match[1]) : undefined;
    } catch {
      return undefined;
    }
  }

  /** Serializes the interpreter position so it can be restored later. */
  saveState(): string {
    return this.story.save();
  }

  /** Restores a state produced by saveState(). Throws if it is incompatible. */
  loadState(state: string) {
    this.story.load(state);
  }
}
