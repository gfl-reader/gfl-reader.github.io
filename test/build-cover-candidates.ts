import fs from 'node:fs';
import path from 'node:path';

import type { GfChaptersInfo } from '../src/types/assets';

/**
 * Collects every background image used by each chapter, with how often it
 * appears, so the cover audit page can offer them as cover candidates.
 */

const STORIES_DIR = 'public/stories';
const OUTPUT = 'src/data/chapter-cover-candidates.json';
const MAX_FILES_PER_CHAPTER = 400;
const MAX_CANDIDATES_PER_CHAPTER = 200;

const chaptersPath = path.join(STORIES_DIR, 'chapters.json');
if (!fs.existsSync(chaptersPath)) {
  process.stdout.write(`${chaptersPath} not found, skipping cover candidates\n`);
  process.exit(0);
}

const chapters = JSON.parse(fs.readFileSync(chaptersPath, 'utf-8')) as GfChaptersInfo;

function backgroundsOf(content: string): string[] {
  const result: string[] = [];
  content.split('\n').forEach((raw) => {
    let line = raw.trim();
    if (!line.startsWith(':background[')) {
      return;
    }
    // Background file names may contain spaces; drop directive markers only.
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

function isCg(url: string): boolean {
  const name = url.substring(url.lastIndexOf('/') + 1);
  return /(^|[^a-z])cg([^a-z]|$)/i.test(name) || /\/cg\//i.test(url);
}

function isGeneric(url: string): boolean {
  const name = url.substring(url.lastIndexOf('/') + 1).toLowerCase();
  return name === 'black.png' || name === 'white.png' || name === 'transparent.png';
}

const output: Record<string, { url: string; count: number; cg: boolean }[]> = {};

Object.values(chapters).flat().forEach((chapter) => {
  const counts = new Map<string, number>();
  const files = chapter.stories.flatMap(
    (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
  ).slice(0, MAX_FILES_PER_CHAPTER);
  files.forEach((file) => {
    const full = path.join(STORIES_DIR, file);
    if (!fs.existsSync(full)) {
      return;
    }
    backgroundsOf(fs.readFileSync(full, 'utf-8')).forEach((url) => {
      counts.set(url, (counts.get(url) ?? 0) + 1);
    });
  });
  if (counts.size === 0) {
    return;
  }
  output[chapter.name] = [...counts.entries()]
    .filter(([url]) => !isGeneric(url))
    .map(([url, count]) => ({ url, count, cg: isCg(url) }))
    .sort((a, b) => (Number(b.cg) - Number(a.cg)) || (b.count - a.count))
    .slice(0, MAX_CANDIDATES_PER_CHAPTER);
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(output));
process.stdout.write(
  `wrote candidates for ${Object.keys(output).length} chapters to ${OUTPUT}\n`,
);
