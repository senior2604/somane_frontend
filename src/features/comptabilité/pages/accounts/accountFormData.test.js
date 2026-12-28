import { accountFormInitialQueryOptions, accountFrameworkOptionsQueryOptions } from './accountFormData';

describe('account form data query keys', () => {
  test('reuses the same initial plan for the loader and the page', () => {
    const loaderPlan = accountFormInitialQueryOptions('1', '42', 'show', '7');
    const pagePlan = accountFormInitialQueryOptions('1', '42', 'show', '7');

    expect(pagePlan.queryKey).toEqual(loaderPlan.queryKey);
    expect(accountFormInitialQueryOptions('1', '42', 'show', '8').queryKey).not.toEqual(loaderPlan.queryKey);
  });

  test('isolates account options by active entity and selected framework', () => {
    const entityOne = accountFrameworkOptionsQueryOptions('1', '7', '42');
    const entityTwo = accountFrameworkOptionsQueryOptions('2', '7', '42');
    const otherFramework = accountFrameworkOptionsQueryOptions('1', '8', '42');

    expect(entityOne.queryKey).not.toEqual(entityTwo.queryKey);
    expect(entityOne.queryKey).not.toEqual(otherFramework.queryKey);
  });
});
