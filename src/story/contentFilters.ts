/**
 * Reader-side editorial filters applied in memory after loading a mirrored
 * script; the archived source file and all physical line numbers stay intact.
 */

function storyBasename(storyKey: string): string {
  const normalized = storyKey.replace(/\\/g, '/');
  return normalized.slice(normalized.lastIndexOf('/') + 1).toLowerCase();
}

const CROSS_BASE_SPOILER_PATTERNS: readonly RegExp[] = [
  /Spoiler alert/i,
  /Commanders who have not completed Episode 7/i,
  /剧透警告/,
  /未完成第七战役的指挥者/,
];

/**
 * Cross Base (`-7-1-1.txt`) opens with two system-prompt spoiler advisories.
 * The reader removes only their visible paragraph text for both EN and CN;
 * directive prefixes stay in place so sprite occurrence ordinals, line-aligned
 * native effects, and saved checkpoints keep their existing numbering.
 */
export default function stripCrossBaseSpoilerText(markdown: string, storyKey: string): string {
  if (storyBasename(storyKey) !== '-7-1-1.txt') {
    return markdown;
  }
  return markdown.split('\n').map((line) => {
    if (!CROSS_BASE_SPOILER_PATTERNS.some((pattern) => pattern.test(line))) {
      return line;
    }
    return line.replace(/<p>[\s\S]*<\/p>/, '<p></p>');
  }).join('\n');
}

/**
 * Legacy compiled `.fade-in` animation state for one story turn. A native
 * BlackMask/white cue on the first paragraph of a raw line suppresses the CSS
 * fade, but later paragraphs of that same raw line retain `.fade-in` with no
 * new native cue. Keeping suppression for the whole class episode prevents
 * the CSS fade from starting late on the second paragraph.
 */
export function nextCompiledFadeSuppression(
  previous: boolean,
  hasCompiledFadeClass: boolean,
  nativeMaskCueThisTurn: boolean,
): boolean {
  return hasCompiledFadeClass && (previous || nativeMaskCueThisTurn);
}
