import React from 'react';

/**
 * Badge générique aligné sur le design system.
 *
 * Avant : chaque page redéfinissait son propre `Badge` avec des couleurs
 * Tailwind locales (`bg-green-100 text-green-700`...). Résultat : 5 variantes
 * visuelles pour la même information.
 *
 * `StatusBadge` reste le composant dédié aux statuts métier (il traduit un
 * identifiant métier en ton). `Badge` sert aux valeurs libres et accepte les
 * anciens noms de couleur pour permettre une migration sans réécriture.
 */

const TONE_BY_ALIAS = {
  // Noms sémantiques
  success: 'completed',
  info: 'in-progress',
  progress: 'in-progress',
  warning: 'waiting',
  danger: 'error',
  muted: 'neutral',
  accent: 'draft',
  // Anciens noms utilisés dans les pages
  green: 'completed',
  emerald: 'completed',
  blue: 'in-progress',
  cyan: 'in-progress',
  purple: 'draft',
  violet: 'draft',
  indigo: 'draft',
  slate: 'neutral',
  gray: 'neutral',
  grey: 'neutral',
  red: 'error',
  rose: 'error',
  orange: 'waiting',
  amber: 'waiting',
  yellow: 'waiting',
  dark: 'archived',
};

export default function Badge({ children, tone, color, className = '', title }) {
  const requested = tone || color || 'neutral';
  const resolved = TONE_BY_ALIAS[requested] || requested;

  return (
    <span
      title={title}
      className={`somane-status-badge somane-status-badge--${resolved} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
