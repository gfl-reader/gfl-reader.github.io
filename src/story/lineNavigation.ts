import {
  extractSearchContentLines,
  type FullTextSearchTarget,
  type SearchContentLayout,
  type SearchContentLine,
} from './fullTextSearch';

const TRANSITION_CLIPS = new Set([
  'BlackMask1', 'BlackMask2', 'BlackPoint1', 'BlackPoint2', 'RunFast', 'BlackScale',
  '黑屏1', '黑屏2', '黑点1', '黑点2', '快跑', '拉伸',
]);

function ordinalThrough(layout: SearchContentLayout, line: number): number {
  let ordinal = 0;
  layout.lines.forEach((entry) => {
    if (entry.line <= line && entry.visible) {
      ordinal += 1;
    }
  });
  return ordinal;
}

function targetForEntry(
  layout: SearchContentLayout,
  entry: SearchContentLine,
): FullTextSearchTarget {
  return {
    line: entry.line,
    text: entry.text,
    ordinal: ordinalThrough(layout, entry.line),
  };
}

/** Resolve an exact 1-based raw story script line to a reader jump target. */
export function resolveSourceLineTarget(
  markdown: string,
  line: number,
): FullTextSearchTarget | undefined {
  if (!Number.isSafeInteger(line) || line < 1) {
    return undefined;
  }
  const layout = extractSearchContentLines(markdown);
  const entry = layout.lines.find((candidate) => candidate.line === line);
  return entry ? targetForEntry(layout, entry) : undefined;
}

/** Target for the last displayed prose line of a script. */
export function resolveLastVisibleLineTarget(
  markdown: string,
): FullTextSearchTarget | undefined {
  const layout = extractSearchContentLines(markdown);
  const entry = layout.lines.slice().reverse().find((candidate) => candidate.visible);
  return entry ? targetForEntry(layout, entry) : undefined;
}

/** Target for the displayed prose line immediately before `beforeLine`. */
export function resolvePreviousVisibleLineTarget(
  markdown: string,
  beforeLine: number,
): FullTextSearchTarget | undefined {
  const layout = extractSearchContentLines(markdown);
  const entry = layout.lines.slice().reverse().find((candidate) => (
    candidate.visible && candidate.line < beforeLine
  ));
  return entry ? targetForEntry(layout, entry) : undefined;
}

/** Whether a raw script line changes the background or starts a transition. */
export function isTransitionOrBackgroundLine(rawLine: string): boolean {
  if (/:background\[/.test(rawLine)) {
    return true;
  }
  const avg = /:avg_anim\[([^\]]*)\]/.exec(rawLine);
  if (avg && avg[1].split(';').some((token) => {
    const clip = token.split(',')[0]?.trim();
    return clip !== undefined && TRANSITION_CLIPS.has(clip);
  })) {
    return true;
  }
  const cg = /:cg_effect\[([^\]]*)\]/.exec(rawLine);
  return Boolean(cg && cg[1].split(';').some((token) => {
    const directive = token.trim();
    return directive.startsWith('visual:')
      || /^clip:(?:BlackMask[12]|BlackPoint[12]|RunFast|BlackScale)(?::|$)/
        .test(directive);
  }));
}

/**
 * Next displayed line before an upcoming transition/background change.
 * Events immediately after the current line are skipped so the jump advances.
 */
export function resolveNextTransitionOrBackgroundTarget(
  markdown: string,
  afterLine: number,
): FullTextSearchTarget | undefined {
  const layout = extractSearchContentLines(markdown);
  const visibleDescending = layout.lines.filter((entry) => entry.visible).reverse();
  const rawLines = markdown.split('\n');
  const eventLines = rawLines
    .map((rawLine, index) => (
      isTransitionOrBackgroundLine(rawLine) ? index + 1 : undefined
    ))
    .filter((line): line is number => line !== undefined && line > afterLine);
  const beforeEvent = eventLines
    .map((line) => visibleDescending.find((entry) => entry.line < line))
    .find((entry): entry is SearchContentLine => (
      entry !== undefined && entry.line > afterLine
    ));
  return beforeEvent ? targetForEntry(layout, beforeEvent) : undefined;
}
