/**
 * Dual Randomness is told in five Parts plus an Ending. Most Parts contain a
 * Commander POV and an Angelia POV; Part V only has Angelia's POV locally
 * ("Rooftop Dash" has no mirrored script and is intentionally not invented).
 *
 * The stage selector shows one horizontal spine of Part hubs. Each hub forks
 * to Commander (top lane) and Angelia (bottom lane); a lane's last story
 * returns to the same hub. Reading both POVs unlocks the next Part. The two
 * Ending POVs converge on the shared credits roll, which can also be opened
 * directly from the stage selector or either POV timeline. The roll is followed
 * by the post-credits epilogue, a separate catalog node, before the Event ED.
 */
export const DUAL_RANDOMNESS_CHAPTER = 'EP. 13.25 Dual Randomness';

export type DualLaneId = 'commander' | 'angelia';

export interface DualRandomnessLane {
  id: DualLaneId;
  label: 'Commander' | 'Angelia';
  partId: string;
  partLabel: string;
  partIndex: number;
  laneIndex: number;
  nodes: readonly string[];
}

export interface DualRandomnessPart {
  id: string;
  label: string;
  index: number;
  lanes: readonly DualRandomnessLane[];
}

type LaneSeed = readonly [id: DualLaneId, nodes: readonly string[]];

function buildParts(
  seeds: readonly (readonly [id: string, label: string, lanes: readonly LaneSeed[]])[],
): DualRandomnessPart[] {
  return seeds.map(([id, label, lanes], index) => ({
    id,
    label,
    index,
    lanes: lanes.map(([laneId, nodes], laneIndex) => ({
      id: laneId,
      label: laneId === 'commander' ? 'Commander' : 'Angelia',
      partId: id,
      partLabel: label,
      partIndex: index,
      laneIndex,
      nodes,
    })),
  }));
}

/** Parts in story order; each Part's lanes follow stage-selection order, top to bottom. */
export const DUAL_RANDOMNESS_PARTS: readonly DualRandomnessPart[] = buildParts([
  ['part-1', 'Part I', [
    ['commander', ['-41-1-1first.txt', '-41-1-1end.txt', '-41-1-3first.txt', '-41-1-3end.txt']],
    ['angelia', ['-41-1-2.txt', '-41-1-4.txt']],
  ]],
  ['part-2', 'Part II', [
    ['commander', [
      '-41-2-1first.txt', '-41-2-2first.txt', '-41-2-3first.txt',
      '-41-2-4first.txt', '-41-2-5first.txt', '-41-2-6.txt',
    ]],
    ['angelia', [
      '-41-2-7.txt', '-41-2-8.txt', '-41-2-9.txt',
      '-41-2-10.txt', '-41-2-11.txt', '-41-2-12.txt',
    ]],
  ]],
  ['part-3', 'Part III', [
    ['commander', [
      '-41-3-1first.txt', '-41-3-2first.txt', '-41-3-3first.txt',
      '-41-3-4first.txt', '-41-3-5.txt', '-41-3-6.txt',
    ]],
    ['angelia', [
      '-41-3-7.txt', '-41-3-8.txt', '-41-3-9.txt',
      '-41-3-10.txt', '-41-3-11.txt', '-41-3-12.txt',
    ]],
  ]],
  ['part-4', 'Part IV', [
    ['commander', [
      '-41-4-1first.txt', '-41-4-2first.txt', '-41-4-3first.txt',
      '-41-4-4first.txt', '-41-4-5.txt',
    ]],
    ['angelia', [
      '-41-4-6.txt', '-41-4-7.txt', '-41-4-8.txt',
      '-41-4-9.txt', '-41-4-10.txt', '-41-4-11.txt',
    ]],
  ]],
  ['part-5', 'Part V', [
    ['angelia', [
      '-41-5-1first.txt', '-41-5-2first.txt', '-41-5-3first.txt',
      '-41-5-4first.txt', '-41-5-5.txt',
    ]],
  ]],
  ['ending', 'Ending', [
    ['commander', ['-41-6-1.txt']],
    ['angelia', ['-41-6-2.txt']],
  ]],
]);

export const DUAL_RANDOMNESS_FORESHADOWED_KEY = '-41-6-1.txt';
export const DUAL_RANDOMNESS_BRIDGE_KEY = '-41-6-2.txt';
/** The only credits roll for the event lives at the end of Bridge of Eternity. */
export const DUAL_RANDOMNESS_CREDITS_STORY_KEY = DUAL_RANDOMNESS_BRIDGE_KEY;
/**
 * Shared epilogue after the credits roll, outside both POV lanes: its own
 * catalog/map/timeline node, played after the shared credits at the end of
 * Bridge of Eternity.
 */
export const DUAL_RANDOMNESS_POSTCREDITS_KEY = '-41-6-2-postcredits.txt';

export interface DualRandomnessLocation {
  part: DualRandomnessPart;
  lane: DualRandomnessLane;
  index: number;
}

const LOCATION = new Map<string, DualRandomnessLocation>();
DUAL_RANDOMNESS_PARTS.forEach((part) => {
  part.lanes.forEach((lane) => {
    lane.nodes.forEach((nodeKey, index) => {
      if (LOCATION.has(nodeKey)) {
        throw new Error(`Dual Randomness key assigned twice: ${nodeKey}`);
      }
      LOCATION.set(nodeKey, { part, lane, index });
    });
  });
});

export function isDualRandomnessChapterName(name: string): boolean {
  return name === DUAL_RANDOMNESS_CHAPTER;
}

export function dualRandomnessLocation(key: string): DualRandomnessLocation | undefined {
  return LOCATION.get(key);
}

export function isDualRandomnessLaneEnd(key: string): boolean {
  const location = LOCATION.get(key);
  return location !== undefined && location.index === location.lane.nodes.length - 1;
}

/** Keys in catalog reading order: Parts in order, each Commander lane then Angelia. */
export function dualRandomnessReadingOrder(): string[] {
  return [
    ...DUAL_RANDOMNESS_PARTS.flatMap((part) => (
      part.lanes.flatMap((lane) => [...lane.nodes])
    )),
    DUAL_RANDOMNESS_POSTCREDITS_KEY,
  ];
}

export function dualRandomnessHubKey(partId: string): string {
  return `dual-pov:${partId}`;
}

export function parseDualRandomnessHubKey(key: string): DualRandomnessPart | undefined {
  if (!key.startsWith('dual-pov:')) return undefined;
  const partId = key.slice('dual-pov:'.length);
  return DUAL_RANDOMNESS_PARTS.find((part) => part.id === partId);
}

export function isDualRandomnessHubKey(key: string): boolean {
  return parseDualRandomnessHubKey(key) !== undefined;
}

export function dualRandomnessPart(partId: string): DualRandomnessPart | undefined {
  return DUAL_RANDOMNESS_PARTS.find((part) => part.id === partId);
}

/** Label for the Part selector node on the stage map and timeline. */
export function dualRandomnessSelectorLabel(part: DualRandomnessPart): string {
  return `${part.label} POV selector`;
}

export function dualRandomnessLane(
  partId: string,
  laneId: DualLaneId,
): DualRandomnessLane | undefined {
  return dualRandomnessPart(partId)?.lanes.find((lane) => lane.id === laneId);
}

export function dualRandomnessLaneRead(
  lane: DualRandomnessLane,
  isRead: (key: string) => boolean,
): boolean {
  return lane.nodes.every((key) => isRead(key));
}

export function dualRandomnessLaneStarted(
  lane: DualRandomnessLane,
  isStarted: (key: string) => boolean,
): boolean {
  return lane.nodes.some((key) => isStarted(key));
}

export function dualRandomnessPartRead(
  part: DualRandomnessPart,
  isRead: (key: string) => boolean,
): boolean {
  return part.lanes.every((lane) => dualRandomnessLaneRead(lane, isRead));
}

export function dualRandomnessFirstUnreadInLane(
  lane: DualRandomnessLane,
  isRead: (key: string) => boolean,
): string | undefined {
  return lane.nodes.find((key) => !isRead(key));
}

export interface DualRandomnessPovChoice {
  key: string;
  title: string;
}

/** Selector label/target shared by the Part menus and lane-end POV prompts. */
export function dualRandomnessPovChoice(
  lane: DualRandomnessLane,
  isRead: (key: string) => boolean,
): DualRandomnessPovChoice {
  return {
    key: dualRandomnessFirstUnreadInLane(lane, isRead) ?? lane.nodes[0],
    title: `Read ${lane.label}'s POV`,
  };
}

export interface DualRandomnessTarget {
  key: string;
  partLabel: string;
  laneLabel: string;
}

/**
 * Jump target for a POV chosen at a hub: the lane's first unread node, or its
 * start when the lane is already read (rereading).
 */
export function dualRandomnessLaneJumpKey(
  partId: string,
  laneId: DualLaneId,
  isRead: (key: string) => boolean,
): DualRandomnessTarget | undefined {
  const part = dualRandomnessPart(partId);
  const lane = dualRandomnessLane(partId, laneId);
  if (!part || !lane) return undefined;
  return {
    key: dualRandomnessFirstUnreadInLane(lane, isRead) ?? lane.nodes[0],
    partLabel: part.label,
    laneLabel: lane.label,
  };
}

export function dualRandomnessEndingPart(): DualRandomnessPart {
  return DUAL_RANDOMNESS_PARTS[DUAL_RANDOMNESS_PARTS.length - 1];
}

export function dualRandomnessCreditsReady(isRead: (key: string) => boolean): boolean {
  return dualRandomnessPartRead(dualRandomnessEndingPart(), isRead);
}

/** Bridge of Eternity carries the credits cue; only keep it once both endings are read. */
export function dualRandomnessShouldInjectCredits(
  storyKey: string,
  isRead: (key: string) => boolean,
): boolean {
  if (storyKey === DUAL_RANDOMNESS_CREDITS_STORY_KEY) {
    return isRead(DUAL_RANDOMNESS_FORESHADOWED_KEY);
  }
  return true;
}

export interface DualLaneCompletion {
  part: DualRandomnessPart;
  lane: DualRandomnessLane;
  /** Every POV lane of this Part is read. */
  partComplete: boolean;
  /** Other POV lanes of this Part that still have unread nodes. */
  unreadOtherLanes: readonly DualRandomnessLane[];
  /** First unread node of the other lane, when there is one. */
  otherUnreadKey?: string;
  /** Next Part on the spine, when this Part is complete and is not the Ending. */
  nextPart?: DualRandomnessPart;
  /** Both Ending POVs are read; credits may now be watched. */
  creditsReady: boolean;
  /** This is the Ending's Angelia lane (Bridge of Eternity). */
  isBridgeLane: boolean;
}

/**
 * State at the end of a POV lane. Used to send the reader back to the same
 * Part hub with a prompt to read the other POV, or onward once both are read.
 */
export function dualRandomnessLaneCompletion(
  currentKey: string,
  isRead: (key: string) => boolean,
): DualLaneCompletion | undefined {
  const location = LOCATION.get(currentKey);
  if (!location || location.index !== location.lane.nodes.length - 1) {
    return undefined;
  }
  const { part, lane } = location;
  const unreadOtherLanes = part.lanes.filter((item) => (
    item.id !== lane.id && !dualRandomnessLaneRead(item, isRead)
  ));
  const otherUnreadKey = unreadOtherLanes.length > 0
    ? dualRandomnessFirstUnreadInLane(unreadOtherLanes[0], isRead)
    : undefined;
  const partComplete = dualRandomnessPartRead(part, isRead);
  const nextPart = part.index + 1 < DUAL_RANDOMNESS_PARTS.length
    ? DUAL_RANDOMNESS_PARTS[part.index + 1]
    : undefined;
  return {
    part,
    lane,
    partComplete,
    unreadOtherLanes,
    ...(otherUnreadKey ? { otherUnreadKey } : {}),
    ...(nextPart ? { nextPart } : {}),
    creditsReady: dualRandomnessCreditsReady(isRead),
    isBridgeLane: lane.id === 'angelia' && part.id === 'ending',
  };
}

/** Next unread node while reading a lane; at its end move to the next unread lane. */
export function dualRandomnessNextUnreadKey(
  currentKey: string,
  isRead: (key: string) => boolean,
): string | undefined {
  const location = LOCATION.get(currentKey);
  if (!location) return undefined;
  const sameLane = location.lane.nodes.slice(location.index + 1)
    .find((key) => !isRead(key));
  if (sameLane) return sameLane;
  if (location.index !== location.lane.nodes.length - 1) return undefined;
  const nextLaneNode = DUAL_RANDOMNESS_PARTS.slice(location.part.index)
    .flatMap((part) => part.lanes)
    .map((lane) => dualRandomnessFirstUnreadInLane(lane, isRead))
    .find((key): key is string => key !== undefined);
  if (nextLaneNode) return nextLaneNode;
  if (!isRead(DUAL_RANDOMNESS_POSTCREDITS_KEY)) return DUAL_RANDOMNESS_POSTCREDITS_KEY;
  return undefined;
}

/** Next key ignoring read state (for nextInOrder). */
export function dualRandomnessNextKey(currentKey: string): string | undefined {
  const order = dualRandomnessReadingOrder();
  const index = order.indexOf(currentKey);
  return index >= 0 ? order[index + 1] : undefined;
}
