/* eslint-env worker */
/**
 * worker.js — the sandbox where user code actually runs.
 *
 * A Web Worker has no DOM, no window and no access to the page, so user
 * code cannot touch the editor, its storage or the document. Console calls
 * are intercepted, serialised into plain structures and posted back to the
 * main thread. A fresh worker is created for every run, which also means
 * variables never leak between executions.
 */

const MAX_DEPTH = 5;
const MAX_ITEMS = 100;
const MAX_STRING = 10000;

/* ── value serialisation ────────────────────────────────── */

function describe(value) {
  if (Array.isArray(value)) return `Array(${value.length})`;
  return value?.constructor?.name || 'Object';
}

function serialize(value, depth = 0, seen = new WeakSet()) {
  const type = typeof value;

  if (value === null) return { t: 'null' };
  if (type === 'undefined') return { t: 'undefined' };
  if (type === 'string') {
    return { t: 'string', v: value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value };
  }
  if (type === 'number') return { t: 'number', v: Object.is(value, -0) ? '-0' : String(value) };
  if (type === 'boolean') return { t: 'boolean', v: String(value) };
  if (type === 'bigint') return { t: 'bigint', v: `${value}n` };
  if (type === 'symbol') return { t: 'symbol', v: value.toString() };
  if (type === 'function') {
    return { t: 'function', v: `ƒ ${value.name || '(anonymous)'}()` };
  }

  if (value instanceof Error) {
    return { t: 'error', name: value.name, message: value.message, stack: cleanStack(value.stack) };
  }
  if (value instanceof Date) return { t: 'date', v: value.toISOString() };
  if (value instanceof RegExp) return { t: 'regexp', v: value.toString() };

  if (seen.has(value)) return { t: 'circular' };
  if (depth >= MAX_DEPTH) return { t: 'deep', v: describe(value) };
  seen.add(value);

  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map((item) => serialize(item, depth + 1, seen));
    return { t: 'array', size: value.length, items, truncated: value.length > MAX_ITEMS };
  }

  if (value instanceof Map) {
    const entries = [...value.entries()].slice(0, MAX_ITEMS).map(([key, item]) => [
      serialize(key, depth + 1, seen),
      serialize(item, depth + 1, seen),
    ]);
    return { t: 'map', size: value.size, entries, truncated: value.size > MAX_ITEMS };
  }

  if (value instanceof Set) {
    const items = [...value.values()].slice(0, MAX_ITEMS).map((item) => serialize(item, depth + 1, seen));
    return { t: 'set', size: value.size, items, truncated: value.size > MAX_ITEMS };
  }

  if (typeof value.then === 'function') return { t: 'promise', v: 'Promise' };

  const entries = Object.entries(value)
    .slice(0, MAX_ITEMS)
    .map(([key, item]) => [key, serialize(item, depth + 1, seen)]);
  return { t: 'object', ctor: describe(value), size: entries.length, entries };
}

function preview(value) {
  const type = typeof value;
  if (value === null) return 'null';
  if (type === 'undefined') return 'undefined';
  if (type === 'string') return value.length > 80 ? `${value.slice(0, 80)}…` : value;
  if (type === 'object') return Array.isArray(value) ? `Array(${value.length})` : describe(value);
  if (type === 'function') return `ƒ ${value.name || ''}`;
  return String(value);
}

function cleanStack(stack = '') {
  return String(stack)
    .split('\n')
    .filter((line) => !line.includes('worker.js') && !line.includes('blob:'))
    .slice(0, 6)
    .join('\n');
}

/**
 * Chrome/Firefox report positions inside `new Function` bodies with a fixed
 * offset caused by the generated wrapper. Subtracting it gives a line number
 * that lines up with what the user sees in the editor.
 */
const LINE_OFFSET = 3;

function locate(error) {
  const stack = String(error?.stack ?? '');
  const match = stack.match(/<anonymous>:(\d+):(\d+)/) || stack.match(/eval[^\n]*?:(\d+):(\d+)/);
  if (!match) return {};
  const line = Number(match[1]) - LINE_OFFSET;
  return line > 0 ? { line, column: Number(match[2]) } : {};
}

/* ── console bridge ─────────────────────────────────────── */

const send = (message) => self.postMessage({ ...message, time: Date.now() });

function emit(level, args) {
  send({ type: 'log', level, values: args.map((arg) => serialize(arg)) });
}

function toTable(data, columns) {
  const rows = [];
  const keys = new Set();
  const entries = data instanceof Map ? [...data.entries()] : Object.entries(data ?? {});

  entries.forEach(([index, row]) => {
    const cells = {};
    if (row !== null && typeof row === 'object') {
      Object.entries(row).forEach(([key, cell]) => {
        if (columns && !columns.includes(key)) return;
        keys.add(key);
        cells[key] = preview(cell);
      });
    } else {
      keys.add('Value');
      cells.Value = preview(row);
    }
    rows.push({ index: String(index), cells });
  });

  return { columns: [...keys], rows };
}

const timers = new Map();
const counters = new Map();

self.console = {
  log: (...args) => emit('log', args),
  info: (...args) => emit('info', args),
  warn: (...args) => emit('warn', args),
  error: (...args) => emit('error', args),
  debug: (...args) => emit('log', args),
  trace: (...args) => emit('log', args),
  dir: (...args) => emit('log', args),
  table: (data, columns) => {
    if (data === null || typeof data !== 'object') return emit('log', [data]);
    send({ type: 'table', level: 'log', table: toTable(data, columns) });
  },
  group: (...args) => emit('log', args),
  groupEnd: () => {},
  assert: (condition, ...args) => {
    if (!condition) emit('error', ['Assertion failed:', ...args]);
  },
  count: (label = 'default') => {
    const next = (counters.get(label) ?? 0) + 1;
    counters.set(label, next);
    emit('log', [`${label}: ${next}`]);
  },
  time: (label = 'default') => timers.set(label, performance.now()),
  timeEnd: (label = 'default') => {
    const start = timers.get(label);
    if (start === undefined) return emit('warn', [`Timer "${label}" does not exist`]);
    timers.delete(label);
    emit('log', [`${label}: ${(performance.now() - start).toFixed(2)} ms`]);
  },
};

/* ── error capture ──────────────────────────────────────── */

const reportError = (error) => {
  const payload =
    error instanceof Error
      ? { name: error.name, message: error.message, stack: cleanStack(error.stack), ...locate(error) }
      : { name: 'Error', message: preview(error) };
  send({ type: 'error', error: payload });
};

self.addEventListener('error', (event) => {
  event.preventDefault();
  reportError(event.error ?? new Error(event.message));
});

self.addEventListener('unhandledrejection', (event) => {
  event.preventDefault();
  const reason = event.reason;
  reportError(reason instanceof Error ? reason : new Error(`Unhandled rejection: ${preview(reason)}`));
});

/* ── run loop ───────────────────────────────────────────── */

self.onmessage = async ({ data }) => {
  if (data?.type !== 'run') return;

  const started = performance.now();
  try {
    // Wrapping in an async IIFE gives user code top-level await.
    // eslint-disable-next-line no-new-func
    const execute = new Function(`"use strict";return (async () => {\n${data.code}\n})();`);
    await execute();
  } catch (error) {
    reportError(error);
  } finally {
    // Let already-queued microtasks and timers flush before reporting.
    setTimeout(() => send({ type: 'done', duration: performance.now() - started }), 0);
  }
};

send({ type: 'ready' });
