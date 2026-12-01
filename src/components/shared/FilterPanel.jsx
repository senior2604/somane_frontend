import React from 'react';
import SomaneSelect from '../SomaneSelect';

/**
 * Petits conteneurs du panneau de filtres.
 *
 * Toutes les pages de liste réécrivaient le même panneau : un titre, une pile
 * de boutons « à cocher », un bouton « Effacer les filtres ». La référence est
 * `features/comptabilité/pages/PiecesComptables/List.jsx`.
 *
 * Ces composants ne remplacent pas `UnifiedIndexPage` : ils constituent le
 * contenu passé à son prop `renderFilters`. La coquille du panneau (ouverture,
 * fermeture, portail, favoris, regroupement) reste dans `UnifiedIndexPage`.
 *
 * Règle : une page ne doit plus écrire `somane-search-panel__option`,
 * `__options`, `__check` ni `__clear` à la main.
 */

const cx = (...values) => values.filter(Boolean).join(' ');

/** Conteneur racine du contenu de `renderFilters`. */
export function FilterPanel({ children, className = '' }) {
  return <div className={cx('space-y-3 text-xs text-gray-700', className)}>{children}</div>;
}

/**
 * Groupe de filtres avec son titre.
 * `bordered` reproduit le séparateur utilisé entre deux groupes dans la
 * référence Pièces comptables.
 */
export function FilterSection({ title, children, bordered = true, className = '' }) {
  if (!children) return null;

  return (
    <div className={cx(bordered && 'border-t border-gray-200 pt-2', className)}>
      {title ? <p className="mb-1.5 font-semibold text-gray-800">{title}</p> : null}
      {children}
    </div>
  );
}

/** Liste verticale scrollable de filtres à cocher. */
export function FilterOptions({ children, scroll = false, className = '' }) {
  return (
    <div
      className={cx(
        'somane-search-panel__options',
        scroll && 'max-h-56 overflow-y-auto',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Un filtre activable. Le rendu (coche + surbrillance) est celui de la
 * référence : classe `is-active` et `somane-search-panel__check`.
 */
export function FilterOption({ active = false, onClick, children, title, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={cx('somane-search-panel__option', active && 'is-active', className)}
    >
      <span className="somane-search-panel__check">{active ? '✓' : ''}</span>
      <span className="truncate">{children}</span>
    </button>
  );
}

/** Grille pour les filtres de type champ de formulaire (select, date...). */
export function FilterGrid({ children, className = '', columns = 2 }) {
  const columnLayout = columns === 1
    ? 'grid-cols-1'
    : columns === 3
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div className={cx('grid gap-3', columnLayout, className)}>
      {children}
    </div>
  );
}

/** Champ de filtre : libellé + contrôle. */
export function FilterField({ label, children, className = '', span = 1, htmlFor }) {
  return (
    <div className={cx(span === 2 && 'col-span-2', className)}>
      <label htmlFor={htmlFor} className="mb-1 block font-semibold text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

/**
 * Liste déroulante de filtre.
 *
 * Reprend exactement la classe utilisée par les pages
 * (`h-9 w-full rounded border border-gray-300 bg-white px-2 ...`) pour éviter
 * qu'une page réinvente son propre style de select.
 */
export function FilterSelect({
  className = 'h-9 w-full rounded border border-gray-300 bg-white px-2 outline-none focus:border-purple-500',
  ...props
}) {
  return <SomaneSelect className={className} {...props} />;
}

/** Bouton de remise à zéro, aligné sur la référence. */
export function FilterClear({ onClick, children = 'Effacer les filtres', className = '' }) {
  return (
    <button type="button" onClick={onClick} className={cx('somane-search-panel__clear m-0', className)}>
      {children}
    </button>
  );
}

export default FilterPanel;
