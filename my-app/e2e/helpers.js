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
  return { email, password, uid: j.localId, name, idToken: j.idToken };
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

const ts = (d) => ({ timestampValue: new Date(d).toISOString() });
const s = (v) => ({ stringValue: String(v) });
async function put(col, id, fields) {
  const r = await fetch(`${FS}/${col}/${id}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields }),
  });
  if (!r.ok) throw new Error(`seed ${col}/${id} ${r.status} ${await r.text()}`);
}

/** Seed plants / reminders / journals for a user (emulator only). */
export async function seedGarden(uid) {
  const names = [
    'Monstera Deliciosa', 'Epipremnum aureum "Golden Pothos Extraordinarily Long Cultivar Name"',
    'Ficus lyrata', 'Aloe vera', 'Sansevieria trifasciata Laurentii', 'Spathiphyllum wallisii',
  ];
  const ids = [];
  for (let i = 0; i < names.length; i++) {
    const id = `seedplant${i}_${uid.slice(0, 6)}`;
    ids.push(id);
    await put('plants', `cat${i}`, {
      name: s(names[i]), scientificName: s(names[i]), imageUrl: s(''),
      description: s('A hardy houseplant.'), sunlight: s('Bright indirect'),
      wateringFrequency: s('Weekly'), fertilizerFrequency: s('Monthly'), growthDays: { integerValue: '90' },
    });
    await put('userPlants', id, {
      userId: s(uid), plantId: s(`cat${i}`), nickname: s(names[i]), commonName: s(names[i]),
      scientificName: s(names[i]), imageUrl: s(''),
      healthStatus: s(['HEALTHY', 'WARNING', 'SICK'][i % 3]), currentStage: s('Early Growth'),
      plantedDate: ts(Date.now() - 20 * 864e5), createdAt: ts(Date.now() - i * 36e5),
    });
  }
  const types = ['WATER', 'FERTILIZE', 'REPOT', 'CUSTOM'];
  for (let i = 0; i < 6; i++) {
    await put('reminders', `rem${i}_${uid.slice(0, 6)}`, {
      userId: s(uid), userPlantId: s(ids[i % ids.length]), title: s(`Reminder ${i} for a plant with a long descriptive title`),
      type: s(types[i % 4]), reminderDate: ts(Date.now() + (i - 2) * 864e5), completed: { booleanValue: false },
      createdAt: ts(Date.now()),
    });
  }
  for (let i = 0; i < 4; i++) {
    await put('journals', `jr${i}_${uid.slice(0, 6)}`, {
      userId: s(uid), userPlantId: s(ids[i]), customPlantLabel: s(''), title: s(`Journal entry number ${i}`),
      content: s('Watered and rotated the pot. '.repeat(12)), imageUrl: s(''), createdAt: ts(Date.now() - i * 864e5), updatedAt: ts(Date.now()),
    });
  }
  return ids;
}
