import BOSS_CUTIN_JSON from '../data/boss-cutins.json';

export interface BossCutinSoundEvent {
  atMs: number;
  cueName?: string;
  asset: string;
  waveformIndex?: number;
  memoryAwbId?: number;
  samples?: number;
  durationSeconds?: number;
  sourceDelayFrames?: number;
  cutinDelayFrames?: number;
  cueOffsetMs?: number;
}

export interface BossCutinSoundCue {
  cueName: string;
  cutinDelayFrames?: number;
  events: readonly BossCutinSoundEvent[];
}

export interface BossCutinDefinition {
  code: string;
  title: string;
  boss: string;
  subtitle: string;
  file: string;
  width: number;
  height: number;
  frames: number;
  frameRate: string;
  durationSeconds: number;
  endsWhite: boolean;
  endFrameWhiteFraction: number;
  actionIds: number[];
  source: string;
  soundOrder: string;
  cutinSoundCue: BossCutinSoundCue | null;
}

export interface BossCutinCue {
  video: string;
  definition: BossCutinDefinition;
  kind: 'cutscene';
  wait: true;
}

export interface BossCutinLineCueEntry {
  /** Trigger dialogue line; the video plays when the reader advances from it. */
  triggerLine: number;
  /** Compiled line that receives the inline cue directive (next visible line). */
  line: number;
  video: string;
}

export interface BossCutinLineCue extends BossCutinCue {
  triggerLine: number;
  line: number;
}

interface BossCutinData {
  schemaVersion: number;
  source: string;
  counts: {
    videos: number;
    stories: number;
    placements: number;
    linePlacements?: number;
    withSound: number;
    endsWhite: number;
  };
  notes?: Record<string, string>;
  videos: Record<string, BossCutinDefinition>;
  stories: Record<string, string[]>;
  lineCues?: Record<string, BossCutinLineCueEntry[]>;
}

export const BOSS_CUTIN_DATA = BOSS_CUTIN_JSON as unknown as BossCutinData;
export const BOSS_CUTIN_DEFINITIONS = BOSS_CUTIN_DATA.videos;
export const BOSS_CUTIN_STORY_PLACEMENTS = BOSS_CUTIN_DATA.stories;
export const BOSS_CUTIN_LINE_CUES = BOSS_CUTIN_DATA.lineCues ?? {};

function normalizeStoryKey(storyKey: string): string {
  const key = storyKey
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^public\/stories\//, '');
  return key.endsWith('.txt') ? key : `${key}.txt`;
}

export function findBossCutinDefinition(
  code: string | null | undefined,
): BossCutinDefinition | undefined {
  return code ? BOSS_CUTIN_DEFINITIONS[code] : undefined;
}

export function getBossCutinSoundEvents(
  code: string | null | undefined,
): readonly BossCutinSoundEvent[] {
  return findBossCutinDefinition(code)?.cutinSoundCue?.events ?? [];
}

export function getBossCutinsForStory(storyKey: string): readonly BossCutinCue[] {
  const codes = BOSS_CUTIN_STORY_PLACEMENTS[normalizeStoryKey(storyKey)] ?? [];
  return codes
    .map((code) => {
      const definition = BOSS_CUTIN_DEFINITIONS[code];
      return definition
        ? {
          video: code, definition, kind: 'cutscene' as const, wait: true as const,
        }
        : null;
    })
    .filter((cue): cue is BossCutinCue => cue !== null);
}

export function getBossCutinLineCues(storyKey: string): readonly BossCutinLineCue[] {
  const entries = BOSS_CUTIN_LINE_CUES[normalizeStoryKey(storyKey)] ?? [];
  return entries
    .map((entry) => {
      const definition = BOSS_CUTIN_DEFINITIONS[entry.video];
      return definition
        ? {
          video: entry.video,
          definition,
          kind: 'cutscene' as const,
          wait: true as const,
          triggerLine: entry.triggerLine,
          line: entry.line,
        }
        : null;
    })
    .filter((cue): cue is BossCutinLineCue => cue !== null);
}

export function isBossCutinSkippable(definition: BossCutinDefinition | undefined): boolean {
  return (definition?.durationSeconds ?? 0) > 5;
}
