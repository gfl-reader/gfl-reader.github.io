/**
 * Plain visible prose from one compiled story paragraph. This mirrors the
 * reader's `visibleStoryText` check in StoryTeller, which decides whether a
 * compiled script line is a real prose turn or only a staging directive.
 */
export function visibleStoryText(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').replace(/\u200b/g, '').trim();
}

/** Plain rendered text of a compiled HTML snippet. */
export function stripHtml(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent ?? '';
}

/**
 * Repair malformed compiled narrator fields where the upstream transpiler left
 * duplicate Speaker tags inside `:narrator[...]` (for example
 * `Ange</Speaker>Ange` or `Alma</Speaker><Speaker>`). The final non-empty
 * Speaker-delimited segment is the intended display name.
 */
export function sanitizeNarratorName(raw: string): string {
  const value = raw.trim();
  if (!value.includes('<')) return value;
  const segments = value
    .split(/<\/?Speaker>/i)
    .map((part) => part.replace(/<[^>]*>/g, '').trim())
    .filter(Boolean);
  return segments.length > 0 ? segments[segments.length - 1] : '';
}

/**
 * Counts visible prose turns in a reader-prepared mirrored script.
 *
 * Each compiled prose turn is one physical line carrying `<p>...</p>`; one
 * paragraph is displayed per turn. Empty paragraphs (`<p></p>`) are pacing or
 * staging only and are not counted. Directive-only lines (background, audio,
 * sprites/classes without a paragraph, choices) never contribute. The caller
 * must first apply the same reader-side text filters as story loading
 * (excerpt advisories, hidden spoiler notices).
 */
export function countVisibleStoryLines(markdown: string): number {
  let count = 0;
  markdown.split(/\r?\n/).forEach((line) => {
    const paragraph = /<p>([\s\S]*?)<\/p>/.exec(line);
    if (paragraph && visibleStoryText(paragraph[1]) !== '') {
      count += 1;
    }
  });
  return count;
}
