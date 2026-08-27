/**
 * import.js — brings files in from the user's machine using the File API.
 *
 * Two entry points: the hidden <input type="file"> and drag-and-drop onto
 * the window. Both funnel into `importFiles` so validation lives in one place.
 */
import { isSupportedFile, MAX_IMPORT_BYTES, SUPPORTED_EXTENSIONS } from '../utils/validators.js';
import { addFile } from './fileManager.js';

const readAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error(`Could not read ${file.name}`));
    reader.readAsText(file);
  });

/**
 * @param {FileList|File[]} fileList
 * @returns {Promise<{added: object[], skipped: {name: string, reason: string}[]}>}
 */
export async function importFiles(fileList) {
  const added = [];
  const skipped = [];

  for (const file of [...fileList]) {
    if (!isSupportedFile(file.name)) {
      skipped.push({ name: file.name, reason: `Unsupported type — DevPad accepts ${SUPPORTED_EXTENSIONS.join(', ')}` });
      continue;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      skipped.push({ name: file.name, reason: 'Larger than the 2 MB import limit' });
      continue;
    }
    try {
      const content = await readAsText(file);
      added.push(addFile(file.name, content));
    } catch (error) {
      skipped.push({ name: file.name, reason: error.message });
    }
  }

  return { added, skipped };
}

/** Reads a project export (.json) back into an array of files. */
export async function readProjectJson(file) {
  const text = await readAsText(file);
  const data = JSON.parse(text);
  const files = Array.isArray(data) ? data : data.files;

  if (!Array.isArray(files) || !files.length) {
    throw new Error('That file does not contain a DevPad project.');
  }
  return files
    .filter((entry) => entry?.name && typeof entry.content === 'string')
    .map(({ name, content, createdAt }) => ({ name, content, createdAt }));
}

/**
 * Wires window-level drag and drop.
 * @param {{overlay: HTMLElement, onDrop: (files: FileList) => void}} options
 */
export function initDragAndDrop({ overlay, onDrop }) {
  let depth = 0;

  const show = () => { overlay.hidden = false; };
  const hide = () => { depth = 0; overlay.hidden = true; };

  window.addEventListener('dragenter', (event) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    depth += 1;
    show();
  });

  window.addEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('dragleave', () => {
    depth -= 1;
    if (depth <= 0) hide();
  });

  window.addEventListener('drop', (event) => {
    if (!event.dataTransfer?.files?.length) return hide();
    event.preventDefault();
    hide();
    onDrop(event.dataTransfer.files);
  });
}
