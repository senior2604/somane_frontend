import { queryClient } from '../../../../services/queryClient';
import { readFrameworkSelection } from '../../../../services/businessCacheScope';
import { resolveResourceDataPlan } from '../../../../services/resolveDataPlan';

export async function loadAccountsIndexBootstrap(entityId, requestedFrameworkId = '') {
  const frameworksPlan = resolveResourceDataPlan('accounting.frameworks', {
    entityId,
    params: { page_size: 500, ordering: 'code' },
  });
  const frameworks = (await queryClient.ensureQueryData(frameworksPlan)).rows;
  const rememberedFrameworkId = requestedFrameworkId
    || readFrameworkSelection('account_list_selected_framework', frameworks)
    || '';
  const frameworkId = frameworks.some((item) => String(item.id) === String(rememberedFrameworkId))
    ? String(rememberedFrameworkId)
    : String(frameworks[0]?.id || '');
  if (!frameworkId) return { frameworks, frameworkId, accounts: [], accountTotal: 0, types: [], groups: [] };

  const [accounts, types, groups] = await Promise.all([
    queryClient.ensureQueryData(resolveResourceDataPlan('accounting.accounts', {
      entityId,
      params: { framework: frameworkId, page: 1, page_size: 25 },
    })),
    queryClient.ensureQueryData(resolveResourceDataPlan('accounting.account-types', {
      entityId,
      params: { framework: frameworkId, page_size: 500 },
    })),
    queryClient.ensureQueryData(resolveResourceDataPlan('accounting.account-groups', {
      entityId,
      params: { framework: frameworkId, page_size: 500 },
    })),
  ]);
  return {
    frameworks,
    frameworkId,
    accounts: accounts.rows,
    accountTotal: accounts.total,
    types: types.rows,
    groups: groups.rows,
  };
}
