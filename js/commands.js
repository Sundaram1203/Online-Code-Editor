/**
 * commands.js — one registry for every user-triggerable action.
 *
 * Menus, the toolbar, keyboard shortcuts and the command palette all go
 * through `run(id)`, so a feature is wired up exactly once.
 */
const registry = new Map();

export function register(id, definition) {
  registry.set(id, { id, group: 'General', ...definition });
}

export function registerAll(definitions) {
  Object.entries(definitions).forEach(([id, definition]) => register(id, definition));
}

export const get = (id) => registry.get(id);

export const list = () => [...registry.values()].filter((command) => !command.hidden);

export async function run(id, ...args) {
  const command = registry.get(id);
  if (!command) {
    console.warn(`[DevPad] unknown command: ${id}`);
    return;
  }
  if (command.enabled && !command.enabled()) return;
  await command.run(...args);
}
