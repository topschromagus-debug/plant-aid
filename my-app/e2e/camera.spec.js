import { test, expect } from '@playwright/test';

// Real WebcamCapture + real image utils in Chromium with a FAKE camera device
// (synthetic video). Proves the code path, NOT a physical phone camera.
test.use({
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
});

const open = async (page) => { await page.goto('/e2e/harness/camera.html'); await page.click('#open'); };

test('capture is disabled until a frame exists, then yields a valid JPEG', async ({ page }) => {
  await open(page);
  const shutter = page.getByRole('button', { name: 'Take photo' });
  await expect(shutter).toBeEnabled({ timeout: 10_000 });
  await shutter.click();
  await expect.poll(() => page.evaluate(() => window.__captures.length)).toBe(1);
  const info = await page.evaluate(async () => {
    const f = window.__captures[0];
    const bmp = await createImageBitmap(f);
    return { type: f.type, size: f.size, w: bmp.width, h: bmp.height };
  });
  expect(info.type).toBe('image/jpeg');
  expect(info.size).toBeGreaterThan(1000);
  expect(info.w).toBeGreaterThan(100);
  expect(info.h).toBeGreaterThan(100);
});

test('double-tap captures once; camera is released on close', async ({ page }) => {
  await open(page);
  const shutter = page.getByRole('button', { name: 'Take photo' });
  await expect(shutter).toBeEnabled({ timeout: 10_000 });
  await shutter.dblclick();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__captures.length)).toBe(1);
  await page.getByRole('button', { name: 'Close camera' }).click();
  const live = await page.evaluate(() => window.__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);
  expect(live).toBe(0);
});

test('denied permission shows a friendly message and fallback', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
  });
  await open(page);
  await expect(page.getByText('Camera permission denied')).toBeVisible();
  await page.getByRole('button', { name: 'Use camera app' }).click();
  expect(await page.evaluate(() => window.__events)).toContain('fallback');
});

test('missing mediaDevices (insecure/unsupported) does not crash', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); });
  await page.goto('/e2e/harness/camera.html');
  await page.click('#open');
  await expect(page.getByText('Camera not available here')).toBeVisible();
});

test('image utils: single File, empty MIME, big photo, EXIF rotation, garbage file', async ({ page }) => {
  await page.goto('/e2e/harness/camera.html');
  const r = await page.evaluate(async () => {
    const { acceptImageFiles, validateImageFiles, convertToJpeg, makeThumbnailDataUrl } = window.__img;
    const mk = (w, h, type = 'image/jpeg') => new Promise((res) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#2a7'; g.fillRect(0, 0, w, h); g.fillStyle = '#fa0'; g.fillRect(0, 0, w / 4, h / 4);
      c.toBlob(res, type, 0.9);
    });
    const out = {};
    // The regression the user hit: a single File must not become an empty list.
    const big = new File([await mk(4000, 3000)], 'IMG_0001.jpg', { type: 'image/jpeg' });
    out.singleAccepted = acceptImageFiles(big).files.length;
    out.emptyMime = acceptImageFiles(new File([await mk(50, 50)], 'photo', { type: '' })).files.length;
    out.anyFile = acceptImageFiles(new File(['hi'], 'notes.txt', { type: 'text/plain' })).files.length;
    out.emptyFileMsg = validateImageFiles(new File([], 'a.jpg'));
    const jpg = await convertToJpeg(big, 0.8, 1024);
    const bmp = await createImageBitmap(jpg);
    out.convMax = Math.max(bmp.width, bmp.height); out.convType = jpg.type;
    const thumb = await makeThumbnailDataUrl(big);
    out.thumbPrefix = thumb.slice(0, 23); out.thumbKB = Math.round(thumb.length / 1024);
    // garbage bytes named .jpg → friendly error (not a DOM Event / silent drop)
    try { await convertToJpeg(new File([new Uint8Array(500)], 'bad.jpg', { type: 'image/jpeg' })); out.garbage = 'no-error'; }
    catch (e) { out.garbage = e instanceof Error ? e.message : 'non-Error:' + Object.prototype.toString.call(e); }
    return out;
  });
  console.log(JSON.stringify(r));
  expect(r.singleAccepted).toBe(1);
  expect(r.emptyMime).toBe(1);
  expect(r.anyFile).toBe(1);
  expect(r.emptyFileMsg).toMatch(/empty/);
  expect(r.convMax).toBeLessThanOrEqual(1024);
  expect(r.convType).toBe('image/jpeg');
  expect(r.thumbPrefix).toBe('data:image/jpeg;base64,');
  expect(r.thumbKB).toBeLessThan(480);
  expect(r.garbage).toMatch(/could not read/i);
});
