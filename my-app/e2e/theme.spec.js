import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { auditPage } from './theme-audit.js';
import { seedUser, login, ROUTES } from './helpers.js';

// Public pages work without any backend. Protected pages need the Firebase emulators.
const PUBLIC = ['/auth/login', '/auth/register', '/auth/forgot-password', '/does-not-exist'];
const VIEWPORTS = [[390, 844], [1280, 800]];
const OUT = 'theme-report';

async function setTheme(page, mode) {
  await page.addInitScript((m) => { try { localStorage.setItem('plantaid_theme', m); } catch { /* */ } }, mode);
}

async function sweep(page, routes, tag, problems, shots) {
  for (const [w, h] of VIEWPORTS) {
    await page.setViewportSize({ width: w, height: h });
    for (const r of routes) {
      await page.goto(r);
      await page.waitForLoadState('networkidle').catch(() => {});
      // measure only after entrance animations/transitions settle (mid-fade text reads as low contrast)
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(300);
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      const bad = await page.evaluate(auditPage);
      const name = `${tag}-${r.replace(/\W+/g, '_')}-${w}`;
      if (shots) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false }); }
      for (const b of bad) problems.push(`${isDark ? 'DARK ' : 'LIGHT'} ${r} @${w}  ${b.ratio}  "${b.text}"  [${b.cls}]`);
    }
  }
}

for (const mode of ['light', 'dark']) {
  test(`public pages, ${mode}: contrast report`, async ({ page }) => {
    test.setTimeout(180_000);
    await setTheme(page, mode);
    const problems = [];
    await sweep(page, PUBLIC, mode, problems, true);
    console.log(`CONTRAST ${mode} (${problems.length})\n` + problems.join('\n'));
    expect(problems.filter((p) => parseFloat(p.split(/\s{2}/)[1]) < 3)).toEqual([]); // nothing near-invisible
  });
}

test.describe('authenticated pages (needs emulators)', () => {
  for (const mode of ['light', 'dark']) {
    test(`all routes, ${mode}`, async ({ page }) => {
      test.setTimeout(600_000);
      const up = await fetch('http://127.0.0.1:9099/').then(() => true).catch(() => false);
      test.skip(!up, 'Firebase emulators are not running');
      const u = await seedUser();
      await setTheme(page, mode);
      await login(page, u);
      const problems = [];
      await sweep(page, ROUTES, `auth-${mode}`, problems, true);
      console.log(`CONTRAST auth ${mode} (${problems.length})\n` + problems.join('\n'));
      expect(problems.filter((p) => parseFloat(p.split(/\s{2}/)[1]) < 3)).toEqual([]);
    });
  }
});
