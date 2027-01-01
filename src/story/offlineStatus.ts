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
  let byteDone = 0;
  let byteTotal = 0;
  let byteSaving = false;
  units.forEach((unit) => {
    const state = offlineChapters[unit];
    if (state?.status === 'saving' && typeof state.bytesTotal === 'number') {
      byteSaving = true;
      byteDone += state.bytesDone ?? 0;
      byteTotal += state.bytesTotal;
    }
  });
  if (byteSaving && byteTotal > 0) {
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
