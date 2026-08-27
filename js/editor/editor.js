/**
 * editor.js — a thin controller around CodeMirror 5 (loaded from a CDN).
 *
 * The rest of the app only ever talks to this class, so if the CDN is
 * unreachable we can swap in a plain <textarea> that implements the same
 * surface and everything else keeps working.
 */
import { modeFor, THEME_NAME } from './syntax.js';
import { registerCompletion, shouldAutoTrigger } from './autocomplete.js';
import { debounce } from '../utils/debounce.js';

export class EditorController {
  #cm = null;
  #textarea = null;
  #docs = new Map();
  #fileId = null;
  #handlers = { change: [], cursor: [] };
  #marks = [];
  #errorLine = null;

  constructor(host, preferences) {
    this.host = host;
    this.preferences = preferences;
    this.engine = window.CodeMirror ? 'CodeMirror' : 'Fallback';

    if (this.engine === 'CodeMirror') this.#initCodeMirror();
    else this.#initFallback();
  }

  /* ── setup ───────────────────────────────────────────── */

  #initCodeMirror() {
    const CM = window.CodeMirror;
    registerCompletion(CM);

    this.#cm = CM(this.host, {
      value: '',
      mode: 'javascript',
      theme: THEME_NAME,
      lineNumbers: this.preferences.lineNumbers,
      lineWrapping: this.preferences.wordWrap,
      indentUnit: this.preferences.tabSize,
      tabSize: this.preferences.tabSize,
      indentWithTabs: false,
      smartIndent: true,
      autoCloseBrackets: true,
      autoCloseTags: true,
      matchBrackets: true,
      styleActiveLine: true,
      cursorBlinkRate: 500,
      extraKeys: {
        'Ctrl-Space': (cm) => cm.showHint({ hint: CM.hint.devpad, completeSingle: false }),
        Tab: (cm) => {
          if (cm.somethingSelected()) cm.indentSelection('add');
          else cm.replaceSelection(' '.repeat(cm.getOption('indentUnit')), 'end');
        },
        'Shift-Tab': (cm) => cm.indentSelection('subtract'),
      },
    });

    this.#cm.on('change', (_cm, change) => {
      this.#clearErrorLine();
      this.#handlers.change.forEach((handler) => handler(this.getValue()));
      if (this.preferences.autoComplete && change.origin === '+input') this.#maybeHint(change);
    });

    this.#cm.on('cursorActivity', () => this.#emitCursor());
    this.#cm.setSize('100%', '100%');
  }

  #maybeHint = debounce((change) => {
    const text = change.text?.[0] ?? '';
    if (!shouldAutoTrigger(text) || !this.#cm || this.#cm.state.completionActive) return;
    this.#cm.showHint({ hint: window.CodeMirror.hint.devpad, completeSingle: false });
  }, 140);

  #initFallback() {
    this.#textarea = document.createElement('textarea');
    this.#textarea.className = 'fallback-editor';
    this.#textarea.spellcheck = false;
    this.#textarea.setAttribute('aria-label', 'Code editor');
    this.host.append(this.#textarea);

    this.#textarea.addEventListener('input', () => {
      this.#handlers.change.forEach((handler) => handler(this.getValue()));
      this.#emitCursor();
    });
    this.#textarea.addEventListener('keyup', () => this.#emitCursor());
    this.#textarea.addEventListener('click', () => this.#emitCursor());
    this.#textarea.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      const { selectionStart: start, selectionEnd: end, value } = this.#textarea;
      const indent = ' '.repeat(this.preferences.tabSize);
      this.#textarea.value = value.slice(0, start) + indent + value.slice(end);
      this.#textarea.selectionStart = this.#textarea.selectionEnd = start + indent.length;
      this.#handlers.change.forEach((handler) => handler(this.getValue()));
    });
  }

  /* ── events ──────────────────────────────────────────── */

  onChange(handler) { this.#handlers.change.push(handler); }
  onCursor(handler) { this.#handlers.cursor.push(handler); }

  #emitCursor() {
    const position = this.getCursor();
    this.#handlers.cursor.forEach((handler) => handler(position));
  }

  /* ── document handling ───────────────────────────────── */

  /**
   * Swaps in the document for `file`. Each file keeps its own undo history
   * and cursor position because CodeMirror docs are cached per file id.
   */
  openFile(file) {
    this.#fileId = file?.id ?? null;
    if (!file) {
      this.setValue('');
      return;
    }

    if (this.#cm) {
      let doc = this.#docs.get(file.id);
      if (!doc) {
        doc = new window.CodeMirror.Doc(file.content, modeFor(file.name));
        this.#docs.set(file.id, doc);
      } else if (doc.getValue() !== file.content) {
        doc.setValue(file.content);
      }
      doc.setMode?.(modeFor(file.name));
      this.#cm.swapDoc(doc);
      this.#cm.setOption('mode', modeFor(file.name));
      this.#cm.refresh();
    } else {
      this.#textarea.value = file.content;
    }
    this.#emitCursor();
  }

  forgetFile(id) { this.#docs.delete(id); }

  getValue() {
    return this.#cm ? this.#cm.getValue() : this.#textarea.value;
  }

  setValue(value) {
    if (this.#cm) {
      const cursor = this.#cm.getCursor();
      this.#cm.setValue(value);
      this.#cm.setCursor(cursor);
    } else {
      this.#textarea.value = value;
    }
    this.#handlers.change.forEach((handler) => handler(this.getValue()));
  }

  getCursor() {
    if (this.#cm) {
      const { line, ch } = this.#cm.getCursor();
      return { line: line + 1, column: ch + 1, selection: this.#cm.getSelection().length };
    }
    const upTo = this.#textarea.value.slice(0, this.#textarea.selectionStart).split('\n');
    return {
      line: upTo.length,
      column: upTo.at(-1).length + 1,
      selection: this.#textarea.selectionEnd - this.#textarea.selectionStart,
    };
  }

  focus() { (this.#cm ?? this.#textarea).focus(); }
  refresh() { this.#cm?.refresh(); }

  /* ── commands used by menus and shortcuts ────────────── */

  undo() { this.#cm ? this.#cm.undo() : document.execCommand('undo'); }
  redo() { this.#cm ? this.#cm.redo() : document.execCommand('redo'); }

  selectAll() {
    if (this.#cm) this.#cm.execCommand('selectAll');
    else this.#textarea.select();
    this.focus();
  }

  toggleComment() {
    if (!this.#cm?.toggleComment) return false;
    this.#cm.toggleComment({ indent: true });
    return true;
  }

  clear() { this.setValue(''); this.focus(); }

  setPreference(key, value) {
    this.preferences[key] = value;
    if (!this.#cm) {
      if (key === 'fontSize') this.host.style.setProperty('--editor-font-size', `${value}px`);
      return;
    }
    const map = {
      wordWrap: () => this.#cm.setOption('lineWrapping', value),
      lineNumbers: () => this.#cm.setOption('lineNumbers', value),
      tabSize: () => {
        this.#cm.setOption('tabSize', value);
        this.#cm.setOption('indentUnit', value);
      },
      fontSize: () => {
        document.documentElement.style.setProperty('--editor-font-size', `${value}px`);
        this.#cm.refresh();
      },
    };
    map[key]?.();
  }

  /* ── find & replace support ──────────────────────────── */

  /** @returns {{from:number,to:number}[]} character ranges of every match */
  findMatches(query, { caseSensitive = false, useRegex = false } = {}) {
    this.clearMatchHighlights();
    if (!query) return [];

    const text = this.getValue();
    let pattern;
    try {
      const source = useRegex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      pattern = new RegExp(source, caseSensitive ? 'gm' : 'gim');
    } catch {
      return [];
    }

    const ranges = [];
    for (const match of text.matchAll(pattern)) {
      if (match[0] === '') break; // guard against zero-width regexes
      ranges.push({ from: match.index, to: match.index + match[0].length });
    }

    if (this.#cm) {
      ranges.forEach((range) => {
        this.#marks.push(
          this.#cm.markText(
            this.#cm.posFromIndex(range.from),
            this.#cm.posFromIndex(range.to),
            { className: 'cm-devpad-match' },
          ),
        );
      });
    }
    return ranges;
  }

  highlightMatch(range) {
    if (!range) return;
    if (this.#cm) {
      const from = this.#cm.posFromIndex(range.from);
      const to = this.#cm.posFromIndex(range.to);
      this.#marks.push(this.#cm.markText(from, to, { className: 'cm-devpad-match-current' }));
      this.#cm.setSelection(from, to);
      this.#cm.scrollIntoView({ from, to }, 80);
    } else {
      this.#textarea.focus();
      this.#textarea.setSelectionRange(range.from, range.to);
    }
  }

  clearMatchHighlights() {
    this.#marks.forEach((mark) => mark.clear());
    this.#marks = [];
  }

  replaceRange(range, replacement) {
    if (this.#cm) {
      this.#cm.replaceRange(replacement, this.#cm.posFromIndex(range.from), this.#cm.posFromIndex(range.to));
    } else {
      const { value } = this.#textarea;
      this.#textarea.value = value.slice(0, range.from) + replacement + value.slice(range.to);
      this.#handlers.change.forEach((handler) => handler(this.getValue()));
    }
  }

  replaceAll(query, replacement, options) {
    const ranges = this.findMatches(query, options);
    if (!ranges.length) return 0;
    // Replace back-to-front so earlier indices stay valid.
    [...ranges].reverse().forEach((range) => this.replaceRange(range, replacement));
    this.clearMatchHighlights();
    return ranges.length;
  }

  /* ── error reporting ─────────────────────────────────── */

  markErrorLine(line) {
    if (!this.#cm || !line) return;
    this.#clearErrorLine();
    const index = line - 1;
    if (index < 0 || index >= this.#cm.lineCount()) return;
    this.#errorLine = this.#cm.addLineClass(index, 'background', 'cm-error-line');
  }

  goToLine(line) {
    if (!this.#cm) return;
    const index = Math.max(0, Math.min(line - 1, this.#cm.lineCount() - 1));
    this.#cm.setCursor({ line: index, ch: 0 });
    this.#cm.scrollIntoView({ line: index, ch: 0 }, 120);
    this.focus();
  }

  #clearErrorLine() {
    if (!this.#cm || this.#errorLine === null) return;
    this.#cm.removeLineClass(this.#errorLine, 'background', 'cm-error-line');
    this.#errorLine = null;
  }
}
