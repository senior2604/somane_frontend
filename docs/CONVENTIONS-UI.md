# Conventions UI — Somane

Ce document est le contrat d'interface du front. Il répond à une seule
question : **quel composant utiliser, avec quels props, pour ne pas réécrire
une page de plus**.

La page de référence est **Comptabilité → Pièces comptables**
(`src/features/comptabilité/pages/PiecesComptables/List.jsx`). En cas de doute,
c'est son rendu qui fait foi.

---

## 1. Règle générale

Une page ne doit contenir **que** :

1. le chargement des données (store ou service) ;
2. la définition des colonnes / champs ;
3. les handlers métier (navigation, suppression, export...) ;
4. le contenu **interne** des filtres.

Tout le reste (en-tête, barre d'outils, recherche, panneau de filtres, puces,
tableau, pagination, sélection, colonnes visibles, favoris, états vide/erreur,
groupement, kanban) appartient aux conteneurs.

| Besoin | Composant |
| --- | --- |
| Liste, tableau, kanban, arbre | `components/UnifiedIndexPage.jsx` |
| Création / édition / consultation | `components/UnifiedFormPage.jsx` |
| Contenu du panneau de filtres | `components/shared/FilterPanel.jsx` |
| Badge libre (valeur, compteur) | `components/shared/Badge.jsx` |
| Boutons d'action d'une ligne | `components/shared/RowActions.jsx` |
| Badge de statut métier | `components/StatusBadge.jsx` |
| Dates, nombres, montants | `utils/format.js` |
| Erreur / chargement / confirmation | `components/FeedbackPrimitives.jsx` |

Interdit dans une page :

- écrire un `<table>` à la main ;
- réimplémenter un en-tête de page, une barre d'outils ou une pagination ;
- rédéfinir `formatDate`, `formatCurrency`, un `Badge` local ;
- écrire à la main les classes `somane-search-panel__option`, `__options`,
  `__check`, `somane-list-table__*` ;
- passer `renderRow` pour afficher un widget de modèle.

---

## 2. `UnifiedIndexPage` — liste

### En-tête commun

La structure et les dimensions de l'en-tête sont rendues uniquement par
`UnifiedIndexPage`. Une page ne reconstruit pas son titre, son résumé, son
action contextuelle, sa recherche, ses vues ou sa pagination. Les éléments
spécifiques au métier sont déclarés dans `pageHeader` :

```jsx
<UnifiedIndexPage
  title="Pièces comptables"
  pageHeader={{
    summary: [
      { id: 'total', label: 'Total TTC', value: formattedTotal, title: exactTotal },
    ],
    actions: [{ id: 'document-tools', render: () => <DocumentTools /> }],
  }}
  // autres données de la liste
/>
```

`summary` fournit les indicateurs propres à la page; `actions` fournit ses
actions contextuelles près du titre. Leur disposition et leur style restent
communs. `pageHeader` est l'unique API pour ces deux emplacements.

### Props indispensables

```jsx
<UnifiedIndexPage
  title="Comptes comptables"
  modelName="comptabilite.AccountAccount"
  memoryKey="comptabilite:accounts:index:v3"
  rows={rows}
  rowKey="id"
  columns={columns}
  loading={loading}
  error={error}
  emptyText="Aucun compte"
  searchValue={search}
  onSearchChange={setSearch}
  filterChips={filterChips}
  onRemoveFilterChip={removeFilterChip}
  renderFilters={renderFilters}
  primaryAction={{ label: 'Nouveau compte', icon: <FiPlus />, onClick: create }}
  onRowOpen={openRecord}
  page={page}
  onPageChange={setPage}
  pageSize={pageSize}
  onPageSizeChange={setPageSize}
  visibleColumnIds={visibleColumnIds}
  defaultVisibleColumnIds={DEFAULT_COLUMNS}
  onVisibleColumnsChange={setVisibleColumnIds}
  defaultSortColumn="number"
  defaultSortDirection="asc"
/>
```

### À savoir

- **`modelName` est obligatoire** sur toute page qui affiche des données
  métier. Il active la configuration de vue (colonnes, libellés, widgets) via
  `getConfiguredModelView` / `applyConfiguredListColumns`.
- **Ne pas passer `renderRow`.** Le conteneur rend déjà la case à cocher, le
  striping, le survol, le troncage, `column.render` **et**
  `column.metadataField` (`MetadataFieldDisplay`). Une page qui passe
  `renderRow` réimplémente 25 lignes identiques et perd les évolutions du
  conteneur.
- **Une colonne se décrit, elle ne se dessine pas** : `id`, `label`, `value`,
  `render`, `width`/`minWidth`, `numeric`, `align`.
- `serverSide` : la pagination et le tri sont délégués à l'API. Fournir
  `total`, `page`, `onPageChange`.
- `renderFilters` reçoit `{ close, saveNow, clearSavedState }`. Le conteneur
  fournit **déjà** la coquille du panneau (portail, ouverture, fermeture,
  favoris, regroupement). La page ne fournit que le contenu interne.
- Les **puces de filtres** sont gérées par le conteneur : construire
  `filterChips` (`{ id, label }`) et `onRemoveFilterChip(chip)`.
- Pour un affichage alternatif, utiliser `viewModes`, `viewModeDefinitions`,
  `kanbanSummaryColumns`, `renderCollectionCard` — pas un second tableau.

---

## 3. `UnifiedFormPage` — formulaire

```jsx
<UnifiedFormPage
  title="Compte comptable"
  mode="create"            // create | edit | show
  memoryKey="comptabilite:accounts:form"
  onSave={handleSave}
  saving={saving}
  feedback={feedback}
  traceability={{ open: true, record: account }}
  recordNavigator={{ records, currentId: id }}
>
  {/* champs */}
</UnifiedFormPage>
```

À savoir :

- `mode="show"` réutilise le même formulaire en lecture seule.
- `hasUnsavedChanges`, la confirmation de sortie, le retour arrière et la
  restauration mémoire sont gérés par le conteneur.
- `feedback`, `fieldMessages`, `process` remplacent les `alert` et les blocs
  d'erreur maison.
- La traçabilité se passe via `traceability`, jamais via un panneau recopié.

---

## 4. Filtres — petits conteneurs

`FilterPanel` et ses sous-composants reproduisent exactement la référence
Pièces comptables. Ils s'utilisent **à l'intérieur** de `renderFilters`.

```jsx
import {
  FilterClear, FilterField, FilterGrid, FilterOption,
  FilterOptions, FilterPanel, FilterSection, FilterSelect,
} from '../../../../components/shared/FilterPanel';

const renderFilters = useCallback(({ close }) => (
  <FilterPanel>
    {/* Groupe de cases à cocher */}
    <FilterSection title="Statut" bordered={false}>
      <FilterOptions scroll>
        <FilterOption active={status === 'active'} onClick={() => setStatus('active')}>
          Actifs
        </FilterOption>
        <FilterOption active={status === 'inactive'} onClick={() => setStatus('inactive')}>
          Inactifs
        </FilterOption>
      </FilterOptions>
    </FilterSection>

    {/* Groupe de champs */}
    <FilterGrid>
      <FilterField label="Référentiel" span={2}>
        <FilterSelect value={frameworkId} onChange={(event) => setFrameworkId(event.target.value)}>
          {frameworks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </FilterSelect>
      </FilterField>
    </FilterGrid>

    {hasActiveFilters && (
      <FilterSection>
        <FilterClear onClick={() => { resetFilters(); close(); }} />
      </FilterSection>
    )}
  </FilterPanel>
), [/* deps */]);
```

| Composant | Rôle |
| --- | --- |
| `FilterPanel` | Racine du contenu (`space-y-3 text-xs`) |
| `FilterSection` | Groupe + titre + séparateur (`bordered`) |
| `FilterOptions` | Liste verticale de filtres (`scroll` pour limiter la hauteur) |
| `FilterOption` | Ligne cochable, coché + `is-active` |
| `FilterGrid` / `FilterField` | Grille de champs et libellé |
| `FilterSelect` | `SomaneSelect` avec le style standard |
| `FilterClear` | « Effacer les filtres » |

Ne pas utiliser ces composants pour autre chose que des filtres : ce ne sont
pas des boutons génériques.

---

## 5. Badges

- `StatusBadge` : **statut métier**. Il traduit un identifiant
  (`draft`, `posted`, `paid`, `cancelled`...) en ton. C'est le choix par défaut
  dans les colonnes de statut.
- `shared/Badge` : **valeur libre** (type, compteur, pays...). Il accepte
  `tone` (`success`, `info`, `warning`, `danger`, `neutral`, `draft`,
  `completed`, `in-progress`, `waiting`, `error`, `cancelled`, `archived`) et
  les anciens noms de couleur (`green`, `blue`, `purple`, `slate`, `red`...)
  pour faciliter la migration.

```jsx
import Badge from '../../../../components/shared/Badge';

<Badge tone={row.active ? 'success' : 'neutral'}>
  {row.active ? 'Actif' : 'Inactif'}
</Badge>
```

Aucun `const Badge = ...` local. Aucune couleur Tailwind codée en dur pour un
badge.

---

## 5 bis. Actions de ligne

`shared/RowActions` remplace les séries de boutons « voir / modifier /
supprimer » recopiées dans chaque tableau.

```jsx
import RowActions from '../../../../components/shared/RowActions';

{
  id: 'actions',
  label: 'Actions',
  width: 108,
  sortable: false,
  value: () => '',
  render: (_, row) => (
    <RowActions
      actions={[
        { id: 'view', label: 'Voir', icon: <FiEye />, tone: 'info', onClick: () => open(row) },
        { id: 'edit', label: 'Modifier', icon: <FiEdit2 />, onClick: () => edit(row) },
        { id: 'delete', label: 'Supprimer', icon: <FiTrash2 />, tone: 'danger', onClick: () => remove(row) },
      ]}
    />
  ),
}
```

Le composant arrête la propagation du clic : la ligne ne s'ouvre pas quand on
clique sur une action. Les tons disponibles sont `info`, `primary`, `success`,
`warning`, `danger`, `muted`.

---

## 6. Formats

Source unique : `src/utils/format.js`.

```js
import {
  formatCurrency, formatDate, formatDateInput, formatDateTime,
  formatNumber, formatPercent, displayValue,
} from '../../../../utils/format';
```

- `formatDate('2026-01-12')` → `12/01/2026` (les dates `AAAA-MM-JJ` sont lues
  en heure locale, sans décalage de fuseau).
- `formatCurrency(1234)` → montant en **XOF sans décimales** (devise par
  défaut). `XAF` est traité de la même façon. `EUR`/`USD` gardent 2 décimales.
- `displayValue(null)` → `—`.
- Les valeurs absentes ne doivent jamais produire `NaN`, `Invalid Date` ou
  `undefined` à l'écran.

Ne plus écrire `toLocaleDateString('fr-FR', ...)` dans une page.

---

## 7. Chargement, erreurs, confirmations

`components/FeedbackPrimitives.jsx` fournit :

- `LoadingIndicator`, `Skeleton`, `ProgressIndicator`, `OperationIndicator` ;
- `FeedbackState` (état vide / erreur) ;
- `ConfirmDialog` (remplace `window.confirm`) ;
- `FormMessage` (remplace les messages de champ maison).

Les conteneurs affichent déjà `loading`, `error`, `success`. Une page ne doit
pas ajouter sa propre bannière.

> Reste à migrer : les 79 `alert` et 102 `window.confirm` existants. Toute
> nouvelle page utilise `ConfirmDialog` et `FeedbackState`.

---

## 8. Modèle de données et widgets

Chaîne normale :

1. `configuration` vient de `UiContext` ;
2. `getConfiguredModelView(configuration, 'module.Model', 'list')` retourne la
   vue configurée ;
3. `applyConfiguredListColumns(baseColumns, configuredList.fields, aliases)`
   attache `metadataField` aux colonnes ;
4. `UnifiedIndexPage` rend `metadataField.widget` avec
   `MetadataFieldDisplay`.

Conséquence : **une page n'a plus besoin de `MetadataFieldDisplay`**. Si un
widget ne s'affiche pas, corriger `applyConfiguredListColumns` ou le conteneur,
pas la page.

Les `aliases` servent quand le nom du champ modèle diffère de l'`id` de colonne
(ex. `name` → `nom`, `country` → `pays`).

---

## 9. Design system

Les classes `somane-*` de `src/styles/design-system.css` sont la seule source
de style structurel :

- `somane-page-header-row`, `somane-page-title` ;
- `somane-btn`, `somane-btn--primary|secondary|danger|success` ;
- `somane-search-panel*`, `somane-list-table*`, `somane-status-badge--*` ;
- `somane-data-number`, `somane-data-*`.

Les classes Tailwind restent autorisées pour la mise en page locale
(`space-y-3`, `grid`, `truncate`...), pas pour recréer un bouton, un badge ou
un panneau.

---

## 10. Navigation globale

Le changement de page utilise le loader racine de `AppRouter.jsx` et le registre
commun `navigationRouteLoaders.js`. Les destinations comptables raccordées
attendent leurs données initiales avant d'être affichées :

1. l'utilisateur clique sur un lien ou appelle `navigate()` ;
2. React Router garde la page courante affichée pendant que le loader s'exécute ;
3. l'indicateur « Chargement… » en bas à gauche apparaît si l'attente dépasse
   250 ms ;
4. le loader enregistré charge les données initiales de la page cible, que la
   page consomme au rendu au lieu de relancer immédiatement la même requête ;
5. le changement de page n'a lieu qu'une fois le loader résolu.

Le chargement commence après la demande de navigation, jamais au survol ou en
anticipation. La page actuelle reste affichée pendant les loaders enregistrés.
Une route est considérée comme raccordée uniquement si elle possède un loader
enregistré **et** si sa page consomme les données préparées (sans relancer la
même requête initiale). Les routes actuellement raccordées comprennent les
pièces (détail/édition), paiements, écritures, journaux, méthodes et conditions
de paiement, immobilisations et catégories; les listes Core entités,
partenaires, banques, pays, devises, modules, langues, groupes, banques de
partenaires, taux de change, subdivisions, paramètres, affiliations et tâches;
et les référentiels Comptabilité frameworks, groupes, types, comptes, taxes,
groupes de taxes, retenues, positions fiscales.

**Ce comportement n'est pas encore universel.** Les autres destinations Core et
Comptabilité, notamment plusieurs formulaires/fiches et écrans analytiques,
doivent encore être migrées. Ne pas déclarer la navigation uniforme avant que
chaque route métier ait un loader et une consommation vérifiés; la liste des
routes couvertes doit être mise à jour avec chaque migration. L'indicateur ne
force pas une durée minimale de navigation : si la destination est prête
rapidement, on n'affiche pas de flash de chargement.

```js
import { registerRouteLoader } from '../../../services/navigationRouteLoaders';
registerRouteLoader('/comptabilite/pieces/:id', loadPiece);
```

---

## 11. Checklist avant de créer une page

- [ ] `UnifiedIndexPage` ou `UnifiedFormPage` utilisé.
- [ ] `modelName` fourni et `applyConfiguredListColumns` appliqué.
- [ ] Pas de `renderRow`, pas de `<table>` manuel.
- [ ] Filtres dans `FilterPanel`, puces via `filterChips`.
- [ ] Statut via `StatusBadge`, valeur via `shared/Badge`, actions via `RowActions`.
- [ ] Dates/montants via `utils/format`.
- [ ] Données initiales préparées par le loader de navigation partagé et
      consommées par `useRouteBootstrap` quand la route est enregistrée.
- [ ] Dépendance lourde utilisée ponctuellement chargée à la demande via son
      service partagé (ex. `services/loadXlsx`), jamais importée statiquement
      dans plusieurs pages.
- [ ] Pas de `alert` ni de `window.confirm` nouveau.
- [ ] `npx react-scripts test --watchAll=false` et
      `npx react-scripts build` passent (sans `CI=true`).
