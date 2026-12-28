import { registerEntityDefinition } from '../entityDefinition';
import { partnersAdapter } from './partners.adapter';

export const partnersEntity = registerEntityDefinition({
  key: 'partners',
  model: 'core.Partenaire',
  endpoint: '/partenaires/',
  label: { singular: 'Partenaire', plural: 'Partenaires' },
  permissions: {
    read: 'core.Partenaire.read',
    create: 'core.Partenaire.create',
    write: 'core.Partenaire.write',
    delete: 'core.Partenaire.delete',
  },
  fields: [
    { name: 'nom', label: 'Partenaire', type: 'text', list: true, required: true },
    { name: 'type_partenaire', label: 'Type', type: 'select', list: true, filter: true, options: [
      { value: 'client', label: 'Client' },
      { value: 'fournisseur', label: 'Fournisseur' },
      { value: 'employe', label: 'Employé' },
      { value: 'debiteur', label: 'Débiteur divers' },
      { value: 'crediteur', label: 'Créditeur divers' },
    ] },
    { name: 'is_company', label: 'Société', type: 'boolean', list: true, options: [
      { value: true, label: 'Oui' },
      { value: false, label: 'Non' },
    ] },
    { name: 'telephone', label: 'Téléphone', type: 'phone', list: true },
    { name: 'email', label: 'E-mail', type: 'email', list: true, filter: true },
    { name: 'numero_fiscal', label: 'N° fiscal', type: 'text' },
    { name: 'numero_compte_comptable', label: 'Compte comptable', type: 'text', list: true },
    { name: 'statut', label: 'Actif', type: 'boolean', list: true, filter: true, options: [
      { value: true, label: 'Actif' },
      { value: false, label: 'Inactif' },
    ] },
  ],
  card: {
    title: 'nom',
    subtitle: 'email',
    badge: 'statut',
    meta: ['type_partenaire', 'telephone', 'is_company', 'numero_fiscal'],
    actions: ['open'],
  },
  filters: ['type_partenaire', 'email', 'statut'],
  actions: [
    { key: 'open', label: 'Ouvrir la fiche', permission: 'core.Partenaire.read' },
    { key: 'edit', label: 'Modifier', permission: 'core.Partenaire.write' },
    { key: 'delete', label: 'Supprimer', permission: 'core.Partenaire.delete' },
  ],
  adapter: partnersAdapter,
});
