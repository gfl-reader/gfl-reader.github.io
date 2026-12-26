import { eventMediaByKey, type EventMediaLink } from './eventMedia';
import { navigation } from './navigation';

/**
 * True when this event ED closes its chapter rather than continuing inside
 * it. Quantum Fluctuation's midpoint ED continues to Post-credits in the same
 * chapter, and a multi-ED chapter chains to its next ED first.
 */
export default function eventMediaEndsChapter(
  media: EventMediaLink | undefined,
  nextKey: string | undefined,
): boolean {
  if (!media || media.kind !== 'song') {
    return false;
  }
  const chapter = navigation.chapterOrder.find((entry) => entry.name === media.chapter);
  if (!chapter) {
    return false;
  }
  if (!nextKey) {
    return true;
  }
  const nextMedia = eventMediaByKey(nextKey);
  if (nextMedia) {
    return nextMedia.chapter !== media.chapter;
  }
  const nextEntry = navigation.getEntry(nextKey)
    ?? navigation.getEntry(navigation.storyStartKey(nextKey));
  return !nextEntry || nextEntry.chapter !== chapter;
}
