import { getPlacementCandidates, getPreferredVerticalPlacement } from './overlayPlacement';

describe('overlay placement direction', () => {
  test('detail card and classic tooltip prefer opposite vertical directions', () => {
    expect(getPreferredVerticalPlacement('card', 100, 800)).toBe('bottom');
    expect(getPreferredVerticalPlacement('tooltip', 100, 800)).toBe('top');
    expect(getPreferredVerticalPlacement('card', 700, 800)).toBe('top');
    expect(getPreferredVerticalPlacement('tooltip', 700, 800)).toBe('bottom');
  });

  test('classic tooltip tries the opposite side first then flips if space is short', () => {
    expect(getPlacementCandidates('auto', 100, 800)).toEqual(['top', 'bottom', 'right', 'left']);
    expect(getPlacementCandidates('auto', 700, 800)).toEqual(['bottom', 'top', 'right', 'left']);
  });

  test('explicit tooltip placement remains honored', () => {
    expect(getPlacementCandidates('left', 100, 800)).toEqual(['left', 'bottom', 'top', 'right']);
  });
});
