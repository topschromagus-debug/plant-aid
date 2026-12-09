import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// The Appearance card must not overflow or clip at any phone width, in both themes.
for (const mode of ['light', 'dark']) {
  for (const w of [280, 320, 360, 390, 430, 768]) {
    test(`appearance card fits at ${w}px (${mode})`, async ({ page }) => {
      await page.addInitScript((m) => localStorage.setItem('plantaid_theme', m), mode);
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto('/e2e/harness/settings.html');
      const group = page.getByRole('radiogroup', { name: 'Theme' });
      await expect(group).toBeVisible();
      const r = await page.evaluate(() => {
        const g = document.querySelector('[role="radiogroup"]');
        const gb = g.getBoundingClientRect();
        const bad = [];
        g.querySelectorAll('[role="radio"]').forEach((b) => {
          const bb = b.getBoundingClientRect();
          if (bb.left < gb.left - 1 || bb.right > gb.right + 1) bad.push('radio outside group');
          b.querySelectorAll('*').forEach((c) => {
            const cb = c.getBoundingClientRect();
            if (cb.width && (cb.right > bb.right + 1 || cb.left < bb.left - 1)) bad.push(c.tagName + ' overflows its option');
          });
          const label = b.querySelector('span.truncate');
          if (label && label.scrollWidth > label.clientWidth + 1) bad.push('label truncated: ' + label.textContent);
        });
        return { bad, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, tap: [...g.querySelectorAll('[role="radio"]')].map((b) => Math.round(b.getBoundingClientRect().height)) };
      });
      fs.mkdirSync('theme-report', { recursive: true });
      await page.screenshot({ path: `theme-report/appearance-${mode}-${w}.png` });
      expect(r.bad).toEqual([]);
      expect(r.docOverflow).toBeLessThanOrEqual(0);
      // selecting still works
      await page.getByRole('radio', { name: /dark/i }).click();
      await expect(page.getByRole('radio', { name: /dark/i })).toHaveAttribute('aria-checked', 'true');
    });
  }
}
