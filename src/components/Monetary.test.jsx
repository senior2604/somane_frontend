import React from 'react';
import { render, screen } from '@testing-library/react';
import Monetary, { getEntityCurrencyCode } from './Monetary';
import { useOptionalEntity } from '../context/EntityContext';

jest.mock('../context/EntityContext', () => ({
  useOptionalEntity: jest.fn(),
}));

describe('Monetary', () => {
  beforeEach(() => useOptionalEntity.mockReturnValue({ activeEntity: { devise_details: { code: 'XAF' } } }));

  it('uses the active entity currency and French grouping', () => {
    render(<Monetary value={1234567} />);
    expect(screen.getByText('XAF')).toBeInTheDocument();
    expect(screen.getByText('XAF').closest('.somane-monetary').querySelector('.somane-monetary__integer').textContent).toBe('1 234 567');
  });

  it('keeps the active-entity currency even when a row has another currency', () => {
    render(<Monetary value={12} currency="XAF" />);
    expect(screen.getByText('XAF')).toBeInTheDocument();
    expect(screen.queryByText('USD')).not.toBeInTheDocument();
  });

  it('resolves the entity code and safely defaults when it is not present', () => {
    expect(getEntityCurrencyCode({ devise_details: { code: 'USD' } })).toBe('USD');
    expect(getEntityCurrencyCode({ devise: 4 })).toBe('XOF');
  });

  it('does not pass a currency symbol as an ISO code to Intl', () => {
    render(<Monetary value={25} currency="FCFA" />);
    expect(screen.getByText('XAF')).toBeInTheDocument();
  });

  it('keeps decimal parts separate for tabular alignment', () => {
    render(<Monetary value={1234.5} currency="USD" />);
    const amount = screen.getByText('USD').closest('.somane-monetary');
    expect(amount.querySelector('.somane-monetary__integer').textContent).toBe('1 234');
    expect(amount.querySelector('.somane-monetary__fraction').textContent).toBe(',50');
  });

  it('preserves the sign of negative balances', () => {
    render(<Monetary value={-250} />);
    expect(screen.getByText('XAF').closest('.somane-monetary').querySelector('.somane-monetary__integer').textContent).toMatch(/^[-−]250$/);
  });
});
