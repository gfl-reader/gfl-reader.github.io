/**
 * Collect every runtime asset a compiled story node can reference.
 *
 * The collector runs on the fully annotated Markdown right before compilation
 * (no DOM or I/O). The resulting manifest is embedded in the compiled chunk and
 * handed to StoryInterpreter, which awaits all listed assets before showing the
 * node's first line. Keeping this derive-from-source instead of hard-coding
 * per-story lists ensures new injected cues stay covered automatically.
 */
import COMMON_EFFECT_ASSETS_JSON from '../data/common-effect-assets.json';
import {
  getEnabledPrefabAudioTriggers,
} from './sfxRuntimeCues';
import { SCRATCH_PLATE_FILES } from './cgEffects';
import {
  NATIVE_FX,
} from './nativeCommonFx';
import {
  getCreditsSequence,
} from './storyCredits';
import {
  parseStoryVideoDirective, storyVideoSrc,
} from './storyVideoRuntime';
import { isLocalStoryVideo } from './pvCues';
import { getBossCutinSoundEvents, findBossCutinDefinition } from './bossCutins';
import { flashBackgroundPath, parseVisualDirective } from './globalVisualEffects';
import {
  isAudioControlPath, isAudioResource, normalizeAudioPath,
} from './audio';
import {
  parseCompiledSpriteToken,
} from './spriteTransforms';
import {
  SHOOT_PANEL_PRELOAD_AUDIO, SHOOT_PANEL_PRELOAD_IMAGES,
} from './shootPanelAssets';
import { isUsableAssetPath } from './remote';

export interface NodeAssetManifest {
  images: string[];
  audio: string[];
  videos: string[];
}

interface CompactSprite {
  name: string | number;
  url: string;
}

interface CompactCharacter {
  name: string;
  sprites: CompactSprite[];
}

interface CommonEffectAsset {
  file: string;
  uses: { kind: string }[];
}

interface CommonEffectAssetData {
  root: string;
  codes: Record<string, CommonEffectAsset[]>;
}

const COMMON_EFFECT_ASSETS = COMMON_EFFECT_ASSETS_JSON as unknown as CommonEffectAssetData;
const CG_FX_ROOT = '/cg-fx/';
const SCRATCH_PLATE_URLS = Array.from(new Set(SCRATCH_PLATE_FILES)).map(
  (index) => `${CG_FX_ROOT}scratch-plate-${index}.png`,
);
const CG_FRAME_URL = `${CG_FX_ROOT}CGframe.png`;
const BLACK_POINT_PATTERN_URL = `${CG_FX_ROOT}Transition0.25.png`;

function nodeAssetPath(raw: string): string {
  let path = raw.trim();
  if (path === '' || path.startsWith('data:') || path.startsWith('blob:')) {
    return '';
  }
  if (path.startsWith('./')) {
    path = path.slice(1);
  }
  if (!path.startsWith('/') && !/^[a-z][a-z0-9+.-]*:/i.test(path)) {
    path = `/${path}`;
  }
  return path;
}

/** Parse one `extern.<name>("json-string")` declaration from the source. */
function parseLuaDeclaration<T>(markdown: string, name: string): T | undefined {
  const prefix = `extern.${name}`;
  const line = markdown.split('\n').find((entry) => entry.trim().startsWith(prefix));
  if (!line) {
    return undefined;
  }
  const open = line.indexOf('(', line.indexOf(prefix) + prefix.length);
  const close = line.lastIndexOf(')');
  if (open === -1 || close <= open) {
    return undefined;
  }
  try {
    return JSON.parse(JSON.parse(line.slice(open + 1, close).trim())) as T;
  } catch {
    return undefined;
  }
}

function parsePlaybackTags(line: string) {
  const tags: Record<string, string> = {};
  let rest = line;
  while (rest.startsWith(':')) {
    const match = /^:(\w+)\[([^\]]*)\]\s*/.exec(rest);
    if (!match) {
      break;
    }
    const [, name, value] = match;
    tags[name] = value;
    rest = rest.slice(match[0].length);
  }
  return { tags, media: rest.replace(/\\/g, '').trim() };
}

function collectPrefabAudio(
  effect: string,
  audio: Set<string>,
) {
  getEnabledPrefabAudioTriggers().forEach((trigger) => {
    if (trigger.effect === effect && trigger.playOnStart
      && trigger.assetStatus === 'played') {
      const path = nodeAssetPath(normalizeAudioPath(`/audio/se/${trigger.code}.m4a`));
      if (path !== '' && isUsableAssetPath(path)) {
        audio.add(path);
      }
    }
  });
}

function collectCommonEffectAssets(
  code: string,
  images: Set<string>,
  audio: Set<string>,
) {
  if (code.endsWith('_destroy')) {
    return;
  }
  collectPrefabAudio(code, audio);
  const descriptor = NATIVE_FX[code];
  if (descriptor) {
    descriptor.layers.forEach((layer) => {
      if (layer.file) {
        images.add(nodeAssetPath(`/common-fx/${layer.file}`));
      }
    });
    descriptor.particles.forEach((particle) => {
      images.add(nodeAssetPath(`/common-fx/${particle.file}`));
    });
    descriptor.meshes.forEach((mesh) => {
      images.add(nodeAssetPath(`/common-fx/${mesh.file}`));
    });
    descriptor.extraFiles?.forEach((file) => {
      images.add(nodeAssetPath(`/common-fx/${file}`));
    });
    return;
  }
  // Effects with no native overlay descriptor are drawn by CommonEffectsLayer
  // through their sprite image.
  const assets = COMMON_EFFECT_ASSETS.codes[code];
  assets?.forEach((entry) => {
    if (entry.uses.some((use) => use.kind === 'sprite')) {
      images.add(nodeAssetPath(`${COMMON_EFFECT_ASSETS.root}${entry.file}`));
    }
  });
}

function collectDirectiveAssets(
  markdown: string,
  images: Set<string>,
  audio: Set<string>,
  videos: Set<string>,
  spriteUrls: ReadonlyMap<string, string>,
) {
  let usesScratch = false;
  let usesCgFrame = false;
  let usesBlackPoint = false;
  let usesShootPanel = false;

  const addAudio = (raw: string) => {
    const path = nodeAssetPath(normalizeAudioPath(
      raw.replace(/\\/g, '').replace(/<[^>]*>/g, ''),
    ));
    if (path !== '') {
      audio.add(path);
    }
  };

  Array.from(markdown.matchAll(/:cg_effect\[([^\]]*)\]/g)).forEach((match) => {
    const decoded = match[1].replace(/\\(.)/g, '$1');
    decoded.split(';').forEach((entry) => {
      const [kind] = entry.split(',');
      if (kind.startsWith('se:')) {
        const file = kind.slice('se:'.length);
        if (/^[A-Za-z0-9_]+$/.test(file)) {
          addAudio(`/audio/se/${file}.m4a`);
        }
      } else if (kind.startsWith('sfx_drop:')) {
        const payload = kind.slice('sfx_drop:'.length);
        try {
          if (payload.startsWith('bgm:')) {
            const value = decodeURIComponent(payload.slice('bgm:'.length));
            addAudio(value.startsWith('/audio/bgm/') ? value : `/audio/bgm/${value}.m4a`);
          } else {
            const value = decodeURIComponent(payload);
            addAudio(value.startsWith('/audio/se/') ? value : `/audio/se/${value}.m4a`);
          }
        } catch {
          // Malformed supplementary paths are ignored by playback too.
        }
      } else if (kind.startsWith('common_fx:')) {
        const [, code] = kind.split(':');
        if (/^[A-Za-z0-9_]+$/.test(code)) {
          collectCommonEffectAssets(code, images, audio);
        }
      } else if (kind.startsWith('video:')) {
        const video = parseStoryVideoDirective(kind);
        if (video) {
          // Native-old-ed timelines and the two YouTube-hosted event endings
          // have no local /pv/<video>.mp4 mirror.
          if (isLocalStoryVideo(video.video)) {
            videos.add(nodeAssetPath(storyVideoSrc(video.video)));
          }
          collectPrefabAudio(video.video, audio);
        }
      } else if (kind.startsWith('boss-cutin:')) {
        const code = kind.slice('boss-cutin:'.length);
        if (findBossCutinDefinition(code)) {
          videos.add(nodeAssetPath(`/pv/${code}.mp4`));
          getBossCutinSoundEvents(code).forEach((event) => {
            if (/^[A-Za-z0-9_]+\.m4a$/.test(event.asset)) {
              addAudio(`/audio/se/${event.asset}`);
            }
          });
        }
      } else if (kind.startsWith('visual:')) {
        const command = parseVisualDirective(kind);
        if (command?.kind === 'flicker') {
          command.cgFrames?.forEach((id) => {
            const path = flashBackgroundPath(id);
            if (path) {
              images.add(nodeAssetPath(path));
            }
          });
          command.picGroups?.forEach((group) => {
            group.forEach((token) => {
              const tokenMatch = /^(.+)\(([^)]*)\)$/.exec(token);
              const url = tokenMatch
                ? spriteUrls.get(`${tokenMatch[1]}/${tokenMatch[2]}`)
                : undefined;
              if (url) {
                images.add(nodeAssetPath(url));
              }
            });
          });
        }
      } else if (kind === 'hit-sea-cat') {
        images.add(nodeAssetPath('/cg-fx/haitcat2.png'));
      } else if (kind === 'spark-start') {
        images.add(nodeAssetPath('/cg-fx/spark-particle.png'));
      } else if (kind.startsWith('credits:')) {
        const missionId = kind.slice('credits:'.length);
        if (/^\d+$/.test(missionId)) {
          const sequence = getCreditsSequence(missionId);
          if (sequence?.bgm) {
            addAudio(sequence.bgm);
          }
        }
      } else if (kind.startsWith('clip:')) {
        const [, name] = kind.split(':');
        if (name === 'BlackPoint1' || name === 'BlackPoint2') {
          usesBlackPoint = true;
        }
      } else if (kind === 'scratch-start') {
        usesScratch = true;
      } else if (kind === 'frame-start') {
        usesCgFrame = true;
      } else if (kind.startsWith('shoot-panel:')) {
        usesShootPanel = true;
      }
    });
  });

  Array.from(markdown.matchAll(/:avg_anim\[([^\]]*)\]/g)).forEach((match) => {
    match[1].split(';').forEach((entry) => {
      const [clip] = entry.split(',');
      if (clip === 'BlackPoint1' || clip === 'BlackPoint2') {
        usesBlackPoint = true;
      }
    });
  });

  Array.from(markdown.matchAll(/:cg_se\[([^\]]*)\]/g)).forEach((match) => {
    const value = match[1].replace(/\\/g, '').trim();
    if (value !== '') {
      addAudio(`/audio/se/${value}.m4a`);
    }
  });

  if (usesScratch) {
    SCRATCH_PLATE_URLS.forEach((url) => images.add(url));
  }
  if (usesCgFrame) {
    images.add(CG_FRAME_URL);
  }
  if (usesBlackPoint) {
    images.add(BLACK_POINT_PATTERN_URL);
  }
  if (usesShootPanel) {
    SHOOT_PANEL_PRELOAD_IMAGES.forEach((url) => images.add(nodeAssetPath(url)));
    SHOOT_PANEL_PRELOAD_AUDIO.forEach((url) => audio.add(nodeAssetPath(url)));
  }
}

/**
 * Build the node asset manifest from annotated Markdown. Only sprites that the
 * node's own `:sprites[...]` lines reference are loaded; unused character
 * definitions stay metadata-only.
 */
export function collectNodeAssetManifest(markdown: string): NodeAssetManifest {
  const images = new Set<string>();
  const audio = new Set<string>();
  const videos = new Set<string>();
  const addImage = (raw: string) => {
    const path = nodeAssetPath(raw);
    if (path !== '' && isUsableAssetPath(path)) {
      images.add(path);
    }
  };
  const addAudio = (raw: string) => {
    if (isAudioControlPath(raw.replace(/<[^>]*>/g, ''))) {
      return;
    }
    const path = nodeAssetPath(normalizeAudioPath(raw.replace(/<[^>]*>/g, '')));
    if (path !== '' && isUsableAssetPath(path)) {
      audio.add(path);
    }
  };

  const characters = parseLuaDeclaration<CompactCharacter[]>(markdown, 'defineCharacters') ?? [];
  const resources = parseLuaDeclaration<string[]>(markdown, 'preloadResources') ?? [];
  resources.forEach((resource) => {
    if (!isUsableAssetPath(resource)) {
      return;
    }
    if (isAudioResource(normalizeAudioPath(resource))) {
      addAudio(resource);
    } else {
      addImage(resource);
    }
  });

  const spriteUrls = new Map<string, string>();
  characters.forEach((character) => {
    const sprites = Array.isArray(character.sprites) ? character.sprites : [];
    sprites.forEach((sprite) => {
      if (sprite.url) {
        spriteUrls.set(`${character.name}/${sprite.name}`, sprite.url);
      }
    });
  });

  markdown.split('\n').forEach((line) => {
    if (!line.trimStart().startsWith(':')) {
      return;
    }
    const { tags, media } = parsePlaybackTags(line.trimStart());
    if (tags.background !== undefined) {
      addImage(media);
    } else if (tags.audio !== undefined || tags.se !== undefined) {
      addAudio(media);
    }
  });

  // Some compiled lines are prefixed by inline Lua conditionals
  // (`` `branch == 0` :sprites[...] ``), so scan sprite directives across the
  // whole source instead of only at line start.
  Array.from(markdown.matchAll(/:sprites\[([^\]]*)\]/g)).forEach((match) => {
    match[1].split('|').forEach((token) => {
      const cleaned = token.replace(/\\/g, '').trim();
      if (cleaned === '') {
        return;
      }
      const { name, variant } = parseCompiledSpriteToken(cleaned);
      const url = spriteUrls.get(`${name}/${variant}`);
      if (url) {
        addImage(url);
      }
    });
  });

  collectDirectiveAssets(markdown, images, audio, videos, spriteUrls);

  return {
    images: [...images].sort(),
    audio: [...audio].sort(),
    videos: [...videos].sort(),
  };
}

/**
 * Compatibility fallback for chunks compiled without the embedded manifest:
 * preload every declared sprite and scene resource, matching the old reader
 * behavior rather than leaving assets missing.
 */
export function fallbackNodeAssetManifest(
  characters: CompactCharacter[],
  resources: string[],
): NodeAssetManifest {
  const images = new Set<string>();
  const audio = new Set<string>();
  const addImage = (raw: string) => {
    const path = nodeAssetPath(raw);
    if (path !== '') {
      images.add(path);
    }
  };
  const addAudio = (raw: string) => {
    const path = nodeAssetPath(normalizeAudioPath(raw.replace(/<[^>]*>/g, '')));
    if (path !== '') {
      audio.add(path);
    }
  };
  resources.forEach((resource) => {
    if (isAudioResource(normalizeAudioPath(resource))) {
      addAudio(resource);
    } else {
      addImage(resource);
    }
  });
  characters.forEach((character) => {
    (character.sprites ?? []).forEach((sprite) => {
      if (sprite.url) {
        addImage(sprite.url);
      }
    });
  });
  return {
    images: [...images].sort(),
    audio: [...audio].sort(),
    videos: [],
  };
}
