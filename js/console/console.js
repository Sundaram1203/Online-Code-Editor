/**
 * console.js — the developer console panel.
 *
 * Rows are appended directly (no full re-render), level filtering is done
 * with a `hidden` attribute so filtering never rebuilds the list, and the
 * scroll position sticks to the bottom only when the user is already there.
 */
import { renderValue, renderTable, valueToText } from './formatter.js';
import { timestamp, formatDuration } from '../utils/helpers.js';

const LEVEL_LABEL = { log: 'log', info: 'info', warn: 'warn', error: 'error', system: 'sys', result: 'ok' };
const FILTER_GROUP = { log: 'log', info: 'log', system: 'log', result: 'log', warn: 'warn', error: 'error' };

export class ConsolePanel {
  #rows = [];
  #filters = new Set(['log', 'warn', 'error']);
  #errorCount = 0;

  constructor({ root, badge, emptyState, onErrorClick }) {
    this.root = root;
    this.badge = badge;
    this.emptyState = emptyState;
    this.onErrorClick = onErrorClick;
    this.root.classList.add('is-empty');
  }

  /* ── writing ─────────────────────────────────────────── */

  write(level, nodes, { text = '' } = {}) {
    const row = document.createElement('div');
    row.className = `log-row log-row--${level}`;
    row.dataset.level = FILTER_GROUP[level] ?? 'log';

    const time = document.createElement('span');
    time.className = 'log-row__time';
    time.textContent = timestamp();

    const badge = document.createElement('span');
    badge.className = 'log-row__level';
    badge.textContent = LEVEL_LABEL[level] ?? level;

    const body = document.createElement('span');
    body.className = 'log-row__body';
    nodes.forEach((node) => body.append(node));

    row.append(time, badge, body);
    row.hidden = !this.#filters.has(row.dataset.level);

    const stickToBottom = this.#isScrolledToBottom();
    this.root.append(row);
    this.#rows.push({ row, level, text: text || body.textContent, time: time.textContent });
    this.root.classList.remove('is-empty');
    if (stickToBottom) this.scrollToBottom();
  }

  /** Handles a message posted by the sandbox. */
  handle(message) {
    if (message.type === 'table') {
      this.write('log', [renderTable(message.table)], { text: '[table]' });
      return;
    }
    if (message.type === 'error') {
      this.#writeError(message.error);
      return;
    }
    if (message.type !== 'log') return;

    const nodes = message.values.map((value) => renderValue(value, { quoted: value.t !== 'string' }));
    const text = message.values.map(valueToText).join(' ');
    this.write(message.level, nodes, { text });
  }

  #writeError(error) {
    this.#errorCount += 1;
    const nodes = [];

    const heading = document.createElement('span');
    heading.append(document.createTextNode(`${error.name}: ${error.message}`));
    nodes.push(heading);

    if (error.line) {
      const link = document.createElement('span');
      link.className = 'error-link';
      link.textContent = `Line ${error.line}${error.column ? `, Col ${error.column}` : ''}`;
      link.title = 'Jump to this line';
      link.addEventListener('click', () => this.onErrorClick?.(error.line));
      nodes.push(document.createTextNode('  '), link);
    }

    if (error.stack) {
      const stack = document.createElement('span');
      stack.className = 'v-stack';
      stack.textContent = error.stack;
      nodes.push(stack);
    }

    this.write('error', nodes, { text: `${error.name}: ${error.message}` });
    this.#updateBadge();
  }

  /** The "— finished in 12.4 ms" rule under each run. */
  summary({ duration, errors = 0, stopped = false, timedOut = false }) {
    const row = document.createElement('div');
    row.className = `exec-summary${errors || timedOut ? ' is-error' : ''}`;

    const label = document.createElement('span');
    if (stopped) label.textContent = 'Execution stopped';
    else if (timedOut) label.textContent = 'Execution timed out';
    else label.textContent = errors ? `Finished with ${errors} error${errors > 1 ? 's' : ''}` : 'Finished';

    const value = document.createElement('strong');
    value.textContent = formatDuration(duration);

    row.append(label, value, Object.assign(document.createElement('span'), { className: 'exec-summary__rule' }));
    this.root.append(row);
    this.root.classList.remove('is-empty');
    this.#rows.push({ row, level: 'system', text: `${label.textContent} in ${value.textContent}`, time: timestamp() });
    this.scrollToBottom();
  }

  system(text) {
    this.write('system', [document.createTextNode(text)], { text });
  }

  /* ── controls ────────────────────────────────────────── */

  clear() {
    this.#rows.forEach(({ row }) => row.remove());
    this.root.querySelectorAll('.exec-summary').forEach((row) => row.remove());
    this.#rows = [];
    this.#errorCount = 0;
    this.root.classList.add('is-empty');
    this.#updateBadge();
  }

  setFilter(level, enabled) {
    if (enabled) this.#filters.add(level);
    else this.#filters.delete(level);
    this.#rows.forEach(({ row }) => {
      if (row.dataset.level) row.hidden = !this.#filters.has(row.dataset.level);
    });
  }

  toText() {
    return this.#rows.map(({ time, level, text }) => `[${time}] [${level.toUpperCase()}] ${text}`).join('\n');
  }

  get isEmpty() { return this.#rows.length === 0; }
  get errorCount() { return this.#errorCount; }

  scrollToBottom() { this.root.scrollTop = this.root.scrollHeight; }

  #isScrolledToBottom() {
    const { scrollTop, scrollHeight, clientHeight } = this.root;
    return scrollHeight - scrollTop - clientHeight < 40;
  }

  #updateBadge() {
    if (!this.badge) return;
    this.badge.textContent = String(this.#errorCount);
    this.badge.hidden = this.#errorCount === 0;
  }
}
