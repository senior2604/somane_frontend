import { INDEX_ACTION_KEYS, validateIndexDefinition } from './indexDefinition';

export function standardReferenceIndex({
  entity,
  summary,
  search,
  filters,
  columns,
  grouping,
  groupingReason,
  sorting,
  sortingReason,
  pageSizes = [25, 50, 100, 200],
  defaultPageSize = 25,
  views = ['list', 'kanban'],
  titleActions = [],
  bulkActions,
  states,
  specializedViewsReason = 'Aucune vue spécialisée propre à cette entité n’est déclarée dans le preset des listes simples.',
  hoverPreviewReason = 'Aucune donnée complémentaire n’a été définie pour un aperçu sans doublon avec la liste.',
}) {
  const fieldNames = [...new Set([
    ...summary.map((item) => item.field),
    ...search.fields,
    ...filters.flatMap((item) => item.fields),
    ...columns.map((item) => item.key),
    ...grouping.map((item) => item.key),
    ...sorting.fields,
  ])];
  const entityDefinition = {
    fields: fieldNames.map((name) => ({ name })),
    list: { columns: columns.map(({ key }) => ({ key, field: key })) },
  };
  const actions = (keys) => keys.map((key) => {
    if (!INDEX_ACTION_KEYS.includes(key)) throw new Error(`Action de contrat inconnue : ${key}`);
    return { key };
  });

  return validateIndexDefinition({
    contractVersion: 1,
    entity,
    features: {
      summary: { enabled: true, items: summary },
      search: { enabled: true, fields: search.fields, placeholder: search.placeholder },
      filters: { enabled: true, items: filters },
      favorites: { enabled: true, scope: 'user-entity' },
      grouping: groupingReason
        ? { enabled: false, reason: groupingReason }
        : { enabled: true, fields: grouping },
      views: { enabled: true, modes: views, defaultMode: 'list' },
      table: { enabled: true, columns },
      specializedViews: { enabled: false, reason: specializedViewsReason },
      titleActions: { enabled: true, actions: actions(titleActions) },
      bulkActions: bulkActions?.length
        ? { enabled: true, actions: actions(bulkActions) }
        : { enabled: false, reason: 'Aucune action de lot métier n’est proposée sur cet index.' },
      hoverPreview: { enabled: false, reason: hoverPreviewReason },
      sorting: sortingReason
        ? { enabled: false, reason: sortingReason }
        : { enabled: true, fields: sorting.fields, defaultField: sorting.defaultField, defaultDirection: sorting.defaultDirection || 'asc' },
      pagination: { enabled: true, defaultPageSize, pageSizeOptions: pageSizes },
      states,
    },
  }, entityDefinition);
}

export function resolveIndexSummary(definition, values) {
  return definition.features.summary.items.map((item) => ({
    id: item.id,
    label: item.label,
    value: values[item.id] ?? 0,
  }));
}
