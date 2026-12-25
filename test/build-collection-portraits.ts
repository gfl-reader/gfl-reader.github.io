import fs from 'node:fs';
import path from 'node:path';
import type { GfChaptersInfo } from '../src/types/assets';

/**
 * Builds the portrait and default-cover metadata for the anniversary and
 * letters doll cards. Each story script defines the in-chapter character
 * sprite; the first named character's base ("0") expression is used as that
 * doll's portrait. Face anchors and detected face widths come from
 * src/data/collection-face-anchors.json (see test/detect-collection-faces.py)
 * and feed the shared Skin Stories bust alignment in StoryCard. The default
 * cover is the most frequently used non-generic :background in that story.
 */
const STORIES_DIR = 'public/stories';
const ANCHORS = 'src/data/collection-face-anchors.json';
const OUTPUT = 'src/data/collection-portraits.json';
const COLLECTION_TYPES = [
  'anniversary', 'anniversary3', 'anniversary4', 'anniversary5', 'help',
] as const;
const GENERIC_BACKGROUNDS = new Set([
  '/images/background/black.png',
  '/images/background/white.png',
]);

interface RawSprite { name?: string | number; url?: string }
interface RawCharacter { name?: string; sprites?: RawSprite[] }

interface CollectionFaceAnchor {
  x: number;
  y: number;
  faceW: number;
  source: string;
  figure: number[];
}

interface CollectionStoryMedia {
  portrait?: string;
  cover?: string;
}

const chapters = JSON.parse(
  fs.readFileSync(path.join(STORIES_DIR, 'chapters.json'), 'utf-8'),
) as GfChaptersInfo;
const anchors = JSON.parse(
  fs.readFileSync(ANCHORS, 'utf-8'),
) as Record<string, CollectionFaceAnchor>;

function charactersOf(file: string): RawCharacter[] {
  const full = path.join(STORIES_DIR, file);
  if (!fs.existsSync(full)) {
    return [];
  }
  const line = fs.readFileSync(full, 'utf-8').split('\n')
    .find((entry) => entry.startsWith('extern.defineCharacters('));
  if (!line) {
    return [];
  }
  try {
    const raw = line.slice('extern.defineCharacters('.length, -1);
    const parsed = JSON.parse(JSON.parse(raw)) as RawCharacter[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** The in-chapter portrait used for a collection story, if it has one. */
function portraitUrl(file: string): string | undefined {
  const candidates = charactersOf(file).map((character) => {
    const sprites = (character.sprites ?? [])
      .map((sprite) => ({ name: String(sprite.name), url: sprite.url ?? '' }))
      .filter((sprite) => (
        sprite.url.startsWith('/images/') && !sprite.url.includes('/background/')
      ));
    return sprites.length > 0
      ? (sprites.find((sprite) => sprite.name === '0') ?? sprites[0]).url
      : undefined;
  });
  return candidates.find((url): url is string => url !== undefined);
}

/** Most-used non-generic background in the story script, if any. */
function coverUrl(file: string): string | undefined {
  const full = path.join(STORIES_DIR, file);
  if (!fs.existsSync(full)) {
    return undefined;
  }
  const counts = new Map<string, number>();
  const order: string[] = [];
  fs.readFileSync(full, 'utf-8').split('\n').forEach((line) => {
    if (!line.includes(':background[')) {
      return;
    }
    const match = /\/images\/background\/[^\s\]"']+/.exec(line);
    if (!match) {
      return;
    }
    const url = match[0];
    if (!counts.has(url)) {
      order.push(url);
    }
    counts.set(url, (counts.get(url) ?? 0) + 1);
  });
  const ordered = [...order].sort((left, right) => (
    (counts.get(right) ?? 0) - (counts.get(left) ?? 0)
  ));
  return ordered.find((url) => !GENERIC_BACKGROUNDS.has(url)) ?? ordered[0];
}

const stories: Record<string, CollectionStoryMedia> = {};

COLLECTION_TYPES.forEach((type) => {
  (chapters[type] ?? []).forEach((chapter) => {
    chapter.stories.forEach((story) => {
      const file = story.files[0];
      const key = typeof file === 'string' ? file : file?.[0];
      if (!key) {
        return;
      }
      const portrait = portraitUrl(key);
      if (portrait) {
        const anchor = anchors[portrait];
        if (!anchor) {
          throw new Error(`Missing collection face anchor for ${portrait} (${key})`);
        }
        if (!fs.existsSync(path.join('public', portrait))) {
          throw new Error(`Collection portrait image does not exist: public${portrait}`);
        }
      }
      const cover = coverUrl(key);
      if (cover && !fs.existsSync(path.join('public', cover))) {
        throw new Error(`Collection cover image does not exist: public${cover}`);
      }
      if (portrait || cover) {
        stories[key] = {
          ...(portrait ? { portrait } : {}),
          ...(cover ? { cover } : {}),
        };
      }
    });
  });
});

const sortedStories = Object.fromEntries(
  Object.entries(stories).sort(([left], [right]) => left.localeCompare(right)),
);
fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, `${JSON.stringify({ stories: sortedStories }, null, 2)}\n`);
const portraits = Object.values(stories).filter((story) => story.portrait).length;
const covers = Object.values(stories).filter((story) => story.cover).length;
process.stdout.write(
  `wrote ${portraits} collection story portraits and ${covers} default covers to ${OUTPUT}\n`,
);
