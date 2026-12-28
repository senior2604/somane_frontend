// src/contexts/EntityContext.jsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { clearBusinessCaches } from '../services/businessCacheScope';

const EntityContext = createContext();

export const useEntity = () => {
  const context = useContext(EntityContext);
  if (!context) {
    throw new Error('useEntity must be used within an EntityProvider');
  }
  return context;
};

/**
 * Variante tolérante pour les composants partagés (conteneurs de liste, de
 * formulaire...) qui peuvent être rendus hors EntityProvider : tests,
 * prévisualisation, pages publiques. Renvoie null au lieu de lever.
 */
export const useOptionalEntity = () => useContext(EntityContext) || null;

export const EntityProvider = ({ children }) => {
  const [activeEntity, setActiveEntity] = useState(null);

  // Charger depuis localStorage au démarrage
  useEffect(() => {
    const saved = localStorage.getItem('currentEntite');
    if (saved) {
      try {
        setActiveEntity(JSON.parse(saved));
      } catch (e) {
        console.error('Erreur chargement entité:', e);
      }
    }
  }, []);

  useEffect(() => {
    const syncActiveEntity = (event) => {
      if (event?.detail === null) {
        setActiveEntity(null);
        return;
      }

      const entity = event?.detail || (() => {
        try {
          const saved = localStorage.getItem('currentEntite');
          return saved ? JSON.parse(saved) : null;
        } catch {
          return null;
        }
      })();
      setActiveEntity(entity);
    };

    window.addEventListener('somane:entity-changed', syncActiveEntity);
    return () => window.removeEventListener('somane:entity-changed', syncActiveEntity);
  }, []);

  // Fonction pour changer d'entité
  const selectEntity = (entity) => {
    if (String(activeEntity?.id ?? '') !== String(entity?.id ?? '')) clearBusinessCaches();
    setActiveEntity(entity);
    localStorage.setItem('currentEntite', JSON.stringify(entity));
    if (entity?.id !== undefined && entity?.id !== null) {
      localStorage.setItem('entiteActive', String(entity.id));
    } else {
      localStorage.removeItem('entiteActive');
    }

    // Mettre à jour aussi l'utilisateur
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (user) {
      user.company_id = entity.id;
      user.entite_active = entity.id;
      localStorage.setItem('user', JSON.stringify(user));
    }
  };

  return (
    <EntityContext.Provider value={{ activeEntity, selectEntity }}>
      {children}
    </EntityContext.Provider>
  );
};
