import { queryClient } from '../../../../services/queryClient';
import { resolveResourceDataPlan } from '../../../../services/resolveDataPlan';

export const PIECES_INDEX_PAGE_SIZE = 25;

export function resolvePiecesIndexPlans(entityId) {
  const company = entityId || undefined;
  return {
    page: resolveResourceDataPlan('accounting.pieces', {
      entityId,
      params: { company, page: 1, page_size: PIECES_INDEX_PAGE_SIZE },
    }),
    partners: resolveResourceDataPlan('core.partners', { entityId, params: { company } }),
    journals: resolveResourceDataPlan('accounting.journals', { entityId, params: { company } }),
    currencies: resolveResourceDataPlan('core.currencies', { entityId, params: { company } }),
    taxes: resolveResourceDataPlan('accounting.taxes', { entityId, params: { company } }),
  };
}

export async function loadPiecesIndexBootstrap(entityId) {
  const plans = resolvePiecesIndexPlans(entityId);
  const [page, partners, journals, currencies, taxes] = await Promise.all(
    Object.values(plans).map((plan) => queryClient.ensureQueryData(plan)),
  );
  return { page, partners, journals, currencies, taxes, plans };
}

export function readPiecesIndexBootstrap(entityId) {
  const plans = resolvePiecesIndexPlans(entityId);
  const values = Object.fromEntries(Object.entries(plans).map(([key, plan]) => [
    key,
    queryClient.getQueryData(plan.queryKey),
  ]));
  return Object.values(values).every(Boolean) ? { ...values, plans } : null;
}
