/**
 * toolbar.js — menu bar, mobile drawer and every `data-command` button.
 *
 * A single delegated listener on <body> means new buttons work as soon as
 * they carry a `data-command` attribute.
 */
import * as commands from '../commands.js';
import { $, $$ } from '../utils/helpers.js';

export function initToolbar() {
  const menubar = $('#menubar');

  const closeMenus = () => $$('.menu', menubar).forEach((menu) => {
    menu.classList.remove('is-open');
    $('.menu__button', menu)?.setAttribute('aria-expanded', 'false');
  });

  menubar?.addEventListener('click', (event) => {
    const button = event.target.closest('.menu__button');
    if (!button) return;
    const menu = button.parentElement;
    const wasOpen = menu.classList.contains('is-open');
    closeMenus();
    if (!wasOpen) {
      menu.classList.add('is-open');
      button.setAttribute('aria-expanded', 'true');
    }
  });

  // Hovering across the bar while a menu is open switches menus, like a native app.
  menubar?.addEventListener('mouseover', (event) => {
    if (!menubar.querySelector('.menu.is-open')) return;
    const button = event.target.closest('.menu__button');
    if (!button || button.parentElement.classList.contains('is-open')) return;
    closeMenus();
    button.parentElement.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.menu')) closeMenus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenus();
  });

  // Every command-carrying control in the app.
  document.body.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-command]');
    if (!trigger) return;
    event.preventDefault();
    closeMenus();
    commands.run(trigger.dataset.command);
  });
}

/** Sidebar drawer + bottom navigation on small screens. */
export function initMobileNav({ app }) {
  $('#btn-mobile-menu')?.addEventListener('click', () => app.classList.toggle('is-drawer-open'));

  app.addEventListener('click', (event) => {
    if (!app.classList.contains('is-drawer-open')) return;
    const insideSidebar = event.target.closest('#sidebar');
    const isBurger = event.target.closest('#btn-mobile-menu');
    if (!insideSidebar && !isBurger) app.classList.remove('is-drawer-open');
  });

  const mobilebar = $('#mobilebar');
  mobilebar?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-mobile-view]');
    if (!button) return;
    const view = button.dataset.mobileView;

    if (view === 'files') {
      app.classList.add('is-drawer-open');
      return;
    }
    app.classList.remove('is-drawer-open');
    app.dataset.mobileView = view;
    $$('[data-mobile-view]', mobilebar).forEach((entry) =>
      entry.classList.toggle('is-active', entry === button),
    );
  });

  app.dataset.mobileView = 'editor';
}
