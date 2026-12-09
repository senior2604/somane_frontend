const { test, expect } = require('@playwright/test');

const countries = [
  { id: 1, code: 'TG', name: 'Togo' },
  { id: 2, code: 'BJ', name: 'Bénin' },
];
const fixtures = {
  fiscalPositions: [
    { id: 101, name: 'Position active', country: 1, company: 1, auto_apply: true, vat_required: true, sequence: 1, active: true },
    { id: 102, name: 'Position inactive', country: 2, company: 1, auto_apply: false, vat_required: false, sequence: 2, active: false },
  ],
  taxes: [
    { id: 201, name: 'Taxe active', amount: 18, amount_type: 'percent', type_tax_use: 'sale', active: true, country: 1, sequence: 1 },
    { id: 202, name: 'Taxe inactive', amount: 10, amount_type: 'percent', type_tax_use: 'purchase', active: false, country: 2, sequence: 2 },
  ],
  taxGroups: [
    { id: 301, name: 'Groupe Togo', country: 1, sequence: 1, active: true },
    { id: 302, name: 'Groupe Bénin', country: 2, sequence: 2, active: true },
  ],
  withholding: [
    { id: 401, name: 'Retenue active', amount: 5, withholding_type: 'partial', withholding_scope: 'percent', withholding_eligibility: 'on_invoice', active: true, sequence: 1 },
    { id: 402, name: 'Retenue inactive', amount: 10, withholding_type: 'full', withholding_scope: 'fixed', withholding_eligibility: 'on_payment', active: false, sequence: 2 },
  ],
  payments: [
    { id: 501, name: 'PAY-E2E-01', payment_type: 'inbound', state: 'posted', amount: 100, payment_date: '2026-08-01', partner_name: 'Paiement validé' },
    { id: 502, name: 'PAY-E2E-02', payment_type: 'outbound', state: 'draft', amount: 200, payment_date: '2026-08-02', partner_name: 'Paiement brouillon' },
  ],
  methods: [
    { id: 601, name: 'Méthode active', code: 'ACT', payment_type: 'inbound', active: true },
    { id: 602, name: 'Méthode inactive', code: 'INA', payment_type: 'outbound', active: false },
  ],
  terms: [
    { id: 701, name: 'Condition active', sequence: 1, display_on_invoice: true, example_preview: 'Actif E2E', active: true },
    { id: 702, name: 'Condition inactive', sequence: 2, display_on_invoice: false, example_preview: 'Inactif E2E', active: false },
  ],
};

const cases = [
  { name: 'Positions fiscales', path: '/comptabilite/positions-fiscales', endpoint: '/fiscal-positions/', rows: fixtures.fiscalPositions, filter: 'Inactives', filtered: 'Position inactive', hidden: 'Position active', group: 'Pays', search: 'Position active' },
  { name: 'Taux fiscaux', path: '/comptabilite/taux-fiscaux', endpoint: '/taxes/', rows: fixtures.taxes, filter: 'Inactifs', filtered: 'Taxe inactive', hidden: 'Taxe active', group: 'Type', search: 'Taxe active' },
  { name: 'Groupes de taxes', path: '/comptabilite/tax-groups', endpoint: '/tax-groups/', rows: fixtures.taxGroups, filter: 'Togo', filtered: 'Groupe Togo', hidden: 'Groupe Bénin', group: 'Pays', search: 'Groupe Togo' },
  { name: 'Retenues à la source', path: '/comptabilite/withholding-taxes', endpoint: '/withholding-taxes/', rows: fixtures.withholding, filter: 'Inactives', filtered: 'Retenue inactive', hidden: 'Retenue active', group: 'Type', search: 'Retenue active' },
  { name: 'Paiements', path: '/comptabilite/paiements', endpoint: '/payments/', rows: fixtures.payments, filter: 'Brouillon', filtered: 'Paiement brouillon', hidden: 'Paiement validé', group: 'Type', search: 'PAY-E2E-01' },
  { name: 'Méthodes de paiement', path: '/comptabilite/methodes-paiement', endpoint: '/payment-methods/', rows: fixtures.methods, filter: 'Inactives', filtered: 'Méthode inactive', hidden: 'Méthode active', group: 'Type de paiement', search: 'Méthode active' },
  { name: 'Conditions de paiement', path: '/comptabilite/conditions-paiement', endpoint: '/payment-terms/', rows: fixtures.terms, filter: 'Inactives', filtered: 'Condition inactive', hidden: 'Condition active', group: 'Statut', search: 'Condition active' },
];

for (const scenario of cases) {
  test(`Lot 2 ${scenario.name}: filtre, recherche, tri, regroupement et favori`, async ({ page }) => {
    const apiRequests = [];
    await page.addInitScript(() => {
      localStorage.setItem('access_token', 'playwright-lot2-index-token');
      localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
      localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
      localStorage.setItem('entiteActive', '1');
      sessionStorage.clear();
    });
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/countries/') || url.pathname.endsWith('/pays/')) {
        await route.fulfill({ json: { count: countries.length, results: countries } });
        return;
      }
      if (url.pathname.endsWith(scenario.endpoint)) {
        apiRequests.push({ path: url.pathname, params: Object.fromEntries(url.searchParams.entries()) });
        await route.fulfill({ json: { count: scenario.rows.length, results: scenario.rows } });
        return;
      }
      if (url.pathname.endsWith('/entites/')) {
        await route.fulfill({ json: { count: 1, results: [{ id: 1, raison_sociale: 'Entité E2E' }] } });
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
    expect(apiRequests.length).toBeGreaterThan(0);

    const search = page.locator('.somane-list-search__input');
    await search.fill(scenario.search);
    await expect(page.getByText(scenario.search).first()).toBeVisible();
    await search.fill('');

    const sort = page.locator('.somane-list-table__sort-button').first();
    await expect(sort).toBeVisible();
    const header = sort.locator('xpath=ancestor::th');
    const before = await header.getAttribute('aria-sort');
    await sort.evaluate((button) => button.click());
    await expect(header).not.toHaveAttribute('aria-sort', before || 'none');

    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    const filterButton = page.getByRole('button', { name: scenario.filter, exact: true });
    if (scenario.name === 'Méthodes de paiement') {
      await page.getByRole('combobox').last().click();
      await page.getByRole('option', { name: 'Inactives', exact: true }).click();
    } else {
      await filterButton.click();
    }
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toHaveCount(0);

    const grouping = page.locator('.somane-search-panel__section').nth(1);
    const groupingButton = grouping.getByRole('button', { name: new RegExp(scenario.group, 'i') });
    await expect(groupingButton).toBeVisible();
    await groupingButton.click();
    await expect(grouping.getByRole('button', { name: new RegExp(scenario.group, 'i') })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('textbox', { name: 'Nom du favori de recherche' }).fill(`Favori ${scenario.name}`);
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByRole('button', { name: `Favori ${scenario.name}`, exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Fermer les filtres' }).click();
    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    if (scenario.name === 'Méthodes de paiement') {
      const selects = page.getByRole('combobox');
      await selects.nth(0).click();
      await page.getByRole('option', { name: 'Tous', exact: true }).click();
      await selects.nth(1).click();
      await page.getByRole('option', { name: 'Tous', exact: true }).click();
    } else {
      await page.getByRole('button', { name: 'Effacer les filtres', exact: true }).click();
    }
    if (!(await page.getByRole('button', { name: 'Ouvrir les filtres' }).count())) {
      await page.getByRole('button', { name: 'Fermer les filtres' }).click();
    }
    if (await page.getByRole('button', { name: 'Ouvrir les filtres' }).isVisible()) {
      await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    }
    const groupingAfterClear = page.locator('.somane-search-panel__section').nth(1);
    const groupingClear = groupingAfterClear.getByRole('button', { name: 'Effacer les regroupements' });
    if (await groupingClear.count()) await groupingClear.click();
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toBeVisible();
    await expect(groupingAfterClear.getByRole('button', { name: new RegExp(scenario.group, 'i') })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Fermer les filtres' }).click();
    await search.fill(scenario.search);
    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    await page.getByRole('button', { name: `Favori ${scenario.name}`, exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(page.getByText(scenario.filtered)).toBeVisible();
    await expect(page.getByText(scenario.hidden)).toHaveCount(0);
    await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
    await expect(grouping.getByRole('button', { name: new RegExp(scenario.group, 'i') })).toHaveAttribute('aria-pressed', 'true');
  });
}
