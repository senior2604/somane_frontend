import React from 'react';
import { render, screen } from '@testing-library/react';
import EntityCard from './EntityCard';
import { piecesEntity } from '../../entities/accounting/pieces.entity';

describe('EntityCard account summary', () => {
  test('announces an imbalance as a clear alert', () => {
    render(<EntityCard entity={piecesEntity} record={{ account_lines: [
      { number: '6011000000', label: 'Achats', debit: 500, credit: 0, currency: 'XOF' },
      { number: '4011000000', label: 'Fournisseurs', debit: 0, credit: 450, currency: 'XOF' },
    ] }} />);

    expect(screen.getByRole('alert')).toHaveTextContent('2 écritures comptables · Écart 50 XOF');
  });

  test('shows all account lines and a useful empty state', () => {
    const { rerender } = render(<EntityCard entity={piecesEntity} record={{ account_lines: [
      { number: '6011000000', label: 'Achats', debit: 500, credit: 0, currency: 'XOF' },
      { number: '4011000000', label: 'Fournisseurs', debit: 0, credit: 500, currency: 'XOF' },
    ] }} />);
    expect(screen.getByText('6011000000 · Achats')).toBeInTheDocument();
    expect(screen.getByText('4011000000 · Fournisseurs')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<EntityCard entity={piecesEntity} record={{ account_lines: [] }} />);
    expect(screen.getByText('Aucune écriture détaillée disponible')).toBeInTheDocument();
  });
});
