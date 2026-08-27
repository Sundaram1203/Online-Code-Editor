/**
 * modal.js — one dialog primitive used for prompts, confirmations,
 * preferences, the examples gallery and the about screen.
 */
import { $ } from '../utils/helpers.js';

let root = null;
let closeCurrent = null;

export const initModal = (element) => { root = element; };

/**
 * @param {{title: string, body: Node|string, actions?: {label: string, value?: any, variant?: string, primary?: boolean}[], wide?: boolean, onMount?: Function}} config
 * @returns {Promise<any>} the value of the chosen action, or null when dismissed
 */
export function openModal({ title, body, actions = [], wide = false, onMount, beforeClose }) {
  closeCurrent?.(null);

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';

    const modal = document.createElement('div');
    modal.className = `modal${wide ? ' modal--wide' : ''}`;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', title);

    const head = document.createElement('div');
    head.className = 'modal__head';
    const heading = document.createElement('h2');
    heading.className = 'modal__title';
    heading.textContent = title;
    const closeButton = document.createElement('button');
    closeButton.className = 'icon-btn icon-btn--sm';
    closeButton.setAttribute('aria-label', 'Close dialog');
    closeButton.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    head.append(heading, closeButton);

    const content = document.createElement('div');
    content.className = 'modal__body';
    if (typeof body === 'string') content.innerHTML = body;
    else content.append(body);

    modal.append(head, content);

    if (actions.length) {
      const foot = document.createElement('div');
      foot.className = 'modal__foot';
      actions.forEach((action) => {
        const button = document.createElement('button');
        button.className = `btn${action.variant ? ` btn--${action.variant}` : ''}`;
        button.textContent = action.label;
        button.addEventListener('click', () => attempt('value' in action ? action.value : action.label));
        if (action.primary) button.dataset.primary = 'true';
        foot.append(button);
      });
      modal.append(foot);
    }

    overlay.append(modal);
    root.append(overlay);

    /**
     * Runs the optional `beforeClose` guard. Returning false keeps the dialog
     * open (failed validation); any other value becomes the resolved value.
     */
    const attempt = async (value) => {
      const result = beforeClose ? await beforeClose(value) : value;
      if (result === false) return;
      finish(result);
    };

    const finish = (value) => {
      document.removeEventListener('keydown', onKeydown, true);
      overlay.remove();
      closeCurrent = null;
      resolve(value);
    };

    const onKeydown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        finish(null);
      }
      if (event.key === 'Enter' && !event.shiftKey && event.target.tagName !== 'TEXTAREA') {
        const primary = modal.querySelector('[data-primary="true"]');
        if (primary) {
          event.preventDefault();
          primary.click();
        }
      }
    };

    document.addEventListener('keydown', onKeydown, true);
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay) finish(null);
    });
    closeButton.addEventListener('click', () => finish(null));
    closeCurrent = finish;

    onMount?.({ modal, content, close: finish });

    const focusTarget = modal.querySelector('input, textarea, select, [data-primary="true"]');
    setTimeout(() => focusTarget?.focus(), 30);
  });
}

/**
 * Text prompt with inline validation.
 * @param {{title: string, label: string, value?: string, confirmLabel?: string, hint?: string, validate?: (value: string) => {ok: boolean, reason?: string}}} config
 */
export function promptModal({ title, label, value = '', confirmLabel = 'Save', hint = '', validate }) {
  const body = document.createElement('div');
  body.className = 'field';
  body.innerHTML = `
    <label for="prompt-input"></label>
    <input type="text" id="prompt-input" autocomplete="off" spellcheck="false" />
    <span class="field__hint"></span>
    <span class="field__error"></span>`;
  $('label', body).textContent = label;
  $('.field__hint', body).textContent = hint;
  const input = $('input', body);
  input.value = value;
  const error = $('.field__error', body);

  return openModal({
    title,
    body,
    actions: [
      { label: 'Cancel', value: null },
      { label: confirmLabel, value: '__confirm__', variant: 'primary', primary: true },
    ],
    // Confirming is vetoed while the name is invalid; cancelling always closes.
    beforeClose: (choice) => {
      if (choice !== '__confirm__') return null;
      const result = validate?.(input.value) ?? { ok: true };
      if (result.ok) return input.value.trim();
      error.textContent = result.reason ?? 'That value is not valid.';
      input.focus();
      return false;
    },
    onMount: () => {
      input.addEventListener('input', () => { error.textContent = ''; });
      // Enter is handled by the dialog itself, which clicks the primary action.
      setTimeout(() => {
        const dot = input.value.lastIndexOf('.');
        input.focus();
        input.setSelectionRange(0, dot === -1 ? input.value.length : dot);
      }, 40);
    },
  });
}

export function confirmModal({ title, message, confirmLabel = 'Confirm', variant = 'danger' }) {
  const body = document.createElement('p');
  body.textContent = message;

  return openModal({
    title,
    body,
    actions: [
      { label: 'Cancel', value: false },
      { label: confirmLabel, value: true, variant, primary: true },
    ],
  }).then(Boolean);
}
