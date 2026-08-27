/**
 * notifications.js — transient toasts.
 * Messages state what happened, in the same words as the action that caused it.
 */
const ICONS = {
  success: 'M20 6L9 17l-5-5',
  error: 'M12 8v5M12 16.5v.5M10.3 3.9L2.5 17a1.7 1.7 0 001.5 2.6h16a1.7 1.7 0 001.5-2.6L13.7 3.9a1.7 1.7 0 00-3 0z',
  warn: 'M12 8v5M12 16.5v.5M10.3 3.9L2.5 17a1.7 1.7 0 001.5 2.6h16a1.7 1.7 0 001.5-2.6L13.7 3.9a1.7 1.7 0 00-3 0z',
  info: 'M12 16v-5M12 8.5v.5M12 21a9 9 0 100-18 9 9 0 000 18z',
};

let root = null;

export const initNotifications = (element) => { root = element; };

/**
 * @param {string} message
 * @param {{type?: 'success'|'error'|'warn'|'info', duration?: number}} options
 */
export function notify(message, { type = 'info', duration = 2800 } = {}) {
  if (!root) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;

  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('class', 'toast__icon');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[type] ?? ICONS.info);
  icon.append(path);

  const text = document.createElement('span');
  text.textContent = message;

  toast.append(icon, text);
  root.append(toast);

  const dismiss = () => {
    toast.classList.add('is-leaving');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  };

  const timer = setTimeout(dismiss, duration);
  toast.addEventListener('click', () => {
    clearTimeout(timer);
    dismiss();
  });
}
