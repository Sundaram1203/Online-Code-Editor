/**
 * shortcuts.js — global keyboard bindings.
 *
 * Everything routes through the command registry, so a binding never
 * duplicates behaviour that already lives in a menu item.
 */
import * as commands from '../commands.js';

/** combo → command id. "Mod" means Ctrl on Windows/Linux, ⌘ on macOS. */
export const BINDINGS = [
  { combo: 'Mod+S', command: 'file.save', label: 'Save file' },
  { combo: 'Mod+Shift+S', command: 'file.saveAll', label: 'Save all files' },
  { combo: 'Mod+Enter', command: 'run.execute', label: 'Run code' },
  { combo: 'Mod+F', command: 'edit.find', label: 'Find' },
  { combo: 'Mod+H', command: 'edit.replace', label: 'Find and replace' },
  { combo: 'Mod+K', command: 'view.palette', label: 'Command palette' },
  { combo: 'Mod+B', command: 'view.toggleSidebar', label: 'Toggle file explorer' },
  { combo: 'Mod+J', command: 'view.toggleConsole', label: 'Toggle console' },
  { combo: 'Mod+Shift+K', command: 'console.clear', label: 'Clear console' },
  { combo: 'Alt+N', command: 'file.new', label: 'New file' },
  { combo: 'Shift+Alt+F', command: 'edit.format', label: 'Format code' },
  { combo: 'Mod+/', command: 'edit.comment', label: 'Toggle comment' },
];

const isMod = (event) => (navigator.platform.toLowerCase().includes('mac') ? event.metaKey : event.ctrlKey);

function matches(event, combo) {
  const parts = combo.split('+');
  const key = parts.at(-1).toLowerCase();
  const needsMod = parts.includes('Mod');
  const needsShift = parts.includes('Shift');
  const needsAlt = parts.includes('Alt');

  if (needsMod !== isMod(event)) return false;
  if (needsShift !== event.shiftKey) return false;
  if (needsAlt !== event.altKey) return false;

  const pressed = event.key.toLowerCase();
  return pressed === key || (key === 'enter' && pressed === 'enter');
}

export function initShortcuts() {
  window.addEventListener(
    'keydown',
    (event) => {
      // Let the browser handle typing inside dialog inputs, except for Escape.
      const inDialog = event.target.closest?.('.palette, .modal, .find-panel');
      if (inDialog && !['Escape', 'Enter'].includes(event.key)) return;

      const binding = BINDINGS.find((entry) => matches(event, entry.combo));
      if (!binding) return;

      event.preventDefault();
      event.stopPropagation();
      commands.run(binding.command);
    },
    true,
  );
}
