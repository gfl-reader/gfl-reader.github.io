/**
 * Hosted YouTube Event EDs that belong inside a chapter rather than after its
 * final story node. The hosted film is a real event-media route node between
 * two existing story nodes; it is never added to the story catalog.
 */
export interface RelocatedEventEd {
  chapter: string;
  /** Story node immediately before the hosted ED in the reading flow. */
  beforeKey: string;
  /** Story node that follows the hosted ED on ended/skip. */
  afterKey: string;
  /** What the ordinary chapter-end media slot offers after the last node. */
  endOffer: 'finale' | 'none';
}

export const RELOCATED_EVENT_EDS: readonly RelocatedEventEd[] = [
  {
    chapter: 'EP. 15.9 Quantum Fluctuation',
    beforeKey: '-77-a-46.txt',
    afterKey: '-77-a-46-postcredits.txt',
    endOffer: 'finale',
  },
  {
    chapter: 'EP. 15.3 Zero Charge',
    beforeKey: '-70-a-22.txt',
    afterKey: '-70-e-1.txt',
    endOffer: 'none',
  },
];

export function relocatedEventEdForChapter(
  chapterName: string,
): RelocatedEventEd | undefined {
  return RELOCATED_EVENT_EDS.find((position) => position.chapter === chapterName);
}
