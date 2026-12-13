import { test, expect } from '@playwright/test';
import { seedUser } from './helpers.js';

// Security / authorization tests against the Firestore emulator with real ID tokens.
const BASE = 'http://127.0.0.1:8080/v1/projects/plantaid-57b6a/databases/(default)/documents';
const call = (method, path, token, body) => fetch(`${BASE}/${path}`, {
  method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: body ? JSON.stringify({ fields: body }) : undefined,
}).then((r) => r.status);
const s = (v) => ({ stringValue: v });

test.describe('firestore rules', () => {
  let a, b;
  test.beforeAll(async () => { a = await seedUser(); b = await seedUser(); });
  test.skip(({ browserName }) => browserName !== 'chromium', 'API-only; run once');

  for (const col of ['userPlants', 'reminders', 'journals', 'identificationHistory', 'plantAnalysis', 'stageLogs']) {
    test(`${col}: owner CRUD ok, others and anonymous denied`, async () => {
      const id = `doc_${col}_${Date.now()}`;
      expect(await call('PATCH', `${col}/${id}`, a.idToken, { userId: s(a.uid), title: s('x') })).toBe(200);   // create own
      expect(await call('GET', `${col}/${id}`, a.idToken)).toBe(200);                                         // read own
      expect(await call('GET', `${col}/${id}`, b.idToken)).toBe(403);                                         // other user read
      expect(await call('GET', `${col}/${id}`, null)).toBe(403);                                              // anonymous read
      expect(await call('PATCH', `${col}/${id}`, b.idToken, { userId: s(b.uid) })).toBe(403);                 // hijack
      expect(await call('PATCH', `${col}/${id}x`, b.idToken, { userId: s(a.uid) })).toBe(403);                // create as someone else
      expect(await call('DELETE', `${col}/${id}`, b.idToken)).toBe(403);                                      // other user delete
      expect(await call('DELETE', `${col}/${id}`, a.idToken)).toBe(200);                                      // owner delete
    });
  }

  test('reading a not-yet-existing own-collection doc is allowed (transactions read before create)', async () => {
    expect(await call('GET', `userPlants/missing_${Date.now()}`, a.idToken)).toBe(404);
    expect(await call('GET', `userPlants/missing_${Date.now()}`, null)).toBe(403);
  });

  test('users: only the owner can read/write their profile', async () => {
    expect(await call('GET', `users/${a.uid}`, a.idToken)).toBe(200);
    expect(await call('GET', `users/${a.uid}`, b.idToken)).toBe(403);
    expect(await call('PATCH', `users/${a.uid}`, b.idToken, { name: s('evil') })).toBe(403);
  });

  test('plants catalog: signed-in read/create, no delete, no arbitrary update', async () => {
    const id = `cat_${Date.now()}`;
    expect(await call('PATCH', `plants/${id}`, a.idToken, { name: s('Fern') })).toBe(200);
    expect(await call('GET', `plants/${id}`, b.idToken)).toBe(200);
    expect(await call('GET', `plants/${id}`, null)).toBe(403);
    expect(await call('DELETE', `plants/${id}`, a.idToken)).toBe(403);
    expect(await call('PATCH', `plants/${id}?updateMask.fieldPaths=name`, b.idToken, { name: s('Hacked') })).toBe(403);
    expect(await call('PATCH', `plants/${id}?updateMask.fieldPaths=description`, b.idToken, { description: s('ok') })).toBe(200);
  });

  test('loginHistory: append-only and private', async () => {
    const id = `lh_${Date.now()}`;
    expect(await call('PATCH', `loginHistory/${id}`, a.idToken, { userId: s(a.uid) })).toBe(200);
    expect(await call('GET', `loginHistory/${id}`, b.idToken)).toBe(403);
    expect(await call('PATCH', `loginHistory/${id}`, a.idToken, { userId: s(a.uid), x: s('1') })).toBe(403);
    expect(await call('DELETE', `loginHistory/${id}`, a.idToken)).toBe(403);
  });

  test('unknown collections are denied by default', async () => {
    expect(await call('PATCH', `secrets/z`, a.idToken, { v: s('1') })).toBe(403);
  });
});
