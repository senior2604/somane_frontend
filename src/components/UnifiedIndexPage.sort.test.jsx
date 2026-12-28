import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UnifiedIndexPage from './UnifiedIndexPage';

jest.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ notify: jest.fn() }),
}));

const rows = [
  { id: 'z', name: 'Zulu', detail: 'Z' },
  { id: 'a', name: 'Alpha', detail: 'A' },
];

const renderIndex = ({ allowColumnVisibility = false } = {}) => render(
  <MemoryRouter>
    <UnifiedIndexPage
      title="Éléments"
      rows={rows}
      columns={[{ id: 'name', label: 'Nom', minWidth: 200 }, { id: 'detail', label: 'Détail', minWidth: 120 }]}
      rowKey="id"
      viewModes={['list']}
      allowColumnResize
      allowColumnVisibility={allowColumnVisibility}
      lockMainScroll={false}
    />
  </MemoryRouter>,
);

const getRenderedNames = () => Array.from(document.querySelectorAll('tbody tr'))
  .map((row) => row.textContent.trim());

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

const ControlledSortIndex = ({ onSortChange }) => {
  const [sortColumn, setSortColumn] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');

  return (
    <MemoryRouter>
      <UnifiedIndexPage
        title="Éléments"
        rows={rows}
        columns={[{ id: 'name', label: 'Nom' }, { id: 'detail', label: 'Détail' }]}
        rowKey="id"
        viewModes={['list']}
        allowColumnResize={false}
        allowColumnVisibility={false}
        lockMainScroll={false}
        serverSide
        sortColumn={sortColumn}
        sortDirection={sortDirection}
        onSortChange={(column, direction, definition) => {
          onSortChange(column, direction, definition);
          setSortColumn(column);
          setSortDirection(direction);
        }}
      />
    </MemoryRouter>
  );
};

test('cycles sorting through ascending, descending, and unsorted when clicking a column header', () => {
  renderIndex();
  const header = screen.getByRole('columnheader', { name: 'Nom' });

  fireEvent.click(screen.getByRole('button', { name: 'Trier Nom par ordre croissant' }).querySelector('svg'));
  expect(getRenderedNames()[0]).toContain('Alpha');
  expect(header).toHaveAttribute('aria-sort', 'ascending');

  fireEvent.click(screen.getByRole('button', { name: 'Trier Nom par ordre décroissant' }));
  expect(getRenderedNames()[0]).toContain('Zulu');
  expect(header).toHaveAttribute('aria-sort', 'descending');

  fireEvent.click(screen.getByRole('button', { name: 'Annuler le tri de Nom' }));
  expect(getRenderedNames()[0]).toContain('Zulu');
  expect(header).toHaveAttribute('aria-sort', 'none');
});

test('controlled server-side sorting sends all three states to the page', () => {
  const onSortChange = jest.fn();
  render(<ControlledSortIndex onSortChange={onSortChange} />);

  fireEvent.click(screen.getByRole('button', { name: 'Trier Nom par ordre décroissant' }));
  expect(onSortChange).toHaveBeenLastCalledWith('name', 'desc', expect.objectContaining({ id: 'name' }));

  fireEvent.click(screen.getByRole('button', { name: 'Annuler le tri de Nom' }));
  expect(onSortChange).toHaveBeenLastCalledWith(null, null, expect.objectContaining({ id: 'name' }));
  expect(screen.getByRole('columnheader', { name: 'Nom' })).toHaveAttribute('aria-sort', 'none');

  fireEvent.click(screen.getByRole('button', { name: 'Trier Nom par ordre croissant' }));
  expect(onSortChange).toHaveBeenLastCalledWith('name', 'asc', expect.objectContaining({ id: 'name' }));
});

test('clicking the resize handle does not sort, while clicking the header still sorts', () => {
  renderIndex();
  const header = screen.getByRole('columnheader', { name: 'Nom' });

  fireEvent.click(screen.getByRole('button', { name: 'Redimensionner Nom' }));
  expect(header).toHaveAttribute('aria-sort', 'none');

  fireEvent.click(header);
  expect(header).toHaveAttribute('aria-sort', 'ascending');
});

test('dragging the resize handle changes the rendered column width', () => {
  const { container } = renderIndex();
  const header = screen.getByRole('columnheader', { name: 'Nom' });
  const handle = screen.getByRole('button', { name: 'Redimensionner Nom' });
  const startWidth = Number.parseFloat(header.style.width);
  jest.spyOn(header, 'getBoundingClientRect').mockReturnValue({ width: startWidth, x: 0, right: startWidth, left: 0 });

  fireEvent.mouseDown(handle, { clientX: 100 });
  fireEvent.mouseMove(document, { clientX: 160 });
  fireEvent.mouseUp(document);

  expect(Number.parseFloat(header.style.width)).toBeGreaterThan(startWidth);
  expect(container.querySelector('.somane-list-table-scroll')).toBeInTheDocument();
});

test('resetting column widths restores the configured width after resizing', () => {
  renderIndex({ allowColumnVisibility: true });
  const header = screen.getByRole('columnheader', { name: 'Nom' });
  const handle = screen.getByRole('button', { name: 'Redimensionner Nom' });
  const initialWidth = Number.parseFloat(header.style.width);
  jest.spyOn(header, 'getBoundingClientRect').mockReturnValue({ width: initialWidth, x: 0, right: initialWidth, left: 0 });

  fireEvent.mouseDown(handle, { clientX: 100 });
  fireEvent.mouseMove(document, { clientX: 160 });
  fireEvent.mouseUp(document);
  expect(Number.parseFloat(header.style.width)).toBeGreaterThan(initialWidth);

  fireEvent.click(screen.getByTitle('Afficher ou masquer les colonnes'));
  fireEvent.click(screen.getByText('Reinitialiser la largeur des colonnes'));
  expect(Number.parseFloat(header.style.width)).toBe(initialWidth);
});

test('delays preview loading and aborts its request after leaving the row', async () => {
  jest.useFakeTimers();
  let requestSignal;
  const load = jest.fn((_row, { signal }) => new Promise((resolve) => {
    requestSignal = signal;
    signal.addEventListener('abort', () => resolve({ cancelled: true }), { once: true });
  }));
  const { container, unmount } = render(
    <MemoryRouter>
      <UnifiedIndexPage
        title="Éléments"
        rows={[{ id: 'preview', name: 'Pièce test' }]}
        columns={[{ id: 'name', label: 'Nom' }]}
        rowKey="id"
        viewModes={['list']}
        allowColumnResize={false}
        allowColumnVisibility={false}
        lockMainScroll={false}
        rowPreview={{ delay: 600, render: () => <span>Aperçu</span>, load }}
      />
    </MemoryRouter>,
  );

  try {
    const row = container.querySelector('tbody tr');
    fireEvent.mouseEnter(row);
    act(() => jest.advanceTimersByTime(599));
    expect(load).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(load).toHaveBeenCalledTimes(1);
    expect(requestSignal).toBeInstanceOf(AbortSignal);

    fireEvent.mouseLeave(row);
    act(() => jest.advanceTimersByTime(450));
    expect(requestSignal.aborted).toBe(true);
  } finally {
    unmount();
    jest.useRealTimers();
  }
});
