/**
 * formatter.js — turns the plain structures posted by the sandbox into DOM.
 *
 * Everything is built with createElement/textContent, never innerHTML, so a
 * string logged by user code can't inject markup into the app.
 */

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const punct = (text) => el('span', 'v-punct', text);

/** One-line summary shown next to a collapsed tree. */
function previewOf(value) {
  switch (value.t) {
    case 'array':
      return `Array(${value.size})`;
    case 'object':
      return value.ctor === 'Object'
        ? `{${value.entries.slice(0, 3).map(([key]) => key).join(', ')}${value.entries.length > 3 ? ', …' : ''}}`
        : `${value.ctor} {…}`;
    case 'map':
      return `Map(${value.size})`;
    case 'set':
      return `Set(${value.size})`;
    default:
      return '';
  }
}

function renderPrimitive(value, { quoted }) {
  switch (value.t) {
    case 'string':
      return el('span', 'v-string', quoted ? `"${value.v}"` : value.v);
    case 'number':
      return el('span', 'v-number', value.v);
    case 'bigint':
      return el('span', 'v-bigint', value.v);
    case 'boolean':
      return el('span', 'v-boolean', value.v);
    case 'null':
      return el('span', 'v-null', 'null');
    case 'undefined':
      return el('span', 'v-undefined', 'undefined');
    case 'symbol':
      return el('span', 'v-symbol', value.v);
    case 'function':
      return el('span', 'v-fn', value.v);
    case 'date':
      return el('span', 'v-string', value.v);
    case 'regexp':
      return el('span', 'v-string', value.v);
    case 'promise':
      return el('span', 'v-ctor', 'Promise { <pending> }');
    case 'circular':
      return el('span', 'v-ctor', '[Circular]');
    case 'deep':
      return el('span', 'v-ctor', `${value.v} …`);
    default:
      return null;
  }
}

function renderError(value) {
  const wrapper = el('span');
  wrapper.append(el('span', 'v-error-name', `${value.name}: `), el('span', undefined, value.message));
  if (value.stack) wrapper.append(el('span', 'v-stack', value.stack));
  return wrapper;
}

/**
 * Renders a serialised value. Objects, arrays, maps and sets are expandable.
 * @param {object} value
 * @param {{quoted?: boolean, open?: boolean}} options
 */
export function renderValue(value, { quoted = false, open = false } = {}) {
  if (!value || typeof value !== 'object') return el('span', undefined, String(value));

  if (value.t === 'error') return renderError(value);

  const primitive = renderPrimitive(value, { quoted });
  if (primitive) return primitive;

  const tree = el('span', 'v-tree');
  if (open) tree.classList.add('is-open');

  const toggle = el('button', 'v-toggle');
  toggle.type = 'button';
  toggle.append(el('span', 'v-caret', '▶'), el('span', 'v-ctor', previewOf(value)));
  toggle.addEventListener('click', () => tree.classList.toggle('is-open'));

  const children = el('span', 'v-children');

  const addChild = (key, child, keyClass = 'v-key') => {
    const row = el('span', 'v-child');
    if (key !== null) {
      row.append(el('span', keyClass, key), punct(': '));
    }
    row.append(renderValue(child, { quoted: true }));
    children.append(row);
  };

  if (value.t === 'array' || value.t === 'set') {
    value.items.forEach((item, index) => addChild(String(index), item, 'v-number'));
  } else if (value.t === 'map') {
    value.entries.forEach(([key, item]) => {
      const row = el('span', 'v-child');
      row.append(renderValue(key, { quoted: true }), punct(' => '), renderValue(item, { quoted: true }));
      children.append(row);
    });
  } else {
    value.entries.forEach(([key, item]) => addChild(key, item));
  }

  if (value.truncated) {
    const shown = value.items?.length ?? value.entries?.length ?? 0;
    children.append(el('span', 'v-child v-ctor', `… ${Math.max(value.size - shown, 0)} more`));
  }

  tree.append(toggle, children);
  return tree;
}

/** Builds a <table> for console.table output. */
export function renderTable(table) {
  const element = el('table', 'console-table');
  const head = el('tr');
  head.append(el('th', undefined, '(index)'));
  table.columns.forEach((column) => head.append(el('th', undefined, column)));
  const thead = el('thead');
  thead.append(head);
  element.append(thead);

  const body = el('tbody');
  table.rows.forEach((row) => {
    const line = el('tr');
    line.append(el('td', undefined, row.index));
    table.columns.forEach((column) => line.append(el('td', undefined, row.cells[column] ?? '')));
    body.append(line);
  });
  element.append(body);
  return element;
}

/** Plain-text version of a value, used when copying console output. */
export function valueToText(value) {
  if (!value || typeof value !== 'object') return String(value);
  switch (value.t) {
    case 'string':
      return value.v;
    case 'number':
    case 'bigint':
    case 'boolean':
    case 'symbol':
    case 'date':
    case 'regexp':
    case 'function':
      return value.v;
    case 'null':
      return 'null';
    case 'undefined':
      return 'undefined';
    case 'error':
      return `${value.name}: ${value.message}`;
    case 'array':
      return `[${value.items.map(valueToText).join(', ')}]`;
    case 'set':
      return `Set(${value.size}) {${value.items.map(valueToText).join(', ')}}`;
    case 'map':
      return `Map(${value.size}) {${value.entries.map(([k, v]) => `${valueToText(k)} => ${valueToText(v)}`).join(', ')}}`;
    case 'object':
      return `{${value.entries.map(([key, item]) => `${key}: ${valueToText(item)}`).join(', ')}}`;
    default:
      return value.v ?? '';
  }
}
