import { resolveIndexViewConfiguration } from './indexViewRegistry';

const fallbacks = [
  { type: 'list' },
  { type: 'kanban' },
  { type: 'calendar' },
  { type: 'gantt' },
  { type: 'pivot' },
  { type: 'graph' },
];
const allCapabilities = [
  ...fallbacks,
  { type: 'map' },
  { type: 'cohort' },
  { type: 'grid' },
];

describe('resolveIndexViewConfiguration', () => {
  test('uses the metadata allow-list and exposes every view as an independent mode', () => {
    const configuration = {
      model_views: {
        'comptabilite.AccountMove': {
          views: [{
            type: 'list',
            architecture: '<tree available_modes="tree,kanban,calendar,graph,pivot,map,cohort,grid" default_view="graph"/>',
          }],
        },
      },
    };

    const result = resolveIndexViewConfiguration(configuration, 'comptabilite.AccountMove', allCapabilities);

    expect(result.viewModes).toEqual(['list', 'kanban', 'calendar', 'graph', 'pivot', 'map', 'cohort', 'grid']);
    expect(result.defaultViewMode).toBe('graph');
    expect(result.resolvedViews.map((view) => view.mode)).toEqual(result.viewModes);
    expect(result.resolvedViews.slice(-3).map((view) => view.label))
      .toEqual(['Carte géographique', 'Cohorte', 'Grille']);
  });

  test('keeps legacy page defaults when metadata has no view capability declaration', () => {
    const configuration = {
      model_views: {
        'comptabilite.AccountMove': { views: [{ type: 'list', architecture: '<tree/>' }] },
      },
    };

    const result = resolveIndexViewConfiguration(configuration, 'comptabilite.AccountMove', fallbacks);

    expect(result.viewModes).toEqual(['list', 'kanban', 'calendar', 'gantt', 'pivot', 'graph']);
    expect(result.defaultViewMode).toBe('list');
  });

  test('uses configured view types when the model metadata includes specialized views', () => {
    const configuration = {
      model_views: {
        'comptabilite.AccountMove': {
          views: [
            { type: 'list', architecture: '<tree/>' },
            { type: 'kanban', architecture: '<kanban/>' },
            { type: 'calendar', architecture: '<calendar/>' },
          ],
        },
      },
    };

    const result = resolveIndexViewConfiguration(configuration, 'comptabilite.AccountMove', fallbacks);

    expect(result.viewModes).toEqual(['list', 'kanban', 'calendar']);
  });

  test('does not expose optional views unless metadata declares them', () => {
    const configuration = {
      model_views: {
        'comptabilite.AccountMove': {
          views: [{
            type: 'list',
            architecture: '<tree available_modes="list,kanban" default_view="list"/>',
          }],
        },
      },
    };

    const result = resolveIndexViewConfiguration(configuration, 'comptabilite.AccountMove', fallbacks);

    expect(result.viewModes).toEqual(['list', 'kanban']);
    expect(result.resolvedViews.some((view) => ['map', 'cohort', 'grid'].includes(view.type))).toBe(false);
  });

  test('does not expose a metadata view when this page has no renderer for it', () => {
    const configuration = {
      model_views: {
        'comptabilite.AccountJournal': {
          views: [{
            type: 'list',
            architecture: '<tree available_modes="list,kanban,calendar,graph"/>',
          }],
        },
      },
    };

    const result = resolveIndexViewConfiguration(configuration, 'comptabilite.AccountJournal', [
      { type: 'list' },
      { type: 'kanban' },
    ]);

    expect(result.viewModes).toEqual(['list', 'kanban']);
    expect(result.resolvedViews.map((view) => view.mode)).toEqual(['list', 'kanban']);
  });
});
