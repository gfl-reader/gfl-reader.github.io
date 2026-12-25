/**
 * Isomer is told as three parallel routes in Part I and Part II, two routes in
 * Part III, then a single finale route in Part IV. Each Part is a POV selector:
 * the player follows one route's POV to its end, is prompted to read the other
 * unread POVs of that Part, and only then continues to the next Part.
 *
 * The route labels follow the official IOP Wiki split: A chapters are the
 * Commander's POV; B and C chapters follow Task Force DEFY's perspectives.
 * Team names are used for the non-Commander routes: context identifies the
 * B route as Task Force DEFY's field pair and the C route as Angelia's
 * M4A1/AK-12 team, labelled simply Angelia; Part III merges them under Task Force DEFY. See
 * docs/storyline-map-audit.md:
 * - Part I: Commander / Task Force DEFY / Angelia
 * - Part II: Commander / Task Force DEFY / Angelia
 * - Part III: Commander / Task Force DEFY
 * - Part IV: single finale lane (no POV label; no split exists).
 *
 * Side-stage "Branch" scripts are kept separate as the route's EX chapters,
 * read linearly between the numbered stage and its next numbered stage.
 */
export const ISOMER_CHAPTER = 'EP. 11.5 Isomer';
export const ISOMER_CHAPTER_ID = 'main::EP. 11.5 Isomer';
export const ISOMER_PROLOGUE_KEY = '-31-0-1.txt';
export const ISOMER_EPILOGUE_KEY = '-31-4-1.txt';

export type IsomerLaneId = string;

export interface IsomerLane {
  id: IsomerLaneId;
  label: string;
  partId: string;
  partLabel: string;
  partIndex: number;
  laneIndex: number;
  nodes: readonly string[];
}

export interface IsomerPart {
  id: string;
  label: string;
  index: number;
  lanes: readonly IsomerLane[];
}

type LaneSeed = readonly [id: IsomerLaneId, label: string, nodes: readonly string[]];

function buildParts(
  seeds: readonly (readonly [id: string, label: string, lanes: readonly LaneSeed[]])[],
): IsomerPart[] {
  return seeds.map(([id, label, lanes], index) => ({
    id,
    label,
    index,
    lanes: lanes.map(([laneId, laneLabel, nodes], laneIndex) => ({
      id: laneId,
      label: laneLabel,
      partId: id,
      partLabel: label,
      partIndex: index,
      laneIndex,
      nodes,
    })),
  }));
}

/** EX chapter titles for the local side-stage scripts (formerly "Branch"). */
export const ISOMER_EX_TITLES: Readonly<Record<string, string>> = {
  '-31-1a11-1.txt': 'Illusory Peace I EX',
  '-31-1a21-1.txt': 'Illusory Peace II EX',
  '-31-1b31-1.txt': 'Cat and Mouse III EX',
  '-31-2a11-1.txt': 'Faith of Blood I EX I',
  '-31-2a12-1.txt': 'Faith of Blood I EX II',
  '-31-2a21-1.txt': 'Faith of Blood II EX',
  '-31-2b11-1.txt': 'Wolf and Owl I EX',
  '-31-3c21-1.txt': 'Above the Hubbub II EX',
  '-31-3c61-1.txt': 'Above the Hubbub VI EX I',
  '-31-3c62-1.txt': 'Above the Hubbub VI EX II',
};

/** Parts in story order; each Part's lanes follow stage-selection order, top to bottom. */
export const ISOMER_PARTS: readonly IsomerPart[] = buildParts([
  ['part-1', 'Part I', [
    ['commander', 'Commander', [
      '-31-1a1-1.txt', '-31-1a11-1.txt', '-31-1a2-1.txt', '-31-1a21-1.txt',
      '-31-1a3-1.txt', '-31-1a4-1.txt', '-31-1a5-1.txt',
    ]],
    ['defy', 'Task Force DEFY', [
      '-31-1b1-1.txt', '-31-1b2-1.txt', '-31-1b3-1.txt', '-31-1b31-1.txt',
      '-31-1b4-1.txt',
    ]],
    ['angelia', 'Angelia', [
      '-31-1c1-1.txt', '-31-1c2-1.txt', '-31-1c3-1.txt', '-31-1c4-1.txt',
    ]],
  ]],
  ['part-2', 'Part II', [
    ['commander', 'Commander', [
      '-31-2a1-1.txt', '-31-2a11-1.txt', '-31-2a12-1.txt', '-31-2a2-1.txt',
      '-31-2a21-1.txt', '-31-2a3-1.txt',
    ]],
    ['defy', 'Task Force DEFY', [
      '-31-2b1-1.txt', '-31-2b11-1.txt', '-31-2b2-1.txt', '-31-2b3-1.txt',
      '-31-2b4-1.txt',
    ]],
    ['angelia', 'Angelia', [
      '-31-2c1-1.txt', '-31-2c2-1.txt',
    ]],
  ]],
  ['part-3', 'Part III', [
    ['commander', 'Commander', [
      '-31-3a1-1.txt', '-31-3a2-1.txt', '-31-3a3-1.txt',
    ]],
    ['defy', 'Task Force DEFY', [
      '-31-3b1-1.txt', '-31-3b2-1.txt', '-31-3b3-1.txt', '-31-3b4-1.txt',
      '-31-3b5-1.txt', '-31-3b6-1.txt', '-31-3b7-1.txt',
    ]],
  ]],
  ['part-4', 'Part IV', [
    ['joint', '', [
      '-31-3c1-1.txt', '-31-3c2-1.txt', '-31-3c21-1.txt', '-31-3c3-1.txt',
      '-31-3c4-1.txt', '-31-3c5-1.txt', '-31-3c6-1.txt', '-31-3c61-1.txt',
      '-31-3c62-1.txt', ISOMER_EPILOGUE_KEY,
    ]],
  ]],
]);

export interface IsomerLocation {
  part: IsomerPart;
  lane: IsomerLane;
  index: number;
}

const LOCATION = new Map<string, IsomerLocation>();
ISOMER_PARTS.forEach((part) => {
  part.lanes.forEach((lane) => {
    lane.nodes.forEach((nodeKey, index) => {
      if (LOCATION.has(nodeKey)) {
        throw new Error(`Isomer key assigned twice: ${nodeKey}`);
      }
      LOCATION.set(nodeKey, { part, lane, index });
    });
  });
});

export function isIsomerChapterName(name: string): boolean {
  return name === ISOMER_CHAPTER;
}

export function isomerLocation(key: string): IsomerLocation | undefined {
  return LOCATION.get(key);
}

export function isIsomerLaneEnd(key: string): boolean {
  const location = LOCATION.get(key);
  return location !== undefined && location.index === location.lane.nodes.length - 1;
}

export function isomerPart(partId: string): IsomerPart | undefined {
  return ISOMER_PARTS.find((part) => part.id === partId);
}

export function isomerLane(partId: string, laneId: IsomerLaneId): IsomerLane | undefined {
  return isomerPart(partId)?.lanes.find((lane) => lane.id === laneId);
}

export function isomerLaneRead(
  lane: IsomerLane,
  isRead: (key: string) => boolean,
): boolean {
  return lane.nodes.every((key) => isRead(key));
}

export function isomerPartRead(
  part: IsomerPart,
  isRead: (key: string) => boolean,
): boolean {
  return part.lanes.every((lane) => isomerLaneRead(lane, isRead));
}

export function isomerFirstUnreadInLane(
  lane: IsomerLane,
  isRead: (key: string) => boolean,
): string | undefined {
  return lane.nodes.find((key) => !isRead(key));
}

export interface IsomerPovChoice {
  key: string;
  title: string;
}

/** Selector label/target shared by the Part menus and lane-end POV prompts. */
export function isomerPovChoice(
  lane: IsomerLane,
  isRead: (key: string) => boolean,
): IsomerPovChoice {
  return {
    key: isomerFirstUnreadInLane(lane, isRead) ?? lane.nodes[0],
    title: `Read ${lane.label}'s POV`,
  };
}

export function isomerLaneJumpKey(
  partId: string,
  laneId: IsomerLaneId,
  isRead: (key: string) => boolean,
): string | undefined {
  const lane = isomerLane(partId, laneId);
  if (!lane) return undefined;
  return isomerFirstUnreadInLane(lane, isRead) ?? lane.nodes[0];
}

export function isomerHubKey(partId: string): string {
  return `isomer-hub:${partId}`;
}

export function parseIsomerHubKey(key: string): IsomerPart | undefined {
  if (!key.startsWith('isomer-hub:')) return undefined;
  return isomerPart(key.slice('isomer-hub:'.length));
}

export function isIsomerHubKey(key: string): boolean {
  return parseIsomerHubKey(key) !== undefined;
}

export function isomerSelectorLabel(part: IsomerPart): string {
  return `${part.label} POV selector`;
}

/** POV selector hubs exist for every multi-lane Part after Part I. */
export function isomerSelectorPart(part: IsomerPart): boolean {
  return part.lanes.length > 1;
}

export const ISOMER_POV_HUBS: readonly { key: string; label: string }[] = ISOMER_PARTS
  .filter((part) => part.index > 0 && isomerSelectorPart(part))
  .map((part) => ({ key: isomerHubKey(part.id), label: isomerSelectorLabel(part) }));

/** Keys in catalog/visual order: Prologue, then each Part's lanes and EX nodes. */
export function isomerReadingOrder(): string[] {
  return [
    ISOMER_PROLOGUE_KEY,
    ...ISOMER_PARTS.flatMap((part) => part.lanes.flatMap((lane) => [...lane.nodes])),
  ];
}

export interface IsomerLaneCompletion {
  part: IsomerPart;
  lane: IsomerLane;
  partComplete: boolean;
  unreadOtherLanes: readonly IsomerLane[];
  otherUnreadKey?: string;
  nextPart?: IsomerPart;
}

/** State at the end of a POV lane, used for the "Read other POVs" prompt. */
export function isomerLaneCompletion(
  currentKey: string,
  isRead: (key: string) => boolean,
): IsomerLaneCompletion | undefined {
  const location = LOCATION.get(currentKey);
  if (!location || location.index !== location.lane.nodes.length - 1) {
    return undefined;
  }
  const { part, lane } = location;
  const unreadOtherLanes = part.lanes.filter((item) => (
    item.id !== lane.id && !isomerLaneRead(item, isRead)
  ));
  const otherUnreadKey = unreadOtherLanes.length > 0
    ? isomerFirstUnreadInLane(unreadOtherLanes[0], isRead)
    : undefined;
  const nextPart = part.index + 1 < ISOMER_PARTS.length
    ? ISOMER_PARTS[part.index + 1]
    : undefined;
  return {
    part,
    lane,
    partComplete: isomerPartRead(part, isRead),
    unreadOtherLanes,
    ...(otherUnreadKey ? { otherUnreadKey } : {}),
    ...(nextPart ? { nextPart } : {}),
  };
}

/** Next unread node while reading a lane; at its end move to the next unread lane. */
export function isomerNextUnreadKey(
  currentKey: string,
  isRead: (key: string) => boolean,
): string | undefined {
  if (currentKey === ISOMER_PROLOGUE_KEY) {
    return ISOMER_PARTS.flatMap((part) => part.lanes)
      .map((lane) => isomerFirstUnreadInLane(lane, isRead))
      .find((key): key is string => key !== undefined);
  }
  const location = LOCATION.get(currentKey);
  if (!location) return undefined;
  const sameLane = location.lane.nodes.slice(location.index + 1)
    .find((key) => !isRead(key));
  if (sameLane) return sameLane;
  if (location.index !== location.lane.nodes.length - 1) return undefined;
  return ISOMER_PARTS.slice(location.part.index)
    .flatMap((part) => part.lanes)
    .map((lane) => isomerFirstUnreadInLane(lane, isRead))
    .find((key): key is string => key !== undefined);
}

/** Next key ignoring read state (for nextInOrder). */
export function isomerNextKey(currentKey: string): string | undefined {
  const order = isomerReadingOrder();
  const index = order.indexOf(currentKey);
  return index >= 0 ? order[index + 1] : undefined;
}

/**
 * Story edges for the generated map/branch graph: Prologue -> Part I selector
 * -> each Part I POV route through its EX nodes -> Part II selector -> ...
 * -> Part III selector -> single Part IV lane through its EX nodes to epilogue.
 */
export function isomerGraphEdges(): [string, string][] {
  const edges: [string, string][] = [];
  const partOne = ISOMER_PARTS[0];
  // Souvenir itself is Part I's POV fork (selector shown at its end), like
  // Longitudinal Strain's hub stories; Parts II/III need empty hubs.
  partOne.lanes.forEach((lane) => edges.push([ISOMER_PROLOGUE_KEY, lane.nodes[0]]));
  ISOMER_PARTS.forEach((part, index) => {
    part.lanes.forEach((lane) => {
      for (let i = 0; i + 1 < lane.nodes.length; i += 1) {
        edges.push([lane.nodes[i], lane.nodes[i + 1]]);
      }
    });
    if (index === 0) return;
    const ends = ISOMER_PARTS[index - 1].lanes.map((lane) => lane.nodes[lane.nodes.length - 1]);
    if (isomerSelectorPart(part)) {
      const hub = isomerHubKey(part.id);
      ends.forEach((end) => edges.push([end, hub]));
      part.lanes.forEach((lane) => edges.push([hub, lane.nodes[0]]));
    } else {
      const first = part.lanes[0]?.nodes[0];
      if (first) ends.forEach((end) => edges.push([end, first]));
    }
  });
  return edges;
}
