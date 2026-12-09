import { queryClient } from './queryClient';

const ENDPOINT_RESOURCES = Object.freeze([
  { match: /\/compta\/frameworks?(?:\/|$)/, resources: ['accounting.frameworks', 'accounting.accounts', 'accounting.account-groups', 'accounting.account-types'] },
  { match: /\/compta\/(?:types|account-types)(?:\/|$)/, resources: ['accounting.account-types', 'accounting.accounts'] },
  { match: /\/compta\/(?:payment-methods)(?:\/|$)/, resources: ['accounting.payment-methods'] },
  { match: /\/compta\/(?:payment-terms)(?:\/|$)/, resources: ['accounting.payment-terms'] },
  { match: /\/compta\/(?:taxes)(?:\/|$)/, resources: ['accounting.taxes', 'accounting.tax-groups', 'accounting.fiscal-positions', 'accounting.withholding-taxes'] },
  { match: /\/compta\/(?:fiscal-positions)(?:\/|$)/, resources: ['accounting.fiscal-positions'] },
  { match: /\/compta\/(?:tax-groups)(?:\/|$)/, resources: ['accounting.tax-groups'] },
  { match: /\/compta\/(?:withholding-taxes)(?:\/|$)/, resources: ['accounting.withholding-taxes'] },
  { match: /\/compta\/(?:journals|journal-types)(?:\/|$)/, resources: ['accounting.journals'] },
  { match: /\/compta\/(?:sequences)(?:\/|$)/, resources: ['accounting.sequences'] },
  { match: /\/compta\/(?:groups)(?:\/|$)/, resources: ['accounting.account-groups', 'accounting.accounts'] },
  { match: /\/compta\/(?:accounts)(?:\/|$)/, resources: ['accounting.accounts'] },
  { match: /\/compta\/(?:assets)(?:\/|$)/, resources: ['accounting.assets', 'accounting.move-lines', 'accounting.payments'] },
  { match: /\/compta\/(?:asset-categories)(?:\/|$)/, resources: ['accounting.asset-categories', 'accounting.assets'] },
  { match: /\/compta\/(?:loans)(?:\/|$)/, resources: ['accounting.loans', 'accounting.move-lines', 'accounting.payments'] },
  { match: /\/compta\/(?:payments)(?:\/|$)/, resources: ['accounting.payments', 'accounting.move-lines'] },
  { match: /\/compta\/(?:moves|move-lines)(?:\/|$)/, resources: ['accounting.move-lines', 'accounting.payments'] },
  { match: /\/partenaires?(?:\/|$)/, resources: ['core.partners', 'accounting.payments', 'accounting.move-lines'] },
]);

const asPath = (url = '') => {
  try { return new URL(url, window.location.origin).pathname; } catch { return String(url); }
};

export const resolveMutationResources = (url) => {
  const path = asPath(url);
  return ENDPOINT_RESOURCES.find(({ match }) => match.test(path))?.resources || null;
};

export async function invalidateBusinessDataAfterMutation(config = {}) {
  const method = String(config.method || 'get').toLowerCase();
  if (method === 'get' || method === 'head' || method === 'options') return [];

  const resources = resolveMutationResources(config.url);
  const entityId = config.headers?.['X-Entity-ID'] || config.headers?.['x-entity-id'];
  await queryClient.invalidateQueries({
    predicate: (query) => {
      const meta = query.meta || {};
      if (!meta.businessResource) return false;
      if (entityId && String(meta.businessEntityId) !== String(entityId)) return false;
      return !resources || resources.includes(meta.businessResource);
    },
    refetchType: 'active',
  });
  return resources || ['*'];
}

export const BUSINESS_MUTATION_INVALIDATION_TABLE = ENDPOINT_RESOURCES;
