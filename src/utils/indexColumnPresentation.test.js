import {
  getIndexColumnKind,
  getIndexColumnMinimumWidth,
  MIN_DATE_COLUMN_WIDTH,
  MIN_FLEXIBLE_COLUMN_WIDTH,
  MIN_STATUS_COLUMN_WIDTH,
} from './indexColumnPresentation';

describe('getIndexColumnKind', () => {
  it.each([
    [{ id: 'amount', numeric: true }, 'numeric'],
    [{ id: 'debit', align: 'right' }, 'numeric'],
    [{ id: 'partner', label: 'Partenaire' }, 'text'],
    [{ id: 'start_date', label: 'Date de début' }, 'date'],
    [{ id: 'state', label: 'État' }, 'status'],
    [{ id: 'status', dataType: 'badge' }, 'status'],
  ])('classifies %o as %s', (column, expected) => {
    expect(getIndexColumnKind(column)).toBe(expected);
  });

  it('uses resize minima independently from the initial configured width', () => {
    expect(getIndexColumnMinimumWidth({ id: 'etat', minWidth: 80 })).toBe(MIN_STATUS_COLUMN_WIDTH);
    expect(getIndexColumnMinimumWidth({ id: 'state', minWidth: 140 })).toBe(MIN_STATUS_COLUMN_WIDTH);
    expect(getIndexColumnMinimumWidth({ id: 'date', label: 'Date', minWidth: 200 })).toBe(MIN_DATE_COLUMN_WIDTH);
    expect(getIndexColumnMinimumWidth({ id: 'date', label: 'Date comptable', resizeMinWidth: 144 })).toBe(144);
    expect(getIndexColumnMinimumWidth({ id: 'partner', label: 'Partenaire', minWidth: 160 })).toBe(MIN_FLEXIBLE_COLUMN_WIDTH);
    expect(getIndexColumnMinimumWidth({ id: 'numero', label: 'N° Pièce', resizeMinWidth: 96 })).toBe(96);
    expect(getIndexColumnMinimumWidth({ id: 'amount', numeric: true, minWidth: 85 })).toBe(MIN_FLEXIBLE_COLUMN_WIDTH);
    expect(getIndexColumnMinimumWidth({ id: 'partner', resizeMinWidth: 48 })).toBe(48);
  });
});
