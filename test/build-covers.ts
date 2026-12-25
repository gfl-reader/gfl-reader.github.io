import fs from 'node:fs';
import path from 'node:path';

import type { GfChaptersInfo } from '../src/types/assets';

/**
 * Builds the chapter cover map used by the reading order page.
 *
 * The game ships no chapter banners that we unpack, but every chapter's
 * stories reference background images. The most frequently used non-generic
 * background in the chapter is the default cover. Missing chapters simply
 * have no cover and the page falls back to a gradient.
 */

const STORIES_DIR = 'public/stories';
const OUTPUT = 'src/assets/chapter-images.json';
const MAX_FILES_PER_CHAPTER = 400;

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
 * Every background a script switches to. A line looks like
 * `:background[] :classes[!night] /images/background/name.png`.
 * Background file names can contain spaces, so the URL is everything after
 * the leading `:directive[...]` markers, not just the last whitespace token.
 */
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
  files.slice(0, MAX_FILES_PER_CHAPTER).forEach((file) => {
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

const covers: Record<string, string> = {};
Object.values(chapters).flat().forEach((chapter) => {
  const files = chapter.stories.flatMap(
    (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
  );
  const cover = mostUsedBackground(files);
  if (cover) {
    covers[chapter.name] = cover;
  }
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(covers));
process.stdout.write(`wrote ${Object.keys(covers).length} chapter covers to ${OUTPUT}\n`);
