import { standardReferenceIndex } from '../standardReferenceIndex';

const state = (name) => ({
  enabled: true,
  loading: `Chargement ${name}...`,
  error: `Impossible de charger ${name}.`,
  empty: `Aucun élément : ${name}.`,
});
const columns = (pairs) => pairs.map(([key, label]) => ({ key, label }));
const reasons = {
  preview: 'Aucune donnée complémentaire n’est définie sans doublon avec les colonnes de la liste.',
  specializedViews: 'Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples.',
};

export const fiscalPositionsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountFiscalPosition',
  summary: [
    { id: 'total', label: 'Positions', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'auto', label: 'Application auto', field: 'auto_count' },
  ],
  search: { placeholder: 'Rechercher une position fiscale...', fields: ['nom', 'pays', 'entreprise', 'application', 'tva', 'priorite', 'statut'] },
  filters: [
    { key: 'country', label: 'Pays', type: 'relation', fields: ['pays'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['statut'] },
    { key: 'auto', label: 'Application automatique', type: 'select', fields: ['application'] },
    { key: 'vat', label: 'TVA requise', type: 'select', fields: ['tva'] },
  ],
  columns: columns([['nom', 'Nom'], ['pays', 'Pays'], ['entreprise', 'Société'], ['application', 'Application automatique'], ['tva', 'TVA requise'], ['priorite', 'Priorité'], ['statut', 'Statut']]),
  grouping: [{ key: 'pays', label: 'Pays' }, { key: 'statut', label: 'Statut' }],
  sorting: { fields: ['nom', 'pays', 'priorite', 'statut'], defaultField: 'nom' },
  titleActions: ['create', 'refresh'], bulkActions: ['duplicate', 'activate', 'deactivate', 'delete'],
  states: state('les positions fiscales'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const taxRatesIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountTax',
  summary: [
    { id: 'total', label: 'Taxes', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'inactive', label: 'Inactives', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher une taxe...', fields: ['nom', 'montant', 'type', 'calcul', 'portee', 'groupe', 'entreprise', 'pays', 'sequence', 'statut'] },
  filters: [
    { key: 'type', label: 'Type', type: 'select', fields: ['type'] },
    { key: 'amountType', label: 'Calcul', type: 'select', fields: ['calcul'] },
    { key: 'scope', label: 'Portée', type: 'select', fields: ['portee'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['statut'] },
  ],
  columns: columns([['nom', 'Nom'], ['montant', 'Montant'], ['type', 'Type'], ['calcul', 'Calcul'], ['portee', 'Portée'], ['groupe', 'Groupe'], ['entreprise', 'Société'], ['pays', 'Pays'], ['sequence', 'Séquence'], ['statut', 'Statut']]),
  grouping: [{ key: 'type', label: 'Type' }, { key: 'statut', label: 'Statut' }, { key: 'groupe', label: 'Groupe' }],
  sorting: { fields: ['nom', 'montant', 'type', 'sequence', 'statut'], defaultField: 'nom' },
  titleActions: ['create', 'refresh'], bulkActions: ['duplicate', 'activate', 'deactivate', 'delete'],
  states: state('les taux fiscaux'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const taxGroupsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountTaxGroup',
  summary: [
    { id: 'total', label: 'Groupes', field: 'total_count' },
    { id: 'active', label: 'Actifs', field: 'active_count' },
    { id: 'inactive', label: 'Inactifs', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher un groupe de taxes...', fields: ['nom', 'sequence', 'pays', 'compte_du', 'compte_credit', 'compte_acompte', 'sous_total'] },
  filters: [{ key: 'country', label: 'Pays', type: 'relation', fields: ['pays'] }],
  columns: columns([['nom', 'Nom'], ['sequence', 'Séquence'], ['pays', 'Pays'], ['compte_du', 'Compte débit'], ['compte_credit', 'Compte crédit'], ['compte_acompte', 'Compte acompte'], ['sous_total', 'Sous-total']]),
  grouping: [{ key: 'pays', label: 'Pays' }],
  sorting: { fields: ['nom', 'sequence', 'pays'], defaultField: 'sequence' },
  titleActions: ['create', 'refresh'], bulkActions: ['duplicate', 'delete'],
  states: state('les groupes de taxes'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const withholdingTaxesIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountWithholdingTax',
  summary: [
    { id: 'total', label: 'Retenues', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'inactive', label: 'Inactives', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher une retenue...', fields: ['nom', 'taux', 'type', 'base', 'exigibilite', 'compte', 'taxe', 'groupe', 'entreprise', 'sequence', 'defaut', 'statut'] },
  filters: [
    { key: 'type', label: 'Type', type: 'select', fields: ['type'] },
    { key: 'scope', label: 'Base de calcul', type: 'select', fields: ['base'] },
    { key: 'eligibility', label: 'Exigibilité', type: 'select', fields: ['exigibilite'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['statut'] },
    { key: 'default', label: 'Par défaut', type: 'select', fields: ['defaut'] },
  ],
  columns: columns([['nom', 'Nom'], ['taux', 'Taux'], ['type', 'Type'], ['base', 'Base de calcul'], ['exigibilite', 'Exigibilité'], ['compte', 'Compte'], ['taxe', 'Taxe'], ['groupe', 'Groupe'], ['entreprise', 'Société'], ['sequence', 'Séquence'], ['defaut', 'Par défaut'], ['statut', 'Statut']]),
  grouping: [{ key: 'type', label: 'Type' }, { key: 'base', label: 'Base de calcul' }, { key: 'statut', label: 'Statut' }],
  sorting: { fields: ['nom', 'taux', 'sequence', 'statut'], defaultField: 'nom' },
  titleActions: ['create', 'refresh'], bulkActions: ['duplicate', 'activate', 'deactivate', 'delete'],
  states: state('les retenues à la source'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const paymentsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountPayment',
  summary: [
    { id: 'validated', label: 'Paiements validés', field: 'validated_count' },
    { id: 'draft', label: 'Brouillons', field: 'draft_count' },
    { id: 'cancelled', label: 'Annulés', field: 'cancelled_count' },
  ],
  search: { placeholder: 'Rechercher un paiement...', fields: ['date', 'number', 'type', 'partner', 'journal', 'method', 'reference', 'amount', 'state'] },
  filters: [
    { key: 'type', label: 'Type de paiement', type: 'select', fields: ['type'] },
    { key: 'state', label: 'État', type: 'status', fields: ['state'] },
  ],
  columns: columns([['date', 'Date'], ['number', 'N° Paiement'], ['type', 'Type'], ['partner', 'Partenaire'], ['journal', 'Journal'], ['method', 'Méthode'], ['reference', 'Référence'], ['amount', 'Montant'], ['state', 'État']]),
  grouping: [{ key: 'type', label: 'Type' }, { key: 'state', label: 'État' }, { key: 'journal', label: 'Journal' }],
  sorting: { fields: ['date', 'number', 'partner', 'amount', 'state'], defaultField: 'date', defaultDirection: 'desc' },
  pageSizes: [15, 25, 50, 100], defaultPageSize: 15,
  titleActions: ['create', 'refresh'], bulkActions: ['validate', 'cancel'],
  states: state('les paiements'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const paymentMethodsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountPaymentMethod',
  summary: [
    { id: 'total', label: 'Méthodes', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'inactive', label: 'Inactives', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher une méthode de paiement...', fields: ['name', 'code', 'payment_type', 'receipts_account', 'payments_account', 'active'] },
  filters: [
    { key: 'type', label: 'Type de paiement', type: 'select', fields: ['payment_type'] },
    { key: 'status', label: 'Statut', type: 'status', fields: ['active'] },
  ],
  columns: columns([['name', 'Méthode de paiement'], ['code', 'Code'], ['payment_type', 'Type de paiement'], ['receipts_account', 'Compte des encaissements'], ['payments_account', 'Compte des décaissements'], ['active', 'Statut']]),
  grouping: [{ key: 'payment_type', label: 'Type de paiement' }, { key: 'active', label: 'Statut' }],
  sorting: { fields: ['name', 'code', 'payment_type', 'active'], defaultField: 'name' },
  pageSizes: [15, 25, 50, 100], defaultPageSize: 15,
  titleActions: ['create', 'refresh'], bulkActions: ['activate', 'deactivate', 'delete'],
  states: state('les méthodes de paiement'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const paymentTermsIndex = standardReferenceIndex({
  entity: 'comptabilite.AccountPaymentTerm',
  summary: [
    { id: 'total', label: 'Conditions', field: 'total_count' },
    { id: 'active', label: 'Actives', field: 'active_count' },
    { id: 'inactive', label: 'Inactives', field: 'inactive_count' },
  ],
  search: { placeholder: 'Rechercher une condition de paiement...', fields: ['name', 'sequence', 'invoice', 'preview', 'status'] },
  filters: [
    { key: 'status', label: 'Statut', type: 'status', fields: ['status'] },
    { key: 'invoice', label: 'Affichage sur facture', type: 'select', fields: ['invoice'] },
  ],
  columns: columns([['name', 'Condition'], ['sequence', 'Séq.'], ['invoice', 'Sur facture'], ['preview', 'Aperçu'], ['status', 'Statut']]),
  grouping: [{ key: 'status', label: 'Statut' }, { key: 'invoice', label: 'Sur facture' }],
  sorting: { fields: ['name', 'sequence', 'status'], defaultField: 'sequence' },
  pageSizes: [15, 25, 50, 100], defaultPageSize: 50, views: ['list'],
  titleActions: ['create', 'refresh'], bulkActions: [],
  states: state('les conditions de paiement'), hoverPreviewReason: reasons.preview, specializedViewsReason: reasons.specializedViews,
});

export const LOT_2_INDEX_DEFINITIONS = Object.freeze([
  fiscalPositionsIndex, taxRatesIndex, taxGroupsIndex, withholdingTaxesIndex,
  paymentsIndex, paymentMethodsIndex, paymentTermsIndex,
]);
