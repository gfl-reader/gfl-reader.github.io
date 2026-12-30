import type { GfChaptersInfo, Story } from '../types/assets';
import rawChapters from '../assets/chapters.json';

/** File keys of one story entry, including tuple-encoded `[file, ...]` forms. */
export function storyFileKeys(story: Story): string[] {
  return story.files.map((file) => (typeof file === 'string' ? file : file[0]));
}

/**
 * Raw unpacked story names are often just the file name (e.g. "-44-n-0.txt"
 * or "-76-a-2.txt"). Those are meaningless to readers, so they are shown as
 * "Part N" like the automatically labelled parts of other chapters.
 */
function looksLikeRawName(name: string, story: Story): boolean {
  const clean = name.trim();
  if (clean === '' || /\.txt$/i.test(clean) || /^\d+$/.test(clean) || /^-\d/.test(clean)) {
    return true;
  }
  const first = storyFileKeys(story)[0] ?? '';
  const base = first.split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
  if (base !== '' && clean.toLowerCase() === base.toLowerCase()) {
    return true;
  }
  if (clean === first) {
    return true;
  }
  return /^(battleavg|letters|memoir|fetter|skin)[/\\]/i.test(clean);
}

export function normalizeChapterData(input: GfChaptersInfo): GfChaptersInfo {
  const output = {} as GfChaptersInfo;
  (Object.keys(input) as (keyof GfChaptersInfo)[]).forEach((type) => {
    output[type] = input[type].map((chapter) => {
      let partNumber = 0;
      const stories = chapter.stories.map((story) => {
        if (!looksLikeRawName(story.name, story)) {
          return story;
        }
        partNumber += 1;
        return { ...story, name: `Part ${partNumber}` };
      });
      return { ...chapter, stories };
    });
  });
  return output;
}

export const chapters = normalizeChapterData(rawChapters as unknown as GfChaptersInfo);

export default chapters;
