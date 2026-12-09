import { piecesPreviewAdapter } from './piecesPreviewAdapter';
import { piecesService } from '../services';

jest.mock('../services', () => ({
  piecesService: { getLines: jest.fn() },
}));

describe('piecesPreviewAdapter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('maps the real AccountMoveLine serializer shape from the dedicated endpoint', async () => {
    piecesService.getLines.mockResolvedValue([
      { account_code: '6011000000', account_name: 'Achat de marchandises', name: 'Facture fournisseur', debit: '9000.00', credit: '0.00', currency_code: 'XOF' },
      { account_code: '4452000000', account_name: 'TVA récupérable', name: 'TVA 18%', debit: '1620.00', credit: '0.00', currency_code: 'XOF' },
    ]);

    const result = await piecesPreviewAdapter.getAccountLines({ id: 'accounts-from-lines' }, 'company-a');

    expect(piecesService.getLines).toHaveBeenCalledWith('accounts-from-lines', 'company-a', { signal: undefined });
    expect(result).toEqual({ account_lines: [
      { number: '6011000000', label: 'Achat de marchandises', description: 'Facture fournisseur', debit: 9000, credit: 0, currency: 'XOF' },
      { number: '4452000000', label: 'TVA récupérable', description: 'TVA 18%', debit: 1620, credit: 0, currency: 'XOF' },
    ] });
  });

  test('accepts a paginated payload and caches the detail per piece', async () => {
    piecesService.getLines.mockResolvedValue({ results: [
      { account_code: '1720000000', account_name: 'Dettes', name: 'Échéance', debit: '5000.00', credit: '0.00' },
    ] });

    const piece = { id: 'accounts-from-paged-lines', currency: { code: 'XOF' } };
    const first = await piecesPreviewAdapter.getAccountLines(piece, 'company-a');
    const second = await piecesPreviewAdapter.getAccountLines(piece, 'company-a');

    expect(first).toEqual({ account_lines: [
      { number: '1720000000', label: 'Dettes', description: 'Échéance', debit: 5000, credit: 0, currency: 'XOF' },
    ] });
    expect(second).toBe(first);
    expect(piecesService.getLines).toHaveBeenCalledTimes(1);
  });

  test('propagates cancellation to the endpoint and does not cache an aborted request', async () => {
    piecesService.getLines.mockImplementation((_id, _entity, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      }, { once: true });
    }));
    const controller = new AbortController();
    const request = piecesPreviewAdapter.getAccountLines({ id: 'accounts-aborted' }, 'company-a', { signal: controller.signal });
    controller.abort();

    await expect(request).rejects.toHaveProperty('name', 'AbortError');
    expect(piecesService.getLines).toHaveBeenCalledWith('accounts-aborted', 'company-a', { signal: controller.signal });
  });

  test('returns an empty account list for a piece without lines', async () => {
    piecesService.getLines.mockResolvedValue([]);
    await expect(piecesPreviewAdapter.getAccountLines({ id: 'accounts-empty' }, 'company-a'))
      .resolves.toEqual({ account_lines: [] });
  });

  test('hides the hovered entry while retaining whole-piece balance totals', async () => {
    piecesService.getLines.mockResolvedValue([
      { id: 81, account_code: '6011000000', account_name: 'Achats', debit: '5000', credit: '0' },
      { id: 82, account_code: '4011000000', account_name: 'Fournisseurs', debit: '0', credit: '5000' },
    ]);

    const result = await piecesPreviewAdapter.getAccountLines(
      { id: 'entry-preview-whole-move' },
      'company-a',
      { excludeLineId: 81 },
    );

    expect(result.account_lines.entries).toHaveLength(1);
    expect(result.account_lines.entries[0].number).toBe('4011000000');
    expect(result.account_lines).toMatchObject({ totalDebit: 5000, totalCredit: 5000, totalCount: 2 });
  });

  test('includes unrenderable lines in whole-piece balance calculations', async () => {
    piecesService.getLines.mockResolvedValue([
      { id: 91, account_code: '4011000000', account_name: 'Fournisseurs', debit: '0', credit: '5000' },
      { id: 92, debit: '5000', credit: '0' },
    ]);

    const result = await piecesPreviewAdapter.getAccountLines(
      { id: 'entry-preview-missing-account' },
      'company-a',
      { excludeLineId: 91 },
    );

    expect(result.account_lines.entries).toEqual([]);
    expect(result.account_lines).toMatchObject({ totalDebit: 5000, totalCredit: 5000, totalCount: 2 });
  });

  test('propagates loading errors for the preview error state', async () => {
    piecesService.getLines.mockRejectedValue(new Error('API unavailable'));

    await expect(piecesPreviewAdapter.getAccountLines({ id: 'accounts-error' }, 'company-a'))
      .rejects.toThrow('API unavailable');
  });
});
