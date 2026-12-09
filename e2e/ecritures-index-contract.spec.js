/* eslint-disable testing-library/prefer-screen-queries */
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const fixtureLines = [
  {
    id: 8101,
    date: '2026-08-06',
    move: { id: 5001, name: 'ACHH/26/00001', state: 'posted', journal: { code: 'ACHH', name: 'Achat' } },
    account: { id: 1, code: '6011000000', name: 'Achats de marchandises' },
    partner: { id: 1, name: 'Partenaire de test' },
    name: 'Achat initial',
    debit: '5000.00',
    credit: '0.00',
    currency_code: 'XOF',
    reconciled: false,
  },
  {
    id: 8102,
    date: '2026-08-06',
    move: { id: 5001, name: 'ACHH/26/00001', state: 'posted', journal: { code: 'ACHH', name: 'Achat' } },
    account: { id: 2, code: '4452000000', name: 'TVA récupérable' },
    partner: { id: 1, name: 'Partenaire de test' },
    name: 'TVA',
    debit: '900.00',
    credit: '0.00',
    currency_code: 'XOF',
    reconciled: false,
  },
  {
    id: 8103,
    date: '2026-08-06',
    move: { id: 5001, name: 'ACHH/26/00001', state: 'posted', journal: { code: 'ACHH', name: 'Achat' } },
    account: { id: 3, code: '4011000000', name: 'Fournisseurs' },
    partner: { id: 1, name: 'Partenaire de test' },
    name: 'Contrepartie fournisseur',
    debit: '0.00',
    credit: '5900.00',
    currency_code: 'XOF',
    reconciled: false,
  },
  {
    id: 8104,
    date: '2026-08-07',
    move: { id: 5002, name: 'ACHH/26/00002', state: 'draft', journal: { code: 'ACHH', name: 'Achat' } },
    account: { id: 4, code: '6063000000', name: 'Fournitures' },
    partner: { id: 2, name: 'Autre partenaire' },
    name: 'Autre pièce',
    debit: '120.00',
    credit: '0.00',
    currency_code: 'XOF',
    reconciled: false,
  },
];

const entryIndexConfig = {
  config_version: 1,
  key: 'accounting.entry-lines.index',
  model: 'comptabilite.AccountMoveLine',
  fields: {
    date: { widget: 'date', access_fields: ['date'] },
    move_name: { widget: 'text', access_fields: ['move'] },
    journal_code: { widget: 'text', access_fields: ['journal'] },
    account_code: { widget: 'text', access_fields: ['account'] },
    partner_name: { widget: 'relation', access_fields: ['partner'] },
    name: { widget: 'text', access_fields: ['name'] },
    matching_number: { widget: 'text', access_fields: ['matching_number'] },
    debit: { widget: 'money', access_fields: ['debit'] },
    credit: { widget: 'money', access_fields: ['credit'] },
    reconciled: { widget: 'status', access_fields: ['reconciled'] },
    move_state: { widget: 'status', access_fields: ['move'] },
  },
  columns: [
    { field: 'date', width: 140 }, { field: 'move_name', width: 180 },
    { field: 'journal_code', width: 120 }, { field: 'account_code', width: 150 },
    { field: 'partner_name', width: 180 }, { field: 'name', width: 240 },
    { field: 'debit', width: 130 }, { field: 'credit', width: 130 },
    { field: 'reconciled', width: 130 }, { field: 'move_state', width: 130 },
  ],
  filters: [
    { key: 'state', field: 'move_state', api_param: 'move__state', operator: 'exact', values: [{ value: 'draft', label: 'Brouillon' }, { value: 'posted', label: 'Comptabilisé' }] },
    { key: 'reconcile', field: 'reconciled', api_param: 'reconciled', operator: 'exact', values: [{ value: true, label: 'Lettré' }, { value: false, label: 'Non lettré' }] },
  ],
  group_by: ['partner_name', 'journal_code', 'move_state', 'date'],
  search: { fields: ['move_name', 'journal_code', 'account_code', 'partner_name', 'name', 'matching_number'], placeholder: 'Rechercher...' },
  sorting: { default: ['-date'], allowed: ['date', 'move__name', 'move__state', 'journal__code', 'account__code', 'partner__nom', 'name', 'reconciled', 'debit', 'credit'] },
  pagination: { default: 15, options: [10, 15, 25, 50, 100] },
  summary: [{ key: 'count', operation: 'count' }, { key: 'debit', operation: 'sum', field: 'debit' }, { key: 'credit', operation: 'sum', field: 'credit' }],
  actions: { title: ['print', 'export'], bulk: ['export'] },
  data: { resource: 'accounting.move-lines', initial_params: { page: 1, page_size: 15, ordering: '-date' }, required: ['rows', 'summary'], deferred: ['hover_preview'] },
};

const partnerIndexConfig = {
  config_version: 2,
  key: 'core.partners.cards.index',
  model: 'core.Partenaire',
  fields: {
    nom: { widget: 'text', access_fields: ['nom'] },
    type_partenaire: { widget: 'select', access_fields: ['type_partenaire'] },
    is_company: { widget: 'boolean', access_fields: ['is_company'] },
    telephone: { widget: 'phone', access_fields: ['telephone'] },
    email: { widget: 'email', access_fields: ['email'] },
    numero_fiscal: { widget: 'text', access_fields: ['numero_fiscal'] },
    registre_commerce: { widget: 'text', access_fields: ['registre_commerce'] },
    statut: { widget: 'boolean', access_fields: ['statut'] },
  },
  columns: [
    { field: 'nom', width: 240 }, { field: 'type_partenaire', width: 160 },
    { field: 'is_company', width: 110 }, { field: 'telephone', width: 160 },
    { field: 'email', width: 220 }, { field: 'statut', width: 100 },
  ],
  filters: [
    { key: 'type_partenaire', field: 'type_partenaire', api_param: 'type_partenaire', operator: 'exact', values: [{ value: 'client', label: 'Client' }, { value: 'fournisseur', label: 'Fournisseur' }] },
    { key: 'statut', field: 'statut', api_param: 'statut', operator: 'exact', values: [{ value: true, label: 'Actif' }, { value: false, label: 'Inactif' }] },
    { key: 'is_company', field: 'is_company', api_param: 'is_company', operator: 'exact', values: [{ value: true, label: 'Oui' }, { value: false, label: 'Non' }] },
  ],
  group_by: ['type_partenaire', 'statut'],
  search: { fields: ['nom', 'email', 'telephone', 'numero_fiscal', 'registre_commerce'], placeholder: 'Rechercher un partenaire...' },
  sorting: { default: ['nom'], allowed: ['nom', 'email', 'type_partenaire', 'statut', 'is_company', 'date_creation'] },
  pagination: { default: 15, options: [10, 15, 25, 50, 100] },
  summary: [{ key: 'count', operation: 'count', label: 'Partenaires' }],
  actions: { title: ['create'], bulk: [], row: ['open', 'edit'] },
  data: { resource: 'core.partners', initial_params: { page: 1, page_size: 15, ordering: 'nom' }, required: ['rows', 'summary'], deferred: [] },
  presentation: { view_modes: ['list', 'kanban'], default_view: 'kanban', card: { title: 'nom', subtitle: 'email', badge: 'statut', meta: ['type_partenaire', 'telephone', 'is_company', 'numero_fiscal'], actions: ['open', 'edit'] } },
};

const bootstrap = {
  schema_version: 1,
  user: { id: 1, lang: 'fr_FR', language_direction: 'LTR' },
  views: {},
  model_views: {
    'core.Partenaire': {
      access: { read: true, create: true, write: true, delete: true },
      fields: [
        { name: 'nom', label: 'Partenaire', type: 'char', selection: [] },
        { name: 'type_partenaire', label: 'Type', type: 'selection', selection: [{ value: 'client', label: 'Client' }, { value: 'fournisseur', label: 'Fournisseur' }] },
        { name: 'is_company', label: 'Société', type: 'boolean', selection: [{ value: 'true', label: 'Oui' }, { value: 'false', label: 'Non' }] },
        { name: 'telephone', label: 'Téléphone', type: 'char', selection: [] },
        { name: 'email', label: 'E-mail', type: 'char', selection: [] },
        { name: 'numero_fiscal', label: 'N° fiscal', type: 'char', selection: [] },
        { name: 'registre_commerce', label: 'Registre de commerce', type: 'char', selection: [] },
        { name: 'statut', label: 'Actif', type: 'boolean', selection: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Inactif' }] },
      ],
      views: [{ key: partnerIndexConfig.key, model: partnerIndexConfig.model, name: 'Partenaires', type: 'kanban', index_config: partnerIndexConfig }],
    },
    'comptabilite.AccountMoveLine': {
      access: { read: true, create: true, write: true, delete: true, print: true, export: true },
      fields: [
        ['date', 'Date comptable', 'date'], ['move', 'N° Pièce', 'many2one'],
        ['journal', 'Journal', 'many2one'], ['account', 'Compte', 'many2one'],
        ['partner', 'Partenaire', 'many2one'], ['name', 'Libellé', 'char'],
        ['matching_number', 'Lettrage', 'char'], ['debit', 'Débit', 'decimal'],
        ['credit', 'Crédit', 'decimal'], ['reconciled', 'Lettrage', 'boolean'],
      ].map(([name, label, type]) => ({ name, label, type, selection: [] })),
      views: [
        { key: entryIndexConfig.key, model: entryIndexConfig.model, name: 'Écritures comptables', type: 'list', index_config: entryIndexConfig },
        { key: 'accounting.entry-lines.kanban', model: entryIndexConfig.model, name: 'Écritures comptables Kanban', type: 'kanban', index_config: null },
      ],
    },
  },
};

async function preparePage(page, {
  bootstrapPayload = bootstrap,
  waitForReady = true,
  initialPath = '/comptabilite/ecritures',
  delayMoveLinesMs = 0,
  delayPartnerMs = 0,
} = {}) {
  const dataRequests = [];
  dataRequests.partnerRequests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/\/compta\/move-lines\/$/.test(url.pathname)) {
      dataRequests.push(Object.fromEntries(url.searchParams.entries()));
      dataRequests.requestPaths = [...(dataRequests.requestPaths || []), page.url()];
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-index-contract-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (/\/ui\/bootstrap\/$/.test(url.pathname)) {
      await route.fulfill({ json: bootstrapPayload });
      return;
    }
    if (/\/partenaires\/$/.test(url.pathname)) {
      dataRequests.partnerRequests.push(Object.fromEntries(url.searchParams.entries()));
      if (delayPartnerMs) await new Promise((resolve) => setTimeout(resolve, delayPartnerMs));
      let results = [
        { id: 7101, nom: 'Centre Commercial Démo', type_partenaire: 'client', is_company: true, telephone: '+225 01020304', email: 'contact@example.test', numero_fiscal: 'NIF-71', statut: true },
        { id: 7102, nom: 'Fournisseur Démo', type_partenaire: 'fournisseur', is_company: false, telephone: '+225 05060708', email: 'vendor@example.test', numero_fiscal: 'NIF-72', statut: false },
      ];
      const type = url.searchParams.get('type_partenaire');
      if (type) results = results.filter((row) => row.type_partenaire === type);
      const status = url.searchParams.get('statut');
      if (status !== null) results = results.filter((row) => String(row.statut) === status);
      const search = (url.searchParams.get('search') || '').toLowerCase();
      if (search) results = results.filter((row) => `${row.nom} ${row.email} ${row.telephone}`.toLowerCase().includes(search));
      await route.fulfill({ json: { count: results.length, results } });
      return;
    }
    if (/\/security\/me\/$/.test(url.pathname)) {
      await route.fulfill({ json: { user: { id: 1 }, permissions: {
        'core.Partenaire': { read: true, create: true, write: true, delete: true },
        'core.Entite': { read: true },
      } } });
      return;
    }
    if (/\/compta\/move-lines\/$/.test(url.pathname)) {
      if (delayMoveLinesMs) await new Promise((resolve) => setTimeout(resolve, delayMoveLinesMs));
      const moveId = url.searchParams.get('move_id') || url.searchParams.get('move');
      let results = moveId ? fixtureLines.filter((line) => String(line.move.id) === String(moveId)) : fixtureLines;
      const moveState = url.searchParams.get('move__state');
      if (moveState) results = results.filter((line) => line.move.state === moveState);
      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      if (search) results = results.filter((line) => `${line.move.name} ${line.name} ${line.account.code} ${line.partner.name}`.toLowerCase().includes(search));
      if (url.searchParams.has('move') && String(moveId) === '5001') {
        const base = fixtureLines.slice(0, 3);
        const manyLines = Array.from({ length: 40 }, (_, index) => ({
          id: 8200 + index,
          account_code: `471${String(index).padStart(7, '0')}`,
          account_name: `Compte de test ${index + 1}`,
          name: `Ligne complémentaire ${index + 1}`,
          debit: index < 20 ? '1.00' : '0.00',
          credit: index >= 20 ? '1.00' : '0.00',
          currency_code: 'XOF',
        }));
        results = [...base, ...manyLines];
      }
      const summary = results.reduce((totals, line) => ({
        count: totals.count + 1,
        debit: totals.debit + Number(line.debit || 0),
        credit: totals.credit + Number(line.credit || 0),
      }), { count: 0, debit: 0, credit: 0 });
      await route.fulfill({ json: { count: results.length, results, summary } });
      return;
    }
    await route.fulfill({ json: { count: 0, results: [] } });
  });
  await page.goto(initialPath);
  if (!waitForReady) return dataRequests;
  await expect(page.getByRole('heading', { name: 'Écritures comptables' })).toBeVisible();
  await expect(page.getByPlaceholder('Rechercher...')).toBeVisible();
  await expect(page.locator('.somane-page-summary')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Pagination' })).toBeVisible();
  await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(4);
  await expect(page.locator('.somane-global-loading')).not.toBeVisible();
  return dataRequests;
}

test('baseline: dimensions and current views of the accounting entry index', async ({ page }) => {
  await preparePage(page);
  const result = await page.evaluate(() => {
    const selectors = {
      header: '.somane-page-header-row',
      summary: '.somane-page-summary',
      search: '.somane-list-search',
      pagination: '.somane-list-pagination',
    };
    const boxes = Object.fromEntries(Object.entries(selectors).map(([key, selector]) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`Missing reference element: ${selector}`);
      const rect = element.getBoundingClientRect();
      return [key, { x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
    }));
    const views = Array.from(document.querySelectorAll('.somane-view-switch__button'))
      .map((button) => button.getAttribute('aria-label'));
    return { viewport: { width: window.innerWidth, height: window.innerHeight }, boxes, views };
  });
  console.log('[ECRITURES-BASELINE]', JSON.stringify(result));
  expect(result.views).toEqual(['Tableau', 'Kanban']);
  const screenshotDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'ecritures-index-before-contract.png'), fullPage: true });
});

test('contract: preserves reference dimensions, previews counterpart lines, and exports only selected rows', async ({ page }) => {
  const dataRequests = await preparePage(page);
  expect(dataRequests).toHaveLength(1);
  expect(dataRequests[0]).toMatchObject({ page: '1', page_size: '15', ordering: '-date', company: '1', company_id: '1' });
  const referenceBoxes = {
    header: { x: 5.8, y: 48, width: 1428.4, height: 42 },
    summary: { x: 388.8, y: 57.1, width: 287.4, height: 23.8 },
    search: { x: 688.2, y: 50, width: 371.9, height: 38 },
    pagination: { x: 1295.8, y: 51, width: 114.5, height: 36 },
  };
  const measurements = await page.evaluate(() => {
    const selectors = {
      header: '.somane-page-header-row',
      summary: '.somane-page-summary',
      search: '.somane-list-search',
      pagination: '.somane-list-pagination',
    };
    return Object.fromEntries(Object.entries(selectors).map(([key, selector]) => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return [key, { x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
    }));
  });
  console.log('[ECRITURES-AFTER]', JSON.stringify(measurements));
  await expect(page.getByRole('button', { name: 'Tableau', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kanban', exact: true })).toBeVisible();
  for (const [region, expected] of Object.entries(referenceBoxes)) {
    for (const [dimension, value] of Object.entries(expected)) {
      expect(Math.abs(measurements[region][dimension] - value)).toBeLessThanOrEqual(1);
    }
  }
  const screenshotDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'ecritures-index-after-contract.png'), fullPage: true });

  const firstRow = page.locator('.somane-list-table tbody tr').filter({ hasText: 'Achat initial' });
  await firstRow.hover();
  const preview = page.locator('.somane-row-preview');
  await page.waitForTimeout(200);
  await expect(preview).toHaveCount(0);
  await expect(preview).toBeVisible();
  await expect(preview.locator('.somane-hover-preview__item')).toHaveCount(42);
  await expect(preview).not.toContainText('6011000000');
  await expect(preview).toContainText('4452000000');
  await expect(preview).toContainText('4011000000');
  await expect(preview).toContainText('43 écritures comptables · Équilibrée');
  await page.screenshot({ path: path.join(screenshotDir, 'ecritures-preview-after-contract.png'), fullPage: true });

  await page.locator('.somane-row-preview').hover();
  await page.locator('.somane-row-preview').evaluate((element) => { element.scrollTop = 120; });
  expect(await page.locator('.somane-row-preview').evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

  await firstRow.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: 'Exporter la sélection' })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter la sélection' }).click(),
  ]);
  const csv = fs.readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, '');
  expect(csv).toContain('ACHH/26/00001');
  expect(csv).toContain('Achat initial');
  expect(csv).not.toContain('ACHH/26/00002');
  expect(csv).not.toContain('Autre pièce');

});

test('partners original index: actual menu navigation, shared shell, filters and hover preview', async ({ page }) => {
  const dataRequests = await preparePage(page, { delayPartnerMs: 800 });
  const reference = await page.evaluate(() => Object.fromEntries([
    ['header', '.somane-page-header-row'], ['summary', '.somane-page-summary'],
    ['search', '.somane-list-search'], ['pagination', '.somane-list-pagination'],
  ].map(([key, selector]) => {
    const rect = document.querySelector(selector).getBoundingClientRect();
    return [key, { x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
  })));

  await page.getByRole('button', { name: 'Configuration' }).click();
  await page.getByRole('button', { name: 'Partenaires', exact: true }).click();
  await page.waitForTimeout(100);
  expect(page.url()).toMatch(/\/comptabilite\/ecritures$/);
  await expect(page.getByRole('heading', { name: 'Écritures comptables' })).toBeVisible();
  await expect(page).toHaveURL(/\/comptabilite\/partenaires$/);
  await expect(page.getByRole('heading', { name: 'Partenaires' })).toBeVisible();
  await expect(page.getByText('Centre Commercial Démo')).toBeVisible();
  expect(dataRequests.partnerRequests).toHaveLength(1);
  expect(dataRequests.partnerRequests[0]).toEqual({});

  const current = await page.evaluate(() => Object.fromEntries([
    ['header', '.somane-page-header-row'],
    ['summary', '.somane-page-summary'],
    ['search', '.somane-list-search'],
    ['pagination', '.somane-list-pagination'],
  ].map(([key, selector]) => {
    const rect = document.querySelector(selector).getBoundingClientRect();
    return [key, { x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
  })));
  console.log('[PARTNERS-INDEX-BOXES]', JSON.stringify({ reference, current }));
  for (const key of Object.keys(reference)) {
    for (const dimension of ['x', 'y', 'width', 'height']) {
      expect(Math.abs(current[key][dimension] - reference[key][dimension]), `${key}.${dimension}`).toBeLessThan(1);
    }
  }

  const filterButton = page.getByRole('button', { name: 'Ouvrir les filtres' });
  await filterButton.click();
  const typeFilter = page.locator('.somane-search-panel__content').first().getByRole('combobox').filter({ hasText: 'Tous les types' });
  await typeFilter.click();
  await page.getByRole('option', { name: 'Client', exact: true }).click();
  await expect(page.getByText('Centre Commercial Démo')).toBeVisible();
  await expect(page.getByText('Fournisseur Démo')).toHaveCount(0);
  await page.getByRole('button', { name: 'Fermer les filtres' }).click();

  const firstRow = page.locator('.somane-list-table tbody tr').first();
  await firstRow.hover();
  const preview = page.locator('.somane-row-preview');
  await expect(preview).toBeVisible();
  await expect(preview.locator('[data-entity-card="partners"]')).toBeVisible();
  await expect(preview.getByRole('button', { name: 'Ouvrir la fiche' })).toBeVisible();
  const screenshotDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'partners-original-hover-preview.png'), fullPage: true });
  await preview.getByRole('button', { name: 'Ouvrir la fiche' }).click();
  await expect(page).toHaveURL(/\/partners\/7101$/);
});

test('backend-driven filters, search, sorting, grouping and server summary stay functional', async ({ page }) => {
  const dataRequests = await preparePage(page);
  expect(dataRequests).toHaveLength(1);

  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await page.getByRole('button', { name: 'Brouillon', exact: true }).click();
  await expect.poll(() => dataRequests.length).toBe(2);
  expect(dataRequests[1]).toMatchObject({ move__state: 'draft', page: '1' });
  await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Retirer le filtre Brouillon' }).click();
  await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(4);
  expect(dataRequests).toHaveLength(2);

  await page.getByPlaceholder('Rechercher...').fill('Autre');
  await expect.poll(() => dataRequests.length).toBe(3);
  expect(dataRequests[2]).toMatchObject({ search: 'Autre' });
  await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(1);
  await page.getByPlaceholder('Rechercher...').fill('');
  await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(4);
  expect(dataRequests).toHaveLength(3);

  await page.locator('.somane-list-table thead .somane-list-table__sort-button').nth(1).click({ force: true });
  await expect.poll(() => dataRequests.length).toBe(4);
  expect(dataRequests[3].ordering).toBe('move__name');

  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  const groupByPartner = page.locator('.somane-search-panel__option').filter({ hasText: 'Partenaire' });
  await groupByPartner.click();
  await expect(groupByPartner).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.somane-page-summary')).toContainText('4');
});

test('missing backend index metadata displays an explicit error and never fetches local fallback data', async ({ page }) => {
  const missingConfigBootstrap = {
    ...bootstrap,
    model_views: {
      ...bootstrap.model_views,
      [entryIndexConfig.model]: {
        ...bootstrap.model_views[entryIndexConfig.model],
        views: bootstrap.model_views[entryIndexConfig.model].views.map((view) => ({ ...view, index_config: null })),
      },
    },
  };
  const dataRequests = await preparePage(page, { bootstrapPayload: missingConfigBootstrap, waitForReady: false });
  await expect(page.locator('.somane-view-state--error')).toBeVisible();
  expect(dataRequests).toHaveLength(0);
  await expect(page.getByRole('button', { name: 'Imprimer' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Exporter', exact: true })).toHaveCount(0);
});

test('a real menu click keeps Pieces visible until the loader has fetched Entries', async ({ page }) => {
  const dataRequests = await preparePage(page, {
    initialPath: '/comptabilite/pieces',
    waitForReady: false,
    delayMoveLinesMs: 800,
  });
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toBeVisible();
  await page.getByRole('button', { name: 'Traitements' }).click();
  await page.getByRole('button', { name: 'Écritures comptables' }).click();
  await expect(page.locator('.somane-global-loading')).toBeVisible();
  await expect.poll(() => dataRequests.length).toBe(1);
  expect(dataRequests.requestPaths[0]).toContain('/comptabilite/pieces');
  await expect(page).toHaveURL(/\/comptabilite\/pieces$/);
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Écritures comptables' })).toBeVisible();
  await expect(page).toHaveURL(/\/comptabilite\/ecritures$/);
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toHaveCount(0);
  expect(dataRequests).toHaveLength(1);
});
