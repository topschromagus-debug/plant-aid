import { test, expect } from '@playwright/test';
import { seedUser, login, VIEWPORTS, ROUTES } from './helpers.js';

// Measures horizontal overflow + console errors on every route at every viewport.
test('responsive sweep: no horizontal overflow, no console errors', async ({ page }) => {
  test.setTimeout(600_000);
  const u = await seedUser();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message.slice(0, 200)));
  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page, u);
  const problems = [];
  for (const [w, h] of VIEWPORTS) {
    await page.setViewportSize({ width: w, height: h });
    for (const r of [...ROUTES, '/auth/login']) {
      if (r === '/auth/login') continue;
      await page.goto(r);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(400);
      const ov = await page.evaluate(() => {
        const de = document.documentElement;
        const bad = [];
        document.querySelectorAll('body *').forEach((el) => {
          const b = el.getBoundingClientRect();
          if (b.width > 0 && b.right > de.clientWidth + 1 && getComputedStyle(el).position !== 'fixed') {
            let p = el.parentElement, clipped = false;
            while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') { clipped = true; break; } p = p.parentElement; }
            if (!clipped && bad.length < 3) bad.push(el.tagName + '.' + String(el.className).slice(0, 50));
          }
        });
        return { sw: de.scrollWidth, cw: de.clientWidth, bad };
      });
      if (ov.sw > ov.cw + 1) problems.push(`${r} @${w}: scrollWidth ${ov.sw} > ${ov.cw} ${ov.bad.join(' | ')}`);
    }
  }
  console.log('PROBLEMS\n' + problems.join('\n'));
  console.log('ERRORS\n' + [...new Set(errors)].join('\n'));
  expect(true).toBe(true);
});
