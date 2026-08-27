/**
 * runner.js — decides how a file should run and reports the result.
 *
 * JavaScript goes to the Web Worker sandbox; HTML goes to the sandboxed
 * iframe preview. Everything else is refused with a clear message.
 */
import { WorkerSandbox, IframeSandbox } from './sandbox.js';
import { isHtmlFile, isRunnable } from '../utils/validators.js';
import { extensionOf } from '../utils/helpers.js';

export class Runner {
  #worker = new WorkerSandbox();
  #iframe;
  #startedAt = 0;
  #errorCount = 0;

  /**
   * @param {{previewFrame: HTMLIFrameElement, onEvent: Function, onStart: Function, onFinish: Function}} deps
   */
  constructor({ previewFrame, onEvent, onStart, onFinish }) {
    this.#iframe = new IframeSandbox(previewFrame);
    this.onEvent = onEvent;
    this.onStart = onStart;
    this.onFinish = onFinish;
  }

  /**
   * @param {{name:string, content:string}} file
   * @param {{timeout?:number}} options
   */
  run(file, { timeout = 5000 } = {}) {
    if (!file) return { ok: false, reason: 'Open a file first.' };

    if (!isRunnable(file.name)) {
      return {
        ok: false,
        reason: `DevPad runs .js and .html files. "${extensionOf(file.name) || 'this file'}" can be edited and exported, but not executed.`,
      };
    }

    this.#errorCount = 0;
    this.#startedAt = performance.now();
    this.onStart?.({ file, mode: isHtmlFile(file.name) ? 'iframe' : 'worker' });

    if (isHtmlFile(file.name)) {
      this.#iframe.start(file.content, (message) => this.#handle(message));
      // The iframe keeps running as long as it is displayed, so the "finished"
      // signal is sent once the document has been handed over.
      requestAnimationFrame(() => {
        this.onFinish?.({ duration: performance.now() - this.#startedAt, errors: 0, mode: 'iframe' });
      });
      return { ok: true, mode: 'iframe' };
    }

    this.#worker.start(file.content, (message) => this.#handle(message), { timeout });
    return { ok: true, mode: 'worker' };
  }

  stop() {
    this.#worker.terminate();
    this.#iframe.stop();
    this.onFinish?.({ duration: performance.now() - this.#startedAt, errors: this.#errorCount, stopped: true });
  }

  clearPreview() { this.#iframe.clear(); }

  #handle(message) {
    if (message.type === 'error') this.#errorCount += 1;

    if (message.type === 'done') {
      this.onFinish?.({ duration: message.duration, errors: this.#errorCount, timedOut: message.timedOut, mode: 'worker' });
      return;
    }
    if (message.type === 'ready') return;
    this.onEvent?.(message);
  }
}
