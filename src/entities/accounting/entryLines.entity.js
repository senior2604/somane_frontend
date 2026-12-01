import { registerEntityDefinition } from '../entityDefinition';

export const entryLinesEntity = registerEntityDefinition({
  key: 'accounting-entry-lines',
  model: 'comptabilite.AccountMoveLine',
  endpoint: '/compta/move-lines/',
  label: { singular: 'Écriture comptable', plural: 'Écritures comptables' },
  permissions: {
    read: 'comptabilite.AccountMoveLine.read',
    create: 'comptabilite.AccountMoveLine.create',
    write: 'comptabilite.AccountMoveLine.write',
    delete: 'comptabilite.AccountMoveLine.delete',
  },
  fields: [
    { name: 'id', label: 'Identifiant', type: 'text' },
    { name: 'date', label: 'Date comptable', type: 'date', list: true },
    { name: 'piece', label: 'N° Pièce', type: 'text', list: true },
    { name: 'journal', label: 'Journal', type: 'text', list: true },
    { name: 'account', label: 'Compte', type: 'text', list: true },
    { name: 'partner', label: 'Partenaire', type: 'text', list: true },
    { name: 'label', label: 'Libellé', type: 'text', list: true },
    { name: 'debit', label: 'Débit', type: 'money', list: true },
    { name: 'credit', label: 'Crédit', type: 'money', list: true },
    { name: 'reconcile', label: 'Lettrage', type: 'status', list: true },
    { name: 'state', label: 'État', type: 'status', list: true },
    { name: 'account_lines', label: 'Lignes de contrepartie', type: 'accountList' },
  ],
  list: {
    columns: ['date', 'piece', 'journal', 'account', 'partner', 'label', 'debit', 'credit', 'reconcile', 'state']
      .map((key) => ({ key, field: key })),
  },
  card: {
    title: { literal: 'Contreparties de la pièce' },
    meta: ['account_lines'],
    actions: [],
  },
  filters: [],
  actions: [],
});
