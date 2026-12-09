const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

test('un échec du loader affiche une erreur réessayable puis recharge B', async ({ page }) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  test.setTimeout(90000);
  let piecesRequests = 0;
  let successfulPiecesResponse = false;

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const origin = new URL(page.url()).origin;
    const corsHeaders = {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'access-control-allow-headers': route.request().headers()['access-control-request-headers'] || 'authorization, content-type',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    if (url.pathname.includes('/api/compta/moves/')) {
      piecesRequests += 1;
      await new Promise((resolve) => setTimeout(resolve, 300));
      if (piecesRequests <= 2) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify({ detail: 'Erreur serveur de test' }),
        });
        return;
      }
      successfulPiecesResponse = true;
    }
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), ...corsHeaders } });
  });

  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Connexion', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/);
  if (new URL(page.url()).pathname === '/select-entite') {
    await page.getByRole('button', { name: 'Sélectionner', exact: true }).first().click();
    await page.waitForURL(/\/dashboard$/);
  }

  await page.goto('/comptabilite/dashboard');
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Traitements', exact: true }).click();
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Pièces comptables', exact: true }).click();

  await expect(page).toHaveURL(/\/comptabilite\/pieces$/);
  await expect(page.getByTestId('navigation-load-error')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Impossible de charger cette page');
  await expect(page.getByRole('button', { name: 'Réessayer', exact: true })).toBeVisible();
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);

  await page.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pièces comptables', exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId('navigation-load-error')).toHaveCount(0);
  expect(piecesRequests).toBeGreaterThanOrEqual(3);
  expect(successfulPiecesResponse).toBe(true);
});
