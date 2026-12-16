import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// My Garden plant actions: three-dot menu, Active / Archived switch and the confirmation dialogs,
// across phone / tablet / laptop / desktop widths and both themes. Runs on a test harness
// (no Firebase), so no user data is touched.
const WIDTHS = [360, 768, 1280, 1920];

async function noHorizontalOverflow(page) {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(o).toBeLessThanOrEqual(0);
}
const inViewport = async (page, locator) => {
  const b = await locator.boundingBox();
  const vp = page.viewportSize();
  expect(b).not.toBeNull();
  expect(b.x).toBeGreaterThanOrEqual(-0.5);
  expect(b.y).toBeGreaterThanOrEqual(-0.5);
  expect(b.x + b.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 0.5);
};

for (const mode of ['light', 'dark']) {
  for (const w of WIDTHS) {
    test(`menu + dialogs fit at ${w}px (${mode})`, async ({ page }) => {
      await page.addInitScript((m) => localStorage.setItem('plantaid_theme', m), mode);
      await page.setViewportSize({ width: w, height: w < 500 ? 640 : 800 });
      await page.goto('/e2e/harness/garden.html?mode=mock');
      await expect(page.getByRole('heading', { name: 'Your plants' })).toBeVisible();
      await noHorizontalOverflow(page);
      fs.mkdirSync('theme-report', { recursive: true });

      await expect(page.getByRole('tab', { name: /Active \(3\)/ })).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('tab', { name: /Archived \(1\)/ })).toBeVisible();
      await expect(page.getByText('Desert Rose')).toHaveCount(0);

      const btn = page.getByRole('button', { name: 'Actions for Basil' });
      expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(36); // touch target
      await btn.click();
      const menu = page.getByRole('menu', { name: 'Actions for Basil' });
      await expect(menu).toBeVisible();
      for (const label of ['View details', 'Edit plant', 'Stop caring for plant', 'Delete permanently']) {
        await expect(menu.getByRole('menuitem', { name: label })).toBeVisible();
      }
      await inViewport(page, menu);
      await page.screenshot({ path: `theme-report/garden-menu-${mode}-${w}.png` });

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(btn).toBeFocused();

      await btn.click();
      await page.getByRole('menuitem', { name: 'Stop caring for plant' }).click();
      const dlg = page.getByRole('alertdialog');
      await expect(dlg.getByRole('heading', { name: 'Stop caring for Basil?' })).toBeVisible();
      await expect(dlg).toContainText('care history and photos will be preserved');
      await inViewport(page, dlg.getByRole('button', { name: 'Stop caring' }));
      await inViewport(page, dlg.getByRole('button', { name: 'Cancel' }));
      await page.screenshot({ path: `theme-report/garden-stop-${mode}-${w}.png` });
      await dlg.getByRole('button', { name: 'Cancel' }).click();
      await expect(dlg).toBeHidden();
      expect(await page.evaluate(() => window.__calls.archive)).toBe(0);
      await expect(page.getByRole('tab', { name: /Active \(3\)/ })).toBeVisible();
      await noHorizontalOverflow(page);
    });
  }
}

test('stop caring: double click runs ONCE, the plant moves to Archived, restore brings it back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/e2e/harness/garden.html?mode=mock');
  await page.getByRole('button', { name: 'Actions for Oregano' }).click();
  await page.getByRole('menuitem', { name: 'Stop caring for plant' }).click();
  const confirmBtn = page.getByRole('alertdialog').getByRole('button', { name: 'Stop caring' });
  await confirmBtn.dblclick();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  expect(await page.evaluate(() => window.__calls.archive)).toBe(1);
  await expect(page.getByRole('tab', { name: /Active \(2\)/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Archived \(2\)/ })).toBeVisible();
  await page.getByRole('tab', { name: /Archived/ }).click();
  await expect(page.getByRole('heading', { name: 'Oregano' })).toBeVisible();
  await page.getByRole('button', { name: 'Actions for Oregano' }).click();
  const items = await page.getByRole('menuitem').allTextContents();
  expect(items).toEqual(['View plant history', 'Restore plant', 'Delete permanently']);
  await page.getByRole('menuitem', { name: 'Restore plant' }).click();
  expect(await page.evaluate(() => window.__calls.restore)).toBe(1);
  await expect(page.getByRole('tab', { name: /Active \(3\)/ })).toBeVisible();
});

test('keyboard: the menu opens with Enter, arrows move, nothing needs hover', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/e2e/harness/garden.html?mode=mock');
  await page.getByRole('button', { name: 'Actions for Oregano' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'View details' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Edit plant' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('menuitem', { name: 'Delete permanently' })).toBeFocused();
});

test('permanent delete asks first, names the plant, and only then deletes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/e2e/harness/garden.html?mode=mock');
  await page.getByRole('button', { name: 'Actions for Basil' }).click();
  await page.getByRole('menuitem', { name: 'Delete permanently' }).click();
  const dlg = page.getByRole('alertdialog');
  await expect(dlg.getByRole('heading', { name: 'Permanently delete Basil?' })).toBeVisible();
  await expect(dlg).toContainText('This action cannot be undone');
  expect(await page.evaluate(() => window.__calls.delete)).toBe(0);
  await dlg.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('tab', { name: /Active \(2\)/ })).toBeVisible();
  expect(await page.evaluate(() => window.__calls.delete)).toBe(1);
});

test('a failed operation shows the friendly message, never an internal error', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/e2e/harness/garden.html?mode=real');
  await context.setOffline(true); // the real service refuses to run offline
  await page.getByRole('button', { name: 'Actions for Basil' }).click();
  await page.getByRole('menuitem', { name: 'Stop caring for plant' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Stop caring' }).click();
  const alert = page.getByRole('alertdialog').getByRole('alert');
  await expect(alert).toHaveText("We couldn't update your garden. Please try again.");
  await expect(page.getByRole('alertdialog')).toBeVisible(); // stays open so the user can retry or cancel
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
});
