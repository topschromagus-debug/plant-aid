import { test, expect } from './fixtures.js';
import { seedUser, login } from './helpers.js';

// End-to-end scan flow with the AI providers MOCKED (deterministic, no API quota used).
// Verifies: upload → identify → auto-save to My Garden (exactly one record) → /collection shows it;
// and that provider failure shows a friendly error and saves nothing.
const FS = 'http://127.0.0.1:8080/v1/projects/plantaid-57b6a/databases/(default)/documents';
const listDocs = async (col, uid) => {
  const r = await fetch(`${FS}:runQuery`, {
    method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: uid } } } } }),
  });
  return (await r.json()).filter((x) => x.document);
};
const plantIdOk = {
  result: {
    is_plant: { binary: true, probability: 0.99 }, is_healthy: { binary: true, probability: 0.9 },
    classification: { suggestions: [{ name: 'Monstera deliciosa', probability: 0.93, details: { common_names: ['Swiss cheese plant'] }, similar_images: [] }] },
    disease: { suggestions: [] },
  },
};
async function makeImage(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 480;
    const g = c.getContext('2d'); g.fillStyle = '#2f8f4e'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#fff'; g.fillRect(100, 100, 200, 200);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return { name: 'leaf.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
}
const mockAi = async (context, { plantId = 200, gemini = 500 } = {}) => {
  await context.route(/api\.plant\.id/, (r) => (plantId === 200
    ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plantIdOk) })
    : r.fulfill({ status: plantId, body: 'boom' })));
  await context.route(/generativelanguage\.googleapis\.com/, (r) => r.fulfill({ status: gemini, body: '{}' }));
};

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test.describe(`scan @${w}`, () => {
    test.skip(({ browserName }) => browserName === 'webkit' && false, '');
    test('successful scan auto-saves exactly one plant to My Garden', async ({ page, context }) => {
      const u = await seedUser();
      await mockAi(context);
      await page.setViewportSize({ width: w, height: h });
      await login(page, u);
      await page.goto('/diagnostic-scan');
      await page.waitForTimeout(1500);
      await page.locator('input[type=file]').first().setInputFiles(await makeImage(page));
      await expect(page.locator('text=/Swiss cheese plant|Monstera/i >> visible=true').first()).toBeVisible({ timeout: 30_000 });
      await expect.poll(async () => (await listDocs('userPlants', u.uid)).length, { timeout: 20_000 }).toBe(1);
      await page.waitForTimeout(2500);                                   // no late duplicate
      expect((await listDocs('userPlants', u.uid)).length).toBe(1);
      expect((await listDocs('identificationHistory', u.uid)).length).toBe(1);
      await page.goto('/collection');
      await expect(page.getByText(/1 plant\b/).first()).toBeVisible({ timeout: 15_000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });

    test('provider failure shows a friendly error and saves nothing', async ({ page, context }) => {
      const u = await seedUser();
      await mockAi(context, { plantId: 500, gemini: 500 });
      await page.setViewportSize({ width: w, height: h });
      await login(page, u);
      await page.goto('/diagnostic-scan');
      await page.waitForTimeout(1500);
      await page.locator('input[type=file]').first().setInputFiles(await makeImage(page));
      await expect(page.locator('text=/could not identify|try again|connection/i >> visible=true').first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/Plant\.id API error|boom|stack/i)).toHaveCount(0);
      expect((await listDocs('userPlants', u.uid)).length).toBe(0);
    });

    test('non-image file is rejected without saving', async ({ page, context }) => {
      const u = await seedUser();
      await mockAi(context);
      await page.setViewportSize({ width: w, height: h });
      await login(page, u);
      await page.goto('/diagnostic-scan');
      await page.waitForTimeout(1500);
      await page.locator('input[type=file]').first().setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
      await expect(page.locator('text=/not an image|choose a|could not read/i >> visible=true').first()).toBeVisible({ timeout: 10_000 });
      expect((await listDocs('userPlants', u.uid)).length).toBe(0);
    });
  });
}
