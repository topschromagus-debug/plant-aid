// "Looks healthy" + Keep it healthy, rendered for real (no Firebase, no network).
import { test, expect } from '@playwright/test';

const open = (page, query) => page.goto(`/e2e/harness/healthy.html?${query}`);
const healthyBtn = (page) => page.getByRole('button', { name: /Looks healthy/ });
const card = (page) => page.getByRole('region', { name: 'Keep it healthy' });

test('healthy photo: Looks healthy is first, auto-selected, six numbered tips', async ({ page }) => {
  await open(page, 'case=healthy&garden=1');
  const cats = page.getByRole('group', { name: 'What do you see on your plant?' }).getByRole('button');
  await expect(cats.first()).toContainText('Looks healthy');
  await expect(cats.first()).toContainText('Walang problema');
  await expect(cats.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Your plant looks healthy in the photo.')).toBeVisible();
  await expect(card(page)).toContainText('looks healthy');
  await expect(card(page).locator('ol > li')).toHaveCount(6);
  await expect(card(page)).toContainText('about every 4 days');
  await expect(card(page)).toContainText('morning sun and afternoon shade');
  await expect(card(page)).toContainText('about every 30 days');
  await expect(card(page)).toContainText('Daily Care');
  // common problems are "watch for", not "found"
  await expect(page.getByText('No obvious symptoms detected in the current photo')).toBeVisible();
  await expect(page.getByText('Found in your photo')).toHaveCount(0);
});

test('choosing a symptom deselects Looks healthy; choosing it again restores preventive care', async ({ page }) => {
  await open(page, 'case=healthy');
  await page.getByRole('button', { name: /Leaf damage/ }).click();
  await expect(healthyBtn(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(card(page)).toHaveCount(0);
  // the AI assessment banner is still there (a manual choice does not overwrite it)
  await expect(page.getByText('Your plant looks healthy in the photo.')).toBeVisible();
  await healthyBtn(page).click();
  await expect(healthyBtn(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(card(page)).toBeVisible();
});

test('visible symptoms: not auto-healthy, problem shown', async ({ page }) => {
  await open(page, 'case=symptoms');
  await expect(healthyBtn(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Found in your photo')).toBeVisible();
  await expect(page.getByText('Your plant looks healthy in the photo.')).toHaveCount(0);
});

test('inconclusive and not assessed are never shown as healthy', async ({ page }) => {
  await open(page, 'case=inconclusive');
  await expect(healthyBtn(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText("We couldn't clearly assess your plant's condition from this photo.")).toBeVisible();
  await expect(page.getByText('Your plant looks healthy in the photo.')).toHaveCount(0);

  await open(page, 'case=notassessed');
  await expect(healthyBtn(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('was not assessed')).toBeVisible();
  await expect(page.getByText('Your plant looks healthy in the photo.')).toHaveCount(0);
  // the user can still open preventive care; its heading does not claim "looks healthy"
  await healthyBtn(page).click();
  await expect(card(page)).toContainText('Keep Areca Palm');
  await expect(card(page)).not.toContainText('looks healthy');
});

test('plant outside the directory: six safe recommendations, no invented intervals', async ({ page }) => {
  await open(page, 'case=unknown');
  await expect(card(page).locator('ol > li')).toHaveCount(6);
  await expect(card(page)).not.toContainText(/every \d+ days/);
  await expect(card(page)).toContainText('general until the plant is confirmed');
});

test('saved assessment is reused without a scan; weather note shows beside watering', async ({ page }) => {
  await open(page, 'case=saved&rain=1');
  await expect(page.getByText('Your last photo check looked healthy.')).toBeVisible();
  await expect(card(page)).toContainText('moved to tomorrow');
});

for (const theme of ['light', 'dark']) {
  for (const width of [320, 360, 390, 768, 1366]) {
    test(`${theme} ${width}px: no horizontal overflow, labels visible`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, 'case=healthy&garden=1');
      await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'dark'), theme);
      await page.screenshot({ path: `test-results/healthy-${theme}-${width}.png`, fullPage: true });
      await expect(card(page)).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      // The category row scrolls sideways (ScrollRow): the selected chip must be in view,
      // and the page itself must never scroll sideways (checked above).
      const sel = await healthyBtn(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
      expect(sel[0]).toBeGreaterThanOrEqual(0);
      expect(sel[1]).toBeLessThanOrEqual(width);
    });
  }
}

// Landscape phones
for (const [w, h] of [[844, 390], [667, 320]]) {
  test(`landscape ${w}x${h}: no horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, 'case=healthy&garden=1');
    await expect(card(page)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
