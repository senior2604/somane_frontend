import { businessCacheKey } from '../../../../services/businessCacheScope';
import { piecesService } from '../../services';
import { accountBelongsToEntity } from './pieceFormOptions';

const normalizeList = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.results)) return data.results;
  return [];
};

export const pieceFormOptionsQueryOptions = (entityId) => ({
  queryKey: [businessCacheKey('accounting.piece-form-options', entityId)],
  queryFn: async () => {
    const [journals, accounts, partners, currencies, taxes, withholdingTaxes, fiscalPositions] = await Promise.all([
      piecesService.getJournals(entityId),
      piecesService.getOperationalAccounts
        ? piecesService.getOperationalAccounts(entityId)
        : piecesService.getAccounts(entityId),
      piecesService.getPartners(entityId),
      piecesService.getDevises(entityId),
      piecesService.getTaxes?.(entityId) || Promise.resolve([]),
      piecesService.getWithholdingTaxes?.(entityId) || Promise.resolve([]),
      piecesService.getFiscalPositions?.(entityId) || Promise.resolve([]),
    ]);

    return {
      journals: normalizeList(journals),
      accounts: normalizeList(accounts).filter((account) => accountBelongsToEntity(account, entityId)),
      partners: normalizeList(partners),
      devises: normalizeList(currencies),
      taxes: normalizeList(taxes),
      withholdingTaxes: normalizeList(withholdingTaxes),
      fiscalPositions: normalizeList(fiscalPositions),
    };
  },
  staleTime: 30_000,
});
