/**
 * app.js — composition root.
 *
 * Creates every module, registers the command set that menus, shortcuts and
 * the palette all share, and keeps state, editor and storage in sync. No
 * feature logic lives here: this file only wires pieces together.
 */
import * as state from './state.js';
import * as commands from './commands.js';
import * as fileManager from './files/fileManager.js';
import * as exporter from './files/export.js';

import { EditorController } from './editor/editor.js';
import { formatSource } from './editor/format.js';
import { initShortcuts } from './editor/shortcuts.js';
import { Runner } from './execution/runner.js';
import { ConsolePanel } from './console/console.js';

import { loadPreferences, savePreferences } from './storage/localStorage.js';
import { importFiles, readProjectJson, initDragAndDrop } from './files/import.js';

import { initTheme, toggleTheme, systemTheme } from './ui/theme.js';
import { initToolbar, initMobileNav } from './ui/toolbar.js';
import { initTabs } from './ui/tabs.js';
import { initExplorer } from './ui/explorer.js';
import { initStatusBar } from './ui/statusbar.js';
import { initLayout } from './ui/layout.js';
import { initFindReplace } from './ui/findReplace.js';
import { initCommandPalette } from './ui/commandPalette.js';
import { initNotifications, notify } from './ui/notifications.js';
import { initModal, promptModal, confirmModal } from './ui/modal.js';
import { openSettings, openExamples, openShortcuts, openAbout } from './ui/dialogs.js';

import { validateFileName, isHtmlFile } from './utils/validators.js';
import { $, copyToClipboard, clamp } from './utils/helpers.js';
import { debounce } from './utils/debounce.js';

async function bootstrap() {
  /* ── preferences ─────────────────────────────────────── */
  const stored = loadPreferences();
  const firstVisit = (() => {
    try {
      return !localStorage.getItem('devpad:preferences:v1');
    } catch {
      return true;
    }
  })();
  if (firstVisit) stored.theme = systemTheme();

  initNotifications($('#notifications'));
  initModal($('#modal-root'));

  await fileManager.loadProject(stored);
  initTheme();

  const preferences = state.getPreferences();
  document.documentElement.style.setProperty('--editor-font-size', `${preferences.fontSize}px`);

  /* ── editor ──────────────────────────────────────────── */
  const editor = new EditorController($('#editor'), preferences);
  editor.openFile(state.getActiveFile());

  if (editor.engine === 'Fallback') {
    notify('The editor library did not load, so DevPad is using a basic editor. Check your connection and reload for syntax highlighting.', {
      type: 'warn',
      duration: 6000,
    });
  }

  /* ── console + execution ─────────────────────────────── */
  const consolePanel = new ConsolePanel({
    root: $('#console'),
    badge: $('#console-badge'),
    onErrorClick: (line) => editor.goToLine(line),
  });

  const runChip = $('#run-chip');
  const runChipText = $('#run-chip-text');
  const runButton = $('#btn-run');
  const progress = $('#panel-progress');

  const runner = new Runner({
    previewFrame: $('#preview-frame'),
    onEvent: (message) => consolePanel.handle(message),
    onStart: ({ file, mode }) => {
      state.setRunning(true);
      if (state.getPreferences().clearConsoleOnRun) consolePanel.clear();
      layout.showPanel();
      showPanelView(mode === 'iframe' ? 'preview' : 'console');

      runButton.classList.add('is-running');
      runChip.hidden = false;
      runChip.className = 'run-chip is-running';
      runChipText.textContent = `Running ${file.name}`;
      progress.hidden = false;
    },
    onFinish: ({ duration, errors, stopped, timedOut, mode }) => {
      state.setRunning(false);
      runButton.classList.remove('is-running');
      progress.hidden = true;

      runChip.className = `run-chip${errors || timedOut ? ' is-error' : ''}`;
      runChipText.textContent = stopped
        ? 'Stopped'
        : timedOut
          ? 'Timed out'
          : `${errors ? `${errors} error${errors > 1 ? 's' : ''}` : 'Finished'} · ${duration.toFixed(1)} ms`;

      if (mode !== 'iframe') consolePanel.summary({ duration, errors, stopped, timedOut });
    },
  });

  /* ── layout, panels, dialogs ─────────────────────────── */
  const layout = initLayout({ editor });
  const findReplace = initFindReplace({
    editor,
    onReplace: (count) => count && notify(`Replaced ${count} occurrence${count > 1 ? 's' : ''}`, { type: 'success' }),
  });
  const palette = initCommandPalette({
    root: $('#palette-root'),
    onOpenFile: (id) => openFile(id),
  });

  function showPanelView(view) {
    document.querySelectorAll('[data-panel-tab]').forEach((tab) => {
      const active = tab.dataset.panelTab === view;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('[data-panel-view]').forEach((panel) => {
      panel.hidden = panel.dataset.panelView !== view;
    });
    if (window.innerWidth <= 620) setMobileView('console');
  }

  /** Keeps the phone bottom bar in step with whatever the app switched to. */
  function setMobileView(view) {
    $('#app').dataset.mobileView = view;
    document.querySelectorAll('#mobilebar [data-mobile-view]').forEach((button) =>
      button.classList.toggle('is-active', button.dataset.mobileView === view),
    );
  }

  $('.panel__tabs').addEventListener('click', (event) => {
    const tab = event.target.closest('[data-panel-tab]');
    if (tab) showPanelView(tab.dataset.panelTab);
  });

  $('#console-filters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-level]');
    if (!button) return;
    const enabled = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('is-on', enabled);
    consolePanel.setFilter(button.dataset.level, enabled);
  });

  /* ── keeping state, editor and storage in sync ───────── */
  editor.onChange((content) => {
    const file = state.getActiveFile();
    if (!file) return;
    state.updateContent(file.id, content);
    fileManager.queuePersist(file.id);
  });

  state.on('active:changed', (file) => {
    editor.openFile(file);
    editor.focus();
  });

  state.on('preferences:changed', debounce((next) => savePreferences(next), 300));

  state.on('storage:error', () =>
    notify('Changes could not be saved to this browser. Export your project to keep a copy.', {
      type: 'error',
      duration: 6000,
    }),
  );

  /* ── file actions ────────────────────────────────────── */
  function openFile(id) {
    state.setActiveFile(id);
    if (window.innerWidth <= 620) setMobileView('editor');
    $('#app').classList.remove('is-drawer-open');
  }

  async function createFile() {
    const name = await promptModal({
      title: 'New file',
      label: 'File name',
      value: 'script.js',
      confirmLabel: 'Create file',
      hint: 'Supported: .js .mjs .html .css .json .txt .md',
      validate: (value) => validateFileName(value, state.getFileNames()),
    });
    if (!name) return;

    const file = fileManager.addFile(name);
    openFile(file.id);
    notify(`Created ${file.name}`, { type: 'success' });
  }

  async function renameFile(id = state.getActiveId()) {
    const file = state.getFile(id);
    if (!file) return;

    const name = await promptModal({
      title: 'Rename file',
      label: 'New name',
      value: file.name,
      confirmLabel: 'Rename',
      validate: (value) =>
        validateFileName(value, state.getFileNames().filter((existing) => existing !== file.name)),
    });
    if (!name || name === file.name) return;

    fileManager.renameFile(id, name);
    editor.forgetFile(id);
    editor.openFile(state.getFile(id));
    notify(`Renamed to ${name}`, { type: 'success' });
  }

  async function deleteFile(id = state.getActiveId()) {
    const file = state.getFile(id);
    if (!file) return;

    const confirmed = await confirmModal({
      title: `Delete ${file.name}?`,
      message: 'This removes the file from this browser. Export it first if you want to keep a copy.',
      confirmLabel: 'Delete file',
    });
    if (!confirmed) return;

    fileManager.removeFile(id);
    editor.forgetFile(id);
    notify(`Deleted ${file.name}`, { type: 'success' });

    if (!state.getFiles().length) {
      const created = fileManager.addFile('main.js', '// A fresh start\n');
      openFile(created.id);
    }
  }

  function saveActive() {
    const file = state.getActiveFile();
    if (!file) return;
    if (!state.isDirty(file)) {
      notify(`${file.name} is already saved`, { type: 'info', duration: 1600 });
      return;
    }
    fileManager.saveFile(file.id);
    fileManager.persistNow();
    notify(`Saved ${file.name}`, { type: 'success' });
  }

  /* ── the command set ─────────────────────────────────── */
  commands.registerAll({
    'file.new': { title: 'New file', group: 'File', run: createFile },
    'file.rename': { title: 'Rename file', group: 'File', run: () => renameFile() },
    'file.delete': { title: 'Delete file', group: 'File', run: () => deleteFile() },
    'file.save': { title: 'Save file', group: 'File', run: saveActive },
    'file.saveAll': {
      title: 'Save all files',
      group: 'File',
      run: async () => {
        await fileManager.saveAll();
        notify('Saved all files', { type: 'success' });
      },
    },
    'file.download': {
      title: 'Download this file',
      group: 'File',
      run: () => {
        const file = state.getActiveFile();
        if (!file) return;
        exporter.downloadFile(file);
        notify(`Downloading ${file.name}`, { type: 'success' });
      },
    },

    'project.import': { title: 'Import files from this device', group: 'Project', run: () => $('#file-input').click() },
    'project.downloadAll': {
      title: 'Download all files',
      group: 'Project',
      run: async () => {
        const files = state.getFiles();
        if (!files.length) return;
        notify(`Downloading ${files.length} files — allow multiple downloads if your browser asks`, { type: 'info' });
        await exporter.downloadAll(files);
      },
    },
    'project.exportJson': {
      title: 'Export project as JSON',
      group: 'Project',
      run: () => {
        const count = exporter.exportProjectJson(state.getFiles());
        notify(`Exported ${count} files as JSON`, { type: 'success' });
      },
    },
    'project.importJson': {
      title: 'Import project JSON',
      group: 'Project',
      run: () => {
        const input = $('#file-input');
        input.dataset.mode = 'project';
        input.click();
      },
    },
    'project.reset': {
      title: 'Reset project',
      group: 'Project',
      run: async () => {
        const confirmed = await confirmModal({
          title: 'Reset the project?',
          message: 'Every file in this browser is deleted and the starter files come back. This cannot be undone.',
          confirmLabel: 'Reset project',
        });
        if (!confirmed) return;
        const files = await fileManager.resetProject();
        files.forEach((file) => editor.forgetFile(file.id));
        editor.openFile(state.getActiveFile());
        consolePanel.clear();
        notify('Project reset', { type: 'success' });
      },
    },

    'edit.undo': { title: 'Undo', group: 'Edit', run: () => editor.undo() },
    'edit.redo': { title: 'Redo', group: 'Edit', run: () => editor.redo() },
    'edit.find': { title: 'Find', group: 'Edit', run: () => findReplace.open() },
    'edit.replace': { title: 'Find and replace', group: 'Edit', run: () => findReplace.open({ withReplace: true }) },
    'edit.selectAll': { title: 'Select all', group: 'Edit', run: () => editor.selectAll() },
    'edit.comment': {
      title: 'Toggle comment',
      group: 'Edit',
      run: () => {
        if (!editor.toggleComment()) notify('Commenting needs the full editor, which did not load.', { type: 'warn' });
      },
    },
    'edit.copyAll': {
      title: 'Copy file contents',
      group: 'Edit',
      run: async () => {
        const file = state.getActiveFile();
        if (!file) return;
        const copied = await copyToClipboard(file.content);
        notify(copied ? `Copied ${file.name}` : 'Copy failed — select the code and copy manually', {
          type: copied ? 'success' : 'error',
        });
      },
    },
    'edit.clear': {
      title: 'Clear editor',
      group: 'Edit',
      run: async () => {
        const file = state.getActiveFile();
        if (!file || !file.content) return;
        const confirmed = await confirmModal({
          title: `Clear ${file.name}?`,
          message: 'The contents are removed. Undo (Ctrl + Z) still works afterwards.',
          confirmLabel: 'Clear file',
        });
        if (confirmed) editor.clear();
      },
    },
    'edit.format': {
      title: 'Format code',
      group: 'Edit',
      run: async () => {
        const file = state.getActiveFile();
        if (!file) return;
        try {
          const { code, engine } = await formatSource(file.content, file.name, {
            tabWidth: state.getPreferences().tabSize,
          });
          if (code === file.content) {
            notify('Already formatted', { type: 'info', duration: 1600 });
            return;
          }
          editor.setValue(code);
          notify(engine === 'prettier' ? 'Formatted with Prettier' : 'Re-indented (Prettier unavailable)', {
            type: 'success',
          });
        } catch (error) {
          notify(`Could not format: ${error.message.split('\n')[0]}`, { type: 'error', duration: 5000 });
        }
      },
    },

    'run.execute': {
      title: 'Run code',
      group: 'Run',
      run: () => {
        const file = state.getActiveFile();
        const result = runner.run(file, { timeout: state.getPreferences().executionTimeout });
        if (!result.ok) notify(result.reason, { type: 'warn', duration: 4000 });
      },
    },
    'run.stop': {
      title: 'Stop execution',
      group: 'Run',
      run: () => {
        if (!state.isRunning()) return;
        runner.stop();
        notify('Execution stopped', { type: 'warn' });
      },
    },

    'console.clear': { title: 'Clear console', group: 'Run', run: () => consolePanel.clear() },
    'console.copy': {
      title: 'Copy console output',
      group: 'Run',
      run: async () => {
        if (consolePanel.isEmpty) return notify('The console is empty', { type: 'info', duration: 1600 });
        const copied = await copyToClipboard(consolePanel.toText());
        notify(copied ? 'Copied console output' : 'Copy failed', { type: copied ? 'success' : 'error' });
      },
    },

    'view.toggleSidebar': { title: 'Toggle file explorer', group: 'View', run: () => layout.toggleSidebar() },
    'view.toggleConsole': { title: 'Toggle console', group: 'View', run: () => layout.togglePanel() },
    'view.palette': { title: 'Command palette', group: 'View', run: () => palette.open() },
    'view.fontUp': {
      title: 'Increase font size',
      group: 'View',
      run: () => changeFontSize(1),
    },
    'view.fontDown': {
      title: 'Decrease font size',
      group: 'View',
      run: () => changeFontSize(-1),
    },
    'view.toggleWrap': {
      title: 'Toggle word wrap',
      group: 'View',
      run: () => {
        const wrap = !state.getPreferences().wordWrap;
        state.setPreference('wordWrap', wrap);
        editor.setPreference('wordWrap', wrap);
        notify(wrap ? 'Word wrap on' : 'Word wrap off', { type: 'info', duration: 1600 });
      },
    },
    'theme.toggle': {
      title: 'Switch theme',
      group: 'View',
      run: () => {
        const theme = toggleTheme();
        notify(`${theme === 'dark' ? 'Dark' : 'Light'} theme`, { type: 'info', duration: 1400 });
      },
    },

    'settings.open': { title: 'Editor preferences', group: 'Settings', run: () => openSettings({ editor }) },
    'shortcuts.open': { title: 'Keyboard shortcuts', group: 'Settings', run: openShortcuts },
    'about.open': { title: 'About DevPad', group: 'Settings', run: openAbout },
    'examples.open': {
      title: 'Examples and templates',
      group: 'Settings',
      run: async () => {
        const example = await openExamples();
        if (!example) return;
        const file = fileManager.addFile(example.fileName, example.code);
        openFile(file.id);
        notify(`Added ${file.name}`, { type: 'success' });
      },
    },
  });

  function changeFontSize(delta) {
    const size = clamp(state.getPreferences().fontSize + delta, 11, 24);
    state.setPreference('fontSize', size);
    editor.setPreference('fontSize', size);
  }

  /* ── remaining wiring ────────────────────────────────── */
  initToolbar();
  initMobileNav({ app: $('#app') });
  initShortcuts();
  initTabs({
    root: $('#tabbar'),
    onSelect: openFile,
    onClose: (id) => deleteFile(id),
  });
  initExplorer({
    root: $('#file-list'),
    filterInput: $('#file-filter'),
    sizeLabel: $('#storage-size'),
    onOpen: openFile,
    onRename: renameFile,
    onDelete: deleteFile,
  });
  initStatusBar({ editor });

  const fileInput = $('#file-input');
  fileInput.addEventListener('change', async () => {
    const files = [...fileInput.files];
    const mode = fileInput.dataset.mode;
    fileInput.value = '';
    fileInput.dataset.mode = '';
    if (!files.length) return;

    if (mode === 'project') {
      try {
        const parsed = await readProjectJson(files[0]);
        const confirmed = await confirmModal({
          title: 'Replace the current project?',
          message: `This import contains ${parsed.length} files and replaces everything currently in DevPad.`,
          confirmLabel: 'Replace project',
        });
        if (!confirmed) return;
        const replaced = await fileManager.replaceProject(parsed);
        replaced.forEach((file) => editor.forgetFile(file.id));
        editor.openFile(state.getActiveFile());
        notify(`Imported ${replaced.length} files`, { type: 'success' });
      } catch (error) {
        notify(`Import failed: ${error.message}`, { type: 'error', duration: 5000 });
      }
      return;
    }
    await handleImport(files);
  });

  async function handleImport(files) {
    const { added, skipped } = await importFiles(files);
    if (added.length) {
      openFile(added.at(-1).id);
      notify(`Imported ${added.length} file${added.length > 1 ? 's' : ''}`, { type: 'success' });
    }
    skipped.forEach(({ name, reason }) => notify(`${name} skipped — ${reason}`, { type: 'warn', duration: 5000 }));
  }

  initDragAndDrop({ overlay: $('#drop-overlay'), onDrop: handleImport });

  // Warn before leaving with unsaved edits. Drafts are persisted either way,
  // but the dirty marker should mean something.
  window.addEventListener('beforeunload', (event) => {
    if (!state.hasUnsavedWork()) return;
    event.preventDefault();
    event.returnValue = '';
  });

  // Persist immediately when the tab is hidden — mobile browsers may never
  // fire another event after this one.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') fileManager.persistNow();
  });

  const activeFile = state.getActiveFile();
  consolePanel.system(
    `DevPad ready — ${state.getFiles().length} files loaded from this browser.${
      activeFile && isHtmlFile(activeFile.name) ? ' HTML files render in the Preview tab.' : ''
    }`,
  );
  editor.focus();
}

bootstrap().catch((error) => {
  console.error('[DevPad] failed to start', error);
  document.body.insertAdjacentHTML(
    'afterbegin',
    `<div style="padding:16px;font-family:system-ui;background:#2a1020;color:#ffb3c0">
       DevPad could not start: ${error.message}. Serve the folder over http:// (local server or GitHub Pages) — ES modules do not load from file://.
     </div>`,
  );
});
