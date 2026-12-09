import { act, render, screen } from '@testing-library/react';
import GlobalLoadingIndicator from './GlobalLoadingIndicator';

jest.mock('../services/globalLoadingService', () => ({
  getGlobalLoadingSnapshot: () => false,
  subscribeToGlobalLoading: () => () => {},
}));

describe('GlobalLoadingIndicator', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('only appears when navigation is still pending after 250 ms', () => {
    const { rerender } = render(<GlobalLoadingIndicator navigationPending={false} />);

    rerender(<GlobalLoadingIndicator navigationPending />);
    act(() => jest.advanceTimersByTime(249));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');

    rerender(<GlobalLoadingIndicator navigationPending={false} />);
    act(() => jest.advanceTimersByTime(180));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('does not flash for navigation completed before the 250 ms threshold', () => {
    const { rerender } = render(<GlobalLoadingIndicator navigationPending={false} />);

    rerender(<GlobalLoadingIndicator navigationPending />);
    act(() => jest.advanceTimersByTime(100));
    rerender(<GlobalLoadingIndicator navigationPending={false} />);
    act(() => jest.advanceTimersByTime(300));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
