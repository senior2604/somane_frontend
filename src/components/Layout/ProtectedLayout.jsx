import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
<<<<<<< HEAD
import MainLayout from '../../layouts/MainLayout';
import { UiProvider } from '../../context/UiContext';
import { authService } from '../../services/authService';
=======
import ApplicationRouteLayout from '../ApplicationRouteLayout';
import { isAuthenticated } from '../../services/session';

const readEntities = () => {
  const storedEntities = localStorage.getItem('userEntites');
  if (storedEntities === null) return null;
  try {
    const parsed = JSON.parse(storedEntities);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
>>>>>>> a81b4778bba0a69c6a7feeee37164bb21db740d2

const ProtectedLayout = () => {
  const checkEntiteSelection = () => {
    const currentEntite = localStorage.getItem('currentEntite');

    if (!currentEntite) {
      const entites = readEntities();

      if (entites === null) {
        return { redirect: '/select-entite' };
      }

      if (entites.length === 0) {
        return { redirect: '/no-entite' };
      }

      if (entites.length > 1) {
        return { redirect: '/select-entite' };
      }

      if (entites.length === 1) {
        localStorage.setItem('currentEntite', JSON.stringify(entites[0]));
        localStorage.setItem('entiteActive', String(entites[0].id));
        return { redirect: null };
      }
    }

    return { redirect: null };
  };

  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  const entiteCheck = checkEntiteSelection();

  if (entiteCheck.redirect) {
    return <Navigate to={entiteCheck.redirect} replace />;
  }

  return (
    <ApplicationRouteLayout>
      <Outlet />
    </ApplicationRouteLayout>
  );
};

export default ProtectedLayout;
