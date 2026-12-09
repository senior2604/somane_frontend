const { test, expect } = require('@playwright/test');

const paymentCacheKey = (userId, entityId) => (
  `somane:business-cache:v1:${encodeURIComponent(userId)}:${encodeURIComponent(entityId)}:payments:list`
);

const payment = (name) => ({
  id: name,
  name,
  payment_date: '2026-08-06',
  payment_type: 'inbound',
  amount: 1250,
  state: 'posted',
  partner_name: 'Partenaire test',
  journal_name: 'Journal test',
  currency_code: 'XOF',
});

const mockAppApi = async (page, paymentRows, { paymentDelay = 0, paymentGate } = {}) => {
  let paymentRequestCount = 0;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/compta/payments/')) {
      paymentGate?.started();
      if (paymentGate) await paymentGate.response;
      if (paymentDelay) await new Promise((resolve) => setTimeout(resolve, paymentDelay));
      const rows = typeof paymentRows === 'function'
        ? paymentRows(paymentRequestCount++)
        : paymentRows;
      await route.fulfill({ json: { count: rows.length, results: rows } });
      return;
    }
    if (url.pathname.endsWith('/security/me/')) {
      const token = route.request().headers().authorization?.replace(/^Bearer\s+/i, '');
      const id = token === 'playwright-cache-isolation-token' ? 'user-7'
        : token === 'playwright-user-a-token' ? 'user-A'
          : token === 'playwright-user-b-token' ? 'user-B' : 2;
      await route.fulfill({ json: { user: { id, is_superuser: true }, permissions: {} } });
      return;
    }
    if (url.pathname.endsWith('/auth/users/me/')) {
      const token = route.request().headers().authorization?.replace(/^Bearer\s+/i, '');
      const id = token === 'playwright-cache-isolation-token' ? 'user-7'
        : token === 'playwright-user-a-token' ? 'user-A'
          : token === 'playwright-user-b-token' ? 'user-B' : 2;
      await route.fulfill({ json: { id, username: 'Test' } });
      return;
    }
    if (url.pathname.includes('/api/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
      return;
    }
    await route.continue();
  });
};

test('isole les caches Paiements entre entités sans flash des données précédentes', async ({ page }) => {
  const secret = 'CACHE_ENTITE_A_NE_PAS_AFFICHER';
  let signalPaymentRequest;
  let releasePaymentRequest;
  const paymentRequestStarted = new Promise((resolve) => { signalPaymentRequest = resolve; });
  const paymentResponse = new Promise((resolve) => { releasePaymentRequest = resolve; });
  await page.addInitScript(({ cacheKey }) => {
    localStorage.setItem('access_token', 'playwright-cache-isolation-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-7', username: 'Test', company_id: 'entity-B' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-B', raison_sociale: 'Entité B' }));
    localStorage.setItem('entiteActive', 'entity-B');
    localStorage.setItem('erp_language', 'fr_FR');
    sessionStorage.setItem(cacheKey, JSON.stringify({ rows: [{ id: 'A', name: 'CACHE_ENTITE_A_NE_PAS_AFFICHER' }], savedAt: Date.now() }));
    sessionStorage.setItem('somane:payments:list-cache:v2', JSON.stringify({ rows: [{ id: 'legacy-A', name: 'CACHE_ENTITE_A_NE_PAS_AFFICHER' }], savedAt: Date.now() }));
  }, { cacheKey: paymentCacheKey('user-7', 'entity-A') });
  await mockAppApi(page, [payment('PAIEMENT_ENTITE_B')], {
    paymentGate: { started: signalPaymentRequest, response: paymentResponse },
  });

  await page.goto('/comptabilite/paiements');
  await paymentRequestStarted;
  await page.waitForTimeout(100);
  await expect(page.getByText(secret)).toHaveCount(0);
  await expect(page.getByText('PAIEMENT_ENTITE_B')).toHaveCount(0);
  releasePaymentRequest();
  await expect(page.getByText('PAIEMENT_ENTITE_B')).toBeVisible();
  await expect(page.getByText(secret)).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => sessionStorage.getItem(key), paymentCacheKey('user-7', 'entity-A'))).not.toBeNull();
});

test('la déconnexion efface les données de A avant la session B dans le même onglet', async ({ page }) => {
  const secret = 'CACHE_UTILISATEUR_A_NE_PAS_AFFICHER';
  const userACacheKey = paymentCacheKey('user-A', 'entity-A');
  await page.addInitScript(({ cacheKey }) => {
    localStorage.setItem('access_token', 'playwright-user-a-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A', username: 'User A', company_id: 'entity-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A', raison_sociale: 'Entité A' }));
    localStorage.setItem('entiteActive', 'entity-A');
    localStorage.setItem('erp_language', 'fr_FR');
    sessionStorage.setItem(cacheKey, JSON.stringify({ rows: [{ id: 'A', name: 'CACHE_UTILISATEUR_A_NE_PAS_AFFICHER' }], savedAt: Date.now() }));
  }, { cacheKey: userACacheKey });
  await mockAppApi(page, (requestNumber) => [payment(
    requestNumber === 0 ? 'PAIEMENT_UTILISATEUR_A' : 'PAIEMENT_UTILISATEUR_B',
  )]);

  await page.goto('/comptabilite/paiements');
  await expect(page.getByText('PAIEMENT_UTILISATEUR_A')).toBeVisible();
  await page.getByRole('button', { name: 'Ouvrir le menu utilisateur' }).evaluate((button) => button.click());
  await page.getByRole('button', { name: 'Se déconnecter' }).evaluate((button) => button.click());
  await expect(page).toHaveURL(/\/login$/);
  await expect.poll(() => page.evaluate((key) => sessionStorage.getItem(key), userACacheKey)).toBeNull();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('access_token'))).toBeNull();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('erp_language'))).toBe('fr_FR');

  await page.evaluate(() => {
    localStorage.setItem('access_token', 'playwright-user-b-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-B', username: 'User B', company_id: 'entity-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A', raison_sociale: 'Entité A' }));
    localStorage.setItem('entiteActive', 'entity-A');
  });
  await page.goto('/comptabilite/paiements');
  await expect(page.getByText('PAIEMENT_UTILISATEUR_A')).toHaveCount(0);
  await expect(page.getByText(secret)).toHaveCount(0);
  await expect(page.getByText('PAIEMENT_UTILISATEUR_B')).toBeVisible();
});
