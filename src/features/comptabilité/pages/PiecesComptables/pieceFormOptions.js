export const accountBelongsToEntity = (account, entityId) => {
  const company = account?.company;
  const accountCompanyId = company && typeof company === 'object' ? company.id : company;
  return accountCompanyId === null
    || accountCompanyId === undefined
    || String(accountCompanyId) === String(entityId ?? '');
};
