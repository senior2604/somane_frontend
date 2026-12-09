const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const scenarios = [
  { name: 'Comptes', menu: 'Configuration', item: 'Comptes comptables', path: '/comptabilite/accounts', resources: ['/compta/frameworks/', '/compta/accounts/', '/compta/types/', '/compta/groups/'] },
  { name: 'Référentiels', menu: 'Configuration', item: 'Référentiels comptables', path: '/comptabilite/frameworks', resources: ['/compta/frameworks/'] },
  { name: 'Groupes de comptes', menu: 'Configuration', item: 'Classes / Groupes', path: '/comptabilite/groups', resources: ['/compta/frameworks/', '/compta/groups/'] },
  { name: 'Types de comptes', menu: 'Configuration', item: 'Types / Natures de comptes', path: '/comptabilite/types', resources: ['/compta/frameworks/', '/compta/types/'] },
  { name: 'Journaux', menu: 'Configuration', item: 'Journaux', path: '/comptabilite/journaux', resources: ['/compta/journals/', '/compta/journal-types/'] },
  { name: 'Positions fiscales', menu: 'Configuration', item: 'Positions fiscales', path: '/comptabilite/positions-fiscales', resources: ['/compta/fiscal-positions/', '/pays/', '/entites/'] },
  { name: 'Taux fiscaux', menu: 'Configuration', item: 'Taxes', path: '/comptabilite/taux-fiscaux', resources: ['/compta/taxes/', '/pays/'] },
  { name: 'Groupes de taxes', menu: 'Configuration', item: 'Groupes de taxes', path: '/comptabilite/tax-groups', resources: ['/compta/tax-groups/', '/pays/'] },
  { name: 'Retenues à la source', menu: 'Configuration', item: 'Retenues à la source', path: '/comptabilite/withholding-taxes', resources: ['/compta/withholding-taxes/'] },
  { name: 'Paiements', menu: 'Traitements', item: 'Paiements', path: '/comptabilite/paiements', resources: ['/compta/payments/'] },
  { name: 'Méthodes de paiement', menu: 'Traitements', item: 'Modes de paiement', path: '/comptabilite/methodes-paiement', resources: ['/compta/payment-methods/'] },
  { name: 'Conditions de paiement', menu: 'Traitements', item: 'Conditions de paiement', path: '/comptabilite/conditions-paiement', resources: ['/compta/payment-terms/'] },
  { name: 'Immobilisations', menu: 'Traitements', item: 'Immobilisations', path: '/comptabilite/immobilisations', resources: ['/compta/assets/'] },
  { name: 'Catégories d’immobilisations', menu: 'Configuration', item: "Catégories d'immobilisations", path: '/comptabilite/categories-immobilisations', resources: ['/compta/asset-categories/'] },
];

const rowsByEndpoint = {
  '/compta/frameworks/': [{ id: 1, code: 'SYS', name: 'Référentiel test', active: true }],
  '/compta/accounts/': [{ id: 11, code: '401100', name: 'Fournisseurs', framework: 1, active: true }],
  '/compta/groups/': [{ id: 21, code: '40', name: 'Tiers', framework: 1, active: true }],
  '/compta/types/': [{ id: 31, code: 'payable', name: 'Fournisseur', framework: 1, active: true }],
  '/compta/journals/': [{ id: 41, code: 'ACH', name: 'Journal test', type: 'purchase', active: true }],
  '/compta/journal-types/': [{ id: 1, code: 'purchase', name: 'Achats' }],
  '/compta/fiscal-positions/': [{ id: 51, name: 'Position test', country: 1, active: true }],
  '/compta/taxes/': [{ id: 61, name: 'Taxe test', amount: 18, active: true, country: 1 }],
  '/compta/tax-groups/': [{ id: 71, name: 'Groupe taxe test', country: 1, active: true }],
  '/compta/withholding-taxes/': [{ id: 81, name: 'Retenue test', amount: 5, active: true }],
  '/compta/payments/': [{ id: 91, name: 'PAY-E2E', payment_type: 'inbound', state: 'posted', amount: 100, payment_date: '2026-08-01' }],
  '/compta/payment-methods/': [{ id: 101, name: 'Méthode test', code: 'ACT', payment_type: 'inbound', active: true }],
  '/compta/payment-terms/': [{ id: 111, name: 'Condition test', sequence: 1, active: true }],
  '/compta/assets/': [{ id: 121, code: 'AST-1', name: 'Immobilisation test', acquisition_date: '2026-01-01', original_value: 1000, state: 'running' }],
  '/compta/asset-categories/': [{ id: 131, code: 'CAT-1', name: 'Catégorie test', method: 'linear', active: true }],
  '/pays/': [{ id: 1, code: 'TG', name: 'Togo' }],
  '/entites/': [{ id: 1, raison_sociale: 'Entité E2E' }],
};

const isResource = (pathname, resources) => resources.some((resource) => pathname.endsWith(resource));

test.describe.configure({ timeout: 120000 });
test.use({ trace: 'off' });

for (const scenario of scenarios) {
  test(`clic réel ${scenario.name}: chargement unique avant affichage`, async ({ page, context }) => {
    const requests = [];
    const startedAt = Date.now();
    const traceDir = path.join(process.env.TEMP || process.cwd(), 'somane-navigation-traces');
    fs.mkdirSync(traceDir, { recursive: true });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
    await page.addInitScript(() => {
      localStorage.setItem('access_token', 'playwright-navigation-audit-token');
      localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
      localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
      localStorage.setItem('entiteActive', '1');
      sessionStorage.clear();
      window.__indexAuditVisibleAt = null;
      new MutationObserver(() => {
        if (window.location.pathname !== '/comptabilite/dashboard'
          && document.querySelector('[data-index-contract]')
          && window.__indexAuditVisibleAt === null) {
          window.__indexAuditVisibleAt = Date.now();
        }
      }).observe(document, { childList: true, subtree: true });
    });
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname.includes('/api/')) requests.push({
        url: `${url.pathname}${url.search}`,
        at: Date.now(),
        atMs: Date.now() - startedAt,
        displayedPage: new URL(page.url()).pathname,
        resource: isResource(url.pathname, scenario.resources),
      });
    });
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.includes('/api/')) return route.continue();
      if (url.pathname.endsWith('/security/me/')) {
        return route.fulfill({ json: { user: { id: 1, is_superuser: true }, permissions: {} } });
      }
      const resourcePath = scenario.resources.find((resource) => url.pathname.endsWith(resource));
      if (resourcePath) await new Promise((resolve) => setTimeout(resolve, 800));
      const rows = Object.entries(rowsByEndpoint).find(([suffix]) => url.pathname.endsWith(suffix))?.[1] || [];
      return route.fulfill({ json: { count: rows.length, results: rows } });
    });

    await page.goto('/comptabilite/dashboard');
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
    const sourcePath = new URL(page.url()).pathname;
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.menu }).click();
    const navigationStartedAt = Date.now();
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.item, exact: true }).click();

    await page.waitForTimeout(100);
    expect(new URL(page.url()).pathname, 'la route A reste active pendant le chargement').toBe(sourcePath);
    await expect(page.getByText('Analyse visuelle', { exact: true }), 'le contenu de A reste visible pendant le chargement de B').toBeVisible();
    await expect(page.locator(`[data-index-contract]`)).toBeVisible();
    await expect(page.locator('.somane-page-summary')).toBeVisible();
    await expect(page.locator('.somane-list-search')).toBeVisible();
    await expect(page.locator('.somane-list-pagination')).toBeVisible();
    await expect(page.locator('.somane-global-loading')).not.toBeVisible();
    const displayedAt = await page.evaluate(() => window.__indexAuditVisibleAt);
    expect(displayedAt, 'l’apparition DOM de l’index cible doit être mesurée').toBeGreaterThanOrEqual(navigationStartedAt);
    await page.waitForTimeout(1100);

    const resourceRequests = requests.filter((request) => request.resource && request.at >= navigationStartedAt);
    const counts = Object.fromEntries(scenario.resources.map((resource) => [resource, resourceRequests.filter((request) => new URL(`http://local${request.url}`).pathname.endsWith(resource)).length]));
    const lateRequests = resourceRequests.filter((request) => request.at >= displayedAt);
    const tracePath = path.join(traceDir, `${scenario.path.replaceAll('/', '_').slice(1)}.zip`);
    const logPath = path.join(traceDir, `${scenario.path.replaceAll('/', '_').slice(1)}.json`);
    await context.tracing.stop({ path: tracePath });
    fs.writeFileSync(logPath, JSON.stringify({ scenario, navigationStartedAt, displayedAt, displayedAtFromClickMs: displayedAt - navigationStartedAt, requests, counts, lateRequests }, null, 2));
    console.log(`[NAVIGATION-TRACE] ${logPath}`);
    expect(counts, 'une lecture initiale par ressource couverte').toEqual(Object.fromEntries(scenario.resources.map((resource) => [resource, 1])));
    expect(lateRequests, 'aucune requête couverte ne doit partir après affichage de B').toEqual([]);
  });
}
