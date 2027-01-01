/**
 * Minimal IndexedDB wrapper. All user media and local project copies live here,
 * never on the server.
 */
const DB_NAME = "motionforge-studio";
const DB_VERSION = 1;

export type StoreName = "media" | "projects" | "prefs";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB is not available in this browser"));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("media")) {
        const s = db.createObjectStore("media", { keyPath: "id" });
        s.createIndex("createdAt", "createdAt");
      }
      if (!db.objectStoreNames.contains("projects")) {
        const s = db.createObjectStore("projects", { keyPath: "id" });
        s.createIndex("updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains("prefs")) {
        db.createObjectStore("prefs", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open local storage"));
  });
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("Local storage error"));
      }),
  );
}

export const idb = {
  get<T>(store: StoreName, key: string): Promise<T | undefined> {
    return tx<T | undefined>(store, "readonly", (s) => s.get(key) as IDBRequest<T | undefined>);
  },
  getAll<T>(store: StoreName): Promise<T[]> {
    return tx<T[]>(store, "readonly", (s) => s.getAll() as IDBRequest<T[]>);
  },
  put<T>(store: StoreName, value: T): Promise<void> {
    return tx<IDBValidKey>(store, "readwrite", (s) => s.put(value)).then(() => undefined);
  },
  delete(store: StoreName, key: string): Promise<void> {
    return tx<undefined>(store, "readwrite", (s) => s.delete(key)).then(() => undefined);
  },
  clear(store: StoreName): Promise<void> {
    return tx<undefined>(store, "readwrite", (s) => s.clear()).then(() => undefined);
  },
  /** Estimate storage usage if the browser supports it. */
  async estimate(): Promise<{ usage: number; quota: number } | null> {
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
    }
    return null;
  },
  isQuotaError(err: unknown): boolean {
    return !!err && typeof err === "object" && "name" in err && (err as { name: string }).name === "QuotaExceededError";
  },
};
