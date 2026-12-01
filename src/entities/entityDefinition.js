import { z } from 'zod';
import { FIELD_TYPE_NAMES, FIELD_TYPE_REGISTRY } from './fieldTypes';

const optionSchema = z.object({ value: z.union([z.string(), z.number(), z.boolean()]), label: z.string() }).strict();

const fieldSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(FIELD_TYPE_NAMES),
  list: z.boolean().default(false),
  filter: z.boolean().default(false),
  required: z.boolean().default(false),
  options: z.array(optionSchema).optional(),
}).strict();

const actionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  permission: z.string().optional(),
}).strict();

const titleSchema = z.union([
  z.string().min(1),
  z.object({ literal: z.string().min(1) }).strict(),
]);

const entitySchema = z.object({
  key: z.string().min(1),
  model: z.string().min(1),
  endpoint: z.string().min(1),
  label: z.object({ singular: z.string().min(1), plural: z.string().min(1) }).strict(),
  permissions: z.object({ read: z.string(), create: z.string(), write: z.string(), delete: z.string() }).strict(),
  fields: z.array(fieldSchema).min(1),
  list: z.object({
    columns: z.array(z.object({ key: z.string().min(1), field: z.string().min(1) }).strict()),
  }).strict().optional(),
  card: z.object({
    title: titleSchema,
    subtitle: z.string().optional(),
    badge: z.string().optional(),
    meta: z.array(z.string()).default([]),
    actions: z.array(z.string()).default([]),
    render: z.object({
      component: z.function(),
      reason: z.string().min(1),
    }).strict().optional(),
  }).strict(),
  filters: z.array(z.string()).default([]),
  actions: z.array(actionSchema).default([]),
  adapter: z.record(z.string(), z.function()).optional(),
}).strict();

const definitions = new Map();

export function validateEntityDefinition(definition) {
  const parsed = entitySchema.parse(definition);
  const namesList = parsed.fields.map((field) => field.name);
  const duplicateFields = namesList.filter((name, index) => namesList.indexOf(name) !== index);
  if (duplicateFields.length) {
    throw new Error(`Définition « ${parsed.key} » : champs déclarés plusieurs fois : ${[...new Set(duplicateFields)].join(', ')}`);
  }
  const missingRenderers = parsed.fields.filter((field) => !FIELD_TYPE_REGISTRY[field.type]?.cardRenderer);
  if (missingRenderers.length) {
    throw new Error(`Définition « ${parsed.key} » : types sans rendu de carte : ${missingRenderers.map((field) => field.type).join(', ')}`);
  }
  const names = new Set(parsed.fields.map((field) => field.name));
  const listColumns = parsed.list?.columns.map((column) => column.field)
    || parsed.fields.filter((field) => field.list).map((field) => field.name);
  const referenced = [
    typeof parsed.card.title === 'string' ? parsed.card.title : null,
    parsed.card.subtitle,
    parsed.card.badge,
    ...parsed.card.meta,
    ...parsed.filters,
    ...listColumns,
  ].filter(Boolean);
  const missing = referenced.filter((name) => !names.has(name));
  if (missing.length) {
    throw new Error(`Définition « ${parsed.key} » : champs non déclarés référencés : ${[...new Set(missing)].join(', ')}`);
  }
  const actionKeys = new Set(parsed.actions.map((action) => action.key));
  const unknownActions = parsed.card.actions.filter((key) => !actionKeys.has(key));
  if (unknownActions.length) {
    throw new Error(`Définition « ${parsed.key} » : actions de carte non déclarées : ${[...new Set(unknownActions)].join(', ')}`);
  }
  const previewFields = [
    typeof parsed.card.title === 'string' ? parsed.card.title : null,
    parsed.card.subtitle,
    parsed.card.badge,
    ...parsed.card.meta,
  ].filter(Boolean);
  const duplicatedFields = [...new Set(previewFields.filter((name) => listColumns.includes(name)))];
  if (duplicatedFields.length && process.env.NODE_ENV === 'development') {
    console.warn(`[ENTITY-UI] « ${parsed.key} » affiche dans l’aperçu des champs déjà présents dans la liste : ${duplicatedFields.join(', ')}`);
  }
  return parsed;
}

export function registerEntityDefinition(definition) {
  const parsed = validateEntityDefinition(definition);
  const current = definitions.get(parsed.key);
  if (current && current !== definition) throw new Error(`Définition d’entité déjà enregistrée : ${parsed.key}`);
  definitions.set(parsed.key, parsed);
  return parsed;
}

export function getEntityDefinition(key) {
  return definitions.get(key) || null;
}
