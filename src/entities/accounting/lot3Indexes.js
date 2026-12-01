import { standardReferenceIndex } from '../standardReferenceIndex';

const state = (name) => ({
  enabled: true,
  loading: `Chargement ${name}...`,
  error: `Impossible de charger ${name}.`,
  empty: `Aucun élément : ${name}.`,
});
const columns = (pairs) => pairs.map(([key, label]) => ({ key, label }));

const noPreview = 'Aucune donnée complémentaire n’est définie sans doublon avec les colonnes de la liste.';
const noSpecializedViews = 'Aucune vue métier supplémentaire n’est définie dans le preset des listes simples; les vues actuelles restent disponibles via les métadonnées.';

export const assetsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountAsset',
  summary: [
    { id: 'total', label: 'Immobilisations', field: 'total_count' },
    { id: 'running', label: 'En service', field: 'running_count' },
    { id: 'waiting', label: 'En attente', field: 'waiting_count' },
  ],
  search: { placeholder: 'Rechercher une immobilisation...', fields: ['code', 'name', 'category', 'nature', 'asset_group', 'location', 'barcode', 'state'] },
  filters: [
    { key: 'state', label: 'État', type: 'business-status', fields: ['state'] },
    { key: 'type', label: 'Nature', type: 'select', fields: ['nature'] },
    { key: 'category', label: 'Catégorie', type: 'relation', fields: ['category'] },
  ],
  columns: columns([
    ['code', "N° d'inventaire"], ['name', 'Immobilisation'], ['category', 'Catégorie'], ['nature', 'Nature'],
    ['original_value', "Valeur d'origine"], ['depreciated_value', 'Amortissements'], ['book_value', 'Valeur comptable'],
    ['residual', 'Valeur amortissable'], ['acquisition_date', "Date d'acquisition"], ['method', 'Méthode'], ['state', 'État'],
  ]),
  grouping: [{ key: 'category', label: 'Catégorie' }, { key: 'nature', label: 'Nature' }, { key: 'state', label: 'État' }],
  sorting: { fields: ['code', 'name', 'category', 'original_value', 'book_value', 'acquisition_date', 'state'], defaultField: 'acquisition_date', defaultDirection: 'desc' },
  pageSizes: [15, 25, 50, 100], views: ['list', 'kanban'],
  titleActions: ['create', 'open'], bulkActions: ['open', 'start', 'pause', 'cancel', 'delete'],
  states: state('les immobilisations'), hoverPreviewReason: noPreview, specializedViewsReason: noSpecializedViews,
});

export const assetCategoriesIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountAssetCategory',
  summary: [
    { id: 'total', label: 'Catégories', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'inactive', label: 'Inactives', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher une catégorie...', fields: ['code', 'name', 'method', 'duration', 'salvage', 'asset_account', 'journal', 'active'] },
  filters: [
    { key: 'active', label: 'État', type: 'status', fields: ['active'] },
    { key: 'method', label: 'Méthode', type: 'select', fields: ['method'] },
  ],
  columns: columns([
    ['code', 'Code'], ['name', 'Catégorie'], ['method', 'Méthode'], ['duration', 'Durée'], ['salvage', 'Valeur résiduelle'],
    ['asset_account', "Compte d'immobilisation"], ['journal', 'Journal'], ['assets_count', 'Immobilisations'], ['active', 'État'],
  ]),
  grouping: [{ key: 'method', label: 'Méthode' }, { key: 'active', label: 'État' }],
  sorting: { fields: ['code', 'name', 'method', 'duration', 'salvage', 'active'], defaultField: 'code' },
  pageSizes: [15, 25, 50, 100], views: ['list', 'kanban'],
  titleActions: ['create'], bulkActions: ['open', 'delete'],
  states: state("les catégories d'immobilisations"), hoverPreviewReason: noPreview, specializedViewsReason: noSpecializedViews,
});

export const loansIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountLoan',
  summary: [
    { id: 'total', label: 'Emprunts', field: 'total_count' },
    { id: 'in-progress', label: 'En cours', field: 'in_progress_count' },
    { id: 'draft', label: 'Brouillons', field: 'draft_count' },
  ],
  search: { placeholder: 'Rechercher un emprunt...', fields: ['name', 'partner', 'amount', 'declared_total_interest', 'periodicity', 'start_date', 'maturity_date', 'payment_amount', 'journal', 'state'] },
  filters: [
    { key: 'state', label: 'État', type: 'business-status', fields: ['state'] },
    { key: 'partner', label: 'Prêteur', type: 'relation', fields: ['partner'] },
  ],
  columns: columns([
    ['name', "N° / Emprunt"], ['partner', 'Prêteur'], ['amount', 'Montant emprunté'], ['declared_total_interest', 'Total des intérêts'],
    ['periodicity', 'Périodicité'], ['start_date', 'Date de début'], ['maturity_date', "Date d'échéance"], ['payment_amount', 'Échéance'], ['state', 'État'],
  ]),
  grouping: [{ key: 'partner', label: 'Prêteur' }, { key: 'state', label: 'État' }, { key: 'periodicity', label: 'Périodicité' }],
  sorting: { fields: ['name', 'partner', 'amount', 'declared_total_interest', 'start_date', 'maturity_date', 'payment_amount', 'state'], defaultField: 'start_date', defaultDirection: 'desc' },
  pageSizes: [15, 25, 50, 100], views: ['list', 'kanban'],
  titleActions: ['create'], bulkActions: ['open', 'validate', 'draft', 'close', 'cancel', 'delete'],
  states: state('les emprunts'), hoverPreviewReason: noPreview, specializedViewsReason: noSpecializedViews,
});

export const LOT_3_INDEX_DEFINITIONS = Object.freeze([assetsIndex, assetCategoriesIndex, loansIndex]);
