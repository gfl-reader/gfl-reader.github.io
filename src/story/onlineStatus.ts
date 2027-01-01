import { ref } from 'vue';

function readOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Reactive navigator offline state for YouTube buttons and media overlays. */
export const offlineMode = ref(readOffline());

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => {
    offlineMode.value = false;
  });
  window.addEventListener('offline', () => {
    offlineMode.value = true;
  });
}

export function isOfflineNow(): boolean {
  return readOffline() || offlineMode.value;
}
