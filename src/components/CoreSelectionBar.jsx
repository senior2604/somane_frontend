import React from 'react';

/** Actions contextualisées affichées après sélection de lignes dans le Core. */
export default function CoreSelectionBar({
  count = 0,
  onEdit,
  onDuplicate,
  onDelete,
  onView,
  onClear,
  summaryLabel = 'élément(s)',
  extraActions = [],
}) {
  if (!count) return null;

  const actionClass = 'somane-list-selection-bar__action';

  return (
    <div className="somane-list-selection-bar" role="toolbar" aria-label="Actions sur la sélection">
      <div className="somane-list-selection-bar__summary">
        {count} {summaryLabel} sélectionné(s)
      </div>
      <div className="somane-list-selection-bar__actions">
        {onView && <button type="button" className={actionClass} disabled={count !== 1} onClick={onView}>Afficher</button>}
        {onEdit && <button type="button" className={actionClass} disabled={count !== 1} onClick={onEdit}>Modifier</button>}
        {onDuplicate && <button type="button" className={actionClass} disabled={count !== 1} onClick={onDuplicate}>Dupliquer</button>}
        {onDelete && <button type="button" className={`${actionClass} is-danger`} onClick={onDelete}>Supprimer</button>}
        {extraActions.map((action) => (
          <button key={action.label} type="button" className={actionClass} disabled={action.disabled} onClick={action.onClick}>
            {action.label}
          </button>
        ))}
        {onClear && <button type="button" className="somane-list-selection-bar__clear" onClick={onClear}>Annuler</button>}
      </div>
    </div>
  );
}
