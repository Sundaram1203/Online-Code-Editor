/**
 * syntax.js — maps a file name to a CodeMirror mode and exposes the
 * token colours as a named theme ("devpad") that reads its palette from
 * the CSS custom properties in variables.css.
 */
import { extensionOf } from '../utils/helpers.js';

const MODES = {
  js: { name: 'javascript', json: false },
  mjs: { name: 'javascript', json: false },
  json: { name: 'javascript', json: true },
  html: 'htmlmixed',
  htm: 'htmlmixed',
  css: 'css',
  md: 'text/plain',
  txt: 'text/plain',
};

export const THEME_NAME = 'devpad';

export const modeFor = (fileName) => MODES[extensionOf(fileName)] ?? 'text/plain';

/** True when the loaded CodeMirror build actually has the mode we want. */
export function modeAvailable(mode) {
  const name = typeof mode === 'string' ? mode : mode?.name;
  return Boolean(window.CodeMirror?.modes?.[name] || window.CodeMirror?.mimeModes?.[name]);
}
