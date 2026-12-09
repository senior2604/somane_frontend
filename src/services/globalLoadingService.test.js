import {
  beginGlobalLoading,
  getGlobalLoadingSnapshot,
  subscribeToGlobalLoading,
} from './globalLoadingService';

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

test('shows only requests that last longer than the delay', () => {
  const finish = beginGlobalLoading();

  jest.advanceTimersByTime(249);
  expect(getGlobalLoadingSnapshot()).toBe(false);
  jest.advanceTimersByTime(1);
  expect(getGlobalLoadingSnapshot()).toBe(true);

  finish();
  expect(getGlobalLoadingSnapshot()).toBe(false);
});

test('keeps the indicator visible until all concurrent requests finish', () => {
  const finishFirst = beginGlobalLoading();
  const finishSecond = beginGlobalLoading();
  jest.advanceTimersByTime(250);

  finishFirst();
  expect(getGlobalLoadingSnapshot()).toBe(true);
  finishSecond();
  expect(getGlobalLoadingSnapshot()).toBe(false);
});

test('silent requests do not show or publish the indicator', () => {
  const listener = jest.fn();
  const unsubscribe = subscribeToGlobalLoading(listener);
  const finish = beginGlobalLoading({ silent: true });
  jest.advanceTimersByTime(500);
  finish();

  expect(getGlobalLoadingSnapshot()).toBe(false);
  expect(listener).not.toHaveBeenCalled();
  unsubscribe();
});
