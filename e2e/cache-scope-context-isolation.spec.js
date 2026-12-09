const { test, expect } = require('@playwright/test');

const cases = [
  { name: 'Comptes', menu: 'Configuration', item: 'Comptes comptables', path: '/comptabilite/accounts', marker: 'COMPTE' },
  { name: 'Journaux', menu: 'Configuration', item: 'Journaux', path: '/comptabilite/journaux', marker: 'JOURNAL' },
  { name: 'Paiements', menu: 'Traitements', item: 'Paiements', path: '/comptabilite/paiements', marker: 'PAIEMENT' },
];

const rowsFor = (pathname, context) => {
  if (pathname.endsWith('/compta/frameworks/')) return [{ id: 1, code: 'SYS', name: `Référentiel ${context}` }];
  if (pathname.endsWith('/compta/accounts/')) return [{ id: 11, code: `401-${context}`, name: `COMPTE_${context}_SECRET`, framework: 1, active: true }];
  if (pathname.endsWith('/compta/types/')) return [{ id: 31, code: 'payable', name: `Type ${context}`, framework: 1, active: true }];
  if (pathname.endsWith('/compta/groups/')) return [{ id: 21, code: '40', name: `Groupe ${context}`, framework: 1, active: true }];
  if (pathname.endsWith('/compta/journals/')) return [{ id: 41, code: `ACH-${context}`, name: `JOURNAL_${context}_SECRET`, type: 'purchase', active: true }];
  if (pathname.endsWith('/compta/journal-types/')) return [{ id: 1, code: 'purchase', name: 'Achats' }];
  if (pathname.endsWith('/compta/payments/')) return [{ id: 91, name: `PAIEMENT_${context}_SECRET`, payment_type: 'inbound', state: 'posted', amount: 100, payment_date: '2026-08-01' }];
  return [];
};

const indexContext = (request) => {
  const authorization = request.headers().authorization || '';
  const entityId = request.headers()['x-entity-id'] || '';
  const url = new URL(request.url());
  const companyId = url.searchParams.get('company') || url.searchParams.get('company_id') || entityId;
  return authorization.includes('token-user-B') || String(companyId) === '22' ? 'B' : 'A';
};

test.describe.configure({ timeout: 120000 });

for (const switchKind of ['utilisateur', 'entité']) {
  for (const scenario of cases) {
    test(`${switchKind} A→B sans flash de données sur ${scenario.name}`, async ({ page }) => {
      const leakedAData = [];
      const secretMarkers = cases.map(({ marker }) => `${marker}_A_SECRET`);
      await page.addInitScript((markers) => {
        localStorage.setItem('access_token', 'token-user-A-123');
        localStorage.setItem('user_data', JSON.stringify({ id: 'user-A', username: 'User A', company_id: 11 }));
        localStorage.setItem('currentEntite', JSON.stringify({ id: 11, raison_sociale: 'Entité A', statut: true, currency_detail: { code: 'XOF' } }));
        localStorage.setItem('entiteActive', '11');
        localStorage.setItem('erp_language', 'fr_FR');
        window.__isolationWatch = false;
        window.__isolationTarget = '';
        window.__isolationLeaks = [];
        new MutationObserver(() => {
          if (!window.__isolationWatch || window.location.pathname !== window.__isolationTarget) return;
          const text = document.querySelector('main')?.innerText || '';
          for (const marker of markers) {
            if (text.includes(marker) && !window.__isolationLeaks.includes(marker)) window.__isolationLeaks.push(marker);
          }
        }).observe(document, { childList: true, subtree: true, characterData: true });
      }, secretMarkers);

      await page.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (!url.pathname.includes('/api/')) return route.continue();
        if (url.pathname.endsWith('/security/me/')) return route.fulfill({ json: { user: { id: 1, is_superuser: true }, permissions: {} } });
        if (url.pathname.endsWith('/entites/')) {
          const userB = (route.request().headers().authorization || '').includes('token-user-B');
          return route.fulfill({ json: { count: userB ? 1 : 2, results: userB
            ? [{ id: 11, raison_sociale: 'Entité A', statut: true, currency_detail: { code: 'XOF' } }]
            : [
              { id: 11, raison_sociale: 'Entité A', statut: true, currency_detail: { code: 'XOF' } },
              { id: 22, raison_sociale: 'Entité B', statut: true, currency_detail: { code: 'XOF' } },
            ] } });
        }
        if (url.pathname.endsWith('/auth/jwt/create/')) {
          const credentials = route.request().postDataJSON();
          const userB = credentials.email === 'user-b@example.test';
          return route.fulfill({ json: {
            access: userB ? 'token-user-B-456' : 'token-user-A-123',
            refresh: 'test-refresh-token',
            user: { id: userB ? 'user-B' : 'user-A', username: userB ? 'User B' : 'User A', email: credentials.email, company_id: 11, entite_active: 11 },
          } });
        }
        const rows = rowsFor(url.pathname, indexContext(route.request()));
        return route.fulfill({ json: { count: rows.length, results: rows } });
      });

      const openIndex = async () => {
        await page.locator('.somane-global-header__module-trigger').click();
        await page.locator('#somane-module-menu').getByRole('button', { name: 'Comptabilité', exact: true }).click();
        await expect(page).toHaveURL(/\/comptabilite\/dashboard$/);
        await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.menu }).click();
        await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.item, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`${scenario.path.replaceAll('/', '\\/')}$`));
        await expect(page.locator('[data-index-contract]')).toBeVisible();
      };

      await page.goto('/comptabilite/dashboard');
      await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
      await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.menu }).click();
      await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: scenario.item, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${scenario.path.replaceAll('/', '\\/')}$`));
      await expect(page.getByText(`${scenario.marker}_A_SECRET`, { exact: true })).toBeVisible();

      await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Tableau de bord' }).click();
      await expect(page).toHaveURL(/\/comptabilite\/dashboard$/);
      await page.evaluate((target) => {
        window.__isolationWatch = true;
        window.__isolationTarget = target;
      }, scenario.path);

      if (switchKind === 'utilisateur') {
        await page.getByRole('button', { name: 'Ouvrir le menu utilisateur' }).click();
        await page.getByRole('button', { name: 'Se déconnecter' }).click();
        await expect(page).toHaveURL(/\/login$/);
        await page.getByLabel('Adresse email').fill('user-b@example.test');
        await page.locator('input[type="password"]').fill('e2e-password');
        await page.getByRole('button', { name: 'Connexion' }).click();
        await expect(page).toHaveURL(/\/dashboard$/);
      } else {
        await page.getByRole('button', { name: 'Entité active : Entité A' }).click();
        await page.getByRole('button', { name: 'Entité B', exact: true }).click();
        await expect(page).toHaveURL(/\/dashboard$/);
      }

      await openIndex();
      await expect(page.getByText(`${scenario.marker}_B_SECRET`, { exact: true })).toBeVisible();
      await expect(page.getByText(`${scenario.marker}_A_SECRET`, { exact: true })).toHaveCount(0);
      leakedAData.push(...await page.evaluate(() => window.__isolationLeaks));
      expect(leakedAData).toEqual([]);
    });
  }
}
