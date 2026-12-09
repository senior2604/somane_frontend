import { accountBelongsToEntity } from './pieceFormOptions';

describe('accountBelongsToEntity', () => {
  it('keeps global accounts and accounts owned by the active entity only', () => {
    expect(accountBelongsToEntity({ id: 1, company: null }, 42)).toBe(true);
    expect(accountBelongsToEntity({ id: 2, company: { id: 42 } }, 42)).toBe(true);
    expect(accountBelongsToEntity({ id: 3, company: '42' }, 42)).toBe(true);
    expect(accountBelongsToEntity({ id: 4, company: { id: 24 } }, 42)).toBe(false);
  });
});
