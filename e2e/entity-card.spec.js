const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

test('la carte d’une pièce complète la ligne avec le détail des écritures', async ({ page }) => {
  await page.goto('/__entity-card-demo');
  await expect(page.getByRole('heading', { name: 'Aperçu complémentaire d’une pièce' })).toBeVisible();

  const row = page.getByTestId('piece-preview-row');
  await row.hover();
  const card = page.locator('[data-entity-card="accounting-pieces"]');
  await expect(page.getByText('Chargement du détail des écritures…')).toBeVisible();
  await expect(card).toBeVisible();
  await expect(card.locator('.somane-entity-card__identity strong')).toHaveText('Pièce comptable');
  await expect(card.locator('.somane-entity-card__identity > span')).toHaveText('ACHH/26/00002');
  await expect(card.locator('.somane-entity-card__amount')).toHaveText('10 620 XOF');

  const expectedAccounts = [
    '6011000000 · Achat de marchandises dans la Région',
    '4452000000 · T.V.A. récupérable sur achats',
    '2444000000 · Mobilier de bureau',
    '4441000000 · État, TVA due',
    '4111000000 · Clients',
  ];
  await expect(card.locator('.somane-hover-preview__item-title')).toHaveText(expectedAccounts);
  await expect(card).toContainText('5 écritures comptables · Équilibrée');
  await expect(card).toContainText('Débit 9 000 XOF · Crédit 0 XOF');
  await expect(card).toContainText('TESTS');
  const layout = await card.evaluate((node) => {
    const cardRect = node.getBoundingClientRect();
    const accountRects = [...node.querySelectorAll('.somane-hover-preview__item')].map((item) => item.getBoundingClientRect());
    return {
      card: { top: cardRect.top, bottom: cardRect.bottom, clientHeight: node.clientHeight, scrollHeight: node.scrollHeight },
      accounts: accountRects.map((rect) => ({ top: rect.top, bottom: rect.bottom })),
    };
  });
  expect(layout.card.scrollHeight).toBeLessThanOrEqual(layout.card.clientHeight);
  for (const account of layout.accounts) {
    expect(account.top).toBeGreaterThanOrEqual(layout.card.top);
    expect(account.bottom).toBeLessThanOrEqual(layout.card.bottom);
  }
  for (const complementaryOnly of ['2026-08-06', 'ACHH - Achat', 'SCMI/REF/0012', 'Centre Commercial Polyvalent', 'Comptabilisé']) {
    await expect(card).not.toContainText(complementaryOnly);
  }

  fs.mkdirSync(path.join(process.cwd(), 'e2e', 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(process.cwd(), 'e2e', 'screenshots', 'piece-account-preview.png'), fullPage: true });

  await page.getByTestId('piece-preview-error-row').hover();
  await expect(page.getByText('Chargement du détail des écritures…')).toBeVisible();
  await expect(page.getByText('Impossible de charger le détail des écritures.')).toBeVisible();

  const longRow = page.getByTestId('piece-preview-long-row');
  await longRow.hover();
  const longCard = page.locator('.somane-hover-preview.somane-row-preview');
  await expect(longCard.locator('.somane-hover-preview__item')).toHaveCount(35);
  await longCard.hover({ position: { x: 280, y: 280 } });
  await page.mouse.wheel(0, 500);
  await expect(longCard).toBeVisible();
  const scrollState = await longCard.evaluate((node) => ({ scrollTop: node.scrollTop, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight }));
  expect(scrollState.scrollTop).toBeGreaterThan(0);
  expect(scrollState.scrollHeight).toBeGreaterThan(scrollState.clientHeight);
  await page.screenshot({ path: path.join(process.cwd(), 'e2e', 'screenshots', 'piece-account-preview-many-demo.png'), fullPage: true });

  await page.getByTestId('piece-preview-empty-row').hover();
  await expect(page.getByText('Aucune écriture détaillée disponible')).toBeVisible();
  await page.screenshot({ path: path.join(process.cwd(), 'e2e', 'screenshots', 'piece-account-preview-empty-demo.png'), fullPage: true });
});
