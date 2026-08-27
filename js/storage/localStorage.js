/**
 * localStorage.js — small, synchronous preferences store.
 *
 * Only user settings live here (theme, font size, layout). Project files go
 * to IndexedDB, which handles larger, structured data far better.
 */
import { DEFAULT_PREFERENCES } from '../state.js';

const KEY = 'devpad:preferences:v1';

const available = (() => {
  try {
    const probe = '__devpad__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false; // Safari private mode, disabled storage, etc.
  }
})();

export function loadPreferences() {
  if (!available) return { ...DEFAULT_PREFERENCES };
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...DEFAULT_PREFERENCES, ...stored };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(preferences) {
  if (!available) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export function clearPreferences() {
  if (available) localStorage.removeItem(KEY);
}

export const preferencesAvailable = available;
