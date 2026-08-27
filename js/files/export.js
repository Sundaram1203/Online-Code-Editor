/**
 * export.js — everything leaves the browser as a Blob download.
 *
 * No server is involved: a Blob is created in memory, handed a temporary
 * object URL, and clicked. The URL is revoked once the download starts.
 */
import { downloadText, extensionOf } from '../utils/helpers.js';

const MIME = {
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  md: 'text/markdown',
  txt: 'text/plain',
};

const mimeFor = (name) => MIME[extensionOf(name)] ?? 'text/plain';

export function downloadFile(file) {
  downloadText(file.name, file.content, mimeFor(file.name));
}

/** Browsers throttle rapid downloads, so files are released one at a time. */
export async function downloadAll(files, { gap = 350 } = {}) {
  for (const file of files) {
    downloadFile(file);
    await new Promise((resolve) => setTimeout(resolve, gap));
  }
  return files.length;
}

export function exportProjectJson(files, { name = 'devpad-project.json' } = {}) {
  const payload = {
    application: 'DevPad',
    version: 1,
    exportedAt: new Date().toISOString(),
    files: files.map(({ name: fileName, content, createdAt }) => ({ name: fileName, content, createdAt })),
  };
  downloadText(name, JSON.stringify(payload, null, 2), 'application/json');
  return payload.files.length;
}
