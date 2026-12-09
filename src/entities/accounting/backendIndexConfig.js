import { z } from 'zod';

const primitive = z.union([z.string(), z.number(), z.boolean()]);
const selectionValue = z.object({ value: primitive, label: z.string() }).strict();
const filterValues = z.union([
  z.array(selectionValue),
  z.object({ source: z.enum(['field_selection', 'boolean']) }).strict(),
]);

export const backendIndexConfigSchema = z.object({
  config_version: z.literal(1),
  key: z.string().min(1),
  model: z.string().min(1),
  fields: z.record(z.string(), z.object({
    widget: z.enum(['text', 'date', 'money', 'status', 'relation', 'accountList']),
    access_fields: z.array(z.string().min(1)).min(1),
  }).strict()),
  columns: z.array(z.object({ field: z.string().min(1), width: z.number().int().min(40) }).strict()).min(1),
  filters: z.array(z.object({
    key: z.string().min(1),
    field: z.string().min(1),
    api_param: z.string().min(1),
    operator: z.enum(['exact', 'icontains', 'gte', 'lte', 'startswith']),
    values: filterValues,
  }).strict()),
  group_by: z.array(z.string().min(1)),
  search: z.object({ fields: z.array(z.string().min(1)).min(1), placeholder: z.string() }).strict(),
  sorting: z.object({ default: z.array(z.string().min(1)).min(1), allowed: z.array(z.string().min(1)).min(1) }).strict(),
  pagination: z.object({ default: z.number().int().positive(), options: z.array(z.number().int().positive()).min(1) }).strict(),
  summary: z.array(z.object({
    key: z.string().min(1),
    operation: z.enum(['count', 'sum']),
    field: z.string().optional(),
  }).strict()).min(1),
  actions: z.object({
    title: z.array(z.enum(['print', 'export'])),
    bulk: z.array(z.literal('export')),
  }).strict(),
  data: z.object({
    resource: z.literal('accounting.move-lines'),
    initial_params: z.object({ page: z.number().int().positive(), page_size: z.number().int().positive(), ordering: z.string() }).strict(),
    required: z.array(z.enum(['rows', 'summary'])).min(1),
    deferred: z.array(z.literal('hover_preview')),
  }).strict(),
}).strict().superRefine((config, context) => {
  const fieldNames = new Set(Object.keys(config.fields));
  config.columns.forEach(({ field }, index) => {
    if (!fieldNames.has(field)) context.addIssue({ code: 'custom', path: ['columns', index, 'field'], message: `Champ non déclaré : ${field}` });
  });
  config.filters.forEach(({ field }, index) => {
    if (!fieldNames.has(field)) context.addIssue({ code: 'custom', path: ['filters', index, 'field'], message: `Champ non déclaré : ${field}` });
  });
  config.group_by.forEach((field, index) => {
    if (!fieldNames.has(field)) context.addIssue({ code: 'custom', path: ['group_by', index], message: `Champ non déclaré : ${field}` });
  });
  config.search.fields.forEach((field, index) => {
    if (!fieldNames.has(field)) context.addIssue({ code: 'custom', path: ['search', 'fields', index], message: `Champ non déclaré : ${field}` });
  });
  config.summary.forEach(({ operation, field }, index) => {
    if (operation === 'sum' && (!field || !fieldNames.has(field))) {
      context.addIssue({ code: 'custom', path: ['summary', index, 'field'], message: 'Une somme doit référencer un champ déclaré.' });
    }
  });
  if (!config.pagination.options.includes(config.pagination.default)) {
    context.addIssue({ code: 'custom', path: ['pagination', 'default'], message: 'La taille par défaut doit figurer dans options.' });
  }
  if (!config.sorting.allowed.includes(config.sorting.default[0].replace(/^-/, ''))) {
    context.addIssue({ code: 'custom', path: ['sorting', 'default'], message: 'Le tri par défaut doit figurer dans allowed.' });
  }
});

const partnerFieldSchema = z.object({
  widget: z.enum(['text', 'date', 'money', 'status', 'relation', 'accountList', 'email', 'phone', 'boolean', 'select']),
  access_fields: z.array(z.string().min(1)).min(1),
}).strict();

export const partnerCardsIndexConfigSchema = z.object({
  config_version: z.literal(2),
  key: z.string().min(1),
  model: z.literal('core.Partenaire'),
  fields: z.record(z.string(), partnerFieldSchema),
  columns: z.array(z.object({ field: z.string().min(1), width: z.number().int().min(40) }).strict()).min(1),
  filters: z.array(z.object({
    key: z.string().min(1), field: z.string().min(1), api_param: z.string().min(1),
    operator: z.enum(['exact', 'icontains', 'gte', 'lte', 'startswith']), values: filterValues,
  }).strict()),
  group_by: z.array(z.string().min(1)),
  search: z.object({ fields: z.array(z.string().min(1)).min(1), placeholder: z.string() }).strict(),
  sorting: z.object({ default: z.array(z.string().min(1)).min(1), allowed: z.array(z.string().min(1)).min(1) }).strict(),
  pagination: z.object({ default: z.number().int().positive(), options: z.array(z.number().int().positive()).min(1) }).strict(),
  summary: z.array(z.object({ key: z.string().min(1), operation: z.enum(['count', 'sum']), field: z.string().optional(), label: z.string().min(1).optional() }).strict()).min(1),
  actions: z.object({ title: z.array(z.enum(['print', 'export', 'create'])), bulk: z.array(z.literal('export')), row: z.array(z.enum(['open', 'edit'])) }).strict(),
  data: z.object({
    resource: z.literal('core.partners'),
    initial_params: z.object({ page: z.number().int().positive(), page_size: z.number().int().positive(), ordering: z.string() }).strict(),
    required: z.array(z.enum(['rows', 'summary'])).min(1), deferred: z.array(z.literal('hover_preview')),
  }).strict(),
  presentation: z.object({
    view_modes: z.array(z.enum(['list', 'kanban'])).min(1),
    default_view: z.enum(['list', 'kanban']),
    card: z.object({
      title: z.string().min(1), subtitle: z.string().nullable(), badge: z.string().nullable(),
      meta: z.array(z.string()), actions: z.array(z.enum(['open', 'edit'])),
    }).strict(),
  }).strict(),
}).strict().superRefine((config, context) => {
  const fields = new Set(Object.keys(config.fields));
  const references = [
    ...config.columns.map((item) => item.field),
    ...config.filters.map((item) => item.field),
    ...config.group_by,
    ...config.search.fields,
    ...config.summary.flatMap((item) => item.field ? [item.field] : []),
    config.presentation.card.title,
    config.presentation.card.subtitle,
    config.presentation.card.badge,
    ...config.presentation.card.meta,
  ].filter(Boolean);
  references.forEach((name) => {
    if (!fields.has(name)) context.addIssue({ code: 'custom', path: ['fields', name], message: `Champ non déclaré : ${name}` });
  });
  if (!config.presentation.view_modes.includes(config.presentation.default_view)) {
    context.addIssue({ code: 'custom', path: ['presentation', 'default_view'], message: 'La vue par défaut doit figurer dans view_modes.' });
  }
  if (!config.actions.row.every((action) => config.presentation.card.actions.includes(action))) {
    context.addIssue({ code: 'custom', path: ['presentation', 'card', 'actions'], message: 'Chaque action de carte doit être autorisée dans actions.row.' });
  }
});

export function readEntryLinesIndexConfig(bootstrap) {
  const model = 'comptabilite.AccountMoveLine';
  const views = bootstrap?.model_views?.[model]?.views || [];
  const view = views.find((item) => item?.key === 'accounting.entry-lines.index');
  if (!view?.index_config) {
    throw new Error('Configuration backend absente : accounting.entry-lines.index (comptabilite.AccountMoveLine).');
  }
  const parsed = backendIndexConfigSchema.safeParse(view.index_config);
  if (!parsed.success) {
    throw new Error(`Configuration backend invalide pour Écritures : ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
  }
  const metadata = new Map((bootstrap.model_views[model].fields || []).map((field) => [field.name, field]));
  for (const [name, definition] of Object.entries(parsed.data.fields)) {
    const source = definition.access_fields.find((fieldName) => metadata.has(fieldName));
    if (!source) throw new Error(`Métadonnée de champ absente dans le bootstrap pour « ${name} » (${definition.access_fields.join(', ')}).`);
  }
  return { config: parsed.data, fieldMetadata: metadata, access: bootstrap.model_views[model].access || {} };
}

export function labelForBackendField(config, metadata, fieldName) {
  const sources = config.fields[fieldName]?.access_fields || [];
  const field = sources.map((source) => metadata.get(source)).find(Boolean);
  if (!field?.label) throw new Error(`Libellé de champ absent dans les métadonnées du bootstrap : ${fieldName}.`);
  return field.label;
}

export function readPartnerCardsIndexConfig(bootstrap) {
  const model = 'core.Partenaire';
  const modelMetadata = bootstrap?.model_views?.[model];
  const view = modelMetadata?.views?.find((item) => item?.key === 'core.partners.cards.index');
  if (!view?.index_config) throw new Error('Configuration backend absente : core.partners.cards.index (core.Partenaire).');
  const parsed = partnerCardsIndexConfigSchema.safeParse(view.index_config);
  if (!parsed.success) {
    throw new Error(`Configuration backend invalide pour Partenaires : ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
  }
  const metadata = new Map((modelMetadata.fields || []).map((field) => [field.name, field]));
  for (const [name, definition] of Object.entries(parsed.data.fields)) {
    const source = definition.access_fields.find((fieldName) => metadata.has(fieldName));
    if (!source) throw new Error(`Métadonnée de champ absente dans le bootstrap pour « ${name} » (${definition.access_fields.join(', ')}).`);
    if (!metadata.get(source)?.label) throw new Error(`Libellé absent des métadonnées backend pour « ${name} ».`);
  }
  return { config: parsed.data, fieldMetadata: metadata, access: modelMetadata.access || {}, viewName: view.name };
}

export function buildPartnerCardsPresentation(config, metadata) {
  const field = (name) => {
    if (!name) return null;
    const definition = config.fields[name];
    const source = definition?.access_fields.map((fieldName) => metadata.get(fieldName)).find(Boolean);
    if (!definition || !source) throw new Error(`Métadonnée backend manquante pour le champ Partenaires « ${name} ».`);
    const options = source.selection || (definition.widget === 'boolean'
      ? [{ value: true, label: 'Oui' }, { value: false, label: 'Non' }]
      : []);
    return { name, label: source.label, type: definition.widget, options };
  };
  const card = config.presentation.card;
  const fields = Object.keys(config.fields).map(field);
  const cardEntity = {
    key: config.key,
    fields,
    card: { title: card.title, subtitle: card.subtitle, badge: card.badge, meta: card.meta, actions: card.actions },
    actions: config.actions.row.map((key) => ({ key, label: ({ open: 'Ouvrir la fiche', edit: 'Modifier' })[key] })),
  };
  const columns = config.columns.map(({ field: name, width }) => {
    const definition = field(name);
    return {
      id: name,
      dataIndex: name,
      label: definition.label,
      width,
      sortable: config.sorting.allowed.some((item) => item.replace(/^-/, '') === name),
      value: (row) => row?.[name],
    };
  });
  const filters = config.filters.map((filter) => {
    const definition = field(filter.field);
    const values = Array.isArray(filter.values)
      ? filter.values
      : filter.values.source === 'field_selection'
        ? definition.options
        : [{ value: true, label: 'Oui' }, { value: false, label: 'Non' }];
    if (!values.length) throw new Error(`Options de filtre backend absentes pour « ${filter.field} ».`);
    return { ...filter, label: definition.label, values };
  });
  return {
    cardEntity,
    columns,
    filters,
    fields,
    groupBy: config.group_by.map((name) => ({ id: name, label: field(name).label })),
    summary: config.summary.map((item) => ({ ...item, label: item.label || (item.field ? field(item.field).label : 'Enregistrements') })),
    viewModes: config.presentation.view_modes,
    defaultView: config.presentation.default_view,
  };
}

export function buildEntryLinesPresentation(config, metadata) {
  const fieldLabel = (name) => labelForBackendField(config, metadata, name);
  const widgetType = (name) => config.fields[name].widget;
  const columns = config.columns.map(({ field, width }) => ({
    id: field,
    label: fieldLabel(field),
    width,
    minWidth: Math.min(width, 90),
    align: widgetType(field) === 'money' ? 'right' : undefined,
  }));
  const filters = config.filters.map((filter) => {
    const sourceField = config.fields[filter.field].access_fields
      .map((name) => metadata.get(name)).find(Boolean);
    const values = Array.isArray(filter.values)
      ? filter.values
      : filter.values.source === 'field_selection'
        ? sourceField?.selection || []
        : [{ value: true, label: 'Oui' }, { value: false, label: 'Non' }];
    return { ...filter, label: fieldLabel(filter.field), type: widgetType(filter.field), values };
  });
  return {
    title: 'Écritures comptables',
    columns,
    filters,
    summary: config.summary.map((item) => ({
      id: item.key,
      label: item.operation === 'count' ? 'Écritures' : fieldLabel(item.field),
      operation: item.operation,
      field: item.field,
    })),
    search: config.search,
    groupBy: config.group_by.map((field) => ({ id: field, label: fieldLabel(field) })),
    sorting: {
      allowed: config.sorting.allowed,
      defaultField: config.sorting.default[0].replace(/^-/, ''),
      defaultDirection: config.sorting.default[0].startsWith('-') ? 'desc' : 'asc',
    },
    pagination: { defaultPageSize: config.pagination.default, pageSizeOptions: config.pagination.options },
    states: {
      loading: 'Chargement des écritures comptables...',
      error: 'Impossible de charger les écritures comptables.',
      empty: 'Aucune écriture comptable',
    },
  };
}
