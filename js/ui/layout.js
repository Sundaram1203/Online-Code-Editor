/**
 * layout.js — resizable sidebar and console, plus their collapsed states.
 * Sizes are written back to preferences so the layout survives a reload.
 */
import * as state from '../state.js';
import { $, clamp } from '../utils/helpers.js';
import { rafThrottle } from '../utils/throttle.js';

const root = document.documentElement;

export function initLayout({ editor }) {
  const workspace = $('#workspace');
  const main = $('#main');
  const preferences = state.getPreferences();

  const applySidebarWidth = (width) => root.style.setProperty('--sidebar-w', `${width}px`);
  const applyPanelHeight = (height) => root.style.setProperty('--panel-h', `${height}px`);

  applySidebarWidth(preferences.sidebarWidth);
  applyPanelHeight(preferences.panelHeight);
  workspace.classList.toggle('is-sidebar-hidden', !preferences.sidebarVisible);
  main.classList.toggle('is-panel-hidden', !preferences.panelVisible);

  /* horizontal drag → sidebar width */
  dragHandler($('#splitter-sidebar'), (event) => {
    const width = clamp(event.clientX, 180, Math.min(460, window.innerWidth - 320));
    applySidebarWidth(width);
    state.setPreference('sidebarWidth', Math.round(width));
  });

  /* vertical drag → console height */
  dragHandler($('#splitter-panel'), (event) => {
    const bounds = main.getBoundingClientRect();
    const height = clamp(bounds.bottom - event.clientY, 90, bounds.height - 160);
    applyPanelHeight(height);
    state.setPreference('panelHeight', Math.round(height));
    editor.refresh();
  });

  window.addEventListener('resize', rafThrottle(() => editor.refresh()));

  return {
    toggleSidebar() {
      const visible = !state.getPreferences().sidebarVisible;
      state.setPreference('sidebarVisible', visible);
      workspace.classList.toggle('is-sidebar-hidden', !visible);
      $('#app').classList.toggle('is-drawer-open', visible && window.innerWidth <= 820);
      editor.refresh();
      return visible;
    },
    togglePanel() {
      const visible = !state.getPreferences().panelVisible;
      state.setPreference('panelVisible', visible);
      main.classList.toggle('is-panel-hidden', !visible);
      editor.refresh();
      return visible;
    },
    showPanel() {
      if (state.getPreferences().panelVisible) return;
      state.setPreference('panelVisible', true);
      main.classList.remove('is-panel-hidden');
      editor.refresh();
    },
  };
}

function dragHandler(splitter, onMove) {
  if (!splitter) return;

  const move = rafThrottle(onMove);

  const stop = () => {
    splitter.classList.remove('is-dragging');
    document.body.style.userSelect = '';
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
  };

  splitter.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    splitter.classList.add('is-dragging');
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  });

  // Keyboard resizing keeps the splitter usable without a pointer.
  splitter.addEventListener('keydown', (event) => {
    const vertical = splitter.classList.contains('splitter--vertical');
    const step = event.shiftKey ? 40 : 12;
    const keys = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();

    const rect = splitter.getBoundingClientRect();
    const delta = event.key === keys[0] ? -step : step;
    onMove(vertical ? { clientX: rect.left + delta } : { clientY: rect.top + delta });
  });
}
