/**
 * state.js — the single source of truth for the project.
 *
 * Every module reads from here and reacts to events instead of talking to
 * each other directly. Nothing in this file touches the DOM or storage.
 */
import { uid, byteSize } from './utils/helpers.js';

/** @typedef {{id:string,name:string,content:string,savedContent:string,createdAt:number,updatedAt:number}} ProjectFile */

export const DEFAULT_PREFERENCES = Object.freeze({
  theme: 'dark',
  fontSize: 14,
  tabSize: 2,
  wordWrap: false,
  autoComplete: true,
  lineNumbers: true,
  clearConsoleOnRun: true,
  executionTimeout: 5000,
  sidebarWidth: 248,
  panelHeight: 240,
  sidebarVisible: true,
  panelVisible: true,
});

const listeners = new Map();

const store = {
  files: /** @type {ProjectFile[]} */ ([]),
  activeId: /** @type {string|null} */ (null),
  preferences: { ...DEFAULT_PREFERENCES },
  isRunning: false,
};

/* ── events ─────────────────────────────────────────────── */

export function on(event, handler) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(handler);
  return () => listeners.get(event)?.delete(handler);
}

export function emit(event, payload) {
  listeners.get(event)?.forEach((handler) => {
    try {
      handler(payload);
    } catch (error) {
      console.error(`[DevPad] listener for "${event}" failed`, error);
    }
  });
}

/* ── reads ──────────────────────────────────────────────── */

export const getFiles = () => store.files;
export const getFile = (id) => store.files.find((file) => file.id === id) ?? null;
export const getActiveFile = () => getFile(store.activeId);
export const getActiveId = () => store.activeId;
export const getPreferences = () => store.preferences;
export const getFileNames = () => store.files.map((file) => file.name);
export const isDirty = (file) => Boolean(file) && file.content !== file.savedContent;
export const hasUnsavedWork = () => store.files.some(isDirty);
export const projectSize = () => store.files.reduce((total, file) => total + byteSize(file.content), 0);
export const isRunning = () => store.isRunning;

/* ── writes ─────────────────────────────────────────────── */

export function createFile({ name, content = '', id = uid(), select = true } = {}) {
  const now = Date.now();
  const file = { id, name, content, savedContent: content, createdAt: now, updatedAt: now };
  store.files.push(file);
  emit('files:changed', store.files);
  if (select) setActiveFile(file.id);
  return file;
}

export function hydrate({ files = [], activeId = null, preferences = {} } = {}) {
  store.files = files.map((file) => ({ ...file, savedContent: file.savedContent ?? file.content }));
  store.preferences = { ...DEFAULT_PREFERENCES, ...preferences };
  store.activeId = files.some((file) => file.id === activeId) ? activeId : (files[0]?.id ?? null);
  emit('files:changed', store.files);
  emit('preferences:changed', store.preferences);
  emit('active:changed', getActiveFile());
}

export function setActiveFile(id) {
  if (store.activeId === id || !getFile(id)) return;
  store.activeId = id;
  emit('active:changed', getActiveFile());
}

export function updateContent(id, content) {
  const file = getFile(id);
  if (!file || file.content === content) return;
  file.content = content;
  file.updatedAt = Date.now();
  emit('file:content', file);
  emit('dirty:changed', file);
}

export function renameFile(id, name) {
  const file = getFile(id);
  if (!file) return null;
  file.name = name;
  file.updatedAt = Date.now();
  emit('files:changed', store.files);
  if (id === store.activeId) emit('active:changed', file);
  return file;
}

export function deleteFile(id) {
  const index = store.files.findIndex((file) => file.id === id);
  if (index === -1) return null;

  const [removed] = store.files.splice(index, 1);
  if (store.activeId === id) {
    store.activeId = store.files[Math.min(index, store.files.length - 1)]?.id ?? null;
    emit('active:changed', getActiveFile());
  }
  emit('files:changed', store.files);
  return removed;
}

export function markSaved(id) {
  const file = getFile(id);
  if (!file) return null;
  file.savedContent = file.content;
  emit('dirty:changed', file);
  return file;
}

export function markAllSaved() {
  store.files.forEach((file) => {
    file.savedContent = file.content;
  });
  emit('dirty:changed', getActiveFile());
}

export function replaceFiles(files, activeId = files[0]?.id ?? null) {
  store.files = files;
  store.activeId = activeId;
  emit('files:changed', store.files);
  emit('active:changed', getActiveFile());
}

export function setPreference(key, value) {
  if (store.preferences[key] === value) return;
  store.preferences[key] = value;
  emit('preferences:changed', store.preferences);
  emit(`preference:${key}`, value);
}

export function setPreferences(patch) {
  Object.entries(patch).forEach(([key, value]) => setPreference(key, value));
}

export function setRunning(running) {
  store.isRunning = running;
  emit('run:state', running);
}
