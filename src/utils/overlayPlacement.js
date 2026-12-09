export function getPreferredVerticalPlacement(kind, y, viewportHeight) {
  const cardOpensBelow = y < viewportHeight / 2;
  if (kind === 'card') return cardOpensBelow ? 'bottom' : 'top';
  return cardOpensBelow ? 'top' : 'bottom';
}

export function getPlacementCandidates(preference, y, viewportHeight, oppositeTo) {
  if (oppositeTo === 'top' || oppositeTo === 'bottom') {
    return [oppositeTo, ...['bottom', 'top', 'right', 'left'].filter((place) => place !== oppositeTo)];
  }
  if (preference !== 'auto') {
    return [preference, ...['bottom', 'top', 'right', 'left'].filter((place) => place !== preference)];
  }
  const verticalFirst = getPreferredVerticalPlacement('tooltip', y, viewportHeight);
  const otherVertical = verticalFirst === 'top' ? 'bottom' : 'top';
  return [verticalFirst, otherVertical, 'right', 'left'];
}

