import { validateIndexDefinition } from '../indexDefinition';
import { entryLinesEntity } from './entryLines.entity';

export const entryLinesIndex = validateIndexDefinition({
  contractVersion: 1,
  entity: entryLinesEntity.key,
  features: {
    summary: {
      enabled: true,
      items: [
        { id: 'entry-count', label: 'Écritures', field: 'id' },
        { id: 'entry-debit', label: 'Total débit', field: 'debit' },
        { id: 'entry-credit', label: 'Total crédit', field: 'credit' },
      ],
    },
    search: {
      enabled: true,
      fields: ['date', 'piece', 'journal', 'account', 'partner', 'label', 'reconcile', 'state'],
      placeholder: 'Rechercher...',
    },
    filters: {
      enabled: true,
      items: [
        { key: 'state', label: 'État', type: 'status', fields: ['state'] },
        { key: 'reconcile', label: 'Lettrage', type: 'status', fields: ['reconcile'] },
      ],
    },
    favorites: { enabled: true, scope: 'user-entity' },
    grouping: {
      enabled: true,
      fields: [
        { key: 'partner', label: 'Partenaire' },
        { key: 'journal', label: 'Journal' },
        { key: 'state', label: 'Statut' },
        { key: 'date', label: 'Date' },
      ],
    },
    views: { enabled: true, modes: ['list', 'kanban'], defaultMode: 'list' },
    titleActions: { enabled: true, actions: [{ key: 'print' }, { key: 'export' }] },
    bulkActions: { enabled: true, actions: [{ key: 'export' }] },
    hoverPreview: {
      enabled: true,
      renderer: 'entity-card',
      field: 'account_lines',
      delay: 600,
      width: 380,
      maxHeight: 520,
      label: 'Aperçu des contreparties de la pièce',
    },
    sorting: {
      enabled: true,
      fields: ['date', 'piece', 'journal', 'account', 'partner', 'label', 'debit', 'credit', 'reconcile', 'state'],
      defaultField: 'date',
      defaultDirection: 'desc',
    },
    pagination: { enabled: true, defaultPageSize: 15, pageSizeOptions: [10, 15, 25, 50, 100] },
    states: {
      enabled: true,
      loading: 'Chargement des écritures comptables...',
      error: 'Impossible de charger les écritures comptables.',
      empty: 'Aucune écriture comptable',
    },
  },
}, entryLinesEntity);
