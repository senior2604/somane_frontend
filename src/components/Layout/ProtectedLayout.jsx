import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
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

const isEnabled = (value) => value === true || value === 1 || String(value).toLowerCase() === 'true';

const readUser = () => {
  try {
    const raw = localStorage.getItem('user_data') || localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const getEntityId = (value) => {
  if (value && typeof value === 'object') {
    const related = value.entite_details ?? value.entite ?? value.entity ?? value.company;
    if (related && related !== value) return getEntityId(related);
    return value.entite_id ?? value.entity_id ?? value.company_id ?? value.id ?? value.pk ?? null;
  }
  return value ?? null;
};

const getEntityFromProfile = (link) => {
  if (!link) return null;
  const related = link.entite_details ?? link.entite ?? link.entity ?? link.company;
  if (related && typeof related === 'object') {
    const id = getEntityId(related);
    return id == null ? null : { ...related, id };
  }

  const id = getEntityId(link);
  if (id == null) return null;
  const name = link.raison_sociale ?? link.nom ?? link.name ?? '';
  return { id, raison_sociale: name, nom: name, statut: true };
};

const saveActiveEntity = (entity) => {
  localStorage.setItem('currentEntite', JSON.stringify(entity));
  localStorage.setItem('entiteActive', String(entity.id));
  localStorage.setItem('entite_active', String(entity.id));
  window.dispatchEvent(new CustomEvent('somane:entity-changed', { detail: entity }));
};

const ProtectedLayout = () => {
  const checkEntiteSelection = () => {
    const currentEntite = localStorage.getItem('currentEntite');

    if (!currentEntite) {
      const entites = readEntities() || [];
      const user = readUser();
      const affiliations = Array.isArray(user?.entites) ? user.entites : [];
      const defaultAffiliation = affiliations.find((link) =>
        isEnabled(link.defaut ?? link.est_defaut)
      );
      const preferredId = getEntityId(defaultAffiliation);
      const preferredEntity = entites.find((entity) =>
        String(entity.id) === String(preferredId)
      ) || getEntityFromProfile(defaultAffiliation);

      if (preferredEntity) {
        saveActiveEntity(preferredEntity);
        return { redirect: null };
      }

      if (entites.length === 0) {
        return { redirect: affiliations.length > 0 ? '/select-entite' : '/no-entite' };
      }

      if (entites.length > 1) {
        return { redirect: '/select-entite' };
      }

      if (entites.length === 1) {
        saveActiveEntity(entites[0]);
      }
    }

    return { redirect: null };
  };

  if (!isAuthenticated()) {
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
