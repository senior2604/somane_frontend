import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Badge from './Badge';
import RowActions from './RowActions';

describe('petits composants du design system', () => {
  test('Badge traduit les anciens noms de couleur en tons du design system', () => {
    const { container } = render(<Badge color="green">Actif</Badge>);

    expect(container.querySelector('.somane-status-badge')).toBeInTheDocument();
    expect(container.querySelector('.somane-status-badge--completed')).toBeInTheDocument();
  });

  test('RowActions empêche le clic de propager l’ouverture de la ligne', () => {
    const onRowClick = jest.fn();
    const onAction = jest.fn();

    render(
      <div onClick={onRowClick}>
        <RowActions
          actions={[{ id: 'view', label: 'Voir', icon: <span>V</span>, onClick: onAction }]}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  test('RowActions ne rend rien sans action', () => {
    const { container } = render(<RowActions actions={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
