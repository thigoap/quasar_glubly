/**
 * Tiny typed IndexedDB wrapper for the local-first store.
 *
 * Database: `glubly-local` (version 1)
 * - `water_entries` (keyPath: id)
 * - `preferences`   (keyPath: id) — singleton with id `preferences`
 * - `meta`          (keyPath: key) — sync metadata
 */
export const DB_NAME = 'glubly-local';
export const DB_VERSION = 1;

export const STORE_ENTRIES = 'water_entries';
export const STORE_PREFERENCES = 'preferences';
export const STORE_META = 'meta';

let databasePromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available on this platform'));
  }
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_ENTRIES)) {
          const entriesStore = database.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
          entriesStore.createIndex('ownerId', 'ownerId', { unique: false });
        }
        if (!database.objectStoreNames.contains(STORE_PREFERENCES)) {
          database.createObjectStore(STORE_PREFERENCES, { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains(STORE_META)) {
          database.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open local database'));
      request.onblocked = () =>
        reject(new Error('Local database upgrade is blocked by another tab'));
    });
  }
  return databasePromise;
}

/** Closes and forgets the cached connection. Useful for tests and teardown. */
export async function closeDatabase(): Promise<void> {
  if (databasePromise) {
    const database = await databasePromise.catch(() => null);
    database?.close();
    databasePromise = null;
  }
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionToPromise(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** Runs a read/write single-store transaction and resolves with the request result. */
export async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, mode);
  const done = transactionToPromise(transaction);
  const request = operation(transaction.objectStore(storeName));
  const result = await requestToPromise(request);
  await done;
  return result;
}

/** Runs a multi-store transaction; awaits every request inside `operations`. */
export async function withTransaction(
  storeNames: string[],
  mode: IDBTransactionMode,
  operations: (transaction: IDBTransaction) => Promise<void>,
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(storeNames, mode);
  const done = transactionToPromise(transaction);
  await operations(transaction);
  await done;
}
