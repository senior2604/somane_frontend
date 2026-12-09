const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const browserLogs = [];

test.beforeEach(async ({ page }) => {
  page.on('console', (message) => {
    if (message.type() === 'error') browserLogs.push(`[console.error] ${message.text()}`);
  });
  page.on('pageerror', (error) => browserLogs.push(`[pageerror] ${error.message}`));
  await page.goto('/__overlay-demo');
  await page.evaluate(() => { document.documentElement.dataset.tooltipPlacement = 'bottom'; });
  await expect(page.getByRole('heading', { name: 'Démo des superpositions' })).toBeVisible();
});

test.afterEach(async ({}, testInfo) => {
  await testInfo.attach('browser-console-errors.log', {
    body: browserLogs.join('\n'),
    contentType: 'text/plain',
  });
  if (testInfo.status !== testInfo.expectedStatus && browserLogs.length) {
    console.log('[OVERLAY-E2E] browser errors:\n' + browserLogs.join('\n'));
  }
  browserLogs.length = 0;
});

test('classic tooltip and detail card render in opposite, non-overlapping directions', async ({ page }) => {
  const screenshotsDir = path.join(process.cwd(), 'e2e', 'screenshots');
  fs.mkdirSync(screenshotsDir, { recursive: true });

  for (const position of ['top', 'middle', 'bottom']) {
    await page.mouse.move(8, 8);
    await page.waitForTimeout(500);
    const trigger = page.getByTestId(`overlay-trigger-${position}`);
    await trigger.hover();

    const card = page.locator('.somane-hover-preview');
    const tooltip = page.locator('.somane-global-tooltip');
    await expect(card).toBeVisible();
    await expect(tooltip).toBeVisible();
    await expect(card).toHaveCSS('opacity', '1');
    await expect.poll(async () => {
      const cardDirection = await card.getAttribute('data-placement');
      const tooltipDirection = await tooltip.getAttribute('data-placement');
      return cardDirection && tooltipDirection && cardDirection !== tooltipDirection;
    }, { message: `${position}: tooltip should reposition opposite to the card` }).toBe(true);

    const measurements = await page.evaluate(() => {
      const cardNode = document.querySelector('.somane-hover-preview');
      const tooltipNode = document.querySelector('.somane-global-tooltip');
      const rect = (node) => {
        const value = node.getBoundingClientRect();
        return { x: value.x, y: value.y, top: value.top, right: value.right, bottom: value.bottom, left: value.left, width: value.width, height: value.height };
      };
      return {
        viewport: { width: innerWidth, height: innerHeight },
        card: rect(cardNode),
        tooltip: rect(tooltipNode),
        cardPlacement: cardNode.dataset.placement,
        tooltipPlacement: tooltipNode.dataset.placement,
        cardStyle: { zIndex: getComputedStyle(cardNode).zIndex, opacity: getComputedStyle(cardNode).opacity, display: getComputedStyle(cardNode).display, visibility: getComputedStyle(cardNode).visibility, pointerEvents: getComputedStyle(cardNode).pointerEvents },
        tooltipStyle: { zIndex: getComputedStyle(tooltipNode).zIndex, opacity: getComputedStyle(tooltipNode).opacity, display: getComputedStyle(tooltipNode).display, visibility: getComputedStyle(tooltipNode).visibility, pointerEvents: getComputedStyle(tooltipNode).pointerEvents },
      };
    });
    const triggerBox = await trigger.boundingBox();
    const cursorY = triggerBox.y + triggerBox.height / 2;
    const { card: cardBox, tooltip: tooltipBox, viewport, cardPlacement, tooltipPlacement } = measurements;

    console.log(`[OVERLAY-E2E] ${position}`, JSON.stringify({ ...measurements, cursorY }));

    expect(cardPlacement, `${position}: card placement attribute`).toMatch(/^(top|bottom)$/);
    expect(tooltipPlacement, `${position}: tooltip placement attribute`).toMatch(/^(top|bottom)$/);
    expect(cardPlacement).not.toBe(tooltipPlacement);

    const cardIsAbove = cardBox.bottom <= cursorY;
    const tooltipIsAbove = tooltipBox.bottom <= cursorY;
    expect(cardIsAbove).not.toBe(tooltipIsAbove);

    const overlaps = cardBox.left < tooltipBox.right
      && cardBox.right > tooltipBox.left
      && cardBox.top < tooltipBox.bottom
      && cardBox.bottom > tooltipBox.top;
    expect(overlaps, `${position}: overlay rectangles overlap`).toBe(false);

    for (const [name, box] of [['card', cardBox], ['tooltip', tooltipBox]]) {
      expect(box.left, `${position}: ${name} left viewport`).toBeGreaterThanOrEqual(0);
      expect(box.top, `${position}: ${name} top viewport`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${position}: ${name} right viewport`).toBeLessThanOrEqual(viewport.width);
      expect(box.bottom, `${position}: ${name} bottom viewport`).toBeLessThanOrEqual(viewport.height);
    }

    await page.screenshot({ path: path.join(screenshotsDir, `overlay-${position}.png`), fullPage: true });
  }
});
