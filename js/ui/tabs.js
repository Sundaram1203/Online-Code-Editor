/**
 * tabs.js — open-file tabs.
 *
 * The list is rebuilt only when files are added, removed or renamed; the
 * active and dirty states are toggled with classes, and every click is
 * handled by a single delegated listener.
 */
import * as state from '../state.js';
import { escapeHtml } from '../utils/helpers.js';

export function initTabs({ root, onSelect, onClose }) {
  const render = () => {
    const activeId = state.getActiveId();
    root.innerHTML = state
      .getFiles()
      .map((file) => {
        const classes = ['tab'];
        if (file.id === activeId) classes.push('is-active');
        if (state.isDirty(file)) classes.push('is-dirty');
        return `<div class="${classes.join(' ')}" data-id="${file.id}" role="tab" aria-selected="${file.id === activeId}" tabindex="0">
            <span class="tab__name">${escapeHtml(file.name)}</span>
            <button class="tab__close" data-close="${file.id}" aria-label="Delete ${escapeHtml(file.name)}" title="Delete file">
              <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </div>`;
      })
      .join('');

    root.querySelector('.tab.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const syncStates = () => {
    const activeId = state.getActiveId();
    root.querySelectorAll('.tab').forEach((tab) => {
      const file = state.getFile(tab.dataset.id);
      tab.classList.toggle('is-active', tab.dataset.id === activeId);
      tab.classList.toggle('is-dirty', state.isDirty(file));
      tab.setAttribute('aria-selected', String(tab.dataset.id === activeId));
    });
  };

  root.addEventListener('click', (event) => {
    const closeButton = event.target.closest('[data-close]');
    if (closeButton) {
      event.stopPropagation();
      onClose(closeButton.dataset.close);
      return;
    }
    const tab = event.target.closest('.tab');
    if (tab) onSelect(tab.dataset.id);
  });

  root.addEventListener('keydown', (event) => {
    const tab = event.target.closest('.tab');
    if (!tab || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    onSelect(tab.dataset.id);
  });

  // Horizontal scroll with a normal vertical wheel.
  root.addEventListener('wheel', (event) => {
    if (event.deltaY === 0) return;
    event.preventDefault();
    root.scrollLeft += event.deltaY;
  }, { passive: false });

  state.on('files:changed', render);
  state.on('active:changed', syncStates);
  state.on('dirty:changed', syncStates);
  render();
}
