import fs from 'node:fs';
import path from 'node:path';

import type { GfChaptersInfo } from '../src/types/assets';

/**
 * Extracts the featured outfit artwork and a default background cover from
 * every Skin Stories script so the Skins tab can show each skin with its own
 * doll sprite over the most frequently used background in that skin node.
 */

const STORIES_DIR = 'public/stories';
const OUTPUT = 'src/data/skin-covers.json';

interface RawSprite { name: string; url: string }
interface RawCharacter { name: string; sprites: RawSprite[] }

function isGeneric(url: string): boolean {
  const name = url.substring(url.lastIndexOf('/') + 1).toLowerCase();
  return name === 'black.png' || name === 'white.png' || name === 'transparent.png';
}

/** Every background a script switches to, ignoring leading directives. */
function backgroundsOf(content: string): string[] {
  const result: string[] = [];
  content.split('\n').forEach((raw) => {
    let line = raw.trim();
    if (!line.startsWith(':background[')) {
      return;
    }
    while (/^:\w+\[[^\]]*\]\s*/.test(line)) {
      line = line.replace(/^:\w+\[[^\]]*\]\s*/, '');
    }
    const url = line.replace(/\\/g, '').trim();
    if (url.startsWith('/') || url.startsWith('http')) {
      result.push(url);
    }
  });
  return result;
}

function mostUsedBackground(files: string[]): string | undefined {
  const counts = new Map<string, number>();
  files.forEach((file) => {
    const full = path.join(STORIES_DIR, file);
    if (!fs.existsSync(full)) {
      return;
    }
    backgroundsOf(fs.readFileSync(full, 'utf-8')).forEach((url) => {
      counts.set(url, (counts.get(url) ?? 0) + 1);
    });
  });
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const preferred = ranked.find(([url]) => !isGeneric(url));
  return (preferred ?? ranked[0])?.[0];
}

const chapters = JSON.parse(
  fs.readFileSync(path.join(STORIES_DIR, 'chapters.json'), 'utf-8'),
) as GfChaptersInfo;

function skinArtwork(file: string): string | undefined {
  const content = fs.readFileSync(path.join(STORIES_DIR, file), 'utf-8');
  const id = path.basename(file, '.txt');
  const idPattern = new RegExp(`(?:^|_)${id}(?:_|\\.)`, 'i');
  const line = content.split('\n').find((l) => l.startsWith('extern.defineCharacters('));
  if (line) {
    try {
      const raw = line.slice('extern.defineCharacters('.length, -1);
      const chars = JSON.parse(JSON.parse(raw)) as RawCharacter[];
      const all = chars.flatMap((character) => character.sprites ?? [])
        .map((sprite) => sprite.url)
        .filter((url) => url?.startsWith('/images/') && !url.includes('/background/'));
      // The featured outfit artwork carries the skin story's numeric id in
      // its file name (e.g. skin/4514.txt -> pic_M1911_4514.png).
      const exact = all.find((url) => idPattern.test(url.split('/').pop() ?? ''));
      if (exact) {
        return exact;
      }
      for (let i = 0; i < chars.length; i += 1) {
        const character = chars[i];
        if (!character.name || /^(npc|boss)/i.test(character.name)) {
          // eslint-disable-next-line no-continue
          continue;
        }
        const sprite = (character.sprites ?? []).find((s) => (
          s.url?.startsWith('/images/') && !s.url.includes('/background/')
        ));
        if (sprite) {
          return sprite.url;
        }
      }
    } catch {
      // fall through to URL scan
    }
  }
  const match = content.match(/\/images\/(?!background\/)[^"'\s\\)\]]+\.(?:png|jpg|jpeg|webp)/i);
  return match?.[0];
}

const result: Record<string, {
  chapter: string;
  title: string;
  url: string;
  cover?: string;
}> = {};

chapters.skin.forEach((chapter) => {
  chapter.stories.forEach((story) => {
    const files = story.files.map((file) => (typeof file === 'string' ? file : file[0]));
    const key = files[0];
    if (!key || !fs.existsSync(path.join(STORIES_DIR, key))) {
      return;
    }
    const url = skinArtwork(key);
    if (!url || !fs.existsSync(path.join('public', url))) {
      return;
    }
    const cover = mostUsedBackground(files);
    result[key] = {
      chapter: chapter.name,
      title: story.name,
      url,
      ...(cover && fs.existsSync(path.join('public', cover)) ? { cover } : {}),
    };
  });
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`wrote skin artwork for ${Object.keys(result).length} skin stories to ${OUTPUT}\n`);
