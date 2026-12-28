const { test, expect } = require('@playwright/test');

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;
const indexes = [
  { route: '/comptabilite/pieces', columns: ['Référence', 'Partenaire'] },
  { route: '/comptabilite/accounts', column: 'Compte parent' },
  { route: '/comptabilite/partenaires', column: 'Partenaire' },
];

test('après hard refresh, le redimensionnement tient dans le viewport et aligne les index', async ({ page }, testInfo) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  test.setTimeout(120000);
  const consoleErrors = [];
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`console: ${message.text()}`);
  });
  const measurements = [];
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

  for (const { route, column, columns = [column] } of indexes) {
    for (const size of [16, 22]) {
      for (const name of columns) {
      await page.goto(route);
      await expect(page.locator('.somane-list-table-scroll')).toBeVisible({ timeout: 20000 });
      await page.evaluate(() => {
        Object.keys(sessionStorage).filter((key) => key.includes('unified-index')).forEach((key) => sessionStorage.removeItem(key));
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      const header = page.locator('.shrink-0.overflow-hidden .somane-list-table__heading').filter({ hasText: name }).first();
      await expect(header, `${route} doit rendre la colonne ${name}`).toBeVisible({ timeout: 20000 });
      const handle = page.getByRole('button', { name: `Redimensionner ${name}`, exact: true });
      await page.evaluate((fontSize) => {
        document.documentElement.style.setProperty('--somane-root-font-size', `${fontSize}px`);
        for (const token of ['--somane-title-scale', '--somane-label-scale', '--somane-table-scale', '--somane-button-scale']) {
          document.documentElement.style.setProperty(token, '1');
        }
      }, size);
      await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--somane-root-font-size'))).toBe(`${size}px`);
      await page.waitForTimeout(100);
      const initialWidth = await header.evaluate((element) => element.getBoundingClientRect().width);
      const initialSort = await header.getAttribute('aria-sort');
      const handleBox = await handle.boundingBox();
      expect(handleBox?.width).toBeGreaterThan(0);

      await page.screenshot({ path: testInfo.outputPath(`resize-${route.replaceAll('/', '-')}-${name.replaceAll(' ', '-')}-${size}-before.png`) });
      await handle.click();
      await expect(header).toHaveAttribute('aria-sort', initialSort || '');

      const dragStartX = handleBox.x + handleBox.width / 2;
      const dragY = handleBox.y + handleBox.height / 2;
      await page.mouse.move(dragStartX, dragY);
      await page.mouse.down();
      await page.mouse.move(dragStartX + 100, dragY, { steps: 8 });
      await page.mouse.up();
      await expect.poll(async () => {
        const current = await header.evaluate((element) => element.getBoundingClientRect().width);
        return current - initialWidth;
      }).toBeGreaterThan(5);
      await expect(header).toHaveAttribute('aria-sort', initialSort || '');
      const layout = await page.evaluate(() => {
        const scroll = document.querySelector('.somane-list-table-scroll');
        const visibleHeader = document.querySelector('.shrink-0.overflow-hidden .somane-list-table__header');
        const headerCells = Array.from(visibleHeader?.children || []);
        const firstRowCells = Array.from(document.querySelectorAll('.somane-list-table__row:first-child > td'));
        return {
          viewportWidth: scroll?.clientWidth || 0,
          tableWidth: scroll?.querySelector('table')?.getBoundingClientRect().width || 0,
          scrollWidth: scroll?.scrollWidth || 0,
          aligned: headerCells.length === firstRowCells.length && headerCells.every((cell, index) => {
            const headerRect = cell.getBoundingClientRect();
            const bodyRect = firstRowCells[index]?.getBoundingClientRect();
            return bodyRect && Math.abs(headerRect.left - bodyRect.left) <= 1
              && Math.abs(headerRect.right - bodyRect.right) <= 1;
          }),
        };
      });
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth + 1);
      expect(Math.abs(layout.tableWidth - layout.viewportWidth)).toBeLessThanOrEqual(1);
      expect(layout.aligned, `${route} en-têtes et cellules doivent partager les mêmes bordures`).toBe(true);
      const finalWidth = await header.evaluate((element) => element.getBoundingClientRect().width);
      measurements.push({ route, column: name, fontSize: size, initialWidth, finalWidth, delta: finalWidth - initialWidth, ...layout });
      await page.screenshot({ path: testInfo.outputPath(`resize-${route.replaceAll('/', '-')}-${name.replaceAll(' ', '-')}-${size}-after.png`) });

      const nextSort = initialSort === 'ascending' ? 'descending' : initialSort === 'descending' ? 'none' : 'ascending';
      await header.getByRole('button', { name: /Trier|Annuler le tri/ }).click();
      await expect(header).toHaveAttribute('aria-sort', nextSort);
      const columnsMenuButton = page.locator('.somane-list-table__columns-button');
      await expect(columnsMenuButton).toHaveCount(1);
      await columnsMenuButton.click();
      await page.getByText('Reinitialiser la largeur des colonnes', { exact: true }).click();
      await expect.poll(() => header.evaluate((element) => element.getBoundingClientRect().width)).toBeLessThanOrEqual(initialWidth + 1);
      }
    }
  }

  await testInfo.attach('column-resize-measurements.json', {
    body: Buffer.from(JSON.stringify({ measurements, consoleErrors }, null, 2)),
    contentType: 'application/json',
  });
  expect(consoleErrors, 'aucune erreur console ne doit survenir pendant le test').toEqual([]);
});

test('réduire Partenaire redistribue l’espace à HT sans scroll', async ({ page }, testInfo) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  test.setTimeout(90000);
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

  for (const size of [16, 22]) {
    await page.goto('/comptabilite/pieces');
    await expect(page.locator('.somane-list-table-scroll')).toBeVisible({ timeout: 20000 });
    await page.evaluate(() => {
      Object.keys(sessionStorage).filter((key) => key.includes('unified-index')).forEach((key) => sessionStorage.removeItem(key));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.somane-list-table-scroll')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.somane-list-table__row').first()).toBeVisible({ timeout: 20000 });
    await page.evaluate((fontSize) => {
      document.documentElement.style.setProperty('--somane-root-font-size', `${fontSize}px`);
      for (const token of ['--somane-title-scale', '--somane-label-scale', '--somane-table-scale', '--somane-button-scale']) {
        document.documentElement.style.setProperty(token, '1');
      }
    }, size);
    await page.waitForTimeout(250);
    const partnerHeader = page.locator('.shrink-0.overflow-hidden .somane-list-table__heading').filter({ hasText: 'Partenaire' }).first();
    const amountHeader = page.locator('.shrink-0.overflow-hidden .somane-list-table__heading').filter({ hasText: 'HT' }).first();
    await expect(partnerHeader).toBeVisible();
    await expect(amountHeader).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`reduce-partner-${size}-before.png`) });
    await page.waitForTimeout(100);
    const partnerHandleBox = await page.getByRole('button', { name: 'Redimensionner Partenaire', exact: true }).boundingBox();
    const partnerInitialWidth = await partnerHeader.evaluate((element) => element.getBoundingClientRect().width);
    const amountInitialWidth = await amountHeader.evaluate((element) => element.getBoundingClientRect().width);
    expect(partnerHandleBox).not.toBeNull();
    const startX = partnerHandleBox.x + partnerHandleBox.width / 2;
    const y = partnerHandleBox.y + partnerHandleBox.height / 2;
    await page.mouse.move(startX, y);
    await page.mouse.down();
    await page.mouse.move(startX - 100, y, { steps: 8 });
    await page.mouse.up();
    const partnerFinalWidth = await partnerHeader.evaluate((element) => element.getBoundingClientRect().width);
    const amountFinalWidth = await amountHeader.evaluate((element) => element.getBoundingClientRect().width);
    const columnWidthSnapshot = await page.locator('.shrink-0.overflow-hidden .somane-list-table__heading').evaluateAll((headers) => headers.map((header) => ({ label: header.innerText, width: header.getBoundingClientRect().width, styleWidth: header.style.width })));
    expect(partnerInitialWidth - partnerFinalWidth, `Partenaire doit réellement perdre de la largeur (${partnerInitialWidth.toFixed(1)} → ${partnerFinalWidth.toFixed(1)})`).toBeGreaterThan(5);
    expect(amountFinalWidth - amountInitialWidth, `HT doit récupérer de la largeur (HT ${amountInitialWidth.toFixed(1)} → ${amountFinalWidth.toFixed(1)}, colonnes ${JSON.stringify(columnWidthSnapshot)})`).toBeGreaterThan(5);
    const amountFit = await page.locator('td[data-label="HT"] > div').evaluateAll((cells) => cells
      .filter((cell) => cell.textContent.trim())
      .map((cell) => ({ text: cell.textContent.trim(), clipped: cell.scrollWidth > cell.clientWidth + 1 })));
    expect(amountFit.some(({ clipped }) => !clipped), 'au moins un montant HT doit être intégralement visible').toBe(true);
    const scroll = page.locator('.somane-list-table-scroll');
    const layout = await scroll.evaluate((element) => ({ viewportWidth: element.clientWidth, tableWidth: element.querySelector('table').getBoundingClientRect().width, scrollWidth: element.scrollWidth }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth + 1);
    expect(Math.abs(layout.tableWidth - layout.viewportWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`reduce-partner-${size}-after.png`) });
  }
});

test('diagnostique la séparation des en-têtes Date comptable et N° Pièce', async ({ page }, testInfo) => {
  test.skip(!email || !password, 'Identifiants E2E absents du fichier local .env.e2e.');
  test.setTimeout(90000);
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
  await page.goto('/comptabilite/pieces');
  await expect(page.locator('.somane-list-table__row').first()).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    Object.keys(sessionStorage).filter((key) => key.includes('unified-index')).forEach((key) => sessionStorage.removeItem(key));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.somane-list-table__row').first()).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--somane-root-font-size', '16px');
    for (const token of ['--somane-title-scale', '--somane-label-scale', '--somane-table-scale', '--somane-button-scale']) {
      document.documentElement.style.setProperty(token, '1');
    }
  });
  await page.waitForTimeout(250);
  const measure = async () => page.evaluate(() => {
    const headers = Array.from(document.querySelectorAll('.shrink-0.overflow-hidden .somane-list-table__heading'));
    const date = headers.find((cell) => cell.querySelector('.somane-list-table__heading-label')?.textContent.includes('Date comptable'));
    const number = headers.find((cell) => cell.querySelector('.somane-list-table__heading-label')?.textContent.includes('N° Pièce'));
    const details = (cell) => {
      const label = cell?.querySelector('.somane-list-table__heading-label');
      const range = document.createRange();
      if (label) range.selectNodeContents(label);
      const rects = label ? Array.from(range.getClientRects()).map((rect) => ({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom })) : [];
      return {
        cell: cell && { left: cell.getBoundingClientRect().left, right: cell.getBoundingClientRect().right, width: cell.getBoundingClientRect().width },
        label: label && { left: label.getBoundingClientRect().left, right: label.getBoundingClientRect().right, width: label.getBoundingClientRect().width, scrollWidth: label.scrollWidth, clientWidth: label.clientWidth },
        button: (() => { const item = cell?.querySelector('.somane-list-table__sort-button'); const rect = item?.getBoundingClientRect(); return rect && { left: rect.left, right: rect.right, width: rect.width, overflow: getComputedStyle(item).overflow }; })(),
        textRects: rects,
      };
    };
    const headerCells = Array.from(document.querySelector('.shrink-0.overflow-hidden .somane-list-table__header')?.children || []);
    const bodyCells = Array.from(document.querySelectorAll('.somane-list-table__row:first-child > td'));
    const scroll = document.querySelector('.somane-list-table-scroll');
    return {
      date: details(date),
      number: details(number),
      layout: {
        viewportWidth: scroll?.clientWidth || 0,
        tableWidth: scroll?.querySelector('table')?.getBoundingClientRect().width || 0,
        scrollWidth: scroll?.scrollWidth || 0,
        aligned: headerCells.length === bodyCells.length && headerCells.every((cell, index) => {
          const head = cell.getBoundingClientRect();
          const body = bodyCells[index]?.getBoundingClientRect();
          return body && Math.abs(head.left - body.left) <= 1 && Math.abs(head.right - body.right) <= 1;
        }),
      },
    };
  });
  const before = await measure();
  await page.screenshot({ path: testInfo.outputPath('date-number-16-before.png') });
  for (const label of ['Date comptable', 'N° Pièce']) {
    const handle = await page.getByRole('button', { name: `Redimensionner ${label}`, exact: true }).boundingBox();
    expect(handle).not.toBeNull();
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 500, y, { steps: 8 });
    await page.mouse.up();
  }
  const after = await measure();
  await page.screenshot({ path: testInfo.outputPath('date-number-16-after.png') });
  await testInfo.attach('date-number-measurements.json', { body: Buffer.from(JSON.stringify({ before, after }, null, 2)), contentType: 'application/json' });
  console.log('DATE/NUMBER HEADER MEASUREMENTS', JSON.stringify({ before, after }));
  expect(after.date.cell.right).toBeLessThanOrEqual(after.number.cell.left + 1);
  expect(after.date.cell.width).toBeGreaterThanOrEqual(144);
  expect(after.number.cell.width).toBeGreaterThanOrEqual(96);
  expect(after.date.button.right).toBeLessThanOrEqual(after.date.cell.right + 1);
  expect(after.number.button.right).toBeLessThanOrEqual(after.number.cell.right + 1);
  expect(after.layout.scrollWidth).toBeLessThanOrEqual(after.layout.viewportWidth + 1);
  expect(after.layout.aligned).toBe(true);

  for (const route of ['/comptabilite/accounts', '/comptabilite/partenaires']) {
    await page.goto(route);
    await expect(page.locator('.somane-list-table__row').first()).toBeVisible({ timeout: 20000 });
    const headers = await page.locator('.shrink-0.overflow-hidden .somane-list-table__heading').evaluateAll((cells) => cells.map((cell) => {
      const cellRect = cell.getBoundingClientRect();
      const buttonRect = cell.querySelector('.somane-list-table__sort-button')?.getBoundingClientRect();
      return {
        label: cell.querySelector('.somane-list-table__heading-label')?.textContent.trim(),
        ok: !buttonRect || (buttonRect.left >= cellRect.left - 1 && buttonRect.right <= cellRect.right + 1),
        cell: [cellRect.left, cellRect.right],
        button: buttonRect && [buttonRect.left, buttonRect.right],
      };
    }));
    expect(headers.every(({ ok }) => ok), `${route}: contenu d’en-tête hors cellule: ${JSON.stringify(headers)}`).toBe(true);
  }
});
