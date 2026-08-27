/**
 * sandbox.js — two isolated execution strategies.
 *
 * 1. Web Worker  → JavaScript files. No DOM, no page access, terminable,
 *                  so an infinite loop can never freeze the UI.
 * 2. Sandboxed iframe → HTML files that need a document to render. The
 *                  iframe has `sandbox="allow-scripts"` without
 *                  `allow-same-origin`, so it runs in an opaque origin and
 *                  cannot read the page, cookies or storage.
 *
 * Neither path uses eval() in the application context, and user code is
 * never injected into the app's own DOM.
 */

const WORKER_URL = new URL('./worker.js', import.meta.url);

export class WorkerSandbox {
  #worker = null;
  #timer = null;
  #onMessage = null;

  /**
   * @param {string} code
   * @param {(message: object) => void} onMessage
   * @param {{timeout?: number}} options
   */
  start(code, onMessage, { timeout = 5000 } = {}) {
    this.terminate();
    this.#onMessage = onMessage;

    try {
      this.#worker = new Worker(WORKER_URL);
    } catch (error) {
      onMessage({
        type: 'error',
        error: {
          name: 'SandboxError',
          message:
            'The sandbox worker could not start. Serve the project over http:// (a local server or GitHub Pages) rather than opening the file directly.',
        },
      });
      onMessage({ type: 'done', duration: 0 });
      return;
    }

    this.#worker.addEventListener('message', ({ data }) => {
      if (data?.type === 'done') this.#clearTimer();
      this.#onMessage?.(data);
    });

    this.#worker.addEventListener('error', (event) => {
      event.preventDefault();
      this.#clearTimer();
      this.#onMessage?.({
        type: 'error',
        error: { name: 'WorkerError', message: event.message || 'Execution failed inside the sandbox.' },
      });
      this.#onMessage?.({ type: 'done', duration: 0 });
    });

    this.#timer = setTimeout(() => {
      this.terminate();
      onMessage({
        type: 'error',
        error: {
          name: 'TimeoutError',
          message: `Execution stopped after ${timeout} ms. Check for an infinite loop, or raise the limit in Settings.`,
        },
      });
      onMessage({ type: 'done', duration: timeout, timedOut: true });
    }, timeout);

    this.#worker.postMessage({ type: 'run', code });
  }

  terminate() {
    this.#clearTimer();
    this.#worker?.terminate();
    this.#worker = null;
  }

  get isRunning() { return this.#worker !== null; }

  #clearTimer() {
    clearTimeout(this.#timer);
    this.#timer = null;
  }
}

/* ── iframe strategy ────────────────────────────────────── */

const BRIDGE = `<script>
(function () {
  var send = function (level, args) {
    parent.postMessage({ __devpad: true, level: level, args: args.map(function (value) {
      try {
        if (typeof value === 'string') return value;
        if (value instanceof Error) return value.name + ': ' + value.message;
        return JSON.stringify(value, null, 0) || String(value);
      } catch (e) { return String(value); }
    }) }, '*');
  };
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (level) {
    var original = console[level];
    console[level] = function () {
      send(level === 'debug' ? 'log' : level, [].slice.call(arguments));
      if (original) original.apply(console, arguments);
    };
  });
  window.addEventListener('error', function (event) {
    send('error', [event.message + ' (line ' + event.lineno + ')']);
  });
  window.addEventListener('unhandledrejection', function (event) {
    send('error', ['Unhandled rejection: ' + event.reason]);
  });
}());
<\/script>`;

export class IframeSandbox {
  #listener = null;

  constructor(frame) { this.frame = frame; }

  /**
   * @param {string} html raw document source from the user's .html file
   * @param {(message: object) => void} onMessage
   */
  start(html, onMessage) {
    this.stop();

    this.#listener = (event) => {
      if (event.source !== this.frame.contentWindow || !event.data?.__devpad) return;
      onMessage({
        type: 'log',
        level: event.data.level,
        values: event.data.args.map((text) => ({ t: 'string', v: String(text) })),
        time: Date.now(),
      });
    };
    window.addEventListener('message', this.#listener);

    const document_ = html.includes('<head')
      ? html.replace(/<head([^>]*)>/i, `<head$1>${BRIDGE}`)
      : BRIDGE + html;

    this.frame.hidden = false;
    this.frame.srcdoc = document_;
  }

  stop() {
    if (this.#listener) window.removeEventListener('message', this.#listener);
    this.#listener = null;
  }

  clear() {
    this.stop();
    this.frame.srcdoc = '';
    this.frame.hidden = true;
  }
}
