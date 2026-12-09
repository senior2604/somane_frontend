import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import GlobalTooltipLayer from './GlobalTooltipLayer';

describe('GlobalTooltipLayer', () => {
  afterEach(() => {
    delete document.documentElement.dataset.tooltips;
    delete document.documentElement.dataset.tooltipPlacement;
  });

  test('keeps the classic tooltip available while a detail card is open', async () => {
    document.dispatchEvent(new CustomEvent('somane:row-preview-toggle', { detail: { open: true } }));
    render(
      <>
        <button type="button" data-somane-tooltip="Texte complet">Texte tronqué</button>
        <GlobalTooltipLayer />
      </>,
    );

    fireEvent.pointerOver(screen.getByRole('button'), { pointerType: 'mouse' });

    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toHaveTextContent('Texte complet');
      expect(screen.getByRole('tooltip')).toHaveClass('is-visible');
    });
  });
});
