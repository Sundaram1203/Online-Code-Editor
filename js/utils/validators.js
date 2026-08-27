import { extensionOf } from './helpers.js';

export const SUPPORTED_EXTENSIONS = ['js', 'mjs', 'html', 'htm', 'css', 'json', 'txt', 'md'];
export const RUNNABLE_EXTENSIONS = ['js', 'mjs', 'html', 'htm'];
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB per file

const NAME_PATTERN = /^[a-zA-Z0-9._-]{1,60}$/;

/**
 * @returns {{ok: boolean, reason?: string}}
 */
export function validateFileName(name, existingNames = []) {
  const trimmed = (name ?? '').trim();

  if (!trimmed) return { ok: false, reason: 'Enter a file name.' };
  if (!NAME_PATTERN.test(trimmed)) {
    return { ok: false, reason: 'Use letters, numbers, dots, dashes and underscores only.' };
  }
  if (trimmed.startsWith('.')) return { ok: false, reason: 'File names cannot start with a dot.' };
  if (!extensionOf(trimmed)) return { ok: false, reason: 'Add an extension, for example .js' };
  if (!SUPPORTED_EXTENSIONS.includes(extensionOf(trimmed))) {
    return { ok: false, reason: `Supported types: ${SUPPORTED_EXTENSIONS.join(', ')}` };
  }
  if (existingNames.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
    return { ok: false, reason: 'A file with that name already exists.' };
  }
  return { ok: true };
}

export const isSupportedFile = (name) => SUPPORTED_EXTENSIONS.includes(extensionOf(name));
export const isRunnable = (name) => RUNNABLE_EXTENSIONS.includes(extensionOf(name));
export const isHtmlFile = (name) => ['html', 'htm'].includes(extensionOf(name));

/** Ensures an imported name does not collide with the current project. */
export function uniqueName(name, existingNames = []) {
  if (!existingNames.includes(name)) return name;
  const dot = name.lastIndexOf('.');
  const base = dot === -1 ? name : name.slice(0, dot);
  const ext = dot === -1 ? '' : name.slice(dot);

  let counter = 1;
  let candidate = `${base}-${counter}${ext}`;
  while (existingNames.includes(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}${ext}`;
  }
  return candidate;
}
