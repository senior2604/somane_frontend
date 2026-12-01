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

async function preparePage(page) {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-index-contract-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (/\/compta\/move-lines\/$/.test(url.pathname)) {
      const moveId = url.searchParams.get('move_id') || url.searchParams.get('move');
      let results = moveId ? fixtureLines.filter((line) => String(line.move.id) === String(moveId)) : fixtureLines;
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
      await route.fulfill({ json: { count: results.length, results } });
      return;
    }
    await route.fulfill({ json: { count: 0, results: [] } });
  });
  await page.goto('/comptabilite/ecritures');
  await expect(page.getByRole('heading', { name: 'Écritures comptables' })).toBeVisible();
  await expect(page.getByPlaceholder('Rechercher...')).toBeVisible();
  await expect(page.locator('.somane-page-summary')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Pagination' })).toBeVisible();
  await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(4);
  await expect(page.locator('.somane-global-loading')).not.toBeVisible();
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
  await preparePage(page);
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
