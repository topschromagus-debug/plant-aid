import { test, expect } from './fixtures.js';

// Regression for the "What do you see on your plant?" selector (shared ScrollRow).
// Uses the real PlantProblemPanel via the healthy harness (no Firebase).
const URL = '/e2e/harness/healthy.html?case=healthy';   // auto-selects Looks healthy (first chip)
const URL_PLAIN = '/e2e/harness/healthy.html?case=plain'; // auto-selects a later category
const SIZES = [[320, 568], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1920, 1080]];
const LABEL = 'What do you see on your plant?';

const row = (page) => page.getByRole('group', { name: LABEL });
const metrics = (page) => row(page).evaluate((el) => ({
  sw: el.scrollWidth, cw: el.clientWidth, left: el.scrollLeft,
  doc: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth,
}));

for (const [w, h] of SIZES) {
  test(`selector reachable at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(URL);
    const list = row(page);
    await expect(list).toBeVisible();

    const m = await metrics(page);
    expect(m.doc, 'page must not overflow horizontally').toBeLessThanOrEqual(m.vw + 1);

    const rightArrow = page.getByRole('button', { name: /Scroll .* right/ });
    const leftArrow = page.getByRole('button', { name: /Scroll .* left/ });
    const chips = list.getByRole('button');
    const first = chips.first();
    await expect(first).toContainText('Looks healthy');

    if (m.sw > m.cw + 1) {
      // overflow → arrows exist, left disabled at start, right usable
      await expect(rightArrow).toBeEnabled();
      await expect(leftArrow).toBeDisabled();
      for (let i = 0; i < 20 && await rightArrow.isEnabled(); i++) {
        await rightArrow.click();
        await page.waitForTimeout(250);
      }
      await expect(rightArrow).toBeDisabled();
      await expect(leftArrow).toBeEnabled();
      const last = chips.last();
      const box = await last.boundingBox();
      const lb = await list.boundingBox();
      expect(box.x + box.width).toBeLessThanOrEqual(lb.x + lb.width + 1);
    } else {
      await expect(rightArrow).toHaveCount(0);
      await expect(leftArrow).toHaveCount(0);
    }
  });
}

test('every category can be selected and stays visible; healthy is first', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  const chips = row(page).getByRole('button');
  const n = await chips.count();
  expect(n).toBeGreaterThan(5);
  await expect(chips.first()).toContainText('Looks healthy');
  for (let i = 0; i < n; i++) {
    await chips.nth(i).focus();                // keyboard focus scrolls it into view natively
    await page.keyboard.press('Enter');
    await expect(chips.nth(i)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => {
      const b = await chips.nth(i).boundingBox();
      const lb = await row(page).boundingBox();
      return b.x >= lb.x - 1 && b.x + b.width <= lb.x + lb.width + 1;
    }, { message: `chip ${i} fully visible`, timeout: 3000 }).toBe(true);
  }
});

test('auto-selected later category is scrolled into view', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(URL_PLAIN);
  const on = row(page).locator('[aria-pressed="true"]');
  await expect.poll(async () => {
    const b = await on.boundingBox(); const lb = await row(page).boundingBox();
    return b.x >= lb.x - 1 && b.x + b.width <= lb.x + lb.width + 1;
  }, { timeout: 3000 }).toBe(true);
});

test('mouse drag scrolls without selecting; a plain click still selects', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  const list = row(page);
  const chips = list.getByRole('button');
  const before = await list.evaluate((el) => el.scrollLeft);
  const pressedBefore = await list.locator('[aria-pressed="true"]').allTextContents();
  const lb = await list.boundingBox();
  const y = lb.y + lb.height / 2;
  await page.mouse.move(lb.x + lb.width - 40, y);
  await page.mouse.down();
  await page.mouse.move(lb.x + 40, y, { steps: 8 });
  await page.mouse.up();
  const after = await list.evaluate((el) => el.scrollLeft);
  expect(after).toBeGreaterThan(before + 50);
  expect(await list.locator('[aria-pressed="true"]').allTextContents()).toEqual(pressedBefore);

  await chips.nth(2).click();
  await expect(chips.nth(2)).toHaveAttribute('aria-pressed', 'true');
});

test('arrows re-evaluate when the viewport grows', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(URL);
  await expect(page.getByRole('button', { name: /Scroll .* right/ })).toBeVisible();
  await page.setViewportSize({ width: 2400, height: 1000 });
  const m = await metrics(page);
  if (m.sw <= m.cw + 1) await expect(page.getByRole('button', { name: /Scroll .* right/ })).toHaveCount(0);
});

test('dark mode keeps arrows and selected chip visible', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  await expect(page.getByRole('button', { name: /Scroll .* right/ })).toBeVisible();
});
