const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;
const sizes = [12, 16, 22];

test('liste Pièces et Comptes gardent leurs titres et en-têtes lisibles selon la taille de base', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Connexion', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/, { timeout: 15000 });

  if (new URL(page.url()).pathname === '/select-entite') {
    await page.getByRole('button', { name: 'Sélectionner', exact: true }).first().click();
    await expect(page).not.toHaveURL(/\/select-entite$/);
    await page.waitForTimeout(800);
  }

  for (const route of ['/comptabilite/pieces', '/comptabilite/accounts', '/comptabilite/partenaires']) {
    await page.goto(route);
    const title = page.locator('.somane-list-title-row h1').first();
    await expect(title).toBeVisible({ timeout: 15000 });

    for (const size of sizes) {
      await page.evaluate((fontSize) => {
        const root = document.documentElement;
        root.style.setProperty('--somane-root-font-size', `${fontSize}px`);
        [
          '--somane-title-scale',
          '--somane-label-scale',
          '--somane-help-scale',
          '--somane-table-scale',
          '--somane-menu-scale',
          '--somane-button-scale',
        ].forEach((token) => root.style.setProperty(token, '1'));
      }, size);

      await expect.poll(() => title.evaluate((element) => (
        element.scrollWidth <= element.clientWidth + 1
        && getComputedStyle(element).whiteSpace === 'normal'
      ))).toBe(true);
      if (size === 16) {
        const titleFitsOneLine = await title.evaluate((element) => (
          element.getBoundingClientRect().height <= Number.parseFloat(getComputedStyle(element).lineHeight) + 1
        ));
        expect(titleFitsOneLine, `${route} titre sur plusieurs lignes à la taille par défaut`).toBe(true);
      }

      const headerLabels = page.locator('.somane-list-table__heading-label');
      await expect(headerLabels.first()).toBeVisible({ timeout: 15000 });
      const labelMeasurements = await headerLabels.evaluateAll((labels) => labels.map((element) => {
        const style = getComputedStyle(element);
        return {
          label: element.textContent.trim(),
          whiteSpace: style.whiteSpace,
          textOverflow: style.textOverflow,
          width: element.clientWidth,
          scrollWidth: element.scrollWidth,
          height: element.clientHeight,
          scrollHeight: element.scrollHeight,
        };
      }));
      const labelsFit = labelMeasurements.every(({ whiteSpace, textOverflow, width, scrollWidth, height, scrollHeight }) => (
        width <= 0 || (whiteSpace === 'normal' && textOverflow === 'clip'
          && (size === 22 || scrollHeight <= height + 1)
          && (size === 22 || scrollWidth <= width + 1))
      ));
      expect(labelsFit, `${route} en-têtes tronqués à ${size}px: ${JSON.stringify(labelMeasurements)}`).toBe(true);
      if (size === 16) {
        const headerMeasurements = await headerLabels.evaluateAll((labels) => labels.map((element) => ({
          label: element.textContent.trim(),
          lineCount: (() => {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            const textNode = walker.nextNode();
            const range = document.createRange();
            if (!textNode) return 0;
            range.selectNodeContents(textNode);
            return range.getClientRects().length;
          })(),
          width: element.clientWidth,
          scrollWidth: element.scrollWidth,
        })));
        const headersFitOneLine = headerMeasurements.every(({ lineCount, width }) => width <= 0 || lineCount <= 1);
        expect(headersFitOneLine, `${route} en-têtes multi-lignes à 16px: ${JSON.stringify(headerMeasurements)}`).toBe(true);
      }

      if (route.endsWith('/pieces') && size === 16) {
        const longReference = page.locator('.somane-list-table__cell').filter({ hasText: 'Amortissement 2006' }).first();
        await expect(longReference).toBeVisible();
        await expect(longReference.locator('.somane-list-table__cell-content--wrap')).toBeVisible();
        expect(await longReference.innerText()).toContain('Amortissement 2006');
        const wrappedCell = longReference.locator('.somane-list-table__cell-content--wrap');
        expect(await wrappedCell.evaluate((element) => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
        await expect(page.locator('.somane-list-table__heading-label').filter({ hasText: 'Nom du journal' }).first()).toBeVisible();
        await expect(page.locator('.somane-list-table__heading-label').filter({ hasText: 'Référence' }).first()).toBeVisible();
        await expect(page.locator('.somane-list-table__heading-label').filter({ hasText: 'Partenaire' }).first()).toBeVisible();
      }
      if (size === 16) {
        await page.screenshot({ path: testInfo.outputPath(`${route.split('/').pop()}-typography-16.png`) });
      }
    }
  }
});
