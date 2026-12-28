/* eslint-disable jest/valid-title, jest/no-conditional-expect, testing-library/prefer-screen-queries */
const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

async function signIn(page) {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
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
}

test('les menus Actions des formulaires gardent un nom accessible et le gap système', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await signIn(page);

  for (const [route, fileName, hasMenu] of [
    ['/comptabilite/pieces/create', 'actions-piece.png', true],
    ['/comptabilite/paiements/create', 'actions-payment.png', true],
    ['/partners/create', 'actions-partner.png', true],
    ['/comptabilite/accounts/new', 'actions-account.png', true],
    ['/comptabilite/journaux/create', 'actions-journal.png', true],
    ['/comptabilite/groups/new', 'actions-group-create.png', false],
  ]) {
    await page.goto(route);
    const actions = page.locator('.somane-form-base-actions');
    const trigger = actions.locator('button.somane-form-actions-trigger[aria-label="Actions"]');
    const save = actions.locator('button[aria-label="Enregistrer"]');
    const close = actions.locator('button[aria-label="Quitter la page"]');
    await expect(trigger).toBeVisible({ timeout: 20000 });
    await expect(save).toBeVisible();
    await expect(close).toBeVisible();
    if (hasMenu) await expect(trigger).toBeEnabled();
    else await expect(trigger).toBeDisabled();

    const triggerBox = await trigger.boundingBox();
    const iconBox = await trigger.locator('svg').boundingBox();
    expect(Math.abs((iconBox.x + iconBox.width / 2) - (triggerBox.x + triggerBox.width / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs((iconBox.y + iconBox.height / 2) - (triggerBox.y + triggerBox.height / 2))).toBeLessThanOrEqual(1);

    const coreActionOrder = await actions.locator('button').evaluateAll((buttons) =>
      buttons.slice(0, 3).map((button) => button.getAttribute('aria-label')),
    );
    expect(coreActionOrder).toEqual(['Actions', 'Enregistrer', 'Quitter la page']);

    if (route === '/comptabilite/pieces/create') {
      const relatedAction = page.getByRole('button', { name: /Ecritures comptables/i });
      await expect(relatedAction).toBeVisible();
      expect(await relatedAction.evaluate((button) => button.closest('.somane-form-extra-actions') !== null)).toBe(true);
      expect(await relatedAction.evaluate((button) => button.closest('.somane-form-base-actions'))).toBeNull();
      const actionBox = await relatedAction.boundingBox();
      expect(actionBox.x + actionBox.width).toBeLessThan((await trigger.boundingBox()).x);
    }

    const gap = await actions.evaluate((element) => {
      document.documentElement.dataset.density = 'standard';
      document.documentElement.style.setProperty('--somane-user-spacing-scale', '1');
      return Number.parseFloat(getComputedStyle(element).columnGap);
    });
    expect(gap).toBe(8);
    await page.screenshot({ path: testInfo.outputPath(fileName) });
  }
});

test('les formulaires neufs Partenaire, Compte et Pièce affichent Nouveau sous le titre du module', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await signIn(page);

  for (const [route, moduleTitle, screenshot] of [
    ['/comptabilite/pieces/create', 'Pièces comptables', 'piece-new.png'],
    ['/partners/create', 'Partenaires', 'partner-new.png'],
    ['/comptabilite/accounts/new', 'Comptes comptables', 'account-new.png'],
  ]) {
    await page.goto(route);
    const identity = page.locator('.somane-form-header-identity');
    await expect(identity).toHaveText('Nouveau', { timeout: 20000 });
    const title = page.locator('.somane-form-header-module');
    await expect(title).toBeVisible();
    await expect(title).toHaveText(moduleTitle);
    await expect(page.locator('.somane-breadcrumb')).toHaveCount(0);
    await expect(title).toHaveCSS('cursor', 'pointer');
    const moduleBox = await title.boundingBox();
    const identityBox = await identity.boundingBox();
    expect(identityBox.y).toBeGreaterThan(moduleBox.y);
    await page.screenshot({ path: testInfo.outputPath(screenshot) });
    if (route === '/partners/create') {
      await title.click();
      await expect(page).toHaveURL(/\/partners(?:\?.*)?$/);
    }
  }
});

test('les pièces enregistrées distinguent brouillon et numéro comptabilisé dans l’en-tête', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await signIn(page);
  await page.goto('/comptabilite/pieces');
  const rows = page.locator('.somane-list-table__row');
  await expect(rows.first()).toBeVisible({ timeout: 20000 });

  for (const [state, expected] of [
    ['Brouillon', /^Brouillon(?:\s+\S.*)?$/],
    ['Comptabilisé', /^(?!.*·\s*(?:Comptabilisé|Brouillon)).+$/],
  ]) {
    const row = rows.filter({ hasText: state }).first();
    test.skip(!(await row.count()), `Aucune pièce ${state.toLowerCase()} disponible dans les données E2E.`);
    await row.click();
    await expect(page).toHaveURL(/\/comptabilite\/pieces\/\d+/);
    const identity = page.locator('.somane-form-header-identity');
    await expect(identity).toHaveText(expected, { timeout: 20000 });
    await page.screenshot({ path: testInfo.outputPath(`piece-${state.toLowerCase()}.png`) });
    await page.goto('/comptabilite/pieces');
    await expect(rows.first()).toBeVisible({ timeout: 20000 });
  }
});

test('un paiement validé affiche seulement son numéro officiel', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await signIn(page);
  await page.goto('/comptabilite/paiements');
  const row = page.locator('.somane-list-table__row').filter({ hasText: 'BNK/PAY/26/00001' }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  await row.click();
  await expect(page).toHaveURL(/\/comptabilite\/paiements\/\d+/);
  await expect(page.locator('.somane-form-header-identity')).toHaveText('BNK/PAY/26/00001', { timeout: 20000 });
  const actions = page.locator('.somane-form-base-actions').first();
  await expect(actions.locator('button[aria-label="Actions"]')).toBeVisible();
  await expect(actions.locator('button[aria-label="Enregistrer"]')).toBeDisabled();
  await expect(actions.locator('button[aria-label="Quitter la page"]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('payment-validated.png') });
});
