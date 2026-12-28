import { apiClient, piecesService } from '../../services';
import { getActiveEntity } from '../../../../services/entityUtils';
import { loadRouteData, registerRouteLoader } from '../../../../services/navigationRouteLoaders';
import { businessCacheKey, readFrameworkSelection, registerBusinessCacheClearer } from '../../../../services/businessCacheScope';
import { queryClient } from '../../../../services/queryClient';
import { bootstrapQueryOptions } from '../../../../services/bootstrapQuery';
import { readEntryLinesIndexConfig } from '../../../../entities/accounting/backendIndexConfig';
import { resolveDataPlan, resolveResourceDataPlan } from '../../../../services/resolveDataPlan';
import { partnerCreateUsersQueryOptions, partnerDetailQueryOptions, partnerGroupsQueryOptions, partnersListQueryOptions } from '../../../../entities/partners/partners.adapter';
import { recordTraceabilityQueryOptions } from '../../../../components/RecordTraceabilityPanel';
import { loadPiecesIndexBootstrap } from './piecesIndexData';
import { loadAccountsIndexBootstrap } from '../accounts/accountsIndexData';
import { pieceFormOptionsQueryOptions } from './pieceFormData';
import { accountFormInitialQueryOptions } from '../accounts/accountFormData';
import { NavigationTimeoutError, runWithNavigationTimeout } from '../../../../services/navigationTimeout';
import { redirect } from 'react-router-dom';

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

const readActiveEntityId = () => {
  const raw = localStorage.getItem('entiteActive');
  if (!raw) return '';
  try {
    return JSON.parse(raw)?.id || raw;
  } catch {
    return raw;
  }
};

const fetchPaymentRows = async (entityId) => {
  const result = await queryClient.fetchQuery(resolveResourceDataPlan('accounting.payments', {
    entityId,
    params: {
      company: entityId || undefined,
      company_id: entityId || undefined,
      page_size: 1000,
      ordering: '-payment_date,-id',
    },
  }));
  return result.rows;
};

const getPieceCacheKey = (entityId, pieceId) => businessCacheKey(`route:piece:${pieceId}`, entityId);
registerBusinessCacheClearer(() => {
  pieceRouteData.clear();
});

const isUnauthorized = (error) => Number(error?.response?.status || error?.status || error?.cause?.status || 0) === 401;
const navigationErrorStatus = (error) => Number(error?.response?.status || error?.status || error?.cause?.status || 0) || undefined;

const rethrowNavigationFailure = (error, request) => {
  if (request?.signal?.aborted || isUnauthorized(error)) throw error;
};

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
    pieceRouteData.delete(key);
    throw error;
  }
};

/** Charge les données de la destination demandée avant son affichage. */
export async function loadAccountingRoute(pathname) {
  const pieceMatch = pathname.match(/^\/comptabilite\/pieces\/(\d+)(?:\/edit)?\/?$/);
  const entity = getActiveEntity();
  const entityId = entity?.id ?? entity;
  if (/^\/comptabilite\/pieces\/create\/?$/.test(pathname) && entityId) {
    await queryClient.fetchQuery(pieceFormOptionsQueryOptions(entityId));
    return;
  }
  if (pieceMatch) {
    if (entityId) {
      await Promise.all([
        queryClient.fetchQuery(pieceFormOptionsQueryOptions(entityId)),
        loadPieceRouteData(pieceMatch[1]),
      ]);
    }
    return;
  }

  if (/^\/comptabilite\/paiements\/?$/.test(pathname)) {
    const entityId = readActiveEntityId();
    try {
      const paymentRows = await fetchPaymentRows(entityId);
      return { companyId: entityId || '', paymentRows };
    } catch (error) {
      return { companyId: entityId || '', paymentError: error?.message || 'Impossible de charger les paiements.', navigationStatus: navigationErrorStatus(error) };
    }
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
        navigationStatus: navigationErrorStatus(error),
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
    '/comptabilite/sequences': {
      sequences: ['/sequences/', { company: entityId || undefined }],
    },
    '/comptabilite/emprunts': {
      loans: ['compta/loans/', { company: entityId || undefined, company_id: entityId || undefined, page_size: 1000, ordering: '-created_at,-id' }],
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
      const resourceByName = {
        taxes: 'accounting.taxes',
        taxGroups: 'accounting.tax-groups',
        withholdingTaxes: 'accounting.withholding-taxes',
        fiscalPositions: 'accounting.fiscal-positions',
        journals: 'accounting.journals',
        journalTypes: 'accounting.journal-types',
        paymentMethods: 'accounting.payment-methods',
        paymentTerms: 'accounting.payment-terms',
        sequences: 'accounting.sequences',
        loans: 'accounting.loans',
        countries: 'core.countries',
        entities: 'core.entities',
        assets: 'accounting.assets',
        assetCategories: 'accounting.asset-categories',
      };
      const responses = await Promise.all(names.map(async (name) => {
        const [endpoint, params] = accountingRouteEndpoints[name];
        const resource = resourceByName[name];
        if (!resource) return apiClient.get(endpoint, { params, signal: request?.signal });
        return queryClient.fetchQuery(resolveResourceDataPlan(resource, { entityId, params }));
      }));
      return {
        ...Object.fromEntries(names.map((name, index) => [name, responses[index]?.rows || normalizeRouteList(responses[index])])),
        companyId: entityId || '',
      };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        ...Object.fromEntries(names.map((name) => [name, []])),
        companyId: entityId || '',
        accountingDataError: error?.message || 'Impossible de charger les données de la page.',
        navigationStatus: navigationErrorStatus(error),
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
      return { entities: [], countries: [], entitiesError: error?.message || 'Impossible de charger les entités.', navigationStatus: navigationErrorStatus(error) };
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
      return { partners: [], companyId: entityId || '', partnersError: error?.message || 'Impossible de charger les partenaires.', navigationStatus: navigationErrorStatus(error) };
    }
  }

  if (routePath === '/comptabilite/frameworks' || routePath === '/comptabilite/groups' || routePath === '/comptabilite/types') {
    try {
      const url = new URL(request?.url || window.location.href);
      const frameworksPlan = resolveResourceDataPlan('accounting.frameworks', {
        entityId,
        params: { page_size: 500, ordering: 'code' },
      });
      const frameworks = (await queryClient.fetchQuery(frameworksPlan)).rows;
      const sessionKey = routePath.endsWith('/groups')
        ? 'group_list_selected_framework'
        : 'type_list_selected_framework';
      const requestedFrameworkId = url.searchParams.get('framework')
        || readFrameworkSelection(sessionKey, frameworks)
        || '';
      const frameworkId = frameworks.some((item) => String(item.id) === String(requestedFrameworkId))
        ? requestedFrameworkId
        : frameworks[0]?.id || '';
      if (routePath === '/comptabilite/frameworks') return { frameworks };
      if (!frameworkId) return { frameworks, frameworkId: '', [routePath.endsWith('/groups') ? 'groups' : 'types']: [] };
      const key = routePath.endsWith('/groups') ? 'groups' : 'types';
      const typeResource = key === 'groups' ? 'accounting.account-groups' : 'accounting.account-types';
      const typePlan = resolveResourceDataPlan(typeResource, {
        entityId,
        params: { framework: frameworkId, page_size: 500 },
      });
      const records = (await queryClient.fetchQuery(typePlan)).rows;
      return { frameworks, frameworkId: String(frameworkId), [key]: records };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        frameworks: [],
        frameworkId: '',
        [routePath.endsWith('/groups') ? 'groups' : routePath.endsWith('/types') ? 'types' : 'frameworks']: [],
        accountingDataError: error?.message || 'Impossible de charger les référentiels comptables.',
        navigationStatus: navigationErrorStatus(error),
      };
    }
  }

  if (routePath === '/comptabilite/accounts') {
    try {
      return await loadAccountsIndexBootstrap(entityId);
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return {
        frameworks: [], frameworkId: '', accounts: [], accountTotal: 0, types: [], groups: [],
        accountingDataError: error?.message || 'Impossible de charger le plan comptable.',
        navigationStatus: navigationErrorStatus(error),
      };
    }
  }

  if (routePath === '/comptabilite/plans') {
    try {
      const frameworksPlan = resolveResourceDataPlan('accounting.frameworks', {
        entityId,
        params: { page_size: 500 },
      });
      const frameworks = (await queryClient.fetchQuery(frameworksPlan)).rows;
      const url = new URL(request?.url || window.location.href);
      const storedFramework = readFrameworkSelection('plan_list_selected_framework', frameworks, entityId);
      const requestedFrameworkId = url.searchParams.get('framework') || storedFramework;
      const frameworkId = frameworks.some((item) => String(item.id) === String(requestedFrameworkId))
        ? String(requestedFrameworkId)
        : String(frameworks[0]?.id || '');
      if (!frameworkId) return { frameworks, frameworkId, plan: { groups: [], accounts: [] } };
      const plan = resolveResourceDataPlan('accounting.chart-of-accounts-plan', {
        entityId,
        params: { framework: frameworkId },
      });
      const planData = await queryClient.fetchQuery(plan);
      return { frameworks, frameworkId, plan: planData.summary };
    } catch (error) {
      if (request?.signal?.aborted) throw error;
      return { frameworks: [], frameworkId: '', plan: { groups: [], accounts: [] }, accountingDataError: error?.message || 'Impossible de charger le plan comptable.', navigationStatus: navigationErrorStatus(error) };
    }
  }
}

async function loadPartnerCreateRoute() {
  const entity = getActiveEntity();
  const entityId = String(entity?.id ?? entity ?? '');
  await queryClient.fetchQuery(partnerCreateUsersQueryOptions(entityId));
  return { companyId: entityId };
}

async function loadPartnerShowRoute(pathname) {
  const match = pathname.match(/^\/(?:partners|comptabilite\/partenaires)\/(\d+)\/?$/);
  if (!match) return;
  const entity = getActiveEntity();
  const entityId = String(entity?.id ?? entity ?? '');
  const partnerId = match[1];
  await Promise.all([
    queryClient.fetchQuery(partnerDetailQueryOptions(entityId, partnerId)),
    queryClient.fetchQuery(partnerGroupsQueryOptions(entityId)),
    queryClient.fetchQuery(recordTraceabilityQueryOptions('partenaire', partnerId, entityId)),
  ]);
  return { companyId: entityId, partnerId };
}

async function loadAccountFormRoute(pathname) {
  const match = pathname.match(/^\/comptabilite\/accounts\/(new|\d+)(?:\/edit)?\/?$/);
  if (!match) return;
  const entity = getActiveEntity();
  const entityId = String(entity?.id ?? entity ?? '');
  const id = match[1] === 'new' ? '' : match[1];
  const mode = id ? 'show' : 'create';
  const preferredFrameworkId = readFrameworkSelection('account_list_selected_framework', null, entityId);
  await Promise.all([
    queryClient.fetchQuery(accountFormInitialQueryOptions(entityId, id, mode, preferredFrameworkId)),
    queryClient.fetchQuery(partnersListQueryOptions(entityId)),
  ]);
  return { companyId: entityId, accountId: id || null, accountFormMode: mode };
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
async function prepareAccountingNavigation({ request }) {
  const { pathname } = new URL(request.url);

  if (/^\/(?:partners|comptabilite\/partenaires)\/?$/.test(pathname)) {
    const entity = getActiveEntity();
    const entityId = String(entity?.id ?? entity ?? '');
    try {
      await queryClient.fetchQuery(partnersListQueryOptions(entityId));
      return { pathname, companyId: entityId };
    } catch (error) {
      rethrowNavigationFailure(error, request);
      return { pathname, companyId: entityId, partnersError: error?.message || 'Impossible de préparer l’index Partenaires.' };
    }
  }

  if (/^\/comptabilite\/ecritures\/?$/.test(pathname)) {
    const entity = getActiveEntity();
    const entityId = String(entity?.id ?? entity ?? '');
    const moveIdFilter = new URL(request.url).searchParams.get('move_id') || '';
    try {
      const bootstrap = await queryClient.fetchQuery(bootstrapQueryOptions(entityId));
      const { config, fieldMetadata, access } = readEntryLinesIndexConfig(bootstrap);
      const plan = resolveDataPlan(config, {
        entityId,
        params: { ...config.data.initial_params, move_id: moveIdFilter || undefined },
      });
      await queryClient.fetchQuery(plan);
      return {
        pathname,
        search: new URL(request.url).search,
        companyId: entityId,
        moveIdFilter,
        indexConfig: config,
        indexFieldMetadata: [...fieldMetadata.values()],
        indexAccess: access,
        indexResourceKey: plan.resourceKey,
        indexViewName: bootstrap.model_views?.[config.model]?.views?.find((view) => view.key === config.key)?.name,
        indexViewModes: [...new Set((bootstrap.model_views?.[config.model]?.views || []).map((view) => view.type === 'tree' ? 'list' : view.type))],
      };
    } catch (error) {
      rethrowNavigationFailure(error, request);
      return { pathname, search: new URL(request.url).search, companyId: entityId, indexConfigError: error?.message || 'Impossible de préparer l’index Écritures.' };
    }
  }

  if (/^\/comptabilite\/pieces\/?$/.test(pathname)) {
    const entity = getActiveEntity();
    const entityId = String(entity?.id ?? entity ?? '');
    try {
      const [bootstrap] = await Promise.all([
        queryClient.fetchQuery(bootstrapQueryOptions(entityId)),
        loadPiecesIndexBootstrap(entityId),
      ]);
      return { pathname, companyId: entityId, piecesIndexReady: true, uiBootstrapReady: Boolean(bootstrap) };
    } catch (error) {
      rethrowNavigationFailure(error, request);
      return {
        pathname,
        companyId: entityId,
        piecesIndexError: error?.message || 'Impossible de préparer l’index Pièces comptables.',
      };
    }
  }

  // Ce loader ne démarre qu'après une navigation demandée. Il attend les
  // données initiales de la destination avant que React Router ne la valide.
  // Les erreurs remontent afin que la page cible affiche une reprise commune.
  const routeResults = await loadRouteData(pathname, { request });
  const rejectedRoute = routeResults.find((result) => result.status === 'rejected');
  if (rejectedRoute) throw rejectedRoute.reason;
  const search = new URL(request.url).search;

  const preparedData = routeResults.find((result) => result.status === 'fulfilled' && result.value)?.value;
  if (preparedData) {
    return { pathname, search, ...preparedData };
  }

  let result;

  if (/^\/comptabilite\/paiements\/?$/.test(pathname)) {
    const entityId = readActiveEntityId();
    try {
      const paymentRows = await fetchPaymentRows(entityId);
      result = { pathname, companyId: entityId || '', paymentRows };
    } catch (error) {
      rethrowNavigationFailure(error, request);
      result = { pathname, companyId: entityId || '', paymentError: error?.message || 'Impossible de charger les paiements.', navigationStatus: navigationErrorStatus(error) };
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

export async function loadAccountingNavigation({ request }) {
  try {
    const data = await runWithNavigationTimeout(request, prepareAccountingNavigation);
    if (Number(data?.navigationStatus) === 401) return redirect('/login');
    const errorField = Object.entries(data || {}).find(([key, value]) => /Error$/.test(key) && value);
    if (!errorField) return data;
    if (isUnauthorized(data?.error)) return redirect('/login');
    return {
      ...data,
      navigationError: { message: String(errorField[1]), code: errorField[0] },
    };
  } catch (error) {
    if (request.signal.aborted) throw error;
    if (isUnauthorized(error)) return redirect('/login');
    const { pathname, search } = new URL(request.url);
    return {
      pathname,
      search,
      navigationError: {
        message: error?.message || (error instanceof NavigationTimeoutError
          ? 'Le serveur n’a pas répondu à temps.'
          : 'Une erreur est survenue pendant le chargement.'),
        code: error?.code || 'NAVIGATION_LOAD_FAILED',
      },
    };
  }
}

export function consumePieceRouteData(entityId, pieceId) {
  const key = getPieceCacheKey(entityId, pieceId);
  const routeData = pieceRouteData.get(key);
  pieceRouteData.delete(key);
  return routeData || null;
}

registerRouteLoader('/comptabilite/pieces/:id', loadAccountingRoute);
registerRouteLoader('/comptabilite/pieces/:id/edit', loadAccountingRoute);
registerRouteLoader('/comptabilite/pieces/create', loadAccountingRoute);
registerRouteLoader('/comptabilite/paiements', loadAccountingRoute);
registerRouteLoader('/partners/create', loadPartnerCreateRoute);
registerRouteLoader('/comptabilite/partenaires/create', loadPartnerCreateRoute);
registerRouteLoader('/partners/:id', loadPartnerShowRoute);
registerRouteLoader('/comptabilite/partenaires/:id', loadPartnerShowRoute);
registerRouteLoader('/comptabilite/accounts/new', loadAccountFormRoute);
registerRouteLoader('/comptabilite/accounts/:id', loadAccountFormRoute);
registerRouteLoader('/comptabilite/accounts/:id/edit', loadAccountFormRoute);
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
registerRouteLoader('/comptabilite/sequences', loadCoreListRoute);
registerRouteLoader('/comptabilite/emprunts', loadCoreListRoute);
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
registerRouteLoader('/comptabilite/plans', loadCoreListRoute);
