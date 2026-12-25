/**
 * Named character lanes for EP. 13.9 Longitudinal Strain.
 *
 * Three shared story beats fork into character tracks that reconverge at the
 * next shared beat:
 * - Bar Counter -> Lyudmila / Maggie / Erma -> Vintage Gramophone
 * - Toilet -> Lyudmila / Maggie / Erma -> World Time Zone Clocks
 * - Hanging Screen -> Villanelle / Pavel / Catherine / Rugosa /
 *   Wealthy Woman / Nikolai -> Vox Lux
 *
 * The keys are the real local story keys; characters with no local lane are
 * intentionally absent (e.g. Tzigane's rugosa options remain inside Rugosa's
 * normal script flow).
 */
export const LONGITUDINAL_STRAIN_CHAPTER = 'EP. 13.9 Longitudinal Strain';

export interface LongitudinalLaneLabel {
  hubKey: string;
  childKey: string;
  character: string;
}

export const LONGITUDINAL_CHARACTER_LANES: readonly LongitudinalLaneLabel[] = [
  { hubKey: '-54-o-3.txt', childKey: '-54-a-1.txt', character: 'Lyudmila' },
  { hubKey: '-54-o-3.txt', childKey: '-54-b-1.txt', character: 'Maggie' },
  { hubKey: '-54-o-3.txt', childKey: '-54-c-1.txt', character: 'Erma' },
  { hubKey: '-54-o-5.txt', childKey: '-54-a-5.txt', character: 'Lyudmila' },
  { hubKey: '-54-o-5.txt', childKey: '-54-b-4.txt', character: 'Maggie' },
  { hubKey: '-54-o-5.txt', childKey: '-54-c-5.txt', character: 'Erma' },
  { hubKey: '-54-o-15.txt', childKey: '-54-t-1.txt', character: 'Villanelle' },
  { hubKey: '-54-o-15.txt', childKey: '-54-p-1.txt', character: 'Pavel' },
  { hubKey: '-54-o-15.txt', childKey: '-54-k-1.txt', character: 'Catherine' },
  { hubKey: '-54-o-15.txt', childKey: '-54-d-1.txt', character: 'Rugosa' },
  { hubKey: '-54-o-15.txt', childKey: '-54-w-1.txt', character: 'Wealthy Woman' },
  { hubKey: '-54-o-15.txt', childKey: '-54-n-1.txt', character: 'Nikolai' },
];

const LANE_BY_EDGE = new Map(
  LONGITUDINAL_CHARACTER_LANES.map((lane) => [`${lane.hubKey}\u0000${lane.childKey}`, lane.character]),
);

/** Character label for a branch taken from one of Longitudinal's fork hubs. */
export function longitudinalBranchLabel(parentKey: string, childKey: string): string | undefined {
  return LANE_BY_EDGE.get(`${parentKey}\u0000${childKey}`);
}

/** Story nodes that are themselves the POV selector (no extra selector node). */
export const LONGITUDINAL_POV_HUBS: ReadonlySet<string> = new Set(
  LONGITUDINAL_CHARACTER_LANES.map((lane) => lane.hubKey),
);

export function isLongitudinalPovHub(storyKey: string): boolean {
  return LONGITUDINAL_POV_HUBS.has(storyKey);
}
