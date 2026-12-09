import { piecesService } from '../services';
import { businessCacheKey, registerBusinessCacheClearer } from '../../../services/businessCacheScope';

const accountNumberCache = new Map();
const accountNumberRequests = new Map();
registerBusinessCacheClearer(() => {
  accountNumberCache.clear();
  accountNumberRequests.clear();
});

function getAbortError(signal) {
  if (signal?.reason instanceof Error) return signal.reason;
  const error = new Error('La requête de l’aperçu a été annulée.');
  error.name = 'AbortError';
  return error;
}

function unwrapLines(response) {
  const payload = response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function normalizeAccountNumber(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim().match(/^(\d{4,})(?=\s|[-/]|$)/)?.[1] || '';
}

function accountFromLine(line) {
  const relatedAccounts = [
    line.account,
    line.account_id,
    line.account_detail,
    line.account_details,
    line.compte,
  ];
  const directNumber = line.account_code || line.account_number || line.numero_compte;
  let number = normalizeAccountNumber(directNumber);
  let relatedAccount = null;
  for (const account of relatedAccounts) {
    if (account && typeof account === 'object') {
      relatedAccount = relatedAccount || account;
      number = number || normalizeAccountNumber(account.account_number || account.account_code || account.code || account.numero);
    }
    if (typeof account === 'string') {
      number = number || normalizeAccountNumber(account);
    }
  }
  if (!number) return null;
  return {
    number,
    label: line.account_name || line.account_label || relatedAccount?.display_name || relatedAccount?.name || relatedAccount?.label || '',
    description: line.name || line.label || line.libelle || line.description || '',
    debit: Number(line.debit) || 0,
    credit: Number(line.credit) || 0,
    currency: line.currency_code || line.currency_detail?.code || line.currency?.code || line.currency_detail || line.currency || '',
  };
}

function accountLinesFromRows(lines, move = {}) {
  if (!Array.isArray(lines)) return { entries: [], lineIds: [] };
  const defaultCurrency = move?.currency_detail?.code || move?.currency?.code || move?.currency_detail || move?.currency || 'XOF';
  const entries = lines.map((source, index) => ({ source, index, account: accountFromLine(source) }))
    .filter(({ account }) => Boolean(account));
  return {
    entries: entries.map(({ account }) => ({
      ...account,
      currency: typeof account.currency === 'string' && account.currency ? account.currency : defaultCurrency,
    })),
    lineIds: entries.map(({ source }) => accountLineId(source)),
  };
}

function accountLineId(line) {
  return line?.id === null || line?.id === undefined ? '' : String(line.id);
}

function getAccountLinesResult(cached, excludedLineId) {
  if (excludedLineId === null || excludedLineId === undefined || excludedLineId === '') {
    return cached.result;
  }
  const excludedId = String(excludedLineId);
  return {
    account_lines: {
      entries: cached.result.account_lines.filter((_, index) => cached.lineIds[index] !== excludedId),
      totalDebit: cached.totalDebit,
      totalCredit: cached.totalCredit,
      totalCount: cached.totalCount,
    },
  };
}

export const piecesPreviewAdapter = Object.freeze({
  clear(entityId) {
    const marker = `:${encodeURIComponent(String(entityId))}:`;
    for (const key of accountNumberCache.keys()) {
      if (!entityId || key.includes(marker)) accountNumberCache.delete(key);
    }
    for (const key of accountNumberRequests.keys()) {
      if (!entityId || key.includes(marker)) accountNumberRequests.delete(key);
    }
  },
  async getAccountLines(piece, entityId, { signal, excludeLineId } = {}) {
    const cacheKey = businessCacheKey(`piece-preview:${piece?.id || ''}`, entityId);
    if (accountNumberCache.has(cacheKey)) return getAccountLinesResult(accountNumberCache.get(cacheKey), excludeLineId);
    if (accountNumberRequests.has(cacheKey)) {
      const cached = await accountNumberRequests.get(cacheKey);
      return getAccountLinesResult(cached, excludeLineId);
    }
    if (signal?.aborted) throw getAbortError(signal);

    const request = (async () => {
      const response = piece?.id
        ? await piecesService.getLines(piece.id, entityId, { signal })
        : null;
      if (signal?.aborted) throw getAbortError(signal);
      const rows = response ? unwrapLines(response) : (piece?.lines || piece?.line_ids || piece?.lines_write || []);
      const { entries: accountLines, lineIds } = accountLinesFromRows(rows, piece);
      const cached = {
        result: { account_lines: accountLines },
        lineIds,
        totalDebit: rows.reduce((total, line) => total + (Number(line?.debit) || 0), 0),
        totalCredit: rows.reduce((total, line) => total + (Number(line?.credit) || 0), 0),
        totalCount: rows.length,
      };
      accountNumberCache.set(cacheKey, cached);
      return cached;
    })().finally(() => accountNumberRequests.delete(cacheKey));

    accountNumberRequests.set(cacheKey, request);
    return getAccountLinesResult(await request, excludeLineId);
  },
});
