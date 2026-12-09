import { buildEntryLinesPresentation, buildPartnerCardsPresentation, partnerCardsIndexConfigSchema, readEntryLinesIndexConfig, readPartnerCardsIndexConfig } from './backendIndexConfig';

const backendConfig = {
  config_version: 1,
  key: 'accounting.entry-lines.index',
  model: 'comptabilite.AccountMoveLine',
  fields: {
    date: { widget: 'date', access_fields: ['date'] },
    move_name: { widget: 'text', access_fields: ['move'] },
    debit: { widget: 'money', access_fields: ['debit'] },
    credit: { widget: 'money', access_fields: ['credit'] },
  },
  columns: [{ field: 'date', width: 140 }, { field: 'move_name', width: 180 }, { field: 'debit', width: 130 }, { field: 'credit', width: 130 }],
  filters: [{ key: 'state', field: 'move_name', api_param: 'move__state', operator: 'exact', values: [{ value: 'posted', label: 'Comptabilisé' }] }],
  group_by: ['move_name'],
  search: { fields: ['move_name'], placeholder: 'Rechercher...' },
  sorting: { default: ['-date'], allowed: ['date', 'move__name'] },
  pagination: { default: 15, options: [10, 15, 25] },
  summary: [{ key: 'count', operation: 'count' }, { key: 'debit', operation: 'sum', field: 'debit' }, { key: 'credit', operation: 'sum', field: 'credit' }],
  actions: { title: ['print', 'export'], bulk: ['export'] },
  data: { resource: 'accounting.move-lines', initial_params: { page: 1, page_size: 15, ordering: '-date' }, required: ['rows', 'summary'], deferred: ['hover_preview'] },
};

const bootstrap = (indexConfig = backendConfig) => ({
  model_views: {
    'comptabilite.AccountMoveLine': {
      fields: [
        { name: 'date', label: 'Date comptable', type: 'date', selection: [] },
        { name: 'move', label: 'N° Pièce', type: 'many2one', selection: [] },
        { name: 'debit', label: 'Débit', type: 'decimal', selection: [] },
        { name: 'credit', label: 'Crédit', type: 'decimal', selection: [] },
      ],
      access: { read: true, export: false, print: false },
      views: [{ key: 'accounting.entry-lines.index', name: 'Écritures comptables', type: 'list', index_config: indexConfig }],
    },
  },
});

describe('backend index metadata contract', () => {
  it('accepts access_fields and derives labels only from bootstrap field metadata', () => {
    const result = readEntryLinesIndexConfig(bootstrap());
    const presentation = buildEntryLinesPresentation(result.config, result.fieldMetadata);
    expect(presentation.columns.map(({ label }) => label)).toEqual(['Date comptable', 'N° Pièce', 'Débit', 'Crédit']);
    expect(presentation.filters[0].values).toEqual([{ value: 'posted', label: 'Comptabilisé' }]);
    expect(result.access.export).toBe(false);
  });

  it('fails visibly when the config is absent, invalid, or uses an undeclared field', () => {
    expect(() => readEntryLinesIndexConfig(bootstrap(null))).toThrow(/Configuration backend absente/);
    expect(() => readEntryLinesIndexConfig(bootstrap({ ...backendConfig, config_version: 2 }))).toThrow(/Configuration backend invalide/);
    expect(() => readEntryLinesIndexConfig(bootstrap({ ...backendConfig, columns: [{ field: 'unknown', width: 100 }] }))).toThrow(/Champ non déclaré/);
    expect(() => readEntryLinesIndexConfig({ model_views: {} })).toThrow(/Configuration backend absente/);
  });
});

const partnerConfig = {
  config_version: 2,
  key: 'core.partners.cards.index',
  model: 'core.Partenaire',
  fields: {
    nom: { widget: 'text', access_fields: ['nom'] },
    type_partenaire: { widget: 'select', access_fields: ['type_partenaire'] },
    statut: { widget: 'boolean', access_fields: ['statut'] },
    email: { widget: 'email', access_fields: ['email'] },
    telephone: { widget: 'phone', access_fields: ['telephone'] },
    is_company: { widget: 'boolean', access_fields: ['is_company'] },
    numero_fiscal: { widget: 'text', access_fields: ['numero_fiscal'] },
    registre_commerce: { widget: 'text', access_fields: ['registre_commerce'] },
  },
  columns: [{ field: 'nom', width: 240 }, { field: 'email', width: 220 }],
  filters: [{ key: 'type', field: 'type_partenaire', api_param: 'type_partenaire', operator: 'exact', values: [{ value: 'client', label: 'Client' }] }],
  group_by: ['type_partenaire'],
  search: { fields: ['nom', 'email'], placeholder: 'Rechercher un partenaire...' },
  sorting: { default: ['nom'], allowed: ['nom', 'email'] },
  pagination: { default: 15, options: [10, 15, 25] },
  summary: [{ key: 'count', operation: 'count', label: 'Partenaires' }],
  actions: { title: ['create'], bulk: [], row: ['open', 'edit'] },
  data: { resource: 'core.partners', initial_params: { page: 1, page_size: 15, ordering: 'nom' }, required: ['rows', 'summary'], deferred: [] },
  presentation: { view_modes: ['list', 'kanban'], default_view: 'kanban', card: { title: 'nom', subtitle: 'email', badge: 'statut', meta: ['type_partenaire', 'telephone', 'is_company', 'numero_fiscal'], actions: ['open', 'edit'] } },
};

describe('v2 partner cards contract', () => {
  const partnerBootstrap = (indexConfig = partnerConfig) => ({
    model_views: {
      'core.Partenaire': {
        access: { read: true, create: true, write: true },
        fields: [
          { name: 'nom', label: 'Partenaire', type: 'char', selection: [] },
          { name: 'type_partenaire', label: 'Type de partenaire', type: 'selection', selection: [{ value: 'client', label: 'Client' }] },
          { name: 'statut', label: 'Actif', type: 'boolean', selection: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Inactif' }] },
          { name: 'email', label: 'E-mail', type: 'char', selection: [] },
          { name: 'telephone', label: 'Téléphone', type: 'char', selection: [] },
          { name: 'is_company', label: 'Société', type: 'boolean', selection: [] },
          { name: 'numero_fiscal', label: 'N° fiscal', type: 'char', selection: [] },
          { name: 'registre_commerce', label: 'Registre de commerce', type: 'char', selection: [] },
        ],
        views: [{ key: partnerConfig.key, name: 'Partenaires', type: 'kanban', index_config: indexConfig }],
      },
    },
  });

  it('builds card slots, columns and filters from backend config and bootstrap labels', () => {
    const result = readPartnerCardsIndexConfig(partnerBootstrap());
    const presentation = buildPartnerCardsPresentation(result.config, result.fieldMetadata);
    expect(presentation.defaultView).toBe('kanban');
    expect(presentation.cardEntity.card).toEqual(partnerConfig.presentation.card);
    expect(presentation.cardEntity.fields.find(({ name }) => name === 'email').label).toBe('E-mail');
    expect(presentation.filters[0].values).toEqual([{ value: 'client', label: 'Client' }]);
  });

  it('rejects absent or invalid backend metadata without falling back locally', () => {
    expect(partnerCardsIndexConfigSchema.safeParse(partnerConfig).success).toBe(true);
    expect(() => readPartnerCardsIndexConfig(partnerBootstrap({ ...partnerConfig, presentation: { ...partnerConfig.presentation, card: { ...partnerConfig.presentation.card, title: 'unknown' } } }))).toThrow(/Champ non déclaré/);
    expect(() => readPartnerCardsIndexConfig({ model_views: {} })).toThrow(/Configuration backend absente/);
  });
});
