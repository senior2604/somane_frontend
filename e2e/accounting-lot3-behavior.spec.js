const { test, expect } = require('@playwright/test');

const scenarios = [
  {
    name: 'Immobilisations',
    path: '/comptabilite/immobilisations',
    endpoint: '/compta/assets/',
    rows: [
      { id: 801, code: 'AST-E2E-01', name: 'Immobilisation en service', category_id: 1, category_name: 'Bâtiment', asset_type: 'acquisition', original_value: 1000, depreciated_value: 100, book_value: 900, value_residual: 900, acquisition_date: '2026-01-01', depreciate_method: 'linear', state: 'running' },
      { id: 802, code: 'AST-E2E-02', name: 'Immobilisation brouillon', category_id: 2, category_name: 'Matériel', asset_type: 'donation', original_value: 500, depreciated_value: 0, book_value: 500, value_residual: 500, acquisition_date: '2026-02-01', depreciate_method: 'linear', state: 'draft' },
    ],
    filterIndex: 0,
    filterValue: 'running',
    filterLabel: 'En cours',
    clearLabel: 'Tous les états',
    filtered: 'Immobilisation en service',
    hidden: 'Immobilisation brouillon',
    search: 'AST-E2E-01',
    group: 'Catégorie',
  },
  {
    name: 'Catégories d’immobilisations',
    path: '/comptabilite/categories-immobilisations',
    endpoint: '/compta/asset-categories/',
    rows: [
      { id: 811, code: 'CAT-E2E-A', name: 'Catégorie active', method: 'linear', method_number: 5, method_period: 'year', salvage_value_percent: 0, active: true },
      { id: 812, code: 'CAT-E2E-I', name: 'Catégorie inactive', method: 'declining', method_number: 3, method_period: 'year', salvage_value_percent: 10, active: false },
    ],
    filterIndex: 0,
    filterValue: 'false',
    filterLabel: 'Inactif',
    clearLabel: 'Tous',
    filtered: 'Catégorie inactive',
    hidden: 'Catégorie active',
    search: 'CAT-E2E-I',
    group: 'Méthode',
  },
  {
    name: 'Emprunts',
    path: '/comptabilite/emprunts',
    endpoint: '/compta/loans/',
    rows: [
      { id: 821, name: 'Emprunt brouillon E2E', partner: { id: 1, name: 'Prêteur A' }, loan_amount: 10000, declared_total_interest: 500, periodicity: 'monthly', start_date: '2026-01-01', maturity_date: '2027-01-01', payment_amount: 900, state: 'draft' },
      { id: 822, name: 'Emprunt en cours E2E', partner: { id: 2, name: 'Prêteur B' }, loan_amount: 20000, declared_total_interest: 700, periodicity: 'quarterly', start_date: '2026-02-01', maturity_date: '2028-02-01', payment_amount: 1500, state: 'in_progress' },
    ],
    filterIndex: 0,
    filterValue: 'draft',
    filterLabel: 'Brouillon',
    clearLabel: 'Tous les états',
    filtered: 'Emprunt brouillon E2E',
    hidden: 'Emprunt en cours E2E',
    search: 'Emprunt brouillon',
    group: 'Prêteur',
  },
];

for (const scenario of scenarios) {
  test(`Lot 3 ${scenario.name}: filtre, recherche, tri, regroupement et favori`, async ({ page }) => {
    const requests = [];
    await page.addInitScript(() => {
      localStorage.setItem('access_token', 'playwright-lot3-index-token');
      localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
      localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
      localStorage.setItem('entiteActive', '1');
      sessionStorage.clear();
    });
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith(scenario.endpoint)) {
        requests.push({ path: url.pathname, params: Object.fromEntries(url.searchParams.entries()) });
        await route.fulfill({ json: { count: scenario.rows.length, results: scenario.rows } });
        return;
      }
      if (url.pathname.endsWith('/security/me/')) {
        await route.fulfill({ json: { user: { id: 1, is_superuser: true }, permissions: {} } });
        return;
      }
      if (url.pathname.includes('/api/')) {
        await route.fulfill({ json: { count: 0, results: [] } });
        return;
      }
      await route.continue();
    });

    await page.goto(scenario.path);
    await expect(page.locator(`[data-index-contract]`)).toBeVisible();
    await expect(page.locator('.somane-list-pagination')).toBeVisible();
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toBeVisible();
    expect(requests.length).toBeGreaterThan(0);

    const search = page.locator('.somane-list-search__input');
    await search.fill(scenario.search);
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toHaveCount(0);
    await search.fill('');

    const sort = page.locator('.somane-list-table__sort-button').first();
    await expect(sort).toBeVisible();
    const sortHeader = sort.locator('xpath=ancestor::th');
    const previousSort = await sortHeader.getAttribute('aria-sort');
    await sort.evaluate((button) => button.click());
    await expect(sortHeader).not.toHaveAttribute('aria-sort', previousSort || 'none');

    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    const filter = page.getByRole('combobox').nth(scenario.filterIndex);
    await filter.click();
    await page.getByRole('option', { name: scenario.filterLabel, exact: true }).click();
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toHaveCount(0);

    const grouping = page.locator('.somane-search-panel__section').nth(1);
    const groupButton = grouping.getByRole('button', { name: new RegExp(scenario.group, 'i') });
    await expect(groupButton).toBeVisible();
    await groupButton.click();
    await expect(groupButton).toHaveAttribute('aria-pressed', 'true');

    const favoriteName = `Lot 3 ${scenario.name} ${Date.now()}`;
    await page.getByRole('textbox', { name: 'Nom du favori de recherche' }).fill(favoriteName);
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByRole('button', { name: favoriteName, exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Fermer les filtres' }).click();
    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    await page.getByRole('combobox').nth(scenario.filterIndex).click();
    await page.getByRole('option', { name: scenario.clearLabel, exact: true }).click();
    await page.getByRole('button', { name: 'Effacer les regroupements' }).click();
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toBeVisible();
    await page.getByRole('button', { name: 'Fermer les filtres' }).click();

    await search.fill(scenario.search);
    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    await page.getByRole('button', { name: favoriteName, exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toHaveCount(0);
    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    await expect(grouping.getByRole('button', { name: new RegExp(scenario.group, 'i') })).toHaveAttribute('aria-pressed', 'true');
  });
}
