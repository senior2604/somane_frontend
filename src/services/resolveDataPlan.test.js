import { resolveDataPlan, resolveResourceDataPlan } from './resolveDataPlan';
import { apiClient } from '../features/comptabilité/services';

jest.mock('../features/comptabilité/services', () => ({
  apiClient: { get: jest.fn() },
}));

const partnerConfig = {
  data: {
    resource: 'core.partners',
    initial_params: { page: 1, page_size: 15, ordering: 'nom' },
  },
};

describe('resolveDataPlan resources', () => {
  beforeEach(() => {
    apiClient.get.mockReset();
    localStorage.setItem('user_data', JSON.stringify({ id: 17 }));
  });

  it('queries partners through the shared data plan without inventing company params', async () => {
    apiClient.get.mockResolvedValue({ data: { count: 1, results: [{ id: 7, nom: 'Partenaire' }] } });
    const plan = resolveDataPlan(partnerConfig, { entityId: 41 });
    const result = await plan.queryFn({ signal: undefined });

    expect(apiClient.get).toHaveBeenCalledWith('/partenaires/', {
      params: { page: 1, page_size: 15, ordering: 'nom' },
      signal: undefined,
    });
    expect(result).toEqual({ rows: [{ id: 7, nom: 'Partenaire' }], total: 1, summary: null });
    expect(plan.queryKey[0]).toContain('core.partners');
    expect(plan.queryKey[0]).toContain(':41:');
  });

  it('keeps the existing Entries resource mapping and company-scoped request params', async () => {
    const entryConfig = {
      data: { resource: 'accounting.move-lines', initial_params: { page: 1, page_size: 15, ordering: '-date' } },
    };
    apiClient.get.mockResolvedValue({ data: { count: 0, results: [] } });
    const plan = resolveDataPlan(entryConfig, { entityId: 41 });
    await plan.queryFn({ signal: undefined });

    expect(apiClient.get).toHaveBeenCalledWith('compta/move-lines/', {
      params: { page: 1, page_size: 15, ordering: '-date', company: '41', company_id: '41' },
      signal: undefined,
    });
  });

  it('isolates the partner response by entity and user in the shared business cache key', () => {
    const entityA = resolveDataPlan(partnerConfig, { entityId: 41 }).queryKey[0];
    const entityB = resolveDataPlan(partnerConfig, { entityId: 42 }).queryKey[0];
    localStorage.setItem('user_data', JSON.stringify({ id: 18 }));
    const nextUser = resolveDataPlan(partnerConfig, { entityId: 41 }).queryKey[0];
    expect(entityA).not.toBe(entityB);
    expect(entityA).not.toBe(nextUser);
  });

  it('shares the same plan key for loader/page reads of supported accounting lists', () => {
    const params = { framework: 8, page_size: 500 };
    const fromLoader = resolveResourceDataPlan('accounting.account-types', { entityId: 41, params });
    const fromPage = resolveResourceDataPlan('accounting.account-types', { entityId: 41, params: { page_size: 500, framework: 8 } });
    expect(fromLoader.queryKey).toEqual(fromPage.queryKey);
    expect(fromLoader.meta).toEqual({ businessResource: 'accounting.account-types', businessEntityId: '41' });
  });

  it('normalizes the chart-of-accounts tree through the shared plan resource', async () => {
    apiClient.get.mockResolvedValue({ data: { groups: [{ id: 3 }], accounts: [{ id: 8 }] } });
    const plan = resolveResourceDataPlan('accounting.chart-of-accounts-plan', {
      entityId: 41,
      params: { framework: '9' },
    });

    await expect(plan.queryFn({ signal: undefined })).resolves.toEqual({
      rows: [{ id: 8 }],
      total: 1,
      summary: { groups: [{ id: 3 }], accounts: [{ id: 8 }] },
    });
    expect(apiClient.get).toHaveBeenCalledWith('/compta/accounts/plan-light/', {
      params: { framework: '9' }, signal: undefined, timeout: 30000,
    });
  });

  it('uses the same sequence endpoint and key for the navigation loader and page', () => {
    const params = { company: '41' };
    const fromLoader = resolveResourceDataPlan('accounting.sequences', { entityId: 41, params });
    const fromPage = resolveResourceDataPlan('accounting.sequences', { entityId: 41, params: { company: '41' } });
    expect(fromLoader.queryKey).toEqual(fromPage.queryKey);
    expect(fromLoader.queryFn).toBeDefined();
  });

  it('canonicalizes numeric and string query params to one HTTP cache key', () => {
    const fromLoader = resolveResourceDataPlan('accounting.loans', {
      entityId: 1,
      params: { company: 1, company_id: 1, page_size: 1000 },
    });
    const fromPage = resolveResourceDataPlan('accounting.loans', {
      entityId: '1',
      params: { company: '1', company_id: '1', page_size: '1000' },
    });
    expect(fromLoader.queryKey).toEqual(fromPage.queryKey);
  });
});
