/**
 * statusbar.js — the always-on summary line at the bottom of the window.
 */
import * as state from '../state.js';
import { $, languageOf, formatBytes, byteSize } from '../utils/helpers.js';
import { throttle } from '../utils/throttle.js';

export function initStatusBar({ editor }) {
  const fileLabel = $('#status-file');
  const langLabel = $('#status-lang');
  const cursorLabel = $('#status-cursor');
  const charsLabel = $('#status-chars');
  const sizeLabel = $('#status-size');
  const saveLabel = $('#status-save');
  $('#status-engine').textContent = editor.engine === 'CodeMirror' ? 'CodeMirror 5' : 'Basic editor';

  const renderFile = () => {
    const file = state.getActiveFile();
    fileLabel.textContent = file?.name ?? 'No file open';
    langLabel.textContent = file ? languageOf(file.name) : '—';
    renderMetrics();
    renderSaveState();
  };

  const renderMetrics = () => {
    const content = state.getActiveFile()?.content ?? '';
    charsLabel.textContent = `${content.length.toLocaleString()} chars`;
    sizeLabel.textContent = formatBytes(byteSize(content));
  };

  const renderSaveState = () => {
    const file = state.getActiveFile();
    const dirty = state.isDirty(file);
    saveLabel.textContent = !file ? '—' : dirty ? 'Unsaved' : 'Saved';
    saveLabel.classList.toggle('is-dirty', dirty);
  };

  const renderCursor = ({ line, column, selection }) => {
    cursorLabel.textContent = selection
      ? `Ln ${line}, Col ${column} (${selection} selected)`
      : `Ln ${line}, Col ${column}`;
  };

  editor.onCursor(throttle(renderCursor, 60));
  state.on('active:changed', renderFile);
  state.on('dirty:changed', renderSaveState);
  state.on('file:content', throttle(renderMetrics, 250));

  renderFile();
}
