import { test } from '@playwright/test';
import fs from 'node:fs';
import { seedUser, seedGarden, login, ROUTES } from './helpers.js';

// Clicks every visible button/link-like control on each route and reports controls that
// visibly do nothing (no DOM change, no navigation, no dialog, no firestore traffic).
const OUT = process.env.CRAWL_OUT || 'crawl-results.txt';
const W = Number(process.env.CRAWL_W || 1280);
const ONLY = process.env.CRAWL_ROUTES ? process.env.CRAWL_ROUTES.split(',') : [...ROUTES, '/plants/cat0'];

for (const route of ONLY) {
  test(`crawl ${route} @${W}`, async ({ page }) => {
    test.setTimeout(300_000);
    const u = await seedUser(); await seedGarden(u.uid);
    await page.setViewportSize({ width: W, height: W < 600 ? 800 : 900 });
    const errors = [];
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message.slice(0, 150)));
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    await login(page, u);
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    const sel = 'button, [role="button"], a[href], [role="tab"], summary, input[type="checkbox"], input[type="radio"], select';
    const count = await page.locator(sel).count();
    const lines = [`== ${route} @${W}: ${count} controls`];
    for (let i = 0; i < count; i++) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      const el = page.locator(sel).nth(i);
      if (!(await el.isVisible().catch(() => false))) continue;
      const desc = await el.evaluate((n) => `${n.tagName.toLowerCase()}[${(n.getAttribute('aria-label') || n.innerText || n.getAttribute('title') || n.className || '').toString().trim().replace(/\s+/g, ' ').slice(0, 40)}]${n.disabled ? ' (disabled)' : ''}`).catch(() => '?');
      if (/disabled/.test(desc)) continue;
      const before = await page.evaluate(() => document.body.innerHTML.length + '|' + location.href);
      let net = 0;
      const onReq = (r) => { if (/firestore|identitytoolkit|8080|9099|googleapis/.test(r.url())) net++; };
      page.on('request', onReq);
      const e0 = errors.length;
      try { await el.click({ timeout: 3000 }); } catch (e) { lines.push(`CLICKFAIL ${desc}: ${String(e.message).split('\n')[0].slice(0, 80)}`); page.off('request', onReq); continue; }
      await page.waitForTimeout(900);
      page.off('request', onReq);
      const after = await page.evaluate(() => document.body.innerHTML.length + '|' + location.href).catch(() => 'nav');
      if (before === after && net === 0) lines.push(`NOOP ${desc}`);
      if (errors.length > e0) lines.push(`ERR after ${desc}: ${errors.slice(e0).join(' ; ')}`);
    }
    fs.appendFileSync(OUT, lines.join('\n') + '\n');
  });
}
