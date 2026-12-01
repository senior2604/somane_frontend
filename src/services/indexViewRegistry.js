import {
  FiBarChart2,
  FiCalendar,
  FiClock,
  FiColumns,
  FiGrid,
  FiList,
  FiMap,
  FiTable,
  FiTrendingUp,
} from 'react-icons/fi';

export const INDEX_VIEW_REGISTRY = Object.freeze({
  list: { type: 'list', mode: 'list', label: 'Tableau', icon: FiList },
  kanban: { type: 'kanban', mode: 'kanban', label: 'Kanban', icon: FiColumns },
  calendar: { type: 'calendar', mode: 'calendar', label: 'Calendrier', icon: FiCalendar },
  gantt: { type: 'gantt', mode: 'gantt', label: 'Gantt', icon: FiClock },
  pivot: { type: 'pivot', mode: 'pivot', label: 'Pivot', icon: FiGrid },
  graph: { type: 'graph', mode: 'graph', label: 'Graphique', icon: FiBarChart2 },
  map: { type: 'map', mode: 'map', label: 'Carte géographique', icon: FiMap },
  cohort: { type: 'cohort', mode: 'cohort', label: 'Cohorte', icon: FiTrendingUp },
  grid: { type: 'grid', mode: 'grid', label: 'Grille', icon: FiTable },
});

const VIEW_TYPE_ALIASES = { tree: 'list' };

const canonicalViewType = (type) => {
  const normalized = String(type || '').trim().toLowerCase();
  return VIEW_TYPE_ALIASES[normalized] || normalized;
};

function rootAttributes(architecture) {
  if (!architecture || typeof DOMParser === 'undefined') return {};
  const document = new DOMParser().parseFromString(architecture, 'application/xml');
  const root = document.documentElement;
  if (!root || document.querySelector('parsererror')) return {};
  return Object.fromEntries(Array.from(root.attributes, ({ name, value }) => [name, value]));
}

function parseModes(value) {
  return String(value || '')
    .split(/[\s,|]+/)
    .map(canonicalViewType)
    .filter((type, index, all) => INDEX_VIEW_REGISTRY[type] && all.indexOf(type) === index);
}

function normalizeDefaultView(value) {
  const type = canonicalViewType(value);
  const definition = INDEX_VIEW_REGISTRY[type];
  return definition?.mode || 'list';
}

/**
 * Resolve the index-view switcher from the model's IrUiView metadata.
 * `available_modes` on the model's primary list architecture is the explicit
 * allow-list. Legacy models without it retain their page-provided defaults.
 */
export function resolveIndexViewConfiguration(configuration, modelName, fallbackViews = []) {
  const metadataViews = configuration?.model_views?.[modelName]?.views || [];
  // La page déclare les renderers qu'elle sait réellement afficher. Les
  // métadonnées sélectionnent parmi ces capacités, elles ne les inventent pas.
  const supportedTypes = new Set([
    'list',
    'kanban',
    ...fallbackViews.map((view) => canonicalViewType(view.type || view.id)),
  ]);
  const listView = metadataViews.find((view) => ['tree', 'list'].includes(canonicalViewType(view.type)));
  const attributes = rootAttributes(listView?.architecture);
  const declaredModes = parseModes(attributes.available_modes || attributes.available_modes_list);
  const metadataModes = metadataViews
    .map((view) => canonicalViewType(view.type))
    .filter((type, index, all) => INDEX_VIEW_REGISTRY[type] && all.indexOf(type) === index);

  const modeTypes = declaredModes.length
    ? declaredModes
    : metadataModes.length > 1
      ? metadataModes
      : fallbackViews.map((view) => canonicalViewType(view.type || view.id));
  const uniqueTypes = modeTypes.filter((type, index, all) => (
    INDEX_VIEW_REGISTRY[type] && supportedTypes.has(type) && all.indexOf(type) === index
  ));
  const fallbackByType = new Map(fallbackViews.map((view) => [canonicalViewType(view.type || view.id), view]));
  const metadataByType = new Map(metadataViews.map((view) => [canonicalViewType(view.type), view]));
  const resolved = uniqueTypes.map((type) => ({
    ...INDEX_VIEW_REGISTRY[type],
    ...fallbackByType.get(type),
    metadata: metadataByType.get(type) || null,
  }));
  const viewModes = resolved.map((view) => view.mode);
  const preferredDefault = normalizeDefaultView(attributes.default_view || attributes.default);
  const defaultViewMode = viewModes.includes(preferredDefault) ? preferredDefault : viewModes[0] || 'list';
  return { viewModes, defaultViewMode, resolvedViews: resolved };
}
