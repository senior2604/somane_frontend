const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;
const navigationTrace = [];

test.describe.configure({ timeout: 180000, mode: 'serial' });
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('A reste visible, puis Pièces, Comptes et Partenaires arrivent avec leurs données réelles', async ({ page }, testInfo) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  const observedCounts = {};
  page.on('pageerror', (error) => console.log('[navigation-real-data] pageerror', error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log('[navigation-real-data] console error', message.text());
  });
  page.on('response', async (response) => {
    const url = new URL(response.url());
    if (!url.pathname.includes('/api/compta/moves/')
      && !url.pathname.includes('/api/compta/accounts/')
      && !url.pathname.includes('/api/compta/accounts/plan-light/')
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
    if (/\/api\/(compta\/moves|compta\/accounts|compta\/frameworks|compta\/taxes|compta\/fiscal-positions|compta\/withholding-taxes|partenaires|users|compta\/journals|devises|groupes|journals)\//.test(url.pathname)) {
      const visibleHeading = await page.evaluate(() => (
        document.querySelector('main h1, main h2')?.innerText
        || document.querySelector('.somane-form-header-module')?.innerText
        || ''
      )).catch(() => '');
      navigationTrace.push({ path: url.pathname, params: url.search, page: pageAtRequest, visibleHeading, at: Date.now() });
      console.log('[navigation-real-data] request-start', url.pathname, url.search, pageAtRequest, visibleHeading);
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

  await page.goto('/comptabilite/pieces');
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pièces comptables', exact: true })).toBeVisible();
  await expect(page.locator('.somane-list-table__row').first()).toBeVisible();
  await expect.poll(() => observedCounts.pieces?.status).toBe(200);
  const pieces = { elapsedMs: 0 };

  const openFromCurrentPage = async (menuName, destinationName, expectedPath, heading, screenshotPrefix) => {
    const sourcePath = new URL(page.url()).pathname;
    const sourceMain = page.locator('.somane-app-shell__main');
    const sourceText = await sourceMain.innerText();
    const mainHeading = sourceMain.locator('h1, h2').first();
    const sourceHeading = await (await mainHeading.count()
      ? mainHeading.innerText()
      : page.locator('.somane-form-header-module').innerText());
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
      expect(await sourceMain.innerText()).toBe(sourceText);
      const visibleSourceHeadingAgain = await (await mainHeading.count()
        ? mainHeading.innerText()
        : page.locator('.somane-form-header-module').innerText());
      expect(visibleSourceHeadingAgain).toBe(sourceHeading);
      await page.screenshot({ path: testInfo.outputPath(`${screenshotPrefix}-A-held.png`) });
      await page.waitForTimeout(200);
      await expect(blocker).toBeVisible();
      expect(await sourceMain.innerText()).toBe(sourceText);
      const visibleSourceHeading = await (await mainHeading.count()
        ? mainHeading.innerText()
        : page.locator('.somane-form-header-module').innerText());
      expect(visibleSourceHeading).toBe(sourceHeading);
    }
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15000 }).toBe(expectedPath);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(`${screenshotPrefix}-B-ready.png`) });
    return { destinationRequests, elapsedMs: Date.now() - clickAt };
  };

  const piecesSourceMain = page.locator('.somane-app-shell__main');
  const piecesSourceText = await piecesSourceMain.innerText();
  const pieceCreateTraceStart = navigationTrace.length;
  const pieceCreateClickAt = Date.now();
  await page.getByRole('button', { name: 'Nouveau', exact: true }).click();
  await expect.poll(() => navigationTrace.slice(pieceCreateTraceStart).some((request) => request.path === '/api/compta/withholding-taxes/'), { timeout: 15000 }).toBe(true);
  await expect(page.getByTestId('global-navigation-blocker')).toBeVisible();
  expect(await piecesSourceMain.innerText()).toBe(piecesSourceText);
  await page.screenshot({ path: testInfo.outputPath('piece-create-A-held.png') });
  await expect(page).toHaveURL(/\/comptabilite\/pieces\/create$/, { timeout: 60000 });
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  await expect(page.locator('.somane-form-header-module')).toHaveText('Pièces comptables');
  const pieceCreateElapsedMs = Date.now() - pieceCreateClickAt;
  const pieceCreateRequests = navigationTrace.slice(pieceCreateTraceStart);
  const pieceCreatePaths = pieceCreateRequests.map((request) => request.path);
  expect(pieceCreatePaths).toContain('/api/compta/journals/');
  expect(pieceCreatePaths).toContain('/api/compta/accounts/');
  expect(pieceCreatePaths).toContain('/api/partenaires/');
  expect(pieceCreatePaths).toContain('/api/devises/');
  expect(pieceCreatePaths).toContain('/api/compta/taxes/');
  expect(pieceCreatePaths).toContain('/api/compta/withholding-taxes/');
  expect(pieceCreatePaths).toContain('/api/compta/fiscal-positions/');
  for (const path of new Set(pieceCreatePaths)) {
    expect(pieceCreatePaths.filter((candidate) => candidate === path), `une seule lecture initiale de ${path}`).toHaveLength(1);
  }
  expect(pieceCreateRequests.every((request) => request.visibleHeading === 'Pièces comptables')).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('piece-create-B-ready.png') });
  const accounts = await openFromCurrentPage('Configuration', 'Plans comptables', '/comptabilite/plans', 'Plans comptables', 'accounts');
  await expect.poll(() => observedCounts.accounts?.status).toBe(200);
  expect(accounts.destinationRequests.length).toBeGreaterThan(0);
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await page.getByRole('combobox', { name: 'Éléments' }).click();
  await page.getByRole('option', { name: 'Comptes', exact: true }).click();
  await page.getByRole('button', { name: 'Fermer les filtres' }).click();
  const accountSourceText = await page.locator('.somane-app-shell__main').innerText();
  const accountDetailTraceStart = navigationTrace.length;
  await page.locator('tbody tr.cursor-pointer').filter({ hasNotText: 'Classe comptable' }).first().click();
  await expect.poll(() => navigationTrace.slice(accountDetailTraceStart).some((request) => /\/api\/compta\/accounts\/\d+\/$/.test(request.path)), { timeout: 15000 }).toBe(true);
  await expect(page.getByTestId('global-navigation-blocker')).toBeVisible();
  expect(await page.locator('.somane-app-shell__main').innerText()).toBe(accountSourceText);
  await page.screenshot({ path: testInfo.outputPath('account-detail-A-held.png') });
  await expect(page).toHaveURL(/\/comptabilite\/accounts\/\d+$/, { timeout: 60000 });
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  await expect(page.locator('.account-form')).toBeVisible();
  const accountDetailRequests = navigationTrace.slice(accountDetailTraceStart);
  expect(accountDetailRequests.some((request) => /\/api\/compta\/accounts\/\d+\/$/.test(request.path))).toBe(true);
  expect(accountDetailRequests.some((request) => request.path === '/api/compta/frameworks/')).toBe(false);
  expect(accountDetailRequests.every((request) => request.visibleHeading === 'Plans comptables')).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('account-detail-B-ready.png') });
  const accountDetailRequestCount = accountDetailRequests.length;
  await page.waitForTimeout(900);
  expect(navigationTrace.slice(accountDetailTraceStart)).toHaveLength(accountDetailRequestCount);

  const accountCreateTraceStart = navigationTrace.length;
  await page.getByRole('button', { name: 'Actions' }).click();
  await page.getByRole('button', { name: 'Nouveau compte' }).click();
  await expect(page).toHaveURL(/\/comptabilite\/accounts\/new$/, { timeout: 20000 });
  const accountCreateRequests = navigationTrace.slice(accountCreateTraceStart);
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  await expect(page.locator('.account-form')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('account-create-B-ready.png') });
  const accountCreateRequestCount = accountCreateRequests.length;
  expect(accountCreateRequests.filter((request) => request.path === '/api/partenaires/').length).toBeLessThanOrEqual(1);
  await page.waitForTimeout(900);
  expect(navigationTrace.slice(accountCreateTraceStart)).toHaveLength(accountCreateRequestCount);

  const partners = await openFromCurrentPage('Configuration', 'Partenaires', '/comptabilite/partenaires', 'Partenaires', 'partners');

  await expect.poll(() => observedCounts.partners?.status).toBe(200);
  await expect(page.locator('.somane-list-table__row').first()).toBeVisible();
  const partnersSourceText = await page.locator('.somane-app-shell__main').innerText();
  const partnersSourceHeading = await page.locator('.somane-app-shell__main h1, .somane-app-shell__main h2').first().innerText();
  const formTraceStart = navigationTrace.length;
  const partnerCreateClickAt = Date.now();
  await page.getByRole('button', { name: 'Nouveau', exact: true }).click();
  await expect.poll(() => navigationTrace.slice(formTraceStart).some((request) => request.path === '/api/users/'), { timeout: 15000 }).toBe(true);
  const partnerFormRequests = navigationTrace.slice(formTraceStart);
  await expect(page.getByTestId('global-navigation-blocker')).toBeVisible();
  await expect(page.locator('.somane-app-shell__main')).toContainText(partnersSourceHeading);
  expect(await page.locator('.somane-app-shell__main').innerText()).toBe(partnersSourceText);
  await page.screenshot({ path: testInfo.outputPath('partner-create-A-held.png') });
  await page.waitForTimeout(200);
  await expect(page.getByTestId('global-navigation-blocker')).toBeVisible();
  expect(await page.locator('.somane-app-shell__main').innerText()).toBe(partnersSourceText);
  await expect(page).toHaveURL(/\/partners\/create$/);
  await expect(page.locator('.somane-form-header-module')).toHaveText('Partenaires');
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  const partnerCreateElapsedMs = Date.now() - partnerCreateClickAt;
  await page.screenshot({ path: testInfo.outputPath('partner-create-B-ready.png') });
  expect(partnerFormRequests.filter((request) => request.path === '/api/users/')).toHaveLength(1);
  expect(partnerFormRequests[0].path).toMatch(/\/api\/users\/$/);
  const partnerCacheTraceStart = navigationTrace.length;
  const partnerCacheStart = Date.now();
  await page.locator('.somane-form-header-module').click();
  await expect(page).toHaveURL(/\/partners$/);
  await expect(page.getByRole('heading', { name: 'Partenaires', exact: true })).toBeVisible();
  await expect(page.locator('.somane-list-table__row').first()).toBeVisible();
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  const cachedPartners = { elapsedMs: Date.now() - partnerCacheStart, destinationRequests: navigationTrace.slice(partnerCacheTraceStart) };
  expect(cachedPartners.destinationRequests).toHaveLength(0);
  await page.screenshot({ path: testInfo.outputPath('partners-cache-B-ready.png') });
  const partnerDetailSourceText = await page.locator('.somane-app-shell__main').innerText();
  const partnerDetailTraceStart = navigationTrace.length;
  await page.locator('.somane-list-table__row').first().click();
  await expect.poll(() => navigationTrace.length, { timeout: 15000 }).toBeGreaterThan(partnerDetailTraceStart);
  await expect(page.getByTestId('global-navigation-blocker')).toBeVisible();
  expect(await page.locator('.somane-app-shell__main').innerText()).toBe(partnerDetailSourceText);
  await page.screenshot({ path: testInfo.outputPath('partner-detail-A-held.png') });
  await expect(page).toHaveURL(/\/partners\/\d+$/);
  await expect(page.getByTestId('global-navigation-blocker')).toHaveCount(0);
  await expect(page.locator('.somane-form-header-module')).toBeVisible();
  const partnerDetailRequests = navigationTrace.slice(partnerDetailTraceStart);
  expect(partnerDetailRequests.some((request) => /\/api\/partenaires\/\d+\/$/.test(request.path))).toBe(true);
  expect(partnerDetailRequests.some((request) => request.path === '/api/groupes/')).toBe(true);
  expect(partnerDetailRequests.some((request) => request.path === '/api/journals/')).toBe(true);
  expect(partnerDetailRequests.every((request) => request.visibleHeading === partnersSourceHeading)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('partner-detail-B-ready.png') });
  const partnerDetailRequestCount = partnerDetailRequests.length;
  await page.waitForTimeout(900);
  expect(navigationTrace.slice(partnerDetailTraceStart)).toHaveLength(partnerDetailRequestCount);

  console.log('[navigation-real-data] navigation timing (ms)', JSON.stringify({ pieceCreate: pieceCreateElapsedMs, accounts: accounts.elapsedMs, partners: partners.elapsedMs, partnerCreate: partnerCreateElapsedMs, cachedPartners: cachedPartners.elapsedMs }));
  console.log('[navigation-real-data] observed counts (no row data)', JSON.stringify(observedCounts));
  console.log('[navigation-real-data] request trace', JSON.stringify(navigationTrace.map(({ path, params, page, visibleHeading }) => ({ path, params, urlAtRequest: page, visibleHeading }))));
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
