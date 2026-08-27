/**
 * theme.js — dark/light switching, persisted through the preferences store.
 */
import * as state from '../state.js';

const applyToDocument = (theme) => {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme === 'dark' ? 'dark light' : 'light dark');
};

export function initTheme() {
  applyToDocument(state.getPreferences().theme);
  state.on('preference:theme', applyToDocument);
}

export function toggleTheme() {
  const next = state.getPreferences().theme === 'dark' ? 'light' : 'dark';
  state.setPreference('theme', next);
  return next;
}

/** Used only on a first visit, before any preference has been stored. */
export const systemTheme = () =>
  window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
