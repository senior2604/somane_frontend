export const NAVIGATION_CLIENT_TIMEOUT_MS = 120_000;

export class NavigationTimeoutError extends Error {
  constructor(timeoutMs = NAVIGATION_CLIENT_TIMEOUT_MS) {
    super(`Le chargement de la page a dépassé ${Math.round(timeoutMs / 1000)} secondes.`);
    this.name = 'NavigationTimeoutError';
    this.code = 'NAVIGATION_TIMEOUT';
    this.timeoutMs = timeoutMs;
  }
}

export async function runWithNavigationTimeout(request, prepare, timeoutMs = NAVIGATION_CLIENT_TIMEOUT_MS) {
  const controller = new AbortController();
  const abortFromRouter = () => controller.abort(request.signal.reason);
  if (request.signal.aborted) abortFromRouter();
  else request.signal.addEventListener('abort', abortFromRouter, { once: true });

  const navigationRequest = new Request(request.url, { signal: controller.signal });
  let timeoutId;
  try {
    return await Promise.race([
      prepare({ request: navigationRequest }),
      new Promise((resolve, reject) => {
        timeoutId = setTimeout(() => {
          const error = new NavigationTimeoutError(timeoutMs);
          reject(error);
          controller.abort(error);
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
    request.signal.removeEventListener('abort', abortFromRouter);
  }
}
