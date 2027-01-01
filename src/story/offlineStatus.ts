import { offlineChapters, offlineSlotByteProgress } from './offlineState';
import { atomicUnitsForKey } from './offlineSlots';
import { formatDownloadSize } from './offlineSizes';

export type SlotOfflineStatus = 'saving' | 'saved' | 'error' | undefined;

/** Derived status: a composite slot is saved only when all its units are. */
export function slotOfflineStatus(slotKey: string): SlotOfflineStatus {
  const units = atomicUnitsForKey(slotKey);
  if (units.length === 0) {
    return undefined;
  }
  const states = units.map((unit) => offlineChapters[unit]);
  if (states.some((state) => state?.status === 'saving')) {
    return 'saving';
  }
  if (states.every((state) => state?.status === 'saved')) {
    return 'saved';
  }
  if (states.some((state) => state?.status === 'error')) {
    return 'error';
  }
  return undefined;
}

export function slotIsFullySaved(slotKey: string): boolean {
  return slotOfflineStatus(slotKey) === 'saved';
}

/** Whether at least one atomic unit of the slot is explicitly saved. */
export function slotHasSavedUnits(slotKey: string): boolean {
  return atomicUnitsForKey(slotKey)
    .some((unit) => offlineChapters[unit]?.status === 'saved');
}

/** Aggregate progress across a slot's atomic units ("x MB/y MB" while byte-sized). */
export function slotOfflineProgress(slotKey: string): string | undefined {
  const byteProgress = offlineSlotByteProgress[slotKey];
  if (byteProgress) {
    return `${formatDownloadSize(byteProgress.done)}/${formatDownloadSize(byteProgress.total)}`;
  }
  const units = atomicUnitsForKey(slotKey);
  // A parent/child button overlaps an active download click (e.g. Download all
  // while one arc is saving): show that click's deduplicated byte total, not a
  // sum of per-unit totals that double-counts shared assets. Prefer the active
  // click sharing the most units when multiple operations overlap.
  const overlappingKeys = Object.keys(offlineSlotByteProgress).filter((key) => {
    const active = offlineSlotByteProgress[key];
    return active?.units?.some((unit) => units.includes(unit)) ?? false;
  });
  if (overlappingKeys.length > 0) {
    let bestKey = overlappingKeys[0];
    let bestScore = -1;
    overlappingKeys.forEach((key) => {
      const active = offlineSlotByteProgress[key];
      const score = active?.units?.reduce(
        (count, unit) => count + (units.includes(unit) ? 1 : 0),
        0,
      ) ?? 0;
      if (score >= bestScore) {
        bestScore = score;
        bestKey = key;
      }
    });
    const active = offlineSlotByteProgress[bestKey];
    if (active) {
      return `${formatDownloadSize(active.done)}/${formatDownloadSize(active.total)}`;
    }
  }
  let byteDone = 0;
  let byteTotal = 0;
  let byteSaving = false;
  let byteKnown = false;
  units.forEach((unit) => {
    const state = offlineChapters[unit];
    if (!state) {
      return;
    }
    if (state.status === 'saving' && typeof state.bytesTotal === 'number') {
      byteSaving = true;
      byteKnown = true;
      byteDone += state.bytesDone ?? 0;
      byteTotal += state.bytesTotal;
    } else if (state.status === 'saved' && typeof state.bytes === 'number') {
      // Units already completed during an in-flight step must keep counting
      // instead of dropping out and snapping the total back to 0 B.
      byteDone += state.bytes;
      byteTotal += state.bytes;
      byteKnown = true;
    } else if (state.status === 'error' && typeof state.bytesTotal === 'number') {
      byteTotal += state.bytesTotal;
      byteKnown = true;
    }
  });
  if (byteSaving && byteKnown && byteTotal > 0) {
    return `${formatDownloadSize(byteDone)}/${formatDownloadSize(byteTotal)}`;
  }
  let done = 0;
  let total = 0;
  let anySaving = false;
  units.forEach((unit) => {
    const state = offlineChapters[unit];
    if (!state) {
      return;
    }
    if (state.status === 'saved') {
      done += state.total;
      total += state.total;
    } else if (state.status === 'saving') {
      anySaving = true;
      done += state.done;
      total += state.total;
    } else if (state.status === 'error') {
      total += state.total;
    }
  });
  if (!anySaving && total === 0) {
    return undefined;
  }
  return `${done}/${total}`;
}
