import { piecesEntity } from './pieces.entity';
import { validateIndexDefinition } from '../indexDefinition';

export const piecesIndex = validateIndexDefinition({
  contractVersion: 1,
  entity: piecesEntity.key,
  features: {
    summary: {
      enabled: true,
      items: [
        { id: 'pieces-total-ht', label: 'Total HT', field: 'amount_untaxed' },
        { id: 'pieces-total-tax', label: 'Taxes', field: 'amount_tax' },
        { id: 'pieces-total-ttc', label: 'Total TTC', field: 'amount_total' },
      ],
    },
    search: {
      enabled: true,
      fields: ['name', 'ref', 'journal_detail', 'partner_detail', 'state', 'payment_state'],
      placeholder: 'Rechercher une pièce...',
    },
    filters: {
      enabled: true,
      items: [
        { key: 'state', label: 'État', type: 'status', fields: ['state'] },
        { key: 'operations', label: 'Opérations', type: 'business-status' },
        { key: 'payment', label: 'Paiement', type: 'status', fields: ['payment_state'] },
        { key: 'date', label: 'Date', type: 'date', fields: ['date'] },
        { key: 'journal', label: 'Journal', type: 'relation', fields: ['journal_detail'] },
        { key: 'partner', label: 'Partenaire', type: 'relation', fields: ['partner_detail'] },
      ],
    },
    favorites: { enabled: true, scope: 'user-entity' },
    grouping: {
      enabled: true,
      fields: [
        { key: 'partenaire', label: 'Partenaire' },
        { key: 'journal_name', label: 'Journal' },
        { key: 'etat', label: 'Statut' },
        { key: 'paiement', label: 'Paiement' },
        { key: 'date', label: 'Date' },
      ],
    },
    views: {
      enabled: true,
      modes: ['list', 'kanban', 'calendar', 'gantt', 'pivot', 'graph'],
      defaultMode: 'list',
    },
    titleActions: {
      enabled: true,
      actions: [{ key: 'print' }, { key: 'export' }, { key: 'import' }],
    },
    bulkActions: {
      enabled: true,
      actions: [{ key: 'validate' }, { key: 'cancel' }, { key: 'duplicate' }, { key: 'reverse' }, { key: 'delete' }],
    },
    hoverPreview: {
      enabled: true,
      renderer: 'entity-card',
      field: 'account_lines',
      delay: 600,
      width: 380,
      maxHeight: 520,
      label: 'Aperçu détaillé de la pièce comptable',
    },
    sorting: {
      enabled: true,
      fields: ['date', 'numero', 'journal_name', 'journal_prefix', 'reference', 'partenaire', 'montant_ht', 'montant_taxes', 'montant_ttc', 'etat', 'paiement'],
      defaultField: null,
      defaultDirection: 'asc',
    },
    pagination: {
      enabled: true,
      defaultPageSize: 15,
      pageSizeOptions: [15, 25, 50, 100, 200],
    },
    states: {
      enabled: true,
      loading: 'Chargement des pièces comptables...',
      error: 'Impossible de charger les pièces comptables.',
      empty: 'Aucune pièce comptable',
    },
  },
}, piecesEntity);
