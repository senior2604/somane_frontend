import { businessCacheKey, getCurrentEntityCacheId } from './businessCacheScope';
import { apiClient } from '../features/comptabilité/services';
import { queryClient } from './queryClient';

export const DATA_RESOURCES = Object.freeze({
  'accounting.pieces': { endpoint: 'compta/moves/' },
  'core.currencies': { endpoint: '/devises/' },
  'accounting.move-lines': {
    endpoint: 'compta/move-lines/',
    addCompanyParams: true,
  },
  'core.partners': {
    endpoint: '/partenaires/',
    addCompanyParams: false,
  },
  'core.countries': { endpoint: '/pays/' },
  'core.entities': { endpoint: '/entites/' },
  'accounting.frameworks': { endpoint: '/compta/frameworks/' },
  'accounting.account-types': { endpoint: '/compta/types/' },
  'accounting.payment-methods': { endpoint: 'compta/payment-methods/' },
  'accounting.payment-terms': { endpoint: 'compta/payment-terms/' },
  'accounting.taxes': { endpoint: '/compta/taxes/' },
  'accounting.fiscal-positions': { endpoint: '/compta/fiscal-positions/' },
  'accounting.tax-groups': { endpoint: '/compta/tax-groups/' },
  'accounting.withholding-taxes': { endpoint: '/compta/withholding-taxes/' },
  'accounting.journals': { endpoint: '/compta/journals/' },
  'accounting.journal-types': { endpoint: '/compta/journal-types/' },
  'accounting.sequences': { endpoint: '/sequences/' },
  'accounting.account-groups': { endpoint: '/compta/groups/' },
  'accounting.accounts': { endpoint: '/compta/accounts/' },
  'accounting.chart-of-accounts-plan': {
    endpoint: '/compta/accounts/plan-light/',
    fetch: async ({ params, signal }) => {
      try {
        return await apiClient.get('/compta/accounts/plan-light/', { params, signal, timeout: 30000 });
      } catch (error) {
        if (signal?.aborted) throw error;
        const framework = params.framework;
        const entityId = getCurrentEntityCacheId();
        const [groups, accounts] = await Promise.all([
          queryClient.ensureQueryData(resolveResourceDataPlan('accounting.account-groups', {
            entityId,
            params: { framework, page_size: 5000, ordering: 'code' },
          })),
          queryClient.ensureQueryData(resolveResourceDataPlan('accounting.accounts', {
            entityId,
            params: { framework, page_size: 5000, ordering: 'code' },
          })),
        ]);
        return { data: { groups: groups.rows, accounts: accounts.rows } };
      }
    },
  },
  'accounting.assets': { endpoint: 'compta/assets/' },
  'accounting.asset-categories': { endpoint: 'compta/asset-categories/' },
  'accounting.loans': { endpoint: 'compta/loans/' },
  'accounting.payments': { endpoint: 'compta/payments/' },
});

const normalizeCacheParam = (value) => {
  if (Array.isArray(value)) return value.map(normalizeCacheParam);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeCacheParam(item)]));
  }
  return value === undefined || value === null ? value : String(value);
};

export function resolveResourceDataPlan(resourceName, { entityId = getCurrentEntityCacheId(), params = {} } = {}) {
  const scopedEntityId = String(entityId ?? '');
  const resource = DATA_RESOURCES[resourceName];
  if (!resource) throw new Error(`Ressource de données non prise en charge : ${resourceName}`);
  const requestParams = Object.fromEntries(Object.entries({
    ...params,
    ...(resource.addCompanyParams ? {
      company: scopedEntityId || undefined,
      company_id: scopedEntityId || undefined,
    } : {}),
  }).filter(([, value]) => value !== undefined && value !== null && value !== ''));
  const resourceKey = businessCacheKey(resourceName, scopedEntityId, normalizeCacheParam(requestParams));
  return {
    resourceKey,
    queryKey: [resourceKey],
    queryFn: async ({ signal }) => {
      const response = resource.fetch
        ? await resource.fetch({ params: requestParams, signal })
        : await apiClient.get(resource.endpoint, { params: requestParams, signal });
      const payload = response?.data ?? response;
      if (resourceName === 'accounting.chart-of-accounts-plan') {
        const groups = Array.isArray(payload?.groups) ? payload.groups : [];
        const accounts = Array.isArray(payload?.accounts) ? payload.accounts : [];
        return { rows: accounts, total: accounts.length, summary: { groups, accounts } };
      }
      const rows = Array.isArray(payload) ? payload : payload?.results || payload?.data || [];
      return {
        rows,
        total: Number(payload?.count ?? payload?.total ?? rows.length),
        summary: payload?.summary || null,
      };
    },
    staleTime: 30_000,
    meta: { businessResource: resourceName, businessEntityId: scopedEntityId },
  };
}

export function resolveDataPlan(config, options = {}) {
  if (!config?.data?.resource) throw new Error('La définition ne déclare aucune ressource de données.');
  return resolveResourceDataPlan(config.data.resource, {
    ...options,
    params: { ...(config.data.initial_params || {}), ...(options.params || {}) },
  });
}

export async function fetchResourceRows(resourceName, options = {}) {
  const result = await queryClient.fetchQuery(resolveResourceDataPlan(resourceName, options));
  return result.rows;
}

export async function fetchResourceResult(resourceName, options = {}) {
  return queryClient.fetchQuery(resolveResourceDataPlan(resourceName, options));
}

export function setResourceRows(resourceName, rowsOrUpdater, options = {}) {
  const plan = resolveResourceDataPlan(resourceName, options);
  queryClient.setQueryData(plan.queryKey, (current) => {
    const rows = typeof rowsOrUpdater === 'function'
      ? rowsOrUpdater(current?.rows || [])
      : rowsOrUpdater;
    return { ...(current || {}), rows, total: rows.length };
  });
}

export function updateResourceData(resourceName, updater, options = {}) {
  const plan = resolveResourceDataPlan(resourceName, options);
  queryClient.setQueryData(plan.queryKey, (current) => (current ? updater(current) : current));
}
