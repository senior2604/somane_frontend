const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const fixturePieces = [
  {
    id: 9001,
    name: 'E2E/2026/00001',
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
  },
];

test('reference dimensions for the accounting pieces index', async ({ page }) => {
  const browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });

  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-index-contract-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (/\/compta\/moves\/$/.test(url.pathname)) {
      await route.fulfill({ json: { count: fixturePieces.length, results: fixturePieces } });
      return;
    }
    await route.fulfill({ json: { count: 0, results: [] } });
  });

  await page.goto('/comptabilite/pieces');
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toBeVisible();
  await expect(page.getByPlaceholder('Rechercher une pièce...')).toBeVisible();
  await expect(page.locator('.somane-page-summary')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Pagination' })).toBeVisible();
  await expect(page.locator('.somane-page-summary')).toContainText('Total HT');
  await expect(page.locator('.somane-page-summary')).toContainText('Taxes');
  await expect(page.locator('.somane-page-summary')).toContainText('Total TTC');

  const measurements = await page.evaluate(() => {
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
      return [key, {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom,
      }];
    }));
    return { viewport: { width: innerWidth, height: innerHeight }, boxes };
  });

  console.log('[INDEX-REFERENCE]', JSON.stringify(measurements));
  expect(browserErrors, 'browser console should be free of errors').toEqual([]);

  const referenceBoxes = {
    header: { x: 5.8, y: 48, width: 1428.4, height: 42 },
    summary: { x: 388.8, y: 57.1, width: 287.4, height: 23.8 },
    search: { x: 688.2, y: 50, width: 371.9, height: 38 },
    pagination: { x: 1295.8, y: 51, width: 114.5, height: 36 },
  };
  for (const [region, expected] of Object.entries(referenceBoxes)) {
    for (const [dimension, value] of Object.entries(expected)) {
      expect(Math.abs(measurements.boxes[region][dimension] - value), `${region}.${dimension} drifted from the pre-contract reference`).toBeLessThanOrEqual(1);
    }
  }

  const screenshotDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'pieces-index-after-contract.png'), fullPage: true });
});
