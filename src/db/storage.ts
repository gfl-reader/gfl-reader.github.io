/**
 * Durable on-device key-value storage.
 *
 * IndexedDB is the primary store, but every write is also mirrored into
 * localStorage synchronously. Browsers may evict IndexedDB or local storage
 * independently (private mode, storage pressure, "clear site data"), so keeping
 * two copies and requesting persistent storage makes accidental loss much less
 * likely. Reads prefer IndexedDB and fall back to the mirror.
 */

const DATABASE_NAME = 'gfstory';
const DATABASE_VERSION = 1;
const STORE_NAME = 'kv';
const MIRROR_PREFIX = 'gfstory:';

function mirrorKey(key: string) {
  return `${MIRROR_PREFIX}${key}`;
}

function readMirror<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(mirrorKey(key));
    return raw === null ? undefined : JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function writeMirror(key: string, value: unknown) {
  try {
    localStorage.setItem(mirrorKey(key), JSON.stringify(value));
  } catch {
    // Quota exceeded or storage disabled: IndexedDB is still the primary copy.
  }
}

function removeMirror(key: string) {
  try {
    localStorage.removeItem(mirrorKey(key));
  } catch {
    // Ignore.
  }
}

let databasePromise: Promise<IDBDatabase | null> | undefined;

function openDatabase(): Promise<IDBDatabase | null> {
  if (databasePromise) {
    return databasePromise;
  }
  databasePromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return databasePromise;
}

async function runRequest<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) {
    return undefined;
  }
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, mode);
      const request = action(transaction.objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(undefined);
      transaction.onabort = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

let persistenceRequest: Promise<boolean> | undefined;

/**
 * Asks the browser to keep this origin's storage instead of treating it as
 * best-effort data. Must be called from a user gesture on some browsers, but
 * is harmless to call at startup on the others.
 */
export function requestPersistentStorage(): Promise<boolean> {
  if (!persistenceRequest) {
    persistenceRequest = (async () => {
      try {
        if (!navigator.storage?.persist) {
          return false;
        }
        if (await navigator.storage.persisted?.()) {
          return true;
        }
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    })();
  }
  return persistenceRequest;
}

export const storage = {
  /**
   * Reads a value. Prefers IndexedDB and falls back to the localStorage mirror
   * (e.g. when IndexedDB was evicted or is unavailable in private mode).
   */
  async get<T>(key: string): Promise<T | undefined> {
    const stored = await runRequest('readonly', (store) => store.get(key));
    if (stored !== undefined) {
      writeMirror(key, stored);
      return stored as T;
    }
    return readMirror<T>(key);
  },

  /**
   * Reads the mirror synchronously, for the first render before IndexedDB has
   * answered.
   */
  getCached<T>(key: string): T | undefined {
    return readMirror<T>(key);
  },

  async set<T>(key: string, value: T): Promise<void> {
    // Mirror first: it is synchronous, so a page close right after this call
    // still keeps the value.
    writeMirror(key, value);
    await runRequest('readwrite', (store) => store.put(value, key));
    requestPersistentStorage().catch(() => { /* persistence is best effort */ });
  },

  async remove(key: string): Promise<void> {
    removeMirror(key);
    await runRequest('readwrite', (store) => store.delete(key));
  },
};
