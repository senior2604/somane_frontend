const { test, expect } = require('@playwright/test');

const cases = [
  {
    label: 'Séquences',
    menu: 'Configuration',
    path: '/comptabilite/sequences',
    target: '/api/sequences/',
    response: { count: 1, results: [{ id: 71, name: 'Séquence test', code: 'E2E', prefix: 'E2E/', current_number: 1, padding: 4, active: true, company: 1 }] },
  },
  {
    label: 'Plans comptables',
    menu: 'Configuration',
    path: '/comptabilite/plans',
    target: '/api/compta/accounts/plan-light/',
    response: { groups: [{ id: 81, code: '1', name: 'Classe test' }], accounts: [{ id: 82, code: '101', name: 'Compte test', group: 81, active: true }] },
  },
  {
    label: 'Emprunts',
    menu: 'Traitements',
    path: '/comptabilite/emprunts',
    target: '/api/compta/loans/',
    response: { count: 0, results: [] },
  },
];

test.describe.configure({ timeout: 120000 });

for (const scenario of cases) {
  test(`navigation réelle vers ${scenario.label}: A reste visible, une seule lecture initiale`, async ({ page }) => {
    const targetRequests = [];
    await page.addInitScript(() => {
      localStorage.setItem('access_token', 'playwright-navigation-token');
      localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
      localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
      localStorage.setItem('entiteActive', '1');
      sessionStorage.clear();
      window.__businessCacheClearCount = 0;
      window.addEventListener('somane:business-cache-cleared', () => { window.__businessCacheClearCount += 1; });
    });

    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.includes('/api/')) return route.continue();
      if (url.pathname.endsWith('/security/me/')) {
        return route.fulfill({ json: { user: { id: 1, is_superuser: true }, permissions: {} } });
      }
      if (url.pathname.endsWith(scenario.target)) {
        targetRequests.push({ pathname: url.pathname, params: Object.fromEntries(url.searchParams.entries()), at: Date.now(), page: new URL(page.url()).pathname });
        await new Promise((resolve) => setTimeout(resolve, 800));
        return route.fulfill({ json: scenario.response });
      }
      if (url.pathname.endsWith('/compta/frameworks/')) {
        return route.fulfill({ json: { count: 1, results: [{ id: 1, name: 'Référentiel test', active: true }] } });
      }
      if (url.pathname.endsWith('/pays/') || url.pathname.endsWith('/entites/')) {
        return route.fulfill({ json: { count: 0, results: [] } });
      }
      return route.fulfill({ json: { count: 0, results: [] } });
    });

    await page.goto('/comptabilite/dashboard');
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
    const sourcePath = new URL(page.url()).pathname;
    const sourceMainText = await page.locator('main').innerText();
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.menu }).click();
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.label, exact: true }).click();

    await page.waitForTimeout(100);
    expect(new URL(page.url()).pathname).toBe(sourcePath);
    expect(await page.locator('main').innerText()).toBe(sourceMainText);
    await expect(page.getByRole('heading', { name: scenario.label })).toBeVisible();
    await page.waitForTimeout(1000);

    const cacheClearCount = await page.evaluate(() => window.__businessCacheClearCount);
    expect(targetRequests, `cache clears during navigation: ${cacheClearCount}`).toHaveLength(1);
    expect(targetRequests[0].pathname).toBe(scenario.target);
    expect(targetRequests[0].page).toBe('/comptabilite/dashboard');
  });
}
