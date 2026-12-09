import React from 'react';

/**
 * Groupe d'actions d'une ligne de tableau.
 *
 * Plusieurs pages de liste réécrivaient les mêmes trois boutons (voir,
 * modifier, supprimer) avec des couleurs et des tailles légèrement
 * différentes. Ce composant centralise le rendu et empêche le clic de
 * propager l'ouverture de la ligne.
 *
 * Il s'utilise dans une colonne de `UnifiedIndexPage` :
 *
 *   {
 *     id: 'actions',
 *     label: '',
 *     width: 108,
 *     sortable: false,
 *     render: (_, row) => (
 *       <RowActions
 *         actions={[
 *           { id: 'view', label: 'Voir', icon: <FiEye />, tone: 'info', onClick: () => open(row) },
 *           { id: 'edit', label: 'Modifier', icon: <FiEdit2 />, onClick: () => edit(row) },
 *           { id: 'delete', label: 'Supprimer', icon: <FiTrash2 />, tone: 'danger', onClick: () => remove(row) },
 *         ]}
 *       />
 *     ),
 *   }
 */

const TONE_CLASS = {
  info: 'somane-icon--info',
  primary: 'somane-icon--primary',
  success: 'somane-icon--success',
  warning: 'somane-icon--warning',
  danger: 'somane-icon--danger',
  muted: 'somane-icon--muted',
};

export default function RowActions({ actions = [], className = '' }) {
  if (!actions.length) return null;

  return (
    <div className={`flex items-center gap-0.5 ${className}`.trim()}>
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          title={action.label}
          aria-label={action.label}
          disabled={action.disabled}
          onClick={(event) => {
            event.stopPropagation();
            action.onClick?.(event);
          }}
          className={`somane-icon-btn rounded ${TONE_CLASS[action.tone] || ''}`.trim()}
        >
          {action.icon}
        </button>
      ))}
    </div>
  );
}
