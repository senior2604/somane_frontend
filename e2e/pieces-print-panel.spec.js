/* eslint-disable testing-library/prefer-screen-queries */
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const pieces = [
  {
    id: 9101,
    name: 'E2E/PRINT/0001',
    date: '2026-08-06',
    ref: 'PRINT-ONE',
    journal: { id: 1, code: 'ACH', name: 'Achats' },
    partner: { id: 1, name: 'Partenaire un' },
    amount_untaxed: 10000,
    amount_tax: 1800,
    amount_total: 11800,
    state: 'draft',
    payment_state: 'not_paid',
    currency: { code: 'XOF' },
    lines: [{ id: 1, account_code: '6011000000', account_label: 'Achats', name: 'Ligne de test', debit: 10000, credit: 0 }],
  },
  {
    id: 9102,
    name: 'E2E/PRINT/0002',
    date: '2026-08-07',
    ref: 'PRINT-TWO',
    journal: { id: 1, code: 'ACH', name: 'Achats' },
    partner: { id: 2, name: 'Partenaire deux' },
    amount_untaxed: 20000,
    amount_tax: 3600,
    amount_total: 23600,
    state: 'draft',
    payment_state: 'not_paid',
    currency: { code: 'XOF' },
    lines: [{ id: 2, account_code: '6021000000', account_label: 'Fournitures', name: 'Seconde ligne', debit: 20000, credit: 0 }],
  },
];

test('print settings update the paper preview and multi-piece preview navigates correctly', async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-print-panel-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (/\/compta\/moves\/$/.test(url.pathname)) {
      await route.fulfill({ json: { count: pieces.length, results: pieces } });
      return;
    }
    await route.fulfill({ json: { count: 0, results: [] } });
  });

  await page.goto('/comptabilite/pieces', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Pièces comptables' })).toBeVisible();
  await page.getByRole('button', { name: 'Impression, import et export' }).click();
  await page.getByRole('menuitem', { name: 'Imprimer' }).click();
  await expect(page.getByRole('heading', { name: 'Mise en page du document' })).toBeVisible();

  await page.getByLabel('Format').selectOption('A5');
  await page.getByLabel('Orientation').selectOption('landscape');
  await page.getByLabel('Marges').selectOption('narrow');
  await page.getByLabel('Filigrane').fill('COPIE DE TEST');
  await expect(page.locator('.somane-document-layout__paper')).toHaveAttribute('style', /aspect-ratio:\s*210\s*\/\s*148/);
  await expect(page.locator('.somane-invoice-document__watermark')).toHaveText('COPIE DE TEST');
  await expect(page.getByText('Aperçu de la pièce 1 sur 2')).toBeVisible();

  const screenshotDir = path.join(process.cwd(), 'test-results');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'pieces-print-a5-landscape-preview.png'), fullPage: true });

  await page.getByRole('button', { name: 'Pièce suivante' }).click();
  await expect(page.getByText('Aperçu de la pièce 2 sur 2')).toBeVisible();
  await expect(page.locator('.somane-invoice-document__number')).toHaveText('E2E/PRINT/0002');

});
