const listeners = new Set();
let activeRequests = 0;
let visible = false;
let showTimer = null;

function publish() {
  listeners.forEach((listener) => listener());
}

export function subscribeToGlobalLoading(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getGlobalLoadingSnapshot() {
  return visible;
}

export function beginGlobalLoading({ silent = false } = {}) {
  if (silent) return () => {};

  activeRequests += 1;
  if (activeRequests === 1) {
    showTimer = window.setTimeout(() => {
      showTimer = null;
      if (activeRequests > 0 && !visible) {
        visible = true;
        publish();
      }
    }, 250);
  }

  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    activeRequests = Math.max(0, activeRequests - 1);

    if (activeRequests === 0) {
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
      }
      if (visible) {
        visible = false;
        publish();
      }
    }
  };
}
