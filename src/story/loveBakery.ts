/**
 * Love Bakery uses the same POV-selector flow as Isomer/Dual Randomness:
 * White Celebration is the real hub story. At its end the reader picks a
 * recipient POV; each doll lane contains the Giving Chocolates vignette
 * followed by that doll's separate side story. Finishing a lane offers the
 * remaining unread doll POVs before the optional secret Persica branch.
 */
export const LOVE_BAKERY_CHAPTER = 'Love Bakery';
export const LOVE_BAKERY_CHAPTER_ID = 'event::Love Bakery';
export const LOVE_BAKERY_WHITE_CELEBRATION_KEY = '-50-1-4.txt';
export const LOVE_BAKERY_PERSICA_KEY = '-50-3-12.txt';

export const LOVE_BAKERY_LEAD_INS: readonly { key: string; title: string }[] = [
  { key: '-50-1-1.txt', title: 'Terrible Guest' },
  { key: '-50-1-2.txt', title: 'Secret Worker' },
  { key: '-50-1-3.txt', title: 'Chocolate Workshop' },
  { key: LOVE_BAKERY_WHITE_CELEBRATION_KEY, title: 'White Celebration' },
];

export interface LoveBakeryLane {
  id: string;
  label: string;
  secret?: boolean;
  nodes: readonly string[];
  titles: readonly string[];
}

/** Lanes follow stage-selection order, top to bottom (Lewis first, Persica last). */
export const LOVE_BAKERY_LANES: readonly LoveBakeryLane[] = [
  {
    id: 'lewis',
    label: 'Lewis',
    nodes: ['-50-3-2.txt', '-50-2-1.txt'],
    titles: ['Lewis', 'Innovative Items'],
  },
  {
    id: 'falcon',
    label: 'Falcon',
    nodes: ['-50-3-3.txt', '-50-2-2.txt'],
    titles: ['Falcon', 'Song of Home'],
  },
  {
    id: 'type-79',
    label: 'Type 79',
    nodes: ['-50-3-4.txt', '-50-2-3.txt'],
    titles: ['Type 79', 'Superspeedy Delivery Girl'],
  },
  {
    id: 'type-97',
    label: 'Type 97',
    nodes: ['-50-3-5.txt', '-50-2-4.txt'],
    titles: ['Type 97', 'Golden Maple Leaf'],
  },
  {
    id: 'hunter',
    label: 'Hunter',
    nodes: ['-50-3-6.txt', '-50-2-5.txt'],
    titles: ['Hunter', 'Weighty Concern'],
  },
  {
    id: 'lwmmg',
    label: 'LWMMG',
    nodes: ['-50-3-7.txt', '-50-2-6.txt'],
    titles: ['LWMMG', 'Silent Coordination'],
  },
  {
    id: 'k5',
    label: 'K5',
    nodes: ['-50-3-8.txt', '-50-2-7.txt'],
    titles: ['K5', 'Jeane Dixon'],
  },
  {
    id: 'm1-garand',
    label: 'M1 Garand',
    nodes: ['-50-3-9.txt', '-50-2-8.txt'],
    titles: ['M1 Garand', 'White Classic'],
  },
  {
    id: 'p22',
    label: 'P22',
    nodes: ['-50-3-10.txt', '-50-2-9.txt'],
    titles: ['P22', 'Double Gift'],
  },
  {
    id: 't77',
    label: 'T77',
    nodes: ['-50-3-11.txt', '-50-2-10.txt'],
    titles: ['T77', 'Knew You My Heart More'],
  },
  {
    id: 'persica',
    label: 'Persica',
    secret: true,
    nodes: [LOVE_BAKERY_PERSICA_KEY],
    titles: ['Persica'],
  },
];

export const LOVE_BAKERY_PRIMARY_LANES = LOVE_BAKERY_LANES.filter((lane) => !lane.secret);

export interface LoveBakeryLocation {
  lane: LoveBakeryLane;
  index: number;
}

const LOCATION = new Map<string, LoveBakeryLocation>();
LOVE_BAKERY_LANES.forEach((lane) => {
  lane.nodes.forEach((key, index) => {
    if (LOCATION.has(key)) throw new Error(`Love Bakery key assigned twice: ${key}`);
    LOCATION.set(key, { lane, index });
  });
});

export function isLoveBakeryChapterName(name: string): boolean {
  return name === LOVE_BAKERY_CHAPTER;
}

export function loveBakeryLocation(key: string): LoveBakeryLocation | undefined {
  return LOCATION.get(key);
}

export function loveBakeryLaneRead(
  lane: LoveBakeryLane,
  isRead: (key: string) => boolean,
): boolean {
  return lane.nodes.every((key) => isRead(key));
}

export function loveBakeryFirstUnreadInLane(
  lane: LoveBakeryLane,
  isRead: (key: string) => boolean,
): string | undefined {
  return lane.nodes.find((key) => !isRead(key));
}

export interface LoveBakeryPovChoice {
  key: string;
  title: string;
}

/** Selector label/target shared by White Celebration and lane-end POV prompts. */
export function loveBakeryPovChoice(
  lane: LoveBakeryLane,
  isRead: (key: string) => boolean,
): LoveBakeryPovChoice {
  return {
    key: loveBakeryFirstUnreadInLane(lane, isRead) ?? lane.nodes[0],
    title: `Read ${lane.label}'s POV`,
  };
}

export function loveBakeryPrimaryComplete(isRead: (key: string) => boolean): boolean {
  return LOVE_BAKERY_PRIMARY_LANES.every((lane) => loveBakeryLaneRead(lane, isRead));
}

/** POV options: all ten dolls, plus Persica once the secret branch is unlocked. */
export function loveBakerySelectorLanes(
  isRead: (key: string) => boolean,
): readonly LoveBakeryLane[] {
  return loveBakeryPrimaryComplete(isRead) ? LOVE_BAKERY_LANES : LOVE_BAKERY_PRIMARY_LANES;
}

export interface LoveBakeryLaneCompletion {
  lane: LoveBakeryLane;
  unreadOtherLanes: readonly LoveBakeryLane[];
  otherUnreadKey?: string;
  allComplete: boolean;
}

/**
 * At the end of a doll lane, offer every unread doll POV. After all ten dolls
 * are read, the hidden Persica branch is offered. Persica ends the chapter.
 */
export function loveBakeryLaneCompletion(
  currentKey: string,
  isRead: (key: string) => boolean,
): LoveBakeryLaneCompletion | undefined {
  const location = LOCATION.get(currentKey);
  if (!location || location.index !== location.lane.nodes.length - 1) return undefined;
  const lanes = loveBakerySelectorLanes(isRead);
  const unreadOtherLanes = lanes.filter((lane) => (
    lane.id !== location.lane.id && !loveBakeryLaneRead(lane, isRead)
  ));
  const otherUnreadKey = unreadOtherLanes.length > 0
    ? loveBakeryFirstUnreadInLane(unreadOtherLanes[0], isRead)
    : undefined;
  return {
    lane: location.lane,
    unreadOtherLanes,
    ...(otherUnreadKey ? { otherUnreadKey } : {}),
    allComplete: LOVE_BAKERY_LANES.every((lane) => loveBakeryLaneRead(lane, isRead)),
  };
}

export function loveBakeryReadingOrder(): string[] {
  return [
    ...LOVE_BAKERY_LEAD_INS.map((item) => item.key),
    ...LOVE_BAKERY_LANES.flatMap((lane) => [...lane.nodes]),
  ];
}

/** Next unread POV/node; White Celebration hub moves to the next unread doll. */
export function loveBakeryNextUnreadKey(
  currentKey: string,
  isRead: (key: string) => boolean,
): string | undefined {
  if (currentKey === LOVE_BAKERY_WHITE_CELEBRATION_KEY) {
    return loveBakerySelectorLanes(isRead)
      .map((lane) => loveBakeryFirstUnreadInLane(lane, isRead))
      .find((key): key is string => key !== undefined);
  }
  const location = LOCATION.get(currentKey);
  if (!location) return undefined;
  const sameLane = location.lane.nodes.slice(location.index + 1)
    .find((key) => !isRead(key));
  if (sameLane) return sameLane;
  if (location.index !== location.lane.nodes.length - 1) return undefined;
  return loveBakerySelectorLanes(isRead)
    .filter((lane) => lane.id !== location.lane.id)
    .map((lane) => loveBakeryFirstUnreadInLane(lane, isRead))
    .find((key): key is string => key !== undefined);
}

export function loveBakeryNextKey(currentKey: string): string | undefined {
  const order = loveBakeryReadingOrder();
  const index = order.indexOf(currentKey);
  return index >= 0 ? order[index + 1] : undefined;
}
