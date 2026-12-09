import { z } from 'zod';

const VIEW_MODES = ['list', 'kanban', 'calendar', 'gantt', 'pivot', 'graph'];
export const INDEX_FILTER_TYPES = ['status', 'select', 'relation', 'date', 'business-status'];
export const INDEX_ACTION_KEYS = ['create', 'refresh', 'print', 'export', 'import', 'edit', 'validate', 'post', 'cancel', 'duplicate', 'reverse', 'activate', 'deactivate', 'delete', 'open', 'start', 'pause', 'draft', 'close'];

const disabledFeatureSchema = z.object({
  enabled: z.literal(false),
  reason: z.string().trim().min(1),
}).strict();

const feature = (payloadSchema) => z.union([
  z.object({ enabled: z.literal(true) }).merge(payloadSchema).strict(),
  disabledFeatureSchema,
]);

const indexDefinitionSchema = z.object({
  contractVersion: z.literal(1),
  entity: z.string().min(1),
  features: z.object({
    summary: feature(z.object({
      items: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), field: z.string().min(1) }).strict()).min(1),
    })),
    search: feature(z.object({
      fields: z.array(z.string().min(1)).min(1),
      placeholder: z.string().min(1),
    })),
    filters: feature(z.object({
      items: z.array(z.object({
        key: z.string().min(1),
        label: z.string().min(1),
        type: z.enum(INDEX_FILTER_TYPES),
        fields: z.array(z.string().min(1)).default([]),
      }).strict()),
    })),
    favorites: feature(z.object({ scope: z.enum(['user', 'user-entity']) })),
    grouping: feature(z.object({
      fields: z.array(z.object({ key: z.string().min(1), label: z.string().min(1) }).strict()),
    })),
    views: feature(z.object({
      modes: z.array(z.enum(VIEW_MODES)).min(1),
      defaultMode: z.enum(VIEW_MODES),
    })),
    table: feature(z.object({
      columns: z.array(z.object({ key: z.string().min(1), label: z.string().min(1) }).strict()).min(1),
    })).optional(),
    specializedViews: feature(z.object({
      modes: z.array(z.enum(VIEW_MODES)).min(1),
    })).optional(),
    titleActions: feature(z.object({ actions: z.array(z.object({ key: z.enum(INDEX_ACTION_KEYS) }).strict()) })),
    bulkActions: feature(z.object({ actions: z.array(z.object({ key: z.enum(INDEX_ACTION_KEYS) }).strict()) })),
    hoverPreview: feature(z.object({
      renderer: z.enum(['entity-card']),
      field: z.string().min(1),
      delay: z.number().int().nonnegative(),
      width: z.number().positive(),
      maxHeight: z.number().positive(),
      label: z.string().min(1),
    })),
    sorting: feature(z.object({
      fields: z.array(z.string().min(1)).min(1),
      defaultField: z.string().nullable(),
      defaultDirection: z.enum(['asc', 'desc']),
    })),
    pagination: feature(z.object({
      defaultPageSize: z.number().int().positive(),
      pageSizeOptions: z.array(z.number().int().positive()).min(1),
    })),
    states: feature(z.object({
      loading: z.string().min(1),
      error: z.string().min(1),
      empty: z.string().min(1),
    })),
  }).strict(),
}).strict();

export function validateIndexDefinition(definition, entityDefinition) {
  const parsed = indexDefinitionSchema.parse(definition);
  const fields = new Set(entityDefinition?.fields?.map((item) => item.name) || []);
  const columns = new Set(entityDefinition?.list?.columns?.map((item) => item.key) || []);
  const missingEntityFields = [
    ...(parsed.features.summary.enabled ? parsed.features.summary.items.map((item) => item.field) : []),
    ...(parsed.features.search.enabled ? parsed.features.search.fields : []),
    ...(parsed.features.filters.enabled ? parsed.features.filters.items.flatMap((item) => item.fields) : []),
    ...(parsed.features.hoverPreview.enabled ? [parsed.features.hoverPreview.field] : []),
  ].filter((field) => !fields.has(field));
  if (missingEntityFields.length) {
    throw new Error(`Index « ${parsed.entity} » : champs d'entité inconnus : ${[...new Set(missingEntityFields)].join(', ')}`);
  }

  const missingColumns = [
    ...(parsed.features.grouping.enabled ? parsed.features.grouping.fields.map((item) => item.key) : []),
    ...(parsed.features.sorting.enabled ? parsed.features.sorting.fields : []),
    ...(parsed.features.table?.enabled ? parsed.features.table.columns.map((item) => item.key) : []),
  ].filter((field) => !columns.has(field));
  if (missingColumns.length) {
    throw new Error(`Index « ${parsed.entity} » : colonnes inconnues : ${[...new Set(missingColumns)].join(', ')}`);
  }

  if (parsed.features.views.enabled && !parsed.features.views.modes.includes(parsed.features.views.defaultMode)) {
    throw new Error(`Index « ${parsed.entity} » : le mode par défaut doit être autorisé.`);
  }
  if (parsed.features.pagination.enabled
      && !parsed.features.pagination.pageSizeOptions.includes(parsed.features.pagination.defaultPageSize)) {
    throw new Error(`Index « ${parsed.entity} » : la taille de page par défaut doit être proposée.`);
  }

  return parsed;
}

export function listDisabledIndexFeatures(definitions) {
  return definitions.flatMap((definition) => Object.entries(definition.features)
    .filter(([, config]) => config?.enabled === false)
    .map(([featureName, config]) => ({ entity: definition.entity, feature: featureName, reason: config.reason })));
}

export { indexDefinitionSchema };
