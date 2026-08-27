/**
 * dialogs.js — the content-heavy dialogs: preferences, examples,
 * shortcuts and about. Kept apart from modal.js, which is the primitive.
 */
import * as state from '../state.js';
import { openModal } from './modal.js';
import { EXAMPLES } from '../templates.js';
import { BINDINGS } from '../editor/shortcuts.js';
import { $, $$, escapeHtml, prettyShortcut } from '../utils/helpers.js';

export function openSettings({ editor }) {
  const preferences = state.getPreferences();
  const body = document.createElement('div');

  body.innerHTML = `
    <div class="field">
      <label for="pref-font">Editor font size</label>
      <input type="number" id="pref-font" min="11" max="24" step="1" value="${preferences.fontSize}" />
    </div>
    <div class="field">
      <label for="pref-tab">Indent size</label>
      <select id="pref-tab">
        ${[2, 4, 8].map((size) => `<option value="${size}" ${size === preferences.tabSize ? 'selected' : ''}>${size} spaces</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label for="pref-timeout">Execution time limit</label>
      <select id="pref-timeout">
        ${[2000, 5000, 10000, 30000]
          .map((ms) => `<option value="${ms}" ${ms === preferences.executionTimeout ? 'selected' : ''}>${ms / 1000} seconds</option>`)
          .join('')}
      </select>
      <span class="field__hint">Code that runs longer than this is stopped so the page stays responsive.</span>
    </div>

    <div class="switch-row">
      <span><span class="switch-row__label">Word wrap</span><br /><span class="switch-row__hint">Wrap long lines instead of scrolling</span></span>
      <button class="switch" role="switch" data-pref="wordWrap" aria-checked="${preferences.wordWrap}" aria-label="Word wrap"></button>
    </div>
    <div class="switch-row">
      <span><span class="switch-row__label">Line numbers</span></span>
      <button class="switch" role="switch" data-pref="lineNumbers" aria-checked="${preferences.lineNumbers}" aria-label="Line numbers"></button>
    </div>
    <div class="switch-row">
      <span><span class="switch-row__label">Suggestions while typing</span><br /><span class="switch-row__hint">Ctrl + Space always works</span></span>
      <button class="switch" role="switch" data-pref="autoComplete" aria-checked="${preferences.autoComplete}" aria-label="Suggestions while typing"></button>
    </div>
    <div class="switch-row">
      <span><span class="switch-row__label">Clear console before each run</span></span>
      <button class="switch" role="switch" data-pref="clearConsoleOnRun" aria-checked="${preferences.clearConsoleOnRun}" aria-label="Clear console before each run"></button>
    </div>`;

  return openModal({
    title: 'Editor preferences',
    body,
    actions: [{ label: 'Done', value: true, variant: 'primary', primary: true }],
    onMount: ({ content }) => {
      $$('.switch', content).forEach((button) => {
        button.addEventListener('click', () => {
          const next = button.getAttribute('aria-checked') !== 'true';
          button.setAttribute('aria-checked', String(next));
          state.setPreference(button.dataset.pref, next);
          editor.setPreference(button.dataset.pref, next);
        });
      });

      $('#pref-font', content).addEventListener('change', (event) => {
        const size = Math.min(24, Math.max(11, Number(event.target.value) || 14));
        event.target.value = size;
        state.setPreference('fontSize', size);
        editor.setPreference('fontSize', size);
      });

      $('#pref-tab', content).addEventListener('change', (event) => {
        const size = Number(event.target.value);
        state.setPreference('tabSize', size);
        editor.setPreference('tabSize', size);
      });

      $('#pref-timeout', content).addEventListener('change', (event) => {
        state.setPreference('executionTimeout', Number(event.target.value));
      });
    },
  });
}

/** @returns {Promise<object|null>} the chosen example */
export function openExamples() {
  const body = document.createElement('div');
  body.innerHTML = `
    <p style="margin-bottom:16px">Each example is added to your project as a new file, ready to run.</p>
    <div class="example-grid">
      ${EXAMPLES.map(
        (example) => `
        <button class="example-card" data-example="${example.id}">
          <span class="example-card__name">${escapeHtml(example.name)}</span>
          <span class="example-card__desc">${escapeHtml(example.description)}</span>
          <span class="example-card__tag">${escapeHtml(example.tag)}</span>
        </button>`,
      ).join('')}
    </div>`;

  return openModal({
    title: 'Examples and templates',
    body,
    wide: true,
    onMount: ({ content, close }) => {
      content.addEventListener('click', (event) => {
        const card = event.target.closest('[data-example]');
        if (card) close(EXAMPLES.find((example) => example.id === card.dataset.example));
      });
    },
  });
}

export function openShortcuts() {
  const body = document.createElement('div');
  body.innerHTML = `
    <table class="shortcut-table">
      ${BINDINGS.map(
        (binding) => `<tr><td>${escapeHtml(binding.label)}</td><td><kbd>${escapeHtml(prettyShortcut(binding.combo))}</kbd></td></tr>`,
      ).join('')}
      <tr><td>Suggestions</td><td><kbd>${prettyShortcut('Ctrl+Space')}</kbd></td></tr>
      <tr><td>Rename file (in explorer)</td><td><kbd>F2</kbd></td></tr>
      <tr><td>Close dialog</td><td><kbd>Esc</kbd></td></tr>
    </table>`;

  return openModal({
    title: 'Keyboard shortcuts',
    body,
    actions: [{ label: 'Close', value: true, variant: 'primary', primary: true }],
  });
}

export function openAbout() {
  const body = document.createElement('div');
  body.innerHTML = `
    <p><strong>DevPad</strong> is a JavaScript editor that runs entirely in your browser — no account, no server, no build step.</p>
    <p>Your code executes inside a Web Worker, isolated from this page. Files are stored in IndexedDB on this device and never leave it.</p>
    <p style="margin-top:16px" class="eyebrow">Built with</p>
    <p>HTML5 · CSS3 · Vanilla JavaScript (ES modules) · Web Workers · IndexedDB · File &amp; Blob APIs · CodeMirror 5 via CDN</p>`;

  return openModal({
    title: 'About DevPad',
    body,
    actions: [{ label: 'Close', value: true, variant: 'primary', primary: true }],
  });
}
