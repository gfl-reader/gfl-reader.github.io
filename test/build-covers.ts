import fs from 'node:fs';
import path from 'node:path';

import type { GfChaptersInfo } from '../src/types/assets';

/**
 * Builds the chapter cover map used by the reading order page.
 *
 * The game ships no chapter banners that we unpack, but every chapter's first
 * stories reference a background image. The first one found is used as the
 * cover of that chapter. Missing chapters simply have no cover and the page
 * falls back to a gradient.
 */

const STORIES_DIR = 'public/stories';
const OUTPUT = 'src/assets/chapter-images.json';
const MAX_FILES_PER_CHAPTER = 12;

const chaptersPath = path.join(STORIES_DIR, 'chapters.json');
if (!fs.existsSync(chaptersPath)) {
  process.stdout.write(`${chaptersPath} not found, skipping chapter covers\n`);
  process.exit(0);
}

const chapters = JSON.parse(fs.readFileSync(chaptersPath, 'utf-8')) as GfChaptersInfo;

function isGeneric(url: string): boolean {
  const name = url.substring(url.lastIndexOf('/') + 1).toLowerCase();
  return name === 'black.png' || name === 'white.png' || name === 'transparent.png';
}

/**
 * A background line looks like
 * `:background[] :classes[!night] /images/background/name.png`.
 * Background file names can contain spaces, so the URL is everything after
 * the leading `:directive[...]` markers, not just the last whitespace token.
 */
function backgroundOf(content: string): string | undefined {
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i].trim();
    if (!line.startsWith(':background[')) {
      continue;
    }
    while (/^:\w+\[[^\]]*\]\s*/.test(line)) {
      line = line.replace(/^:\w+\[[^\]]*\]\s*/, '');
    }
    const url = line.replace(/\\/g, '').trim();
    if (url.startsWith('/') || url.startsWith('http')) {
      return url;
    }
  }
  // Not every story opens with a background directive; the preload list often
  // still references the art used later in the story.
  const referenced = (content.match(/\/images\/background\/[^"'\n\\]+/g) ?? [])
    .map((url) => url.trim());
  return referenced.find((url) => !isGeneric(url)) ?? referenced[0];
}

function firstBackground(files: string[]): string | undefined {
  let fallback: string | undefined;
  for (let i = 0; i < Math.min(files.length, MAX_FILES_PER_CHAPTER); i += 1) {
    const file = path.join(STORIES_DIR, files[i]);
    if (fs.existsSync(file)) {
      const background = backgroundOf(fs.readFileSync(file, 'utf-8'));
      if (background && !isGeneric(background)) {
        return background;
      }
      fallback = fallback ?? background;
    }
  }
  return fallback;
}

const covers: Record<string, string> = {};
Object.values(chapters).flat().forEach((chapter) => {
  const files = chapter.stories.flatMap(
    (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
  );
  const cover = firstBackground(files);
  if (cover) {
    covers[chapter.name] = cover;
  }
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(covers));
process.stdout.write(`wrote ${Object.keys(covers).length} chapter covers to ${OUTPUT}\n`);
