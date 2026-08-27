/**
 * fileManager.js — file operations plus the IndexedDB write-behind.
 *
 * State changes stay synchronous so the UI reacts immediately; persistence
 * happens on a debounced queue so typing never waits on a database write.
 */
import * as state from '../state.js';
import * as db from '../storage/indexedDB.js';
import { debounce } from '../utils/debounce.js';
import { uniqueName } from '../utils/validators.js';
import { STARTER_FILES } from '../templates.js';

const pendingWrites = new Set();
let persistenceFailed = false;

const flush = async () => {
  if (!db.isAvailable() || persistenceFailed) return;
  const ids = [...pendingWrites];
  pendingWrites.clear();

  try {
    await Promise.all(
      ids.map((id) => {
        const file = state.getFile(id);
        return file ? db.putFile(file) : db.deleteFile(id);
      }),
    );
    await db.setMeta('activeId', state.getActiveId());
  } catch (error) {
    persistenceFailed = true;
    console.error('[DevPad] could not persist the project', error);
    state.emit('storage:error', error);
  }
};

const scheduleFlush = debounce(flush, 400);

export function queuePersist(id) {
  pendingWrites.add(id);
  scheduleFlush();
}

export const persistNow = () => {
  scheduleFlush.cancel();
  return flush();
};

/** Loads the saved project, or seeds a starter project on first visit. */
export async function loadProject(preferences) {
  let files = [];
  let activeId = null;

  if (db.isAvailable()) {
    try {
      files = await db.getAllFiles();
      activeId = await db.getMeta('activeId');
    } catch (error) {
      console.warn('[DevPad] falling back to a fresh project', error);
    }
  }

  if (!files.length) {
    files = STARTER_FILES.map((file, index) => ({
      id: `starter_${index}`,
      name: file.name,
      content: file.content,
      savedContent: file.content,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }));
    activeId = files[0].id;
    files.forEach((file) => pendingWrites.add(file.id));
    scheduleFlush();
  }

  files.sort((a, b) => a.createdAt - b.createdAt);
  state.hydrate({ files, activeId, preferences });
  return files;
}

export function addFile(name, content = '') {
  const file = state.createFile({ name: uniqueName(name, state.getFileNames()), content });
  queuePersist(file.id);
  return file;
}

export function renameFile(id, name) {
  const file = state.renameFile(id, name);
  if (file) queuePersist(id);
  return file;
}

export function removeFile(id) {
  const file = state.deleteFile(id);
  if (file) {
    pendingWrites.add(id);
    scheduleFlush();
  }
  return file;
}

export function saveFile(id) {
  const file = state.markSaved(id);
  if (file) queuePersist(id);
  return file;
}

export function saveAll() {
  state.markAllSaved();
  state.getFiles().forEach((file) => pendingWrites.add(file.id));
  return persistNow();
}

export async function resetProject() {
  if (db.isAvailable()) await db.clearFiles();
  pendingWrites.clear();

  const files = STARTER_FILES.map((file, index) => ({
    id: `starter_${Date.now()}_${index}`,
    name: file.name,
    content: file.content,
    savedContent: file.content,
    createdAt: Date.now() + index,
    updatedAt: Date.now(),
  }));

  state.replaceFiles(files, files[0].id);
  files.forEach((file) => pendingWrites.add(file.id));
  await persistNow();
  return files;
}

export async function replaceProject(rawFiles) {
  const files = rawFiles.map((file, index) => ({
    id: file.id ?? `imported_${Date.now()}_${index}`,
    name: file.name,
    content: file.content ?? '',
    savedContent: file.content ?? '',
    createdAt: file.createdAt ?? Date.now() + index,
    updatedAt: Date.now(),
  }));

  state.replaceFiles(files, files[0]?.id ?? null);
  if (db.isAvailable()) await db.replaceAllFiles(files);
  return files;
}
