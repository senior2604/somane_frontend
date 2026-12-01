import { apiClient, piecesService } from '../../services';
import { getActiveEntity } from '../../../../services/entityUtils';
import axiosInstance from '../../../../config/axiosInstance';
import { loadRouteData, registerRouteLoader } from '../../../../services/navigationRouteLoaders';

/**
 * Chargement initial des destinations comptables enregistrées.
 *
 * `loadAccountingNavigation` est le loader monté sur la route racine. React
 * Router garde la page courante affichée tant qu'il n'a pas résolu, et
 * `GlobalLoadingIndicator` affiche « Chargement… » en bas pendant ce temps.
 * Les loaders enregistrés dans le registre global sont exécutés ici, donc
 * toutes les routes enregistrées bénéficient du même comportement.
 */

const pieceRouteData = new Map();
const paymentRouteData = new Map();
const entryRouteData = new Map();
const PAYMENT_CACHE_TTL = 30000;
const ENTRY_CACHE_TTL = 30000;

const readActiveEntityId = () => {
  const raw = localStorage.getItem('entiteActive');
  if (!raw) return '';
  try {
    return JSON.parse(raw)?.id || raw;
  } catch {
    return raw;
  }
};

const paymentCacheKey = (entityId) => String(entityId || 'all');
const entryCacheKey = (entityId, moveId) => `${entityId || 'all'}:${moveId || 'all'}`;

const readPaymentCache = (entityId) => {
  const cached = paymentRouteData.get(paymentCacheKey(entityId));
  if (!cached || Date.now() - cached.savedAt > PAYMENT_CACHE_TTL) return null;
  return cached;
};

const fetchPaymentRows = async (entityId, signal) => {
  const response = await axiosInstance.get('compta/payments/', {
    params: {
      company: entityId || undefined,
      company_id: entityId || undefined,
      page_size: 1000,
      ordering: '-payment_date,-id',
    },
    signal,
  });
  return Array.isArray(response.data) ? response.data : (response.data?.results || []);
};

const getPieceCacheKey = (entityId, pieceId) => `${entityId}:${pieceId}`;

const loadPieceRouteData = async (pieceId) => {
  const entity = getActiveEntity();
  const entityId = entity?.id ?? entity;
  if (!entityId) return;

  const key = getPieceCacheKey(entityId, pieceId);
  if (pieceRouteData.has(key)) return;

  try {
    const data = await piecesService.getById(pieceId, entityId);
    pieceRouteData.set(key, { data });
  } catch (error) {
    pieceRouteData.set(key, { error });
  }
};

/** Charge les données de la destination demandée avant son affichage. */
export async function loadAccountingRoute(pathname) {
  const pieceMatch = pathname.match(/^\/comptabilite\/pieces\/(\d+)(?:\/edit)?\/?$/);
  if (pieceMatch) {
    await loadPieceRouteData(pieceMatch[1]);
    return;
  }

  if (/^\/comptabilite\/paiements\/?$/.test(pathname)) {
    const entityId = readActiveEntityId();
    if (readPaymentCache(entityId)) return;
    try {
      const paymentRows = await fetchPaymentRows(entityId);
      paymentRouteData.set(paymentCacheKey(entityId), { paymentRows, savedAt: Date.now() });
    } catch (error) {
      paymentRouteData.set(paymentCacheKey(entityId), {
        paymentError: error?.message || 'Impossible de charger les paiements.',
        savedAt: Date.now(),
      });
    }
  }
}

/** Prépare la première page d'écritures avant de valider la navigation. */
async function loadEntriesRoute(pathname, { request } = {}) {
  if (!/^\/comptabilite\/ecritures\/?$/.test(pathname)) return;

  const entity = getActiveEntity();
  const entityId = entity?.id ?? entity;
  const url = request?.url ? new URL(request.url) : new URL(window.location.href);
  const moveId = url.searchParams.get('move_id') || '';
  const key = entryCacheKey(entityId, moveId);
  const cached = entryRouteData.get(key);
  if (cached && Date.now() - cached.savedAt <= ENTRY_CACHE_TTL) return;
  if (cached) entryRouteData.delete(key);

  try {
    const payload = await apiClient.get('compta/move-lines/', {
      params: {
        company: entityId || undefined,
        company_id: entityId || undefined,
        move_id: moveId || undefined,
        page: 1,
        page_size: 15,
        ordering: '-date',
      },
      signal: request?.signal,
    });
    const rows = Array.isArray(payload) ? payload : (payload?.results || payload?.data || []);
    entryRouteData.set(key, {
      rows,
      total: Number(payload?.count ?? payload?.total ?? rows.length),
      savedAt: Date.now(),
    });
  } catch (error) {
    if (request?.signal?.aborted) throw error;
    entryRouteData.set(key, {
      error: error?.message || 'Impossible de charger les écritures comptables.',
      savedAt: Date.now(),
    });
  }
}

async function loadCoreListRoute(pathname, { request } = {}) {
  const routePath = pathname.replace(/\/+$/, '') || '/';
  const entity = getActiveEntity();
  const entityId = entity?.id ?? entity;

  const endpointRoutes = {
    '/banks': { banks: '/banques/', countries: '/pays/' },
    '/countries': { countries: '/pays/', subdivisions: '/subdivisions/', currencies: '/devises/' },
    '/currencies': { currencies: '/devises/' },
    '/modules': { modules: '/modules/' },
    '/Languages': { languages: '/langues/' },
    '/groupes': { groups: '/groupes/' },
    '/PartnerBanks': {
      partnerBanks: '/banques-partenaires/',
      partners: '/partenaires/',
      banks: '/banques/',
      entities: '/entites/',
    },
    '/ExchangeRates': {
      exchangeRates: '/taux-change/',
      currencies: '/devises/',
      entities: '/entites/',
    },
    '/States': { subdivisions: '/subdivisions/', countries: '/pays/' },
    '/settings': { parameters: '/parametres/', entities: '/entites/' },
    '/userentities': { affiliations: '/utilisateurentites/', users: '/users/', entities: '/entites/' },
    '/tasks': { tasks: '/taches/', entities: '/entites/' },
  };
  const endpoints = endpointRoutes[routePath];
  if (endpoints) {
    const names = Object.keys(endpoints);
    try {
      const responses = await Promise.all(names.map((name) => (
        apiClient.get(endpoints[name], { signal: request?.signal })
      )));
      return {
        ...Object.fromEntries(names.map((name, index) => [name, normalizeRouteList(responses[index])])),
        companyId: entityId || '',
      };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        ...Object.fromEntries(names.map((name) => [name, []])),
        companyId: entityId || '',
        coreDataError: error?.message || 'Impossible de charger les données de la page.',
      };
    }
  }

  const accountingEndpoints = {
    '/comptabilite/taux-fiscaux': {
      taxes: ['/compta/taxes/', { company: entityId || undefined, page_size: 500 }],
      countries: ['/pays/', { page_size: 500 }],
    },
    '/comptabilite/tax-groups': {
      taxGroups: ['/compta/tax-groups/', { company: entityId || undefined, page_size: 500 }],
      countries: ['/pays/', { page_size: 500 }],
    },
    '/comptabilite/withholding-taxes': {
      withholdingTaxes: ['/compta/withholding-taxes/', { company_id: entityId || undefined, page_size: 500 }],
    },
    '/comptabilite/positions-fiscales': {
      fiscalPositions: ['/compta/fiscal-positions/', { company: entityId || undefined, company_id: entityId || undefined, page_size: 500 }],
      countries: ['/pays/', { page_size: 500 }],
      entities: ['/entites/', { page_size: 500 }],
    },
    '/comptabilite/journaux': {
      journals: ['/compta/journals/', { company_id: entityId || undefined }],
      journalTypes: ['/compta/journal-types/', {}],
    },
    '/comptabilite/methodes-paiement': {
      paymentMethods: ['compta/payment-methods/', { company: entityId || undefined, company_id: entityId || undefined, page_size: 1000, ordering: 'name,code' }],
    },
    '/comptabilite/conditions-paiement': {
      paymentTerms: ['compta/payment-terms/', { company: entityId || undefined, company_id: entityId || undefined, page_size: 1000, ordering: 'sequence,name' }],
    },
    '/comptabilite/immobilisations': {
      assets: ['compta/assets/', {
        company_id: entityId || undefined,
        parent_id: new URL(request?.url || window.location.href).searchParams.get('parent_id') || undefined,
        page_size: 1000,
        ordering: '-acquisition_date,-id',
      }],
    },
    '/comptabilite/categories-immobilisations': {
      assetCategories: ['compta/asset-categories/', { company_id: entityId || undefined, page_size: 1000, ordering: 'code' }],
    },
  };
  const accountingRouteEndpoints = accountingEndpoints[routePath];
  if (accountingRouteEndpoints) {
    const names = Object.keys(accountingRouteEndpoints);
    try {
      const responses = await Promise.all(names.map((name) => {
        const [endpoint, params] = accountingRouteEndpoints[name];
        return apiClient.get(endpoint, { params, signal: request?.signal });
      }));
      return {
        ...Object.fromEntries(names.map((name, index) => [name, normalizeRouteList(responses[index])])),
        companyId: entityId || '',
      };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        ...Object.fromEntries(names.map((name) => [name, []])),
        companyId: entityId || '',
        accountingDataError: error?.message || 'Impossible de charger les données de la page.',
      };
    }
  }

  if (routePath === '/entities') {
    try {
      const [entities, countries] = await Promise.all([
        apiClient.get('/entites/', { signal: request?.signal }),
        apiClient.get('/pays/', { signal: request?.signal }),
      ]);
      return {
        entities: normalizeRouteList(entities),
        countries: normalizeRouteList(countries),
      };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return { entities: [], countries: [], entitiesError: error?.message || 'Impossible de charger les entités.' };
    }
  }

  if (routePath === '/partners' || routePath === '/comptabilite/partenaires') {
    if (!entityId) return { partners: [], companyId: '' };
    try {
      const response = await apiClient.get('/partenaires/', { signal: request?.signal });
      const partners = normalizeRouteList(response).filter((partner) => (
        !partner.company
        || String(partner.company?.id ?? partner.company) === String(entityId)
      ));
      return { partners, companyId: entityId || '' };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return { partners: [], companyId: entityId || '', partnersError: error?.message || 'Impossible de charger les partenaires.' };
    }
  }

  if (routePath === '/comptabilite/frameworks' || routePath === '/comptabilite/groups' || routePath === '/comptabilite/types') {
    try {
      const url = new URL(request?.url || window.location.href);
      const frameworksResponse = await apiClient.get('/compta/frameworks/', {
        params: { page_size: 500, ordering: 'code' },
        signal: request?.signal,
      });
      const frameworks = normalizeRouteList(frameworksResponse);
      const sessionKey = routePath.endsWith('/groups')
        ? 'group_list_selected_framework'
        : 'type_list_selected_framework';
      const requestedFrameworkId = url.searchParams.get('framework')
        || sessionStorage.getItem(sessionKey)
        || '';
      const frameworkId = frameworks.some((item) => String(item.id) === String(requestedFrameworkId))
        ? requestedFrameworkId
        : frameworks[0]?.id || '';
      if (routePath === '/comptabilite/frameworks') return { frameworks };
      if (!frameworkId) return { frameworks, frameworkId: '', [routePath.endsWith('/groups') ? 'groups' : 'types']: [] };
      const key = routePath.endsWith('/groups') ? 'groups' : 'types';
      const endpoint = key === 'groups' ? '/compta/groups/' : '/compta/types/';
      const response = await apiClient.get(endpoint, {
        params: { framework: frameworkId, page_size: 500 },
        signal: request?.signal,
      });
      return { frameworks, frameworkId: String(frameworkId), [key]: normalizeRouteList(response) };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        frameworks: [],
        frameworkId: '',
        [routePath.endsWith('/groups') ? 'groups' : routePath.endsWith('/types') ? 'types' : 'frameworks']: [],
        accountingDataError: error?.message || 'Impossible de charger les référentiels comptables.',
      };
    }
  }

  if (routePath === '/comptabilite/accounts') {
    try {
      const frameworksResponse = await apiClient.get('/compta/frameworks/', {
        params: { page_size: 500, ordering: 'code' },
        signal: request?.signal,
      });
      const frameworks = normalizeRouteList(frameworksResponse);
      const requestedFrameworkId = sessionStorage.getItem('account_list_selected_framework') || '';
      const frameworkId = frameworks.some((item) => String(item.id) === String(requestedFrameworkId))
        ? requestedFrameworkId
        : frameworks[0]?.id || '';
      if (!frameworkId) return { frameworks, frameworkId: '', accounts: [], accountTotal: 0, types: [], groups: [] };

      const [accountPayload, typePayload, groupPayload] = await Promise.all([
        apiClient.get('/compta/accounts/', {
          params: { framework: frameworkId, page: 1, page_size: 25 },
          signal: request?.signal,
        }),
        apiClient.get('/compta/types/', { params: { framework: frameworkId, page_size: 500 }, signal: request?.signal }),
        apiClient.get('/compta/groups/', { params: { framework: frameworkId, page_size: 500 }, signal: request?.signal }),
      ]);
      const accounts = normalizeRouteList(accountPayload);
      return {
        frameworks,
        frameworkId: String(frameworkId),
        accounts,
        accountTotal: Number(accountPayload?.count ?? accountPayload?.total ?? accounts.length),
        types: normalizeRouteList(typePayload),
        groups: normalizeRouteList(groupPayload),
      };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        frameworks: [], frameworkId: '', accounts: [], accountTotal: 0, types: [], groups: [],
        accountingDataError: error?.message || 'Impossible de charger le plan comptable.',
      };
    }
  }
}

function normalizeRouteList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

/**
 * Loader React Router : la page A reste affichée jusqu'à ce que ce loader
 * résolve. Les données de la page B sont chargées ici, puis le cache est
 * consommé par la page cible (aucun double appel).
 */
export async function loadAccountingNavigation({ request }) {
  const { pathname } = new URL(request.url);

  // Ce loader ne démarre qu'après une navigation demandée. Il attend les
  // données initiales de la destination avant que React Router ne la valide.
  // Les erreurs sont isolées : la page cible affichera son erreur habituelle.
  const routeResults = await loadRouteData(pathname, { request });
  const search = new URL(request.url).search;

  const preparedData = routeResults.find((result) => result.status === 'fulfilled' && result.value)?.value;
  if (preparedData && pathname !== '/comptabilite/ecritures') {
    return { pathname, search, ...preparedData };
  }

  if (/^\/comptabilite\/ecritures\/?$/.test(pathname)) {
    const entity = getActiveEntity();
    const entityId = entity?.id ?? entity;
    const moveIdFilter = new URL(request.url).searchParams.get('move_id') || '';
    const entries = entryRouteData.get(entryCacheKey(entityId, moveIdFilter));
    return {
      pathname,
      search,
      companyId: entityId || '',
      moveIdFilter,
      entryLines: entries?.rows,
      entryTotal: entries?.total,
      entryError: entries?.error,
    };
  }

  let result;

  if (/^\/comptabilite\/paiements\/?$/.test(pathname)) {
    const entityId = readActiveEntityId();
    const cached = readPaymentCache(entityId);
    if (cached) {
      result = cached.paymentRows
        ? { pathname, companyId: entityId || '', paymentRows: cached.paymentRows }
        : { pathname, companyId: entityId || '', paymentError: cached.paymentError };
    } else {
      try {
        const paymentRows = await fetchPaymentRows(entityId, request.signal);
        paymentRouteData.set(paymentCacheKey(entityId), { paymentRows, savedAt: Date.now() });
        result = { pathname, companyId: entityId || '', paymentRows };
      } catch (error) {
        if (request.signal.aborted) throw error;
        const paymentError = error?.message || 'Impossible de charger les paiements.';
        paymentRouteData.set(paymentCacheKey(entityId), { paymentError, savedAt: Date.now() });
        result = { pathname, companyId: entityId || '', paymentError };
      }
    }
  } else {
    const match = pathname.match(/^\/comptabilite\/pieces\/(\d+)(?:\/edit)?\/?$/);
    if (match) {
      const entity = getActiveEntity();
      const entityId = entity?.id ?? entity;
      if (entityId) {
        const key = getPieceCacheKey(entityId, match[1]);
        if (!pieceRouteData.has(key)) await loadPieceRouteData(match[1]);
      }
    }
    result = { pathname };
  }

  return { ...result, pathname, search };
}

export function consumePieceRouteData(entityId, pieceId) {
  const key = getPieceCacheKey(entityId, pieceId);
  const routeData = pieceRouteData.get(key);
  pieceRouteData.delete(key);
  return routeData || null;
}

registerRouteLoader('/comptabilite/pieces/:id', loadAccountingRoute);
registerRouteLoader('/comptabilite/pieces/:id/edit', loadAccountingRoute);
registerRouteLoader('/comptabilite/paiements', loadAccountingRoute);
registerRouteLoader('/comptabilite/ecritures', loadEntriesRoute);
registerRouteLoader('/entities', loadCoreListRoute);
registerRouteLoader('/partners', loadCoreListRoute);
registerRouteLoader('/comptabilite/partenaires', loadCoreListRoute);
registerRouteLoader('/banks', loadCoreListRoute);
registerRouteLoader('/countries', loadCoreListRoute);
registerRouteLoader('/currencies', loadCoreListRoute);
registerRouteLoader('/modules', loadCoreListRoute);
registerRouteLoader('/Languages', loadCoreListRoute);
registerRouteLoader('/groupes', loadCoreListRoute);
registerRouteLoader('/PartnerBanks', loadCoreListRoute);
registerRouteLoader('/ExchangeRates', loadCoreListRoute);
registerRouteLoader('/States', loadCoreListRoute);
registerRouteLoader('/settings', loadCoreListRoute);
registerRouteLoader('/userentities', loadCoreListRoute);
registerRouteLoader('/tasks', loadCoreListRoute);
registerRouteLoader('/comptabilite/journaux', loadCoreListRoute);
registerRouteLoader('/comptabilite/methodes-paiement', loadCoreListRoute);
registerRouteLoader('/comptabilite/conditions-paiement', loadCoreListRoute);
registerRouteLoader('/comptabilite/immobilisations', loadCoreListRoute);
registerRouteLoader('/comptabilite/categories-immobilisations', loadCoreListRoute);
registerRouteLoader('/comptabilite/taux-fiscaux', loadCoreListRoute);
registerRouteLoader('/comptabilite/tax-groups', loadCoreListRoute);
registerRouteLoader('/comptabilite/withholding-taxes', loadCoreListRoute);
registerRouteLoader('/comptabilite/positions-fiscales', loadCoreListRoute);
registerRouteLoader('/comptabilite/frameworks', loadCoreListRoute);
registerRouteLoader('/comptabilite/groups', loadCoreListRoute);
registerRouteLoader('/comptabilite/types', loadCoreListRoute);
registerRouteLoader('/comptabilite/accounts', loadCoreListRoute);
