/**
 * indexedDB.js — persistent project storage.
 *
 * IndexedDB is used instead of localStorage because a project is structured
 * data that can comfortably exceed the ~5 MB string quota, and because writes
 * are asynchronous and therefore never block typing.
 *
 * Schema (database "devpad", version 1):
 *   files → keyPath "id"  { id, name, content, savedContent, createdAt, updatedAt }
 *   meta  → keyPath "key" { key, value }
 */

const DB_NAME = 'devpad';
const DB_VERSION = 1;
const FILES = 'files';
const META = 'meta';

let dbPromise = null;

function openDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FILES)) {
        db.createObjectStore(FILES, { keyPath: 'id' }).createIndex('name', 'name', { unique: false });
      }
      if (!db.objectStoreNames.contains(META)) {
        db.createObjectStore(META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the project database.'));
    request.onblocked = () => reject(new Error('Another DevPad tab is upgrading the database.'));
  });

  return dbPromise;
}

const transact = async (storeName, mode, work) => {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try {
      result = work(store);
    } catch (error) {
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(result?.result ?? result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const isAvailable = () => 'indexedDB' in window;

export const getAllFiles = () => transact(FILES, 'readonly', (store) => store.getAll());

export const putFile = (file) => transact(FILES, 'readwrite', (store) => store.put(structuredCloneSafe(file)));

export const deleteFile = (id) => transact(FILES, 'readwrite', (store) => store.delete(id));

export const clearFiles = () => transact(FILES, 'readwrite', (store) => store.clear());

export async function replaceAllFiles(files) {
  await clearFiles();
  await Promise.all(files.map(putFile));
}

export async function getMeta(key, fallback = null) {
  const record = await transact(META, 'readonly', (store) => store.get(key));
  return record?.value ?? fallback;
}

export const setMeta = (key, value) => transact(META, 'readwrite', (store) => store.put({ key, value }));

export async function estimateUsage() {
  if (!navigator.storage?.estimate) return null;
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return { usage, quota };
  } catch {
    return null;
  }
}

/** IndexedDB cannot store proxies or class instances — keep records plain. */
function structuredCloneSafe(file) {
  const { id, name, content, savedContent, createdAt, updatedAt } = file;
  return { id, name, content, savedContent, createdAt, updatedAt };
}
