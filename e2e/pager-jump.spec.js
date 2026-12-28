const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

test('le pager saute à une ligne ou une plage sur Pièces et Comptes', async ({ page }, testInfo) => {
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

  for (const [route, row, range, expected] of [
    ['/comptabilite/pieces', '20', '16-30', /16[–-]30 sur 31/],
    ['/comptabilite/accounts', '60', '51-75', /51[–-]75 sur/],
  ]) {
    await page.goto(route);
    const pager = page.getByRole('button', { name: /Cliquer pour saisir une ligne ou une plage/ });
    await expect(pager).toBeVisible({ timeout: 15000 });
    await pager.click();
    const input = page.getByRole('textbox', { name: 'Aller à une ligne ou une plage' });
    await input.fill(row);
    await input.press('Enter');
    await expect(page.getByRole('button', { name: /Pagination :/ })).toContainText(expected);
    await page.getByRole('button', { name: /Cliquer pour saisir une ligne ou une plage/ }).click();
    await page.getByRole('textbox', { name: 'Aller à une ligne ou une plage' }).fill(range);
    await page.getByRole('textbox', { name: 'Aller à une ligne ou une plage' }).press('Enter');
    await expect(page.getByRole('button', { name: /Pagination :/ })).toContainText(expected);
    if (route.endsWith('/pieces')) {
      const currentPager = page.getByRole('button', { name: /Cliquer pour saisir une ligne ou une plage/ });
      const currentLabel = await currentPager.innerText();
      for (const invalid of ['999', 'abc']) {
        await currentPager.click();
        const invalidInput = page.getByRole('textbox', { name: 'Aller à une ligne ou une plage' });
        await invalidInput.fill(invalid);
        await invalidInput.press('Enter');
        await expect(page.getByRole('button', { name: /Cliquer pour saisir une ligne ou une plage/ })).toHaveText(currentLabel);
      }
      await page.screenshot({ path: testInfo.outputPath('pieces-pager-jump.png') });
    }
  }
});
