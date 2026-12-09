const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;
const navigationTrace = [];

test.describe.configure({ timeout: 90000, mode: 'serial' });

test('A reste visible, puis Pièces, Comptes et Partenaires arrivent avec leurs données réelles', async ({ page }) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  const observedCounts = {};
  page.on('response', async (response) => {
    const url = new URL(response.url());
    if (!url.pathname.includes('/api/compta/moves/')
      && !url.pathname.includes('/api/compta/accounts/')
      && !url.pathname.includes('/api/partenaires/')) return;
    try {
      const payload = await response.json();
      const shape = {
        status: response.status(),
        keys: Object.keys(payload || {}),
        dataKeys: Object.keys(payload?.data || {}),
        count: Array.isArray(payload)
          ? payload.length
          : payload?.count ?? payload?.total ?? payload?.results?.length ?? payload?.data?.count ?? payload?.data?.total ?? payload?.data?.results?.length ?? null,
      };
      if (url.pathname.includes('/moves/')) observedCounts.pieces = shape;
      if (url.pathname.includes('/accounts/')) observedCounts.accounts = shape;
      if (url.pathname.includes('/partenaires/')) observedCounts.partners = shape;
    } catch { /* non-JSON responses are excluded from this count check */ }
  });

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const pageAtRequest = new URL(page.url()).pathname;
    if (/\/api\/(compta\/moves|compta\/accounts|compta\/frameworks|partenaires|compta\/journals|compta\/taxes|devises)\//.test(url.pathname)) {
      navigationTrace.push({ path: url.pathname, params: url.search, page: pageAtRequest, at: Date.now() });
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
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
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();

  const openFromCurrentPage = async (menuName, destinationName, expectedPath, heading) => {
    const sourcePath = new URL(page.url()).pathname;
    const sourceText = await page.locator('main').innerText();
    const traceStart = navigationTrace.length;
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: menuName, exact: true }).click();
    const clickAt = Date.now();
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: destinationName, exact: true }).click();
    await page.waitForTimeout(100);
    const destinationRequests = navigationTrace.slice(traceStart);
    if (destinationRequests.length) {
      const blocker = page.getByTestId('global-navigation-blocker');
      await expect(blocker).toBeVisible();
      expect(await blocker.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('auto');
      let blockedClickError = '';
      try {
        await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: menuName, exact: true }).click({ timeout: 300 });
      } catch (error) {
        blockedClickError = error.message;
      }
      expect(blockedClickError).toMatch(/intercepts pointer events|Timeout/);
      expect(new URL(page.url()).pathname).toBe(sourcePath);
      expect(await page.locator('main').innerText()).toBe(sourceText);
      await page.waitForTimeout(200);
      await expect(page.locator('.somane-global-loading')).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(sourcePath);
    }
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15000 }).toBe(expectedPath);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
    return { destinationRequests, elapsedMs: Date.now() - clickAt };
  };

  const pieces = await openFromCurrentPage('Traitements', 'Pièces comptables', '/comptabilite/pieces', 'Pièces comptables');
  await expect.poll(() => observedCounts.pieces?.status).toBe(200);
  expect(pieces.destinationRequests.every((request) => request.page === '/comptabilite/dashboard')).toBe(true);
  const accounts = await openFromCurrentPage('Configuration', 'Comptes comptables', '/comptabilite/accounts', 'Comptes comptables');
  await expect.poll(() => observedCounts.accounts?.status).toBe(200);
  expect(accounts.destinationRequests.every((request) => request.page === '/comptabilite/pieces')).toBe(true);
  const partners = await openFromCurrentPage('Configuration', 'Partenaires', '/comptabilite/partenaires', 'Partenaires');

  await expect.poll(() => observedCounts.partners?.status).toBe(200);
  console.log('[navigation-real-data] navigation timing (ms)', JSON.stringify({ pieces: pieces.elapsedMs, accounts: accounts.elapsedMs, partners: partners.elapsedMs }));
  console.log('[navigation-real-data] observed counts (no row data)', JSON.stringify(observedCounts));
  console.log('[navigation-real-data] request trace', JSON.stringify(navigationTrace.map(({ path, params, page: visiblePage }) => ({ path, params, page: visiblePage }))));
});
