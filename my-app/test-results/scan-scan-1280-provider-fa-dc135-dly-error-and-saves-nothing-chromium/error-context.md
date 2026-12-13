# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: scan.spec.js >> scan @1280 >> provider failure shows a friendly error and saves nothing
- Location: e2e\scan.spec.js:58:5

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('text=/could not identify|try again|connection/i').visible().first()
Expected: visible
Timeout: 30000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('text=/could not identify|try again|connection/i').visible().first() with timeout 30000ms
  - waiting for locator('text=/could not identify|try again|connection/i').visible().first()

```

```yaml
- banner:
  - navigation:
    - img
    - text: PlantAid
    - button "Today"
    - button "Diagnose"
    - button "Plants"
    - button "Tips"
    - button:
      - img
    - button "Profile menu": TU
- main:
  - img
  - text: AI Identification
  - button "History":
    - img
    - text: History
  - heading "Diagnostic Scan" [level=1]
  - paragraph: Upload a photo for AI-powered plant identification and deep botanical analysis.
  - img
  - paragraph: Drag an image or tap to upload
  - text: Live Precision Engine
  - button "Leaf"
  - button "Flower"
  - button "Fruit"
  - button "Bark"
  - button "Auto"
  - button:
    - img
  - text: Take Photo or
  - button:
    - img
  - text: Upload File
  - img
  - heading "Optimisation Tip" [level=3]
  - paragraph: For highest accuracy, ensure the specimen is in natural indirect light and centred within the frame brackets.
  - img
  - heading "Privacy Guard" [level=3]
  - paragraph: Scan results are saved to your personal history only. No images stored on our servers.
- contentinfo:
  - img
  - text: PlantAid
  - link "Sign up":
    - /url: /auth/register
  - text: ·
  - button "Privacy Policy"
  - text: ·
  - button "Help Center"
  - paragraph: © 2026 PlantAid. Botanical Precision.
```

# Test source

```ts
  1  | import { test, expect } from './fixtures.js';
  2  | import { seedUser, login } from './helpers.js';
  3  | 
  4  | // End-to-end scan flow with the AI providers MOCKED (deterministic, no API quota used).
  5  | // Verifies: upload → identify → auto-save to My Garden (exactly one record) → /collection shows it;
  6  | // and that provider failure shows a friendly error and saves nothing.
  7  | const FS = 'http://127.0.0.1:8080/v1/projects/plantaid-57b6a/databases/(default)/documents';
  8  | const listDocs = async (col, uid) => {
  9  |   const r = await fetch(`${FS}:runQuery`, {
  10 |     method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
  11 |     body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: uid } } } } }),
  12 |   });
  13 |   return (await r.json()).filter((x) => x.document);
  14 | };
  15 | const plantIdOk = {
  16 |   result: {
  17 |     is_plant: { binary: true, probability: 0.99 }, is_healthy: { binary: true, probability: 0.9 },
  18 |     classification: { suggestions: [{ name: 'Monstera deliciosa', probability: 0.93, details: { common_names: ['Swiss cheese plant'] }, similar_images: [] }] },
  19 |     disease: { suggestions: [] },
  20 |   },
  21 | };
  22 | async function makeImage(page) {
  23 |   const b64 = await page.evaluate(() => {
  24 |     const c = document.createElement('canvas'); c.width = 640; c.height = 480;
  25 |     const g = c.getContext('2d'); g.fillStyle = '#2f8f4e'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#fff'; g.fillRect(100, 100, 200, 200);
  26 |     return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  27 |   });
  28 |   return { name: 'leaf.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
  29 | }
  30 | const mockAi = async (context, { plantId = 200, gemini = 500 } = {}) => {
  31 |   await context.route(/api\.plant\.id/, (r) => (plantId === 200
  32 |     ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plantIdOk) })
  33 |     : r.fulfill({ status: plantId, body: 'boom' })));
  34 |   await context.route(/generativelanguage\.googleapis\.com/, (r) => r.fulfill({ status: gemini, body: '{}' }));
  35 | };
  36 | 
  37 | for (const [w, h] of [[390, 844], [1280, 800]]) {
  38 |   test.describe(`scan @${w}`, () => {
  39 |     test.skip(({ browserName }) => browserName === 'webkit' && false, '');
  40 |     test('successful scan auto-saves exactly one plant to My Garden', async ({ page, context }) => {
  41 |       const u = await seedUser();
  42 |       await mockAi(context);
  43 |       await page.setViewportSize({ width: w, height: h });
  44 |       await login(page, u);
  45 |       await page.goto('/diagnostic-scan');
  46 |       await page.waitForTimeout(1500);
  47 |       await page.locator('input[type=file]').first().setInputFiles(await makeImage(page));
  48 |       await expect(page.locator('text=/Swiss cheese plant|Monstera/i >> visible=true').first()).toBeVisible({ timeout: 30_000 });
  49 |       await expect.poll(async () => (await listDocs('userPlants', u.uid)).length, { timeout: 20_000 }).toBe(1);
  50 |       await page.waitForTimeout(2500);                                   // no late duplicate
  51 |       expect((await listDocs('userPlants', u.uid)).length).toBe(1);
  52 |       expect((await listDocs('identificationHistory', u.uid)).length).toBe(1);
  53 |       await page.goto('/collection');
  54 |       await expect(page.getByText(/1 plant\b/).first()).toBeVisible({ timeout: 15_000 });
  55 |       expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  56 |     });
  57 | 
  58 |     test('provider failure shows a friendly error and saves nothing', async ({ page, context }) => {
  59 |       const u = await seedUser();
  60 |       await mockAi(context, { plantId: 500, gemini: 500 });
  61 |       await page.setViewportSize({ width: w, height: h });
  62 |       await login(page, u);
  63 |       await page.goto('/diagnostic-scan');
  64 |       await page.waitForTimeout(1500);
  65 |       await page.locator('input[type=file]').first().setInputFiles(await makeImage(page));
> 66 |       await expect(page.locator('text=/could not identify|try again|connection/i >> visible=true').first()).toBeVisible({ timeout: 30_000 });
     |                                                                                                             ^ Error: expect(locator).toBeVisible() failed
  67 |       await expect(page.getByText(/Plant\.id API error|boom|stack/i)).toHaveCount(0);
  68 |       expect((await listDocs('userPlants', u.uid)).length).toBe(0);
  69 |     });
  70 | 
  71 |     test('non-image file is rejected without saving', async ({ page, context }) => {
  72 |       const u = await seedUser();
  73 |       await mockAi(context);
  74 |       await page.setViewportSize({ width: w, height: h });
  75 |       await login(page, u);
  76 |       await page.goto('/diagnostic-scan');
  77 |       await page.waitForTimeout(1500);
  78 |       await page.locator('input[type=file]').first().setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  79 |       await expect(page.locator('text=/not an image|choose a|could not read/i >> visible=true').first()).toBeVisible({ timeout: 10_000 });
  80 |       expect((await listDocs('userPlants', u.uid)).length).toBe(0);
  81 |     });
  82 |   });
  83 | }
  84 | 
```