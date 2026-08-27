/**
 * Runs `fn` at most once per `wait` ms, trailing call included.
 * Used for cursor tracking and splitter drags.
 */
export function throttle(fn, wait = 100) {
  let last = 0;
  let timer = null;
  let lastArgs = null;

  return (...args) => {
    const now = Date.now();
    lastArgs = args;
    const remaining = wait - (now - last);

    if (remaining <= 0) {
      clearTimeout(timer);
      timer = null;
      last = now;
      fn(...args);
    } else if (timer === null) {
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn(...lastArgs);
      }, remaining);
    }
  };
}

/** requestAnimationFrame-based throttle for layout-heavy handlers. */
export function rafThrottle(fn) {
  let frame = null;
  return (...args) => {
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      fn(...args);
    });
  };
}
