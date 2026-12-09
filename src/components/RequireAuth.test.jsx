import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RequireAuth from './RequireAuth';
import { SESSION_KEYS } from '../services/session';

const renderProtectedRoute = () =>
  render(
    <MemoryRouter initialEntries={['/comptabilite']}>
      <Routes>
        <Route path="/login" element={<div>page de connexion</div>} />
        <Route
          path="/comptabilite"
          element={
            <RequireAuth>
              <div>espace protégé</div>
            </RequireAuth>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe('RequireAuth', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  test('redirige vers /login quand aucun token n\'est présent', () => {
    renderProtectedRoute();

    expect(screen.queryByText('page de connexion')).not.toBeNull();
    expect(screen.queryByText('espace protégé')).toBeNull();
  });

  test('affiche la route quand une session valide existe', () => {
    localStorage.setItem(
      SESSION_KEYS.access,
      'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoxfQ.signature-suffisamment-longue'
    );

    renderProtectedRoute();

    expect(screen.queryByText('espace protégé')).not.toBeNull();
  });
});
