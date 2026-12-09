import {
  BUSINESS_MUTATION_INVALIDATION_TABLE,
  invalidateBusinessDataAfterMutation,
  resolveMutationResources,
} from './businessMutationInvalidation';
import { queryClient } from './queryClient';

describe('business mutation invalidation map', () => {
  beforeEach(() => queryClient.clear());

  it('maps accounting mutations to every dependent resource group', () => {
    expect(resolveMutationResources('/api/compta/payment-methods/23/')).toEqual(['accounting.payment-methods']);
    expect(resolveMutationResources('/api/compta/payments/23/validate/')).toEqual([
      'accounting.payments', 'accounting.move-lines',
    ]);
    expect(resolveMutationResources('/api/compta/frameworks/23/')).toContain('accounting.accounts');
  });

  it('marks unmapped successful mutations for broad entity invalidation', () => {
    expect(resolveMutationResources('/api/compta/new-resource/')).toBeNull();
    expect(BUSINESS_MUTATION_INVALIDATION_TABLE.length).toBeGreaterThan(0);
  });

  it('invalidates matching resource keys after a successful mutation', async () => {
    queryClient.setQueryDefaults(['payment-methods'], {
      meta: { businessResource: 'accounting.payment-methods', businessEntityId: '41' },
    });
    queryClient.setQueryData(['payment-methods'], ['cached']);

    await invalidateBusinessDataAfterMutation({
      method: 'patch',
      url: '/compta/payment-methods/23/',
      headers: { 'X-Entity-ID': '41' },
    });

    expect(queryClient.getQueryState(['payment-methods']).isInvalidated).toBe(true);
  });

  it('uses the entity-wide safety rule for an unrecognized mutation', async () => {
    queryClient.setQueryDefaults(['known'], {
      meta: { businessResource: 'accounting.accounts', businessEntityId: '41' },
    });
    queryClient.setQueryData(['known'], ['cached']);
    queryClient.setQueryDefaults(['other-entity'], {
      meta: { businessResource: 'accounting.accounts', businessEntityId: '42' },
    });
    queryClient.setQueryData(['other-entity'], ['cached']);

    await invalidateBusinessDataAfterMutation({
      method: 'post',
      url: '/compta/unmapped-action/',
      headers: { 'X-Entity-ID': '41' },
    });

    expect(queryClient.getQueryState(['known']).isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['other-entity']).isInvalidated).toBe(false);
  });
});
