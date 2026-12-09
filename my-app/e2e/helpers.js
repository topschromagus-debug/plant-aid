const AUTH = 'http://127.0.0.1:9099';
const FS = 'http://127.0.0.1:8080/v1/projects/plantaid-57b6a/databases/(default)/documents';
const KEY = 'fake-key';

export async function seedUser(email = `t${Date.now()}@example.com`, password = 'Passw0rd!x', name = 'Test User') {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, displayName: name, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!j.localId) throw new Error('seed failed ' + JSON.stringify(j));
  await fetch(`${FS}/users/${j.localId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { email: { stringValue: email }, name: { stringValue: name }, photoURL: { stringValue: '' } } }),
  });
  return { email, password, uid: j.localId, name };
}

export async function login(page, u) {
  await page.goto('/auth/login');
  await page.locator('input[type="email"], input[name="email"]').first().fill(u.email);
  await page.locator('input[type="password"]').first().fill(u.password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/dashboard/, { timeout: 20_000 });
}

export const VIEWPORTS = [
  [320, 568], [375, 667], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440],
];

export const ROUTES = [
  '/dashboard', '/collection', '/plants', '/journal', '/growth', '/reminders',
  '/task-management', '/diagnostic-scan', '/tips', '/history-logs', '/settings', '/profile',
];
