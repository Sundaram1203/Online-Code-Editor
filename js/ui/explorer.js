/**
 * explorer.js — the project file list in the sidebar.
 */
import * as state from '../state.js';
import { escapeHtml, extensionOf, formatBytes } from '../utils/helpers.js';
import { debounce } from '../utils/debounce.js';

const FILE_ICON = '<svg class="file-item__icon" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg>';

export function initExplorer({ root, filterInput, sizeLabel, onOpen, onRename, onDelete }) {
  let filter = '';

  const render = () => {
    const activeId = state.getActiveId();
    const files = state.getFiles().filter((file) => file.name.toLowerCase().includes(filter));

    if (!files.length) {
      root.innerHTML = `<li class="sidebar__hint" style="padding:10px 8px">${
        filter ? 'No files match that filter.' : 'No files yet — create one to start.'
      }</li>`;
      return;
    }

    root.innerHTML = files
      .map((file) => {
        const ext = extensionOf(file.name);
        const dirty = state.isDirty(file);
        return `<li class="file-item ${file.id === activeId ? 'is-active' : ''}" data-id="${file.id}" role="treeitem" tabindex="0" title="${escapeHtml(file.name)}">
            <span class="ext-${ext}">${FILE_ICON}</span>
            <span class="file-item__name">${escapeHtml(file.name)}</span>
            ${dirty ? '<span class="file-item__dot" title="Unsaved changes"></span>' : ''}
            <span class="file-item__actions">
              <button class="icon-btn icon-btn--sm" data-action="rename" aria-label="Rename ${escapeHtml(file.name)}">
                <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>
              </button>
              <button class="icon-btn icon-btn--sm" data-action="delete" aria-label="Delete ${escapeHtml(file.name)}">
                <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
              </button>
            </span>
          </li>`;
      })
      .join('');
  };

  const updateSize = () => {
    sizeLabel.textContent = `${state.getFiles().length} files · ${formatBytes(state.projectSize())}`;
  };

  root.addEventListener('click', (event) => {
    const item = event.target.closest('.file-item');
    if (!item) return;
    const action = event.target.closest('[data-action]')?.dataset.action;

    if (action === 'rename') return onRename(item.dataset.id);
    if (action === 'delete') return onDelete(item.dataset.id);
    onOpen(item.dataset.id);
  });

  root.addEventListener('keydown', (event) => {
    const item = event.target.closest('.file-item');
    if (!item) return;
    if (['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      onOpen(item.dataset.id);
    }
    if (event.key === 'F2') onRename(item.dataset.id);
    if (event.key === 'Delete') onDelete(item.dataset.id);
  });

  filterInput.addEventListener(
    'input',
    debounce(() => {
      filter = filterInput.value.trim().toLowerCase();
      render();
    }, 140),
  );

  state.on('files:changed', () => { render(); updateSize(); });
  state.on('active:changed', render);
  state.on('dirty:changed', () => { render(); updateSize(); });
  state.on('file:content', debounce(updateSize, 500));

  render();
  updateSize();
}
