import axiosInstance from '../../../../config/axiosInstance';
import { ENDPOINTS } from '../../../../config/api';
import { businessCacheKey } from '../../../../services/businessCacheScope';
import { queryClient } from '../../../../services/queryClient';
import { resolveResourceDataPlan } from '../../../../services/resolveDataPlan';

const rowsOf = (value) => (Array.isArray(value) ? value : value?.results || value?.data || []);

export const accountFrameworkOptionsQueryOptions = (entityId, frameworkId, excludedAccountId = '') => ({
  queryKey: [businessCacheKey('accounting.account-form-framework-options', entityId, {
    framework: frameworkId,
    excludedAccount: excludedAccountId,
  })],
  queryFn: async () => {
    if (!frameworkId) return { types: [], groups: [], parentAccounts: [] };
    const [types, groups, accounts] = await Promise.all([
      queryClient.fetchQuery(resolveResourceDataPlan('accounting.account-types', {
        entityId,
        params: { framework: frameworkId, page_size: 500 },
      })),
      queryClient.fetchQuery(resolveResourceDataPlan('accounting.account-groups', {
        entityId,
        params: { framework: frameworkId, page_size: 500 },
      })),
      queryClient.fetchQuery(resolveResourceDataPlan('accounting.accounts', {
        entityId,
        params: { framework: frameworkId, page_size: 1000, ordering: 'code' },
      })),
    ]);
    return {
      types: types.rows,
      groups: groups.rows,
      parentAccounts: accounts.rows
        .filter((item) => String(item.id) !== String(excludedAccountId || ''))
        .map((item) => ({ value: item.id, label: [item.code, item.name || item.label].filter(Boolean).join(' - ') })),
    };
  },
  staleTime: 30_000,
});

export const accountFormInitialQueryOptions = (entityId, id, mode, preferredFrameworkId = '') => {
  const queryKey = [businessCacheKey('accounting.account-form-initial', entityId, {
    id: id || null,
    mode,
    preferredFramework: preferredFrameworkId || '',
  })];
  return {
  queryKey,
  queryFn: async () => {
    const [frameworks, account, entities, currencies, taxes, journals] = await Promise.all([
      queryClient.fetchQuery(resolveResourceDataPlan('accounting.frameworks', {
        entityId,
        params: { page_size: 500 },
      })),
      mode === 'show'
        ? axiosInstance.get(`${ENDPOINTS.COMPTA.ACCOUNTS}${id}/`).then((response) => response.data)
        : Promise.resolve(null),
      queryClient.fetchQuery(resolveResourceDataPlan('core.entities', { entityId })),
      queryClient.fetchQuery(resolveResourceDataPlan('core.currencies', { entityId })),
      queryClient.fetchQuery(resolveResourceDataPlan('accounting.taxes', { entityId, params: { page_size: 500 } })).catch(() => ({ rows: [] })),
      queryClient.fetchQuery(resolveResourceDataPlan('accounting.journals', { entityId, params: { page_size: 500 } })).catch(() => ({ rows: [] })),
    ]);
    const frameworkRows = rowsOf(frameworks.rows || frameworks);
    const accountFramework = account?.framework && typeof account.framework === 'object'
      ? account.framework.id
      : account?.framework;
    const preferred = accountFramework || preferredFrameworkId;
    const selectedFrameworkId = frameworkRows.some((item) => String(item.id) === String(preferred))
      ? String(preferred)
      : String(frameworkRows[0]?.id || '');
    const frameworkOptions = await queryClient.fetchQuery(
      accountFrameworkOptionsQueryOptions(entityId, selectedFrameworkId, id),
    );
    return {
      frameworks: frameworkRows,
      account,
      frameworkId: selectedFrameworkId,
      entities: rowsOf(entities.rows || entities),
      currencies: rowsOf(currencies.rows || currencies),
      taxes: rowsOf(taxes.rows || taxes),
      journals: rowsOf(journals.rows || journals),
      ...frameworkOptions,
    };
  },
  staleTime: 30_000,
  };
};
