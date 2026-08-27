/** Small, dependency-free helpers shared across modules. */

export const uid = (prefix = 'f') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function extensionOf(name = '') {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

const LANGUAGES = {
  js: 'JavaScript',
  mjs: 'JavaScript',
  json: 'JSON',
  html: 'HTML',
  htm: 'HTML',
  css: 'CSS',
  md: 'Markdown',
  txt: 'Plain text',
};

export const languageOf = (name) => LANGUAGES[extensionOf(name)] ?? 'Plain text';

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const byteSize = (text = '') => new Blob([text]).size;

export function formatDuration(ms = 0) {
  if (ms < 1) return `${ms.toFixed(2)} ms`;
  if (ms < 1000) return `${ms.toFixed(1)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function timestamp(date = new Date()) {
  const pad = (n, size = 2) => String(n).padStart(size, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

/** Triggers a browser download from an in-memory string. No server involved. */
export function downloadText(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Revoke on the next tick so Safari has time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API needs a secure context; fall back to a hidden textarea.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand?.('copy') ?? false;
    area.remove();
    return ok;
  }
}

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const isMac = () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** Turns "Ctrl+Shift+S" into the symbols the platform actually uses. */
export function prettyShortcut(combo) {
  if (!combo) return '';
  return isMac()
    ? combo.replace(/Ctrl/g, '⌘').replace(/Shift/g, '⇧').replace(/Alt/g, '⌥').replace(/\+/g, ' ')
    : combo.replace(/\+/g, ' ');
}

/** Fuzzy subsequence match used by the command palette. Returns a score or -1. */
export function fuzzyScore(haystack, needle) {
  if (!needle) return 0;
  const target = haystack.toLowerCase();
  const query = needle.toLowerCase();
  let score = 0;
  let cursor = 0;
  let streak = 0;

  for (const char of query) {
    const index = target.indexOf(char, cursor);
    if (index === -1) return -1;
    streak = index === cursor ? streak + 1 : 0;
    score += 10 - Math.min(index - cursor, 8) + streak * 3;
    cursor = index + 1;
  }
  return score;
}
