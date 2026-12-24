import nativeExcerptGraph from '../data/native-excerpt-graph.json';

/**
 * Native "excerpt" side stories are printed at the front of the compiled
 * script as a yellow advisory line ("For the sake of continuity, please read
 * this excerpt after you have completed ..."). The reader hides that advisory
 * paragraph from the visible prose. Excerpts remain ordinary entries in the
 * chapter's linear catalog/reading order; no branch or optional-skip semantics
 * are injected into the reader graph.
 *
 * For research/evidence, the native mission relationships come from the
 * installed Steam game's binary stc tables
 * (see `src/data/native-excerpt-graph.json` and
 * `.scratch/excerptmeta/generate-native-excerpt-graph.py`):
 *
 * - `stcStory_utilList` (5044) maps each compiled script key to a mission id.
 * - `stcMissionList` (5016) marks those missions `special_type = 9`
 *   (`MapSpecialType.Story`), lists the prerequisite keys in
 *   `open_mission_keys`, and lists the completion keys they grant in
 *   `drop_mission_key`.
 *
 * In campaign -41 the main "Beginning" story and its four excerpts are five
 * parallel mission branches: each is gated by its own battle prerequisite and
 * grants its own drop key; the "End" story requires all five keys. That is
 * retained only as native metadata; the reader intentionally keeps the
 * original linear catalog order and raw storyline edges.
 */
export interface NativeExcerptBranch {
  /** Compiled script key, e.g. "-41-3-7.txt". */
  storyKey: string;
  /** `StcMission.id` (`StcStory_util.mission_id`) that owns this story. */
  missionId: number;
  /** `StcStory_util.id` row describing the script. */
  storyUtilId: number;
  /** `StcMission.open_mission_keys` required before this mission opens. */
  requiresKeys: readonly string[];
  /** Non-story battle missions that grant those prerequisite keys. */
  requiresFromMissions: readonly number[];
  /** `StcMission.drop_mission_key` granted on completion. */
  dropKeys: readonly string[];
  /** Missions whose `open_mission_keys` require this branch's drop keys. */
  requiredByMissions: readonly number[];
}

export interface NativeExcerptConvergence {
  storyKey: string;
  missionId: number;
  storyUtilId: number;
  requiresKeys: readonly string[];
  requiredStoryKeys: readonly string[];
  dropKeys: readonly string[];
}

interface NativeExcerptGroup {
  id: string;
  targetTitle: string;
  targetAliases: readonly string[];
  advisoryLine: number;
  campaign: number;
  subChapter: number;
  mainStoryKey: string;
  excerptKeys: readonly string[];
  convergenceStoryKey: string;
  branches: readonly NativeExcerptBranch[];
  convergence: NativeExcerptConvergence;
}

interface NativeExcerptGraph {
  schemaVersion: number;
  groups: readonly NativeExcerptGroup[];
}

const NATIVE_EXCERPT_GRAPH = nativeExcerptGraph as unknown as NativeExcerptGraph;

export interface ExcerptGroup {
  /** Stable id from the generated native graph. */
  id: string;
  /** English catalog title of the story the advisory cites as the read-first beginning. */
  targetTitle: string;
  /** Native CN title wording used in the Chinese mirror's advisory. */
  targetAliases?: readonly string[];
  /** Optional excerpt script keys, in catalog/reading order. */
  excerptKeys: readonly string[];
  /** 1-based compiled line carrying the native advisory in every excerpt. */
  advisoryLine: number;
  /** Native campaign id (-41 = Dual Randomness). */
  campaign: number;
  /** `StcStory_util.story_playback_sub_id` shared by these missions. */
  subChapter: number;
  /** Main "Beginning" branch key, also the catalog insertion anchor. */
  mainKey: string;
  /** Native convergence story key that requires every branch's drop key. */
  convergenceKey: string;
  /** Mission id of the convergence story. */
  convergenceMissionId: number;
  /** All five native parallel branches (main beginning + optional excerpts). */
  branches: readonly NativeExcerptBranch[];
}

function toExcerptGroup(group: NativeExcerptGroup): ExcerptGroup {
  return {
    id: group.id,
    targetTitle: group.targetTitle,
    targetAliases: group.targetAliases,
    excerptKeys: [...group.excerptKeys],
    advisoryLine: group.advisoryLine,
    campaign: group.campaign,
    subChapter: group.subChapter,
    mainKey: group.mainStoryKey,
    convergenceKey: group.convergenceStoryKey,
    convergenceMissionId: group.convergence.missionId,
    branches: group.branches,
  };
}

export const EXCERPT_GROUPS: readonly ExcerptGroup[] = NATIVE_EXCERPT_GRAPH.groups
  .map(toExcerptGroup);

/** EN and CN advisory wording; capture group 1 is the referenced title. */
const EXCERPT_ADVISORY_PATTERNS: readonly RegExp[] = [
  /For the sake of continuity, please read this excerpt after you have completed "([^"]+)"\.?/,
  /为保证故事体验的流畅，请在阅读“([^”]+)”章节后阅读本碎片[。.]?/,
];

/** Returns the story title an excerpt advisory asks the reader to finish first. */
export function excerptAdvisoryTarget(text: string): string | undefined {
  const matched = EXCERPT_ADVISORY_PATTERNS
    .map((pattern) => pattern.exec(text))
    .find((match): match is RegExpExecArray => match !== null);
  return matched?.[1];
}

/** True for a compiled script line carrying the excerpt advisory paragraph. */
export function isExcerptAdvisoryLine(line: string): boolean {
  return line.includes('<p>') && excerptAdvisoryTarget(line) !== undefined;
}

/**
 * Removes the advisory's visible paragraph text while keeping every directive
 * prefix, compiled line, sprite occurrence and cue index in place.
 */
export function stripExcerptAdvisoryText(markdown: string): string {
  return markdown.split('\n').map((line) => {
    if (!isExcerptAdvisoryLine(line)) {
      return line;
    }
    return line.replace(/<p>[\s\S]*<\/p>/, '<p></p>');
  }).join('\n');
}
