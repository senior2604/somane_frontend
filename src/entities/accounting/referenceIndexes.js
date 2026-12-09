import { standardReferenceIndex } from '../standardReferenceIndex';

const state = (name) => ({
  enabled: true,
  loading: `Chargement ${name}...`,
  error: `Impossible de charger ${name}.`,
  empty: `Aucun élément : ${name}.`,
});
const cols = (pairs) => pairs.map(([key, label]) => ({ key, label }));

export const accountsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountAccount',
  summary: [
    { id: 'loaded', label: 'Comptes affichés', field: 'loaded_count' },
    { id: 'active', label: 'Actifs sur cette page', field: 'active_count' },
  ],
  search: { placeholder: 'Rechercher un numéro ou un libellé...', fields: ['number', 'name', 'commercial_name', 'nature', 'class'] },
  filters: [
    { key: 'framework', label: 'Référentiel comptable', type: 'relation', fields: ['framework'] },
    { key: 'type', label: 'Nature', type: 'relation', fields: ['type'] },
    { key: 'group', label: 'Classe / Groupe', type: 'relation', fields: ['group'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['status'] },
    { key: 'reconcile', label: 'Lettrage', type: 'select', fields: ['reconcile'] },
  ],
  columns: cols([
    ['number', 'Numéro de compte'], ['name', 'Libellé'], ['commercial_name', 'Nom commercial'], ['nature', 'Nature'],
    ['class', 'Classe / Groupe'], ['account_type', 'Type de compte'], ['parent', 'Compte parent'], ['company', 'Société'],
    ['currency', 'Devise'], ['reconcile', 'Lettrable'], ['current_balance', 'Solde actuel'], ['status', 'Statut'],
  ]),
  grouping: [{ key: 'class', label: 'Classe / Groupe' }, { key: 'nature', label: 'Nature' }, { key: 'status', label: 'Statut' }],
  sorting: { fields: ['number', 'name', 'nature', 'class', 'current_balance', 'status'], defaultField: 'number' },
  pageSizes: [25, 50, 100, 200],
  titleActions: ['create', 'import', 'export', 'refresh'],
  bulkActions: ['open', 'export', 'delete'],
  states: state('les comptes comptables'),
});

export const chartOfAccountsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountAccount.tree',
  summary: [
    { id: 'accounts', label: 'Comptes affichés', field: 'accounts_count' },
    { id: 'groups', label: 'Groupes affichés', field: 'groups_count' },
  ],
  search: { placeholder: 'Rechercher un numéro ou un libellé...', fields: ['code', 'label', 'nature', 'classe'] },
  filters: [
    { key: 'framework', label: 'Référentiel', type: 'relation', fields: ['framework'] },
    { key: 'kind', label: 'Type de ligne', type: 'select', fields: ['kind'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['status'] },
    { key: 'lettrable', label: 'Lettrage', type: 'select', fields: ['lettrable'] },
    { key: 'classes', label: 'Classes', type: 'select', fields: ['classe'] },
    { key: 'quick', label: 'Préfixe', type: 'select', fields: ['code'] },
  ],
  columns: cols([
    ['code', 'Numéro de compte'], ['label', 'Libellé'], ['nature', 'Nature / Type'], ['classe', 'Classe comptable'], ['lettrable', 'Lettrage'],
    ['status', 'Statut'], ['id', 'ID'], ['framework', 'Référentiel'], ['company', 'Entité'], ['parent', 'Compte parent'], ['currency', 'Devise'],
    ['account_type', 'Type de compte'], ['level', 'Niveau'], ['length', 'Longueur'], ['locked', 'Verrouillé'], ['is_generated', 'Généré'],
    ['closing_type', 'Clôture'], ['opening_debit', 'Débit initial'], ['opening_credit', 'Crédit initial'], ['opening_balance', 'Solde initial'],
    ['movement_debit', 'Mouvement débit'], ['movement_credit', 'Mouvement crédit'], ['current_balance', 'Solde courant'], ['tax_ids', 'Taxes'],
    ['tag_ids', 'Étiquettes'], ['allowed_journal_ids', 'Journaux autorisés'], ['analytic_account_id', 'Compte analytique'], ['ifrs_id', 'Compte IFRS'],
    ['reporting_id', 'Compte reporting'], ['create_uid_name', 'Créé par'], ['create_date', 'Date de création'], ['write_uid_name', 'Modifié par'],
    ['write_date', 'Date de modification'],
  ]),
  grouping: [{ key: 'classe', label: 'Classe comptable' }, { key: 'nature', label: 'Nature / Type' }, { key: 'status', label: 'Statut' }],
  groupingReason: 'La vue est une arborescence comptes/classes; un regroupement transversal dupliquerait ou casserait les liens parent-enfant.',
  sorting: { fields: ['code', 'label', 'nature', 'classe', 'status'], defaultField: null },
  sortingReason: 'La vue est hiérarchique; un tri global des lignes casserait l’ordre parent-enfant.',
  pageSizes: [25, 50, 100, 200],
  titleActions: ['create', 'export', 'refresh'],
  states: state('le plan comptable'),
});

export const frameworksIndex = standardReferenceIndex({
  entity: 'comptabilite.FinanceAccountFramework',
  summary: [
    { id: 'total', label: 'Référentiels', field: 'total_count' },
    { id: 'active', label: 'Actifs', field: 'active_count' },
    { id: 'inactive', label: 'Archivés', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher un code ou un nom...', fields: ['code', 'name', 'country', 'country_group'] },
  filters: [{ key: 'status', label: 'Statut', type: 'status', fields: ['status'] }],
  columns: cols([['code', 'Code'], ['name', 'Nom du plan'], ['version', 'Version'], ['country', 'Pays'], ['country_group', 'Zone'], ['scope', 'Portée'], ['length', 'Longueur'], ['status', 'Statut']]),
  grouping: [{ key: 'country', label: 'Pays' }, { key: 'scope', label: 'Portée' }, { key: 'status', label: 'Statut' }],
  sorting: { fields: ['code', 'name', 'version', 'country', 'scope', 'length', 'status'], defaultField: 'code' },
  titleActions: ['create', 'refresh'],
  bulkActions: ['open', 'delete'],
  states: state('les référentiels comptables'),
});

export const accountGroupsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountGroup',
  summary: [
    { id: 'groups', label: 'Classes comptables', field: 'groups_count' },
    { id: 'visible', label: 'Lignes affichées', field: 'visible_count' },
  ],
  search: { placeholder: 'Rechercher une classe...', fields: ['code', 'name', 'code_prefix_start', 'code_prefix_end', 'parent'] },
  filters: [{ key: 'framework', label: 'Référentiel comptable', type: 'relation', fields: ['framework'] }],
  columns: cols([['code', 'Code'], ['name', 'Nom'], ['code_prefix_start', 'Début de plage'], ['code_prefix_end', 'Fin de plage'], ['parent', 'Parent'], ['children', 'Sous-classes'], ['sequence', 'Séq.']]),
  grouping: [{ key: 'parent', label: 'Parent' }],
  groupingReason: 'La liste est une arborescence de classes; le parent est déjà représenté par la hiérarchie.',
  sorting: { fields: ['code', 'name', 'code_prefix_start', 'code_prefix_end', 'sequence'], defaultField: null },
  sortingReason: 'Le tri global casserait l’ordre hiérarchique des classes comptables.',
  titleActions: ['create', 'refresh'],
  bulkActions: ['open', 'delete'],
  states: state('les classes et groupes'),
});

export const accountTypesIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountAccountType',
  summary: [
    { id: 'total', label: 'Natures', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'inactive', label: 'Inactives', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher une nature...', fields: ['code', 'name', 'internal_group', 'parent'] },
  filters: [
    { key: 'framework', label: 'Référentiel comptable', type: 'relation', fields: ['framework'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['status'] },
    { key: 'balance', label: 'Solde par défaut', type: 'select', fields: ['balance'] },
    { key: 'reconciliation', label: 'Lettrage', type: 'select', fields: ['reconciliation'] },
  ],
  columns: cols([['code', 'Code'], ['name', 'Nom'], ['internal_group', 'Groupe / Classe'], ['parent', 'Nature parente'], ['balance', 'Solde par défaut'], ['reconciliation', 'Lettrage'], ['closing', 'Clôture'], ['status', 'Statut']]),
  grouping: [{ key: 'internal_group', label: 'Groupe / Classe' }, { key: 'balance', label: 'Solde par défaut' }, { key: 'status', label: 'Statut' }],
  sorting: { fields: ['code', 'name', 'internal_group', 'parent', 'balance', 'reconciliation', 'closing', 'status'], defaultField: 'code' },
  titleActions: ['create', 'refresh'],
  bulkActions: ['open', 'delete'],
  states: state('les types de comptes'),
});

export const journalsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountJournal',
  summary: [
    { id: 'active-journals', label: 'Journaux actifs', field: 'active_count' },
    { id: 'inactive-journals', label: 'Journaux inactifs', field: 'inactive_count' },
    { id: 'journal-types', label: 'Types de journaux', field: 'types_count' },
  ],
  search: { placeholder: 'Rechercher un journal...', fields: ['code', 'nom', 'type', 'compte', 'banque', 'statut'] },
  filters: [
    { key: 'status', label: 'Statut', type: 'status', fields: ['statut'] },
    { key: 'type', label: 'Type', type: 'select', fields: ['type'] },
  ],
  columns: cols([['code', 'Code'], ['nom', 'Nom'], ['type', 'Type'], ['compte', 'Compte'], ['banque', 'Banque'], ['statut', 'Statut']]),
  grouping: [{ key: 'type', label: 'Type' }, { key: 'statut', label: 'Statut' }],
  sorting: { fields: ['code', 'nom', 'type', 'compte', 'banque', 'statut'], defaultField: 'code' },
  views: ['list', 'kanban'],
  pageSizes: [25, 50, 100, 200],
  titleActions: ['create', 'refresh', 'export'],
  bulkActions: ['activate', 'deactivate', 'delete'],
  specializedViewsReason: 'Les vues de Journaux restent celles résolues par la configuration des métadonnées; le preset ne les remplace pas.',
  states: state('les journaux'),
});

export const sequencesIndex = standardReferenceIndex({
  entity: 'comptabilite.Sequence',
  summary: [
    { id: 'total', label: 'Séquences', field: 'total_count' },
    { id: 'configured', label: 'Configurées', field: 'configured_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
  ],
  search: { placeholder: 'Rechercher une séquence...', fields: ['document', 'name', 'model', 'prefix', 'pattern', 'status'] },
  filters: [
    { key: 'document', label: 'Document', type: 'select', fields: ['document'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['status'] },
  ],
  columns: cols([['document', 'Document'], ['name', 'Nom'], ['model', 'Modèle'], ['prefix', 'Préfixe'], ['pattern', 'Format'], ['current', 'Numéro actuel'], ['next', 'Prochain numéro'], ['increment', 'Incrément'], ['status', 'Statut']]),
  grouping: [{ key: 'document', label: 'Document' }, { key: 'status', label: 'Statut' }],
  sorting: { fields: ['document', 'name', 'model', 'prefix', 'pattern', 'current', 'next', 'increment', 'status'], defaultField: 'document' },
  pageSizes: [15, 25, 50],
  defaultPageSize: 15,
  titleActions: ['refresh'],
  bulkActions: ['edit'],
  states: state('les séquences'),
});

export const LOT_1_INDEX_DEFINITIONS = Object.freeze([
  accountsIndex,
  chartOfAccountsIndex,
  frameworksIndex,
  accountGroupsIndex,
  accountTypesIndex,
  journalsIndex,
  sequencesIndex,
]);
