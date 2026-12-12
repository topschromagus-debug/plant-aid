// Push test notifications (immediate + delayed), diagnostics status, device records, confirmation.
// FCM is a fake: these tests prove OUR server logic, not delivery to a real phone.
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import push from '../api/push.js';
import { resetRateForTests } from '../api/_lib/rateLimit.js';
import { allowedDelays, cooldownReason, COOLDOWN_MS } from '../api/_lib/pushTests.js';
import { describeUserAgent } from '../api/_lib/device.js';
import { createFakeStore, createFakePush } from './helpers/fakeStore.js';

const TOKEN = 'https://fcm.googleapis.com/fcm/send/' + 'f'.repeat(30) + ':' + 'A'.repeat(120);
const SUB = (endpoint) => ({ endpoint, keys: { p256dh: 'B' + 'x'.repeat(86), auth: 'a'.repeat(22) } });
const TOKEN_B = 'https://updates.push.services.mozilla.com/wpush/v2/' + 'e'.repeat(30) + 'B'.repeat(120);
const realFetch = globalThis.fetch;
let uidForToken = 'uid-1';

beforeEach(() => {
  process.env.FIREBASE_API_KEY = 'fb-public-key';
  resetRateForTests();
  uidForToken = 'uid-1';
  globalThis.fetch = async (url) => {
    if (String(url).includes('identitytoolkit')) return new Response(JSON.stringify({ users: [{ localId: uidForToken }] }), { status: 200 });
    throw new Error(`unexpected network call to ${url}`);
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

function call(body, deps, { token = 'good-token-123' } = {}) {
  const raw = JSON.stringify(body);
  const req = Object.assign(Readable.from([Buffer.from(raw)]), { method: 'POST', url: '/', headers: token ? { authorization: `Bearer ${token}`, 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0 Mobile Safari/537.36' } : {} });
  const res = { statusCode: 200, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(t) { this.body = t ?? ''; } };
  return push(req, res, deps).then(() => ({ status: res.statusCode, json: () => JSON.parse(res.body || 'null'), text: res.body }));
}
const mk = (extra = {}) => createFakeStore({ users: [{ uid: 'uid-1', settings: {} }], devices: { 'uid-1': [{ id: 'd1', token: TOKEN }] }, ...extra });

test('delayed test: scheduled first, sent by the server only when due, exactly once, and recorded', async () => {
  const store = mk();
  const fake = createFakePush();
  const pending = [];
  let sleptMs = null;
  const deps = { store, push: fake, waitUntil: (p) => pending.push(p), sleep: async (ms) => { sleptMs = ms; } };
  const r = await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 30 }, deps);
  assert.equal(r.status, 202);
  assert.equal(r.json().test.status, 'scheduled');
  assert.ok(r.json().test.dueAt, 'the scheduled delivery time is returned');
  assert.equal(fake.sent.length, 0, 'nothing is sent at request time');
  assert.ok(sleptMs > 25_000 && sleptMs <= 30_000, `waits for the due time on the server (${sleptMs})`);
  await Promise.all(pending);
  assert.equal(fake.sent.length, 1);
  assert.deepEqual(fake.sent[0].tokens, [TOKEN]);
  assert.equal(fake.sent[0].message.title, 'PlantAid Background Notification Test');
  const id = r.json().test.id;
  assert.equal((await store.getPushTest('uid-1', id)).status, 'accepted_by_push_service');
  // a duplicate execution cannot send it again
  assert.equal(await store.claimPushTest('uid-1', id), false);
});

test('delayed test: only the allowed delays are accepted; 60 s only when the project enables it', async () => {
  const deps = () => ({ store: mk(), push: createFakePush(), waitUntil: () => {}, sleep: async () => {} });
  assert.equal((await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 5 }, deps())).status, 400);
  assert.equal((await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 60 }, deps())).status, 400);
  assert.deepEqual(allowedDelays({}), [15, 30, 45]);
  assert.deepEqual(allowedDelays({ PUSH_TEST_MAX_DELAY: '60' }), [15, 30, 45, 60]);
  assert.equal((await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 60 }, { ...deps(), env: { PUSH_TEST_MAX_DELAY: '60' } })).status, 202);
});

test('delayed test: no second test while one is pending; cooldown after any test', async () => {
  const store = mk();
  const deps = { store, push: createFakePush(), waitUntil: () => {}, sleep: async () => {} };
  assert.equal((await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 15 }, deps)).status, 202);
  const again = await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 15 }, deps);
  assert.equal(again.status, 429);
  assert.ok(again.json().retryAfterMs > 0);
});

test('a scheduled test that never ran is reported as expired, not as a success', async () => {
  const store = mk();
  const t0 = new Date('2026-03-10T00:00:00Z');
  const deps = { store, push: createFakePush(), waitUntil: () => {}, sleep: () => new Promise(() => {}), now: () => t0 }; // the function is killed before the due time
  const r = await call({ action: 'test_delayed', token: TOKEN, delaySeconds: 15 }, deps);
  assert.equal(r.json().test.status, 'scheduled');
  const later = { ...deps, now: () => new Date(t0.getTime() + 15_000 + 120_000) };
  const s = await call({ action: 'status', token: TOKEN }, later);
  assert.equal(s.json().lastTest.status, 'expired');
  assert.equal(s.json().lastTest.failedCode, 'not_executed');
});

test('test results are honest: FCM errors are surfaced, dead tokens are removed, push preference is respected', async () => {
  const store = mk();
  const bad = createFakePush(() => 'push/410');
  const r = await call({ action: 'test', token: TOKEN }, { store, push: bad });
  assert.equal(r.json().ok, false);
  assert.equal(r.json().test.status, 'failed');
  assert.equal(r.json().test.failedCode, 'push/410');
  assert.equal((await store.getDevices('uid-1')).length, 0, 'permanently invalid token is removed');

  const off = createFakeStore({ users: [{ uid: 'uid-1', settings: { pushNotifications: false } }], devices: { 'uid-1': [{ id: 'd1', token: TOKEN }] } });
  const fake = createFakePush();
  const r2 = await call({ action: 'test', token: TOKEN }, { store: off, push: fake });
  assert.equal(r2.json().ok, false);
  assert.equal(r2.json().test.status, 'skipped_pref');
  assert.equal(fake.sent.length, 0);

  const flaky = mk();
  const r3 = await call({ action: 'test', token: TOKEN }, { store: flaky, push: createFakePush(() => 'push/503') });
  assert.equal(r3.json().test.status, 'failed');
  const n = [...flaky.state.notifications.values()].find((x) => x.kind === 'test');
  assert.equal(n.pushStatus, 'failed', 'a failed test is never retried later by the scheduled sweep');
});

test('one account cannot test or confirm another account\'s device or test', async () => {
  const store = createFakeStore({ users: [{ uid: 'uid-1', settings: {} }, { uid: 'uid-2', settings: {} }], devices: { 'uid-1': [{ id: 'd1', token: TOKEN }], 'uid-2': [{ id: 'd2', token: TOKEN_B }] } });
  const fake = createFakePush();
  uidForToken = 'uid-2';
  assert.equal((await call({ action: 'test', token: TOKEN }, { store, push: fake }, { token: 'token-of-user-2' })).status, 409); // uid-1's token
  assert.equal(fake.sent.length, 0);
  uidForToken = 'uid-1';
  const ok = await call({ action: 'test', token: TOKEN }, { store, push: fake }, { token: 'token-of-user-1' });
  const id = ok.json().test.id;
  uidForToken = 'uid-2';
  resetRateForTests();
  assert.equal((await call({ action: 'confirm', testId: id, event: 'confirmed' }, { store }, { token: 'token-of-user-2' })).status, 404);
  // unauthenticated
  assert.equal((await call({ action: 'test', token: TOKEN }, { store, push: fake }, { token: null })).status, 401);
});

test('confirmation events are recorded separately from FCM acceptance', async () => {
  const store = mk();
  const r = await call({ action: 'test', token: TOKEN }, { store, push: createFakePush() });
  const id = r.json().test.id;
  assert.equal(r.json().test.confirmedAt, null, 'FCM acceptance alone never means "received"');
  assert.equal((await call({ action: 'confirm', testId: id, event: 'received' }, { store })).status, 200);
  assert.equal((await call({ action: 'confirm', testId: id, event: 'confirmed' }, { store })).status, 200);
  const t = await store.getPushTest('uid-1', id);
  assert.ok(t.receivedAt && t.confirmedAt && !t.notReceivedAt);
  assert.equal((await call({ action: 'confirm', testId: id, event: 'bogus' }, { store })).status, 400);
  assert.equal((await call({ action: 'confirm', testId: '../x', event: 'confirmed' }, { store })).status, 400);
});

test('status reports real server state and never returns tokens', async () => {
  const store = mk();
  const s = await call({ action: 'status', token: TOKEN }, { store, push: createFakePush() });
  const j = s.json();
  assert.equal(j.service, 'available');
  assert.equal(j.deviceRegistered, true);
  assert.equal(j.deviceCount, 1);
  assert.equal(j.lastTest, null);
  assert.ok(!s.text.includes(TOKEN));
  const other = await call({ action: 'status', token: TOKEN_B }, { store, push: createFakePush() });
  assert.equal(other.json().deviceRegistered, false);
});

test('device records: one per token, several per account, metadata stored, unregister removes only that device', async () => {
  const store = createFakeStore({ users: [{ uid: 'uid-1', settings: {} }] });
  await call({ action: 'register', subscription: SUB(TOKEN), platform: 'android' }, { store });
  await call({ action: 'register', subscription: SUB(TOKEN), platform: 'android' }, { store }); // same device again
  await call({ action: 'register', subscription: SUB(TOKEN_B), platform: 'web' }, { store });
  const list = await store.getDevices('uid-1');
  assert.equal(list.length, 2);
  assert.equal(list.find((d) => d.token === TOKEN).browser, 'Chrome');
  assert.equal(list.find((d) => d.token === TOKEN).os, 'Android');
  assert.equal(list[0].status, 'active');
  await call({ action: 'unregister', token: TOKEN }, { store });
  assert.deepEqual((await store.getDevices('uid-1')).map((d) => d.token), [TOKEN_B]);
});

test('helpers: cooldown window and user-agent description', () => {
  const now = new Date('2026-03-10T00:00:30Z');
  assert.equal(cooldownReason(null, now), null);
  assert.equal(cooldownReason({ requestedAt: new Date(now - 5000), status: 'accepted_by_push_service' }, now).error, 'cooldown');
  assert.equal(cooldownReason({ requestedAt: new Date(now - COOLDOWN_MS - 1), status: 'accepted_by_push_service' }, now), null);
  assert.deepEqual(describeUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17.0 Mobile Safari/604.1'), { browser: 'Safari', os: 'iOS' });
  assert.deepEqual(describeUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/126 Safari/537 Edg/126'), { browser: 'Edge', os: 'Windows' });
});

test('config returns only the PUBLIC VAPID key; without keys it is a clear 503', async () => {
  const store = mk();
  const ok = await call({ action: 'config' }, { store, push: { publicKey: 'PUBLICKEY', send: async () => [] } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json().publicKey, 'PUBLICKEY');
  assert.ok(!ok.text.includes('rivate'));
  delete process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PRIVATE_KEY;
  const none = await call({ action: 'config' }, { store });
  assert.equal(none.status, 503);
});

test('weather test: a labelled sample goes to the caller device, changes no schedule and creates no weather data', async () => {
  const store = mk({ tasks: [{ id: 't1', userId: 'uid-1', userPlantId: 'p1', type: 'WATER', status: 'PENDING', reminderDate: new Date('2026-03-10T08:00:00+08:00') }] });
  const before = JSON.stringify([...store.state.tasks.values()]);
  const fake = createFakePush();
  const r = await call({ action: 'test_weather', token: TOKEN, scenario: 'forecast' }, { store, push: fake });
  assert.equal(r.status, 200);
  assert.equal(r.json().test.status, 'accepted_by_push_service');
  assert.equal(r.json().test.scenario, 'forecast');
  assert.equal(fake.sent[0].message.title, 'PlantAid Weather Test');
  assert.match(fake.sent[0].message.body, /^Test alert/);
  assert.deepEqual(fake.sent[0].tokens, [TOKEN]);
  assert.equal(JSON.stringify([...store.state.tasks.values()]), before, 'schedules untouched');
  assert.equal(store.state.adjustments.size, 0);
  assert.deepEqual(Object.keys(store.state.weatherCache), []);
  resetRateForTests();
  assert.equal((await call({ action: 'test_weather', token: TOKEN, scenario: 'tornado' }, { store, push: fake })).status, 400);
  assert.equal((await call({ action: 'test_weather', token: TOKEN, scenario: 'heat' }, { store, push: fake })).status, 429); // shared cooldown
});

test('every weather test scenario sends a labelled sample and nothing else', async () => {
  const { WEATHER_SCENARIOS, WEATHER_TEST_BODIES } = await import('../api/_lib/pushTests.js');
  assert.equal(WEATHER_SCENARIOS.length, 14);
  for (const sc of WEATHER_SCENARIOS) {
    resetRateForTests();
    const store = mk();
    const fake = createFakePush();
    const r = await call({ action: 'test_weather', token: TOKEN, scenario: sc }, { store, push: fake });
    assert.equal(r.status, 200, sc);
    assert.equal(fake.sent[0].message.title, 'PlantAid Weather Test');
    assert.ok(fake.sent[0].message.body.startsWith('Test alert — ') && fake.sent[0].message.body.includes(WEATHER_TEST_BODIES[sc]), sc);
    assert.equal(store.state.adjustments.size + store.state.tasks.size, 0);
  }
});

test('status reports the real scheduler cadence (default 30 min, configurable) so the UI never over-promises', async () => {
  const s = await call({ action: 'status', token: TOKEN }, { store: mk(), push: createFakePush() });
  assert.equal(s.json().schedulerMinutes, 30);
  resetRateForTests();
  const f = await call({ action: 'status', token: TOKEN }, { store: mk(), push: createFakePush(), env: { PLANTAID_SCHEDULER_MINUTES: '5' } });
  assert.equal(f.json().schedulerMinutes, 5);
});
