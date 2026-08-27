/**
 * findReplace.js — the find & replace panel.
 *
 * Search runs against the document text and highlights every hit; typing is
 * debounced so a large file is not re-scanned on every keystroke.
 */
import { $ } from '../utils/helpers.js';
import { debounce } from '../utils/debounce.js';

export function initFindReplace({ editor, onReplace }) {
  const panel = $('#find-panel');
  const input = $('#find-input');
  const replaceInput = $('#replace-input');
  const replaceRow = $('#replace-row');
  const countLabel = $('#find-count');
  const caseButton = $('#find-case');
  const regexButton = $('#find-regex');

  let matches = [];
  let index = 0;

  const options = () => ({
    caseSensitive: caseButton.getAttribute('aria-pressed') === 'true',
    useRegex: regexButton.getAttribute('aria-pressed') === 'true',
  });

  const renderCount = () => {
    countLabel.textContent = matches.length ? `${index + 1} of ${matches.length}` : 'No results';
    countLabel.classList.toggle('is-empty', input.value !== '' && matches.length === 0);
  };

  const search = (keepIndex = false) => {
    matches = editor.findMatches(input.value, options());
    index = keepIndex ? Math.min(index, Math.max(matches.length - 1, 0)) : 0;
    renderCount();
    if (matches.length) editor.highlightMatch(matches[index]);
  };

  const step = (delta) => {
    if (!matches.length) return;
    index = (index + delta + matches.length) % matches.length;
    editor.findMatches(input.value, options());
    editor.highlightMatch(matches[index]);
    renderCount();
  };

  input.addEventListener('input', debounce(() => search(), 160));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      step(event.shiftKey ? -1 : 1);
    }
    if (event.key === 'Escape') close();
  });

  $('#find-next').addEventListener('click', () => step(1));
  $('#find-prev').addEventListener('click', () => step(-1));
  $('#find-close').addEventListener('click', () => close());

  [caseButton, regexButton].forEach((button) => {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      search();
    });
  });

  $('#replace-one').addEventListener('click', () => {
    if (!matches.length) return;
    editor.replaceRange(matches[index], replaceInput.value);
    onReplace?.(1);
    search(true);
  });

  $('#replace-all').addEventListener('click', () => {
    const replaced = editor.replaceAll(input.value, replaceInput.value, options());
    onReplace?.(replaced);
    search();
  });

  replaceInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  function open({ withReplace = false } = {}) {
    panel.hidden = false;
    replaceRow.hidden = !withReplace;
    const selection = window.getSelection?.().toString();
    if (selection && !selection.includes('\n')) input.value = selection;
    input.focus();
    input.select();
    search();
  }

  function close() {
    panel.hidden = true;
    editor.clearMatchHighlights();
    matches = [];
    editor.focus();
  }

  const isOpen = () => !panel.hidden;

  return { open, close, isOpen, toggle: (config) => (isOpen() ? close() : open(config)) };
}
