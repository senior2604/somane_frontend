/* eslint testing-library/prefer-screen-queries: off, jest/valid-expect: off */
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const migratedIndexes = [
  { name: 'Comptes', path: '/comptabilite/accounts', entity: 'comptabilite.AccountAccount' },
  { name: 'Plans comptables', path: '/comptabilite/plans', entity: 'comptabilite.AccountAccount.tree' },
  { name: 'Référentiels', path: '/comptabilite/frameworks', entity: 'comptabilite.FinanceAccountFramework' },
  { name: 'Groupes de comptes', path: '/comptabilite/groups', entity: 'comptabilite.AccountGroup' },
  { name: 'Types de comptes', path: '/comptabilite/types', entity: 'comptabilite.AccountAccountType' },
  { name: 'Journaux', path: '/comptabilite/journaux', entity: 'comptabilite.AccountJournal' },
  { name: 'Séquences', path: '/comptabilite/sequences', entity: 'comptabilite.Sequence' },
  { name: 'Positions fiscales', path: '/comptabilite/positions-fiscales', entity: 'comptabilite.AccountFiscalPosition' },
  { name: 'Taux fiscaux', path: '/comptabilite/taux-fiscaux', entity: 'comptabilite.AccountTax' },
  { name: 'Groupes de taxes', path: '/comptabilite/tax-groups', entity: 'comptabilite.AccountTaxGroup' },
  { name: 'Retenues à la source', path: '/comptabilite/withholding-taxes', entity: 'comptabilite.AccountWithholdingTax' },
  { name: 'Paiements', path: '/comptabilite/paiements', entity: 'comptabilite.AccountPayment' },
  { name: 'Méthodes de paiement', path: '/comptabilite/methodes-paiement', entity: 'comptabilite.AccountPaymentMethod' },
  { name: 'Conditions de paiement', path: '/comptabilite/conditions-paiement', entity: 'comptabilite.AccountPaymentTerm' },
  { name: 'Immobilisations', path: '/comptabilite/immobilisations', entity: 'comptabilite.AccountAsset' },
  { name: 'Catégories d’immobilisations', path: '/comptabilite/categories-immobilisations', entity: 'comptabilite.AccountAssetCategory' },
  { name: 'Emprunts', path: '/comptabilite/emprunts', entity: 'comptabilite.AccountLoan' },
];
const referencePieces = Array.from({ length: 31 }, (_, index) => ({
  id: 9001 + index,
  name: `E2E/2026/${String(index + 1).padStart(5, '0')}`,
  date: '2026-08-06',
  ref: 'INDEX-CONTRACT-REFERENCE',
  journal: { id: 1, code: 'VTE', name: 'Ventes' },
  partner: { id: 1, name: 'Partenaire de test' },
  amount_untaxed: 100000,
  amount_tax: 18000,
  amount_total: 118000,
  state: 'posted',
  payment_state: 'not_paid',
  currency: { code: 'XOF' },
}));

const selectors = {
  header: '.somane-page-header-row',
  summary: '.somane-page-summary',
  search: '.somane-list-search',
  pagination: '.somane-list-pagination',
};
const filterOverlaySelectors = {
  panel: '.somane-list-filter-panel',
  filters: '.somane-search-panel__section--filters',
  grouping: '.somane-search-panel__section:nth-child(2)',
  favorites: '.somane-search-panel__section--favorites',
};

async function measure(page) {
  return page.evaluate((targetSelectors) => Object.fromEntries(Object.entries(targetSelectors).map(([key, selector]) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error(`Élément de référence absent: ${selector}`);
    const rect = element.getBoundingClientRect();
    return [key, { x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
  })), selectors);
}

async function measureFilterOverlay(page) {
  return page.evaluate((targets) => Object.fromEntries(Object.entries(targets).map(([key, selector]) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error(`Zone du panneau de filtres absente: ${selector}`);
    const rect = element.getBoundingClientRect();
    return [key, { x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
  })), filterOverlaySelectors);
}

async function openAndMeasureFilterOverlay(page) {
  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await expect(page.getByRole('heading', { name: 'Regrouper par' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Favoris' })).toBeVisible();
  return measureFilterOverlay(page);
}

test('Index comptables des Lots 1 à 3: dimensions communes identiques à Pièces comptables', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-index-contract-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/compta/moves/')) {
      await route.fulfill({ json: { count: referencePieces.length, results: referencePieces } });
      return;
    }
    if (url.pathname.endsWith('/sequences/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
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

  await page.goto('/comptabilite/pieces');
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toBeVisible();
  await expect(page.locator('.somane-list-pagination')).toBeVisible();
  const reference = await measure(page);
  const screenshotDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'lot1-reference-pieces.png'), fullPage: true });
  const referenceFilterOverlay = await openAndMeasureFilterOverlay(page);
  await page.screenshot({ path: path.join(screenshotDir, 'lot1-reference-filter-panel.png'), fullPage: true });
  await page.getByRole('button', { name: 'Fermer les filtres' }).click();

  await page.goto('/entities');
  await expect(page.locator(selectors.header)).toBeVisible();
  const entitiesHeaderY = await page.locator(selectors.header).evaluate((element) => element.getBoundingClientRect().y);
  const entitiesHeaderDelta = Math.round(Math.abs(entitiesHeaderY - reference.header.y) * 100) / 100;
  console.log('[ENTITIES-HEADER-Y-MEASUREMENT]', JSON.stringify({ route: '/entities', y: entitiesHeaderY, piecesY: reference.header.y, delta: entitiesHeaderDelta }));
  await page.screenshot({ path: path.join(screenshotDir, 'entities-header-y-diagnostic.png'), fullPage: true });

  const deviations = [];
  const filterOverlayDeviations = [];
  for (const index of migratedIndexes) {
    await page.goto(index.path);
    await expect(page.locator(`[data-index-contract="${index.entity}"]`), `${index.name} must be bound to an index contract`).toBeVisible();
    await expect(page.locator(selectors.summary)).toBeVisible();
    await expect(page.locator(selectors.search)).toBeVisible();
    await expect(page.getByRole('group', { name: 'Pagination' })).toBeVisible();
    const actual = await measure(page);
    const delta = {};
    for (const [region, expectedBox] of Object.entries(reference)) {
      for (const [dimension, expected] of Object.entries(expectedBox)) {
        const difference = Math.round(Math.abs(actual[region][dimension] - expected) * 100) / 100;
        if (difference > 1) delta[`${region}.${dimension}`] = difference;
      }
    }
    if (Object.keys(delta).length) deviations.push({ page: index.name, delta });
    const actualFilterOverlay = await openAndMeasureFilterOverlay(page);
    const overlayDelta = {};
    for (const [region, expectedBox] of Object.entries(referenceFilterOverlay)) {
      for (const [dimension, expected] of Object.entries(expectedBox)) {
        const difference = Math.round(Math.abs(actualFilterOverlay[region][dimension] - expected) * 100) / 100;
        if (difference > 1) overlayDelta[`${region}.${dimension}`] = difference;
      }
    }
    if (Object.keys(overlayDelta).length) filterOverlayDeviations.push({ page: index.name, delta: overlayDelta });
    await page.screenshot({ path: path.join(screenshotDir, `lot1-filter-${index.entity.replaceAll('.', '-')}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Fermer les filtres' }).click();
    await page.screenshot({ path: path.join(screenshotDir, `lot1-${index.entity.replaceAll('.', '-')}.png`), fullPage: true });
  }

  console.log('[ACCOUNTING-INDEX-DIMENSIONS]', JSON.stringify({ reference, deviations, referenceFilterOverlay, filterOverlayDeviations, entitiesHeaderY, entitiesHeaderDelta }));
  expect(deviations, 'les dimensions communes doivent rester dans une tolérance de 1 px').toEqual([]);
  expect(filterOverlayDeviations, 'panneau, regroupement et favoris doivent rester dans une tolérance de 1 px').toEqual([]);
});

test('Partenaires: les deux routes partagent l’alignement vertical de l’en-tête de Pièces', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-partners-header-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/security/me/')) {
      await route.fulfill({ json: { user: { id: 1, is_superuser: true }, permissions: {} } });
    } else if (url.pathname.includes('/api/')) await route.fulfill({ json: { count: 0, results: [] } });
    else await route.continue();
  });

  await page.goto('/comptabilite/pieces');
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toBeVisible();
  const reference = await measure(page);
  const diagnostics = [];
  const deltas = [];
  const screenshotDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'partners-header-reference-pieces.png'), fullPage: true });

  for (const routePath of ['/partners', '/comptabilite/partenaires']) {
    await page.goto(routePath);
    await expect(page.getByRole('heading', { name: 'Partenaires' })).toBeVisible();
    const actual = await measure(page);
    const dom = await page.evaluate(() => {
      const selectorsToInspect = ['.somane-page-layout', '.somane-page-header-band', '.somane-page-header-row'];
      const boxes = Object.fromEntries(selectorsToInspect.map((selector) => {
        const element = document.querySelector(selector);
        if (!element) return [selector, null];
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return [selector, {
          className: element.className,
          x: rect.x, y: rect.y, width: rect.width, height: rect.height,
          marginBlockStart: style.marginBlockStart, paddingTop: style.paddingTop, paddingBottom: style.paddingBottom,
          gridTemplateRows: style.gridTemplateRows,
        }];
      }));
      return {
        pagePull: getComputedStyle(document.querySelector('.somane-page-layout')).getPropertyValue('--somane-page-pull').trim(),
        boxes,
      };
    });
    expect(dom.pagePull, `${routePath} doit utiliser le pull commun`).toBe('24px');
    console.log(`[PARTNERS-HEADER-DIAGNOSTIC] ${routePath} ${JSON.stringify({ actual, pagePull: dom.pagePull, boxes: Object.fromEntries(Object.entries(dom.boxes).map(([key, box]) => [key, box && ({ x: box.x, y: box.y, height: box.height, marginBlockStart: box.marginBlockStart, paddingTop: box.paddingTop })])) })}`);
    await page.screenshot({ path: path.join(screenshotDir, `partners-header-after-${routePath.replaceAll('/', '-')}.png`), fullPage: true });
    const delta = {};
    for (const [region, expectedBox] of Object.entries(reference)) {
      const dimensions = region === 'header' ? ['y', 'height'] : ['y'];
      for (const dimension of dimensions) {
        const expected = expectedBox[dimension];
        const difference = Math.round(Math.abs(actual[region][dimension] - expected) * 100) / 100;
        if (difference > 1) delta[`${region}.${dimension}`] = difference;
      }
    }
    if (Object.keys(delta).length) deltas.push({ routePath, delta });
  }
  console.log(`[PARTNERS-HEADER-DEVIATIONS] ${JSON.stringify(deltas)}`);
  expect(deltas, 'les deux routes Partenaires doivent s’aligner sur Pièces à 1 px près').toEqual([]);
});
