/**
 * commandPalette.js — Ctrl/⌘ + K.
 *
 * Lists every registered command plus every open file, ranked with a fuzzy
 * subsequence score, so any action is reachable without leaving the keyboard.
 */
import * as commands from '../commands.js';
import * as state from '../state.js';
import { $, escapeHtml, fuzzyScore, prettyShortcut } from '../utils/helpers.js';
import { BINDINGS } from '../editor/shortcuts.js';

const shortcutFor = (id) => prettyShortcut(BINDINGS.find((binding) => binding.command === id)?.combo ?? '');

export function initCommandPalette({ root, onOpenFile }) {
  let overlay = null;

  const entries = () => [
    ...commands.list().map((command) => ({
      id: command.id,
      title: command.title,
      group: command.group,
      shortcut: shortcutFor(command.id),
      action: () => commands.run(command.id),
    })),
    ...state.getFiles().map((file) => ({
      id: `open:${file.id}`,
      title: file.name,
      group: 'Open file',
      shortcut: '',
      action: () => onOpenFile(file.id),
    })),
  ];

  function open() {
    if (overlay) return close();

    const all = entries();
    let active = 0;
    let filtered = all;

    overlay = document.createElement('div');
    overlay.className = 'palette-overlay';
    overlay.innerHTML = `
      <div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <input class="palette__input" type="text" placeholder="Type a command or file name…" aria-label="Search commands" autocomplete="off" />
        <div class="palette__list" role="listbox"></div>
      </div>`;
    root.append(overlay);

    const input = $('.palette__input', overlay);
    const list = $('.palette__list', overlay);

    const render = () => {
      if (!filtered.length) {
        list.innerHTML = '<p class="palette__empty">No matching command.</p>';
        return;
      }
      list.innerHTML = filtered
        .map(
          (entry, position) => `
          <button class="palette__item ${position === active ? 'is-active' : ''}" data-position="${position}" role="option" aria-selected="${position === active}">
            <span>${escapeHtml(entry.title)}</span>
            <span class="palette__group">${entry.shortcut || escapeHtml(entry.group)}</span>
          </button>`,
        )
        .join('');
      list.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
    };

    const filter = (query) => {
      filtered = query
        ? all
            .map((entry) => ({ entry, score: fuzzyScore(`${entry.title} ${entry.group}`, query) }))
            .filter(({ score }) => score >= 0)
            .sort((a, b) => b.score - a.score)
            .map(({ entry }) => entry)
        : all;
      active = 0;
      render();
    };

    const choose = (position = active) => {
      const entry = filtered[position];
      close();
      entry?.action();
    };

    input.addEventListener('input', () => filter(input.value.trim()));

    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || (event.key === 'n' && event.ctrlKey)) {
        event.preventDefault();
        active = Math.min(active + 1, filtered.length - 1);
        render();
      } else if (event.key === 'ArrowUp' || (event.key === 'p' && event.ctrlKey)) {
        event.preventDefault();
        active = Math.max(active - 1, 0);
        render();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        choose();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });

    list.addEventListener('click', (event) => {
      const item = event.target.closest('.palette__item');
      if (item) choose(Number(item.dataset.position));
    });

    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay) close();
    });

    render();
    setTimeout(() => input.focus(), 20);
  }

  function close() {
    overlay?.remove();
    overlay = null;
  }

  return { open, close, get isOpen() { return overlay !== null; } };
}
