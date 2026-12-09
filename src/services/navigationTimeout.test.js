import {
  NAVIGATION_CLIENT_TIMEOUT_MS,
  NavigationTimeoutError,
  runWithNavigationTimeout,
} from './navigationTimeout';

describe('navigation client timeout', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('waits past the former ten-second cutoff until the destination is ready', async () => {
    const request = new Request('http://erp.test/comptabilite/pieces');
    let finish;
    const promise = runWithNavigationTimeout(request, () => new Promise((resolve) => { finish = resolve; }));
    jest.advanceTimersByTime(10_001);
    await Promise.resolve();
    let settled = false;
    promise.then(() => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    finish({ ready: true });
    await expect(promise).resolves.toEqual({ ready: true });
  });

  it('shows a recoverable timeout after 120 seconds and aborts the pending request', async () => {
    const request = new Request('http://erp.test/comptabilite/pieces');
    let signal;
    const promise = runWithNavigationTimeout(request, ({ request: pendingRequest }) => {
      signal = pendingRequest.signal;
      return new Promise(() => {});
    });
    const expectation = expect(promise).rejects.toBeInstanceOf(NavigationTimeoutError);

    jest.advanceTimersByTime(NAVIGATION_CLIENT_TIMEOUT_MS - 1);
    expect(signal.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    await expectation;
    expect(signal.aborted).toBe(true);
  });
});
