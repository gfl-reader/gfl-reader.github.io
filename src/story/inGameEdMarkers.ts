import RAW_MARKERS from '../data/in-game-ed-markers.json';

/**
 * A known native ending-film cue whose installed USM is missing locally.
 * The marker occupies that exact compiled line and never fabricates a movie
 * or substitutes a hosted YouTube link for the in-game ED.
 */
export interface InGameEdMarker {
  /** Raw Credits2 asset name (`<名单>` opcode argument). */
  asset: string;
  chapter: string;
  /** Human-readable in-game ED label shown by the local marker. */
  title: string;
  /** Mirrored story script carrying the marker. */
  story: string;
  /** 1-based staging line in public/stories and public/stories-cn. */
  line: number;
  /** 1-based line in the raw US AVG script carrying the Credits2 opcode. */
  rawLine: number;
}

interface MarkerFile {
  schemaVersion: number;
  source: string;
  markers: InGameEdMarker[];
}

export const IN_GAME_ED_MARKER_DATA = RAW_MARKERS as unknown as MarkerFile;
export const IN_GAME_ED_MARKERS: readonly InGameEdMarker[] = IN_GAME_ED_MARKER_DATA.markers;

export function getInGameEdMarkers(storyKey: string): readonly InGameEdMarker[] {
  const normalized = storyKey
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^public\/stories(?:-cn)?\//, '');
  const key = normalized.endsWith('.txt') ? normalized : `${normalized}.txt`;
  return IN_GAME_ED_MARKERS.filter((marker) => marker.story === key);
}

export function findInGameEdMarker(asset: string | null | undefined): InGameEdMarker | undefined {
  if (!asset) {
    return undefined;
  }
  return IN_GAME_ED_MARKERS.find((marker) => marker.asset === asset);
}

/**
 * Prefix the known ending-film lines with a local marker directive. EN and CN
 * compiled mirrors use the same staging line numbers for these cues.
 */
export function injectInGameEdMarkerTags(markdown: string, storyKey: string): string {
  const markers = getInGameEdMarkers(storyKey);
  if (markers.length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  markers.forEach((marker) => {
    const index = marker.line - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const directive = `:cg_effect[ed-marker:${marker.asset}]`;
    if (!lines[index].includes(directive)) {
      lines[index] = `${directive} ${lines[index]}`;
    }
  });
  return lines.join('\n');
}
