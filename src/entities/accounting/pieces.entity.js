import { registerEntityDefinition } from '../entityDefinition';

export const piecesEntity = registerEntityDefinition({
  key: 'accounting-pieces',
  model: 'comptabilite.AccountMove',
  endpoint: '/compta/moves/',
  label: { singular: 'Pièce comptable', plural: 'Pièces comptables' },
  permissions: {
    read: 'comptabilite.AccountMove.read',
    create: 'comptabilite.AccountMove.create',
    write: 'comptabilite.AccountMove.write',
    delete: 'comptabilite.AccountMove.delete',
  },
  fields: [
    { name: 'date', label: 'Date comptable', type: 'date' },
    { name: 'name', label: 'N° pièce', type: 'text' },
    { name: 'journal_detail', label: 'Journal', type: 'relation' },
    { name: 'journal_prefix', label: 'Préfixe', type: 'text' },
    { name: 'ref', label: 'Référence', type: 'text' },
    { name: 'partner_detail', label: 'Partenaire', type: 'relation' },
    { name: 'amount_untaxed', label: 'HT', type: 'money' },
    { name: 'amount_tax', label: 'Taxes', type: 'money' },
    { name: 'amount_total', label: 'TTC', type: 'money' },
    { name: 'state', label: 'État', type: 'status' },
    { name: 'payment_state', label: 'Paiement', type: 'status' },
    { name: 'account_lines', label: 'Écritures comptables', type: 'accountList' },
  ],
  list: {
    columns: [
      { key: 'date', field: 'date' },
      { key: 'numero', field: 'name' },
      { key: 'journal_name', field: 'journal_detail' },
      { key: 'journal_prefix', field: 'journal_prefix' },
      { key: 'reference', field: 'ref' },
      { key: 'partenaire', field: 'partner_detail' },
      { key: 'montant_ht', field: 'amount_untaxed' },
      { key: 'montant_taxes', field: 'amount_tax' },
      { key: 'montant_ttc', field: 'amount_total' },
      { key: 'etat', field: 'state' },
      { key: 'paiement', field: 'payment_state' },
    ],
  },
  card: {
    title: { literal: 'Pièce comptable' },
    subtitle: 'name',
    badge: 'amount_total',
    meta: ['account_lines'],
    actions: ['open'],
  },
  filters: [],
  actions: [
    { key: 'open', label: 'Ouvrir la fiche', permission: 'comptabilite.AccountMove.read' },
  ],
});
