const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

test('dashboard Modules utilise la recherche système sans bouton refresh', async ({ page }, testInfo) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Connexion', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/, { timeout: 15000 });
  if (new URL(page.url()).pathname === '/select-entite') {
    await page.getByRole('button', { name: 'Sélectionner', exact: true }).first().click();
    await expect(page).not.toHaveURL(/\/select-entite$/, { timeout: 15000 });
  }
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Modules', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Modules ERP' })).toHaveCount(0);
  await expect(page.getByTitle('Actualiser les applications')).toHaveCount(0);

  const search = page.getByRole('searchbox', { name: 'Rechercher une application ou une rubrique…' });
  await expect(search).toHaveCSS('height', '30px');
  await search.fill('Comptabilité');
  await expect(page.getByRole('button', { name: /Comptabilité/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /SomaneAI/ })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('modules-dashboard-search-desktop.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(search).toBeVisible();
  await expect(search).toHaveJSProperty('value', 'Comptabilité');
  await page.screenshot({ path: testInfo.outputPath('modules-dashboard-search-mobile.png') });
});
