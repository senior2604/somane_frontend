import {
  getRouteLoaders,
  loadRouteData,
  registerRouteLoader,
  resetRouteLoaderRegistry,
} from './navigationRouteLoaders';

describe('navigationRouteLoaders', () => {
  beforeEach(() => {
    resetRouteLoaderRegistry();
  });

  afterEach(() => {
    resetRouteLoaderRegistry();
  });

  it('retourne aucun loader quand le registre est vide', async () => {
    expect(getRouteLoaders('/dashboard')).toEqual([]);
    await expect(loadRouteData('/dashboard')).resolves.toEqual([]);
  });

  it('trouve un loader enregistré pour un chemin exact et l’exécute', async () => {
    const loader = jest.fn().mockResolvedValue('ok');
    const context = { signal: new AbortController().signal };
    registerRouteLoader('/dashboard', loader);

    expect(getRouteLoaders('/dashboard')).toEqual([loader]);
    await loadRouteData('/dashboard', context);

    expect(loader).toHaveBeenCalledWith('/dashboard', context);
  });

  it('respecte les paramètres dynamiques des motifs de route', async () => {
    const loader = jest.fn().mockResolvedValue(undefined);
    registerRouteLoader('/comptabilite/pieces/:id', loader);

    await loadRouteData('/comptabilite/pieces/42');

    expect(loader).toHaveBeenCalledWith('/comptabilite/pieces/42', {});
    expect(getRouteLoaders('/comptabilite/pieces/42/edit')).toEqual([]);
  });

  it('attend la préparation de la destination avant de terminer la navigation', async () => {
    let finishLoading;
    const loader = jest.fn(() => new Promise((resolve) => { finishLoading = resolve; }));
    registerRouteLoader('/destination', loader);

    let navigationFinished = false;
    const navigation = loadRouteData('/destination').then(() => { navigationFinished = true; });
    await Promise.resolve();
    expect(navigationFinished).toBe(false);

    finishLoading({ ready: true });
    await navigation;
    expect(navigationFinished).toBe(true);
  });

  it('isole les erreurs de chargement de route', async () => {
    const failing = jest.fn().mockRejectedValue(new Error('API indisponible'));
    const working = jest.fn().mockResolvedValue('ok');
    registerRouteLoader('/a', failing);
    registerRouteLoader('/a', working);

    const results = await loadRouteData('/a');

    expect(results).toHaveLength(2);
    expect(results[0].status).toBe('rejected');
    expect(results[1].status).toBe('fulfilled');
    expect(working).toHaveBeenCalled();
  });

  it('permet de désenregistrer un loader', () => {
    const loader = jest.fn();
    const unregister = registerRouteLoader('/dashboard', loader);

    unregister();

    expect(getRouteLoaders('/dashboard')).toEqual([]);
  });
});
