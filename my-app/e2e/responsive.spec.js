import { test } from '@playwright/test';
import fs from 'node:fs';
import { seedUser, seedGarden, login, VIEWPORTS, ROUTES } from './helpers.js';

// Measures horizontal overflow + console errors on every route at every viewport.
// Findings are appended to $RESP_OUT (default e2e-results.txt) and never fail the run:
// this is a diagnostic sweep, assertions live in the workflow specs.
const OUT = process.env.RESP_OUT || 'e2e-results.txt';
let user;
test.beforeAll(async () => { user = await seedUser(); await seedGarden(user.uid); });

for (const [w, h] of VIEWPORTS) {
  test(`responsive ${w}x${h}`, async ({ page, browserName }) => {
    test.setTimeout(240_000);
    const errors = new Set();
    page.on('console', (m) => { if (m.type() === 'error') errors.add(m.text().slice(0, 160)); });
    page.on('pageerror', (e) => errors.add('PAGEERROR ' + e.message.slice(0, 160)));
    await page.setViewportSize({ width: w, height: h });
    await login(page, user);
    const lines = [];
    for (const r of ROUTES) {
      await page.goto(r, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const ov = await page.evaluate(() => {
        const de = document.documentElement;
        const bad = [];
        document.querySelectorAll('body *').forEach((el) => {
          const b = el.getBoundingClientRect();
          if (b.width > 0 && b.right > de.clientWidth + 1 && getComputedStyle(el).position !== 'fixed') {
            let p = el.parentElement, clipped = false;
            while (p && p !== document.body) { if (getComputedStyle(p).overflowX !== 'visible') { clipped = true; break; } p = p.parentElement; }
            if (!clipped && bad.length < 3) bad.push(el.tagName + '.' + String(el.className).slice(0, 60));
          }
        });
        return { sw: de.scrollWidth, cw: de.clientWidth, bad, url: location.pathname };
      });
      if (ov.sw > ov.cw + 1) lines.push(`OVERFLOW ${browserName} ${r} @${w}: ${ov.sw}>${ov.cw} ${ov.bad.join(' | ')}`);
      if (ov.url !== r) lines.push(`REDIRECT ${r} -> ${ov.url} @${w}`);
    }
    for (const e of errors) lines.push(`CONSOLE @${w}: ${e}`);
    fs.appendFileSync(OUT, lines.join('\n') + '\n');
  });
}
