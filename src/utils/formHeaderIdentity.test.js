import { formatFormHeaderIdentity } from './formHeaderIdentity';

describe('formatFormHeaderIdentity', () => {
  test('shows Nouveau for an unsaved record even if the form has a typed name', () => {
    expect(formatFormHeaderIdentity({ recordLabel: 'Fournisseur ABC', status: 'new' })).toBe('Nouveau');
  });

  test('prefixes a draft identity without duplicating the generic draft label', () => {
    expect(formatFormHeaderIdentity({ recordLabel: 'BRO-1042-AZ', status: 'draft' })).toBe('Brouillon BRO-1042-AZ');
    expect(formatFormHeaderIdentity({ recordLabel: 'Brouillon', status: 'draft' })).toBe('Brouillon');
  });

  test('keeps only the official identity regardless of workflow status', () => {
    expect(formatFormHeaderIdentity({ recordLabel: 'ACH/2026/0012', status: 'posted' })).toBe('ACH/2026/0012');
    expect(formatFormHeaderIdentity({ recordLabel: 'BNK/PAY/26/00001', status: 'validated' })).toBe('BNK/PAY/26/00001');
  });

  test('does not invent a status for a record without a workflow', () => {
    expect(formatFormHeaderIdentity({ recordLabel: 'Banque principale', status: 'record', mode: 'show' })).toBe('Banque principale');
  });

  test('does not append active state to an existing identity', () => {
    expect(formatFormHeaderIdentity({ recordLabel: '601000', status: 'active', mode: 'show' })).toBe('601000');
    expect(formatFormHeaderIdentity({ recordLabel: '601000', status: 'inactive', mode: 'show' })).toBe('601000');
  });
});
