/**
 * autocomplete.js — completion sources for the editor.
 *
 * Combines CodeMirror's JavaScript hinter with words already present in the
 * document plus a curated list of browser + language keywords, so suggestions
 * stay useful even in a fresh file.
 */
const KEYWORDS = [
  'const', 'let', 'var', 'function', 'return', 'class', 'extends', 'super', 'new',
  'if', 'else', 'switch', 'case', 'default', 'for', 'while', 'do', 'break', 'continue',
  'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'delete', 'void',
  'async', 'await', 'yield', 'import', 'export', 'from', 'static', 'get', 'set', 'of', 'in',
];

const GLOBALS = [
  'console.log', 'console.error', 'console.warn', 'console.info', 'console.table',
  'Object.keys', 'Object.values', 'Object.entries', 'Object.assign', 'Object.freeze',
  'Array.from', 'Array.isArray', 'JSON.parse', 'JSON.stringify',
  'Promise.all', 'Promise.allSettled', 'Promise.race', 'Promise.resolve', 'Promise.reject',
  'Math.floor', 'Math.ceil', 'Math.round', 'Math.random', 'Math.max', 'Math.min',
  'setTimeout', 'setInterval', 'clearTimeout', 'queueMicrotask', 'structuredClone',
  'fetch', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Symbol', 'BigInt', 'Number', 'String',
  'Boolean', 'Date', 'RegExp', 'Error', 'TypeError', 'Intl', 'performance.now',
];

const METHODS = [
  'map', 'filter', 'reduce', 'forEach', 'find', 'findIndex', 'some', 'every', 'flat',
  'flatMap', 'includes', 'indexOf', 'slice', 'splice', 'sort', 'reverse', 'join',
  'push', 'pop', 'shift', 'unshift', 'concat', 'at', 'padStart', 'padEnd', 'trim',
  'toUpperCase', 'toLowerCase', 'split', 'replace', 'replaceAll', 'startsWith', 'endsWith',
  'then', 'catch', 'finally', 'json', 'text',
];

const WORD = /[\w$]+/g;
const MAX_SUGGESTIONS = 40;

function documentWords(cm, exclude) {
  const words = new Set();
  const text = cm.getValue();
  for (const match of text.matchAll(WORD)) {
    const word = match[0];
    if (word.length > 2 && word !== exclude) words.add(word);
  }
  return [...words];
}

/** Registers the "devpad" hint helper. Safe to call when CodeMirror is absent. */
export function registerCompletion(CodeMirror) {
  if (!CodeMirror?.registerHelper) return;

  CodeMirror.registerHelper('hint', 'devpad', (cm) => {
    const cursor = cm.getCursor();
    const line = cm.getLine(cursor.line);
    let start = cursor.ch;
    while (start > 0 && /[\w$.]/.test(line.charAt(start - 1))) start -= 1;

    const token = line.slice(start, cursor.ch);
    const afterDot = token.includes('.');
    const needle = afterDot ? token.slice(token.lastIndexOf('.') + 1) : token;

    const pool = afterDot
      ? [...METHODS, ...GLOBALS.filter((entry) => entry.startsWith(token)).map((entry) => entry.slice(token.lastIndexOf('.') + 1))]
      : [...KEYWORDS, ...GLOBALS, ...documentWords(cm, token)];

    const list = [...new Set(pool)]
      .filter((entry) => entry.toLowerCase().startsWith(needle.toLowerCase()) && entry !== needle)
      .sort((a, b) => a.length - b.length || a.localeCompare(b))
      .slice(0, MAX_SUGGESTIONS);

    return {
      list,
      from: CodeMirror.Pos(cursor.line, afterDot ? cursor.ch - needle.length : start),
      to: CodeMirror.Pos(cursor.line, cursor.ch),
    };
  });
}

/** Should typing this character open the completion popup? */
export const shouldAutoTrigger = (text) => /^[A-Za-z_$.]$/.test(text);
