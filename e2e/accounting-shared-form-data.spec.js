const { test, expect } = require('@playwright/test');

test('Paiements: le loader racine et la page partagent une lecture initiale', async ({ page }) => {
  const paymentRequests = [];
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-accounting-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 73, username: 'e2e' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 41, raison_sociale: 'Entité test' }));
    localStorage.setItem('entiteActive', '41');
    localStorage.setItem('erp_language', 'fr_FR');
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('/compta/payments/')) paymentRequests.push(url.href);
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/compta/payments/')) {
      await route.fulfill({ json: { count: 1, results: [{
        id: 4101, name: 'PAYMENT_SHARED_QUERY', payment_date: '2026-08-06',
        payment_type: 'inbound', amount: 1250, state: 'posted', currency_code: 'XOF',
      }] } });
      return;
    }
    if (url.pathname.endsWith('/security/me/')) {
      await route.fulfill({ json: { user: { id: 73 }, permissions: {} } });
      return;
    }
    if (url.pathname.includes('/api/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
      return;
    }
    await route.continue();
  });

  await page.goto('/comptabilite/paiements');
  await expect(page.getByRole('heading', { name: 'Paiements' })).toBeVisible();
  await expect(page.getByText('PAYMENT_SHARED_QUERY')).toBeVisible();
  expect(paymentRequests).toHaveLength(1);
});
