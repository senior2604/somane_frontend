import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { isAuthenticated } from '../services/session';

/**
 * Garde d'authentification pour les groupes de routes qui ont leur propre
 * layout (comptabilité, ventes, achats, états financiers).
 *
 * Ces modules étaient montés hors de <ProtectedLayout /> : on pouvait donc
 * ouvrir leurs écrans sans être connecté.
 */
export default function RequireAuth({ children }) {
  const location = useLocation();

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ?? <Outlet />;
}
