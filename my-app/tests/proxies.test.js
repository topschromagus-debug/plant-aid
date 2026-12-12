import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import gemini from '../api/gemini.js';
import plantid, { resetPlantIdCacheForTests } from '../api/plantid.js';
import weather, { buildUpstream } from '../api/weather.js';
import push from '../api/push.js';
import { resetRateForTests } from '../api/_lib/rateLimit.js';
import { createFakeStore, createFakePush } from './helpers/fakeStore.js';

const KEYS = { GEMINI_API_KEY: 'gem-SECRET-KEY-123456', PLANT_ID_API_KEY: 'pid-SECRET-KEY-123456', WEATHER_API_KEY: 'owm-SECRET-KEY-123456', FIREBASE_API_KEY: 'fb-public-key' };
const realFetch = globalThis.fetch;
const saved = {};

beforeEach(() => {
  for (const [k, v] of Object.entries(KEYS)) { saved[k] = process.env[k]; process.env[k] = v; }
  delete process.env.VITE_GEMINI_API_KEY;
  resetRateForTests();
  resetPlantIdCacheForTests();
  // Firebase ID-token verification (Google identity lookup) is stubbed
  globalThis.fetch = async (url) => {
    if (String(url).includes('identitytoolkit')) return new Response(JSON.stringify({ users: [{ localId: 'uid-1' }] }), { status: 200 });
    throw new Error(`unexpected network call to ${url}`);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of Object.keys(KEYS)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

function call(handler, { method = 'POST', url = '/', body, token = 'good-token-123', deps } = {}) {
  const raw = body === undefined ? '' : JSON.stringify(body);
  const req = Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), { method, url, headers: token ? { authorization: `Bearer ${token}`, 'user-agent': 'test' } : {} });
  const res = {
    statusCode: 200, headers: {}, body: '',
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(t) { this.body = t ?? ''; this.done = true; },
  };
  return handler(req, res, deps).then(() => ({ status: res.statusCode, headers: res.headers, text: res.body, json: () => JSON.parse(res.body || 'null') }));
}

const genBody = { action: 'generate', model: 'gemini-2.5-flash', request: { contents: [{ parts: [{ text: 'hi' }] }] } };

test('gemini proxy: requires sign-in, a POST, and a valid model/body', async () => {
  assert.equal((await call(gemini, { token: null, body: genBody })).status, 401);
  assert.equal((await call(gemini, { method: 'GET' })).status, 405);
  assert.equal((await call(gemini, { body: { ...genBody, model: '../../etc' } })).status, 400);
  assert.equal((await call(gemini, { body: { action: 'generate', model: 'gemini-2.5-flash' } })).status, 400);
  assert.equal((await call(gemini, { body: { action: 'delete' } })).status, 400);
});

test('gemini proxy: the key goes server-side in a header, never in the URL, and never back to the browser', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url: String(url), headers: init.headers };
    return new Response(JSON.stringify({ error: { message: `bad key ${KEYS.GEMINI_API_KEY}` } }), { status: 400 });
  };
  const r = await call(gemini, { body: genBody, deps: { fetchImpl } });
  assert.equal(r.status, 400); // Google's status is passed through for the client's retry logic
  assert.ok(!seen.url.includes(KEYS.GEMINI_API_KEY));
  assert.equal(seen.headers['x-goog-api-key'], KEYS.GEMINI_API_KEY);
  assert.ok(!r.text.includes(KEYS.GEMINI_API_KEY));
  assert.match(r.text, /redacted/);
});

test('gemini proxy: upstream timeout becomes a clean 504 with no internals', async () => {
  const fetchImpl = async () => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; };
  const r = await call(gemini, { body: genBody, deps: { fetchImpl } });
  assert.equal(r.status, 504);
  assert.deepEqual(r.json(), { error: 'upstream_timeout' });
});

test('gemini proxy: no key configured => 503, not a crash', async () => {
  delete process.env.GEMINI_API_KEY;
  assert.equal((await call(gemini, { body: genBody })).status, 503);
});

const img = 'A'.repeat(500);

test('plant.id proxy: validates images, hides the key, forwards only known fields', async () => {
  assert.equal((await call(plantid, { body: { images: [] } })).status, 400);
  assert.equal((await call(plantid, { body: { images: ['x'] } })).status, 400);
  assert.equal((await call(plantid, { token: null, body: { images: [img] } })).status, 401);

  let seen;
  const fetchImpl = async (url, init) => { seen = { url: String(url), headers: init.headers, body: JSON.parse(init.body) }; return new Response('{"result":{}}', { status: 200 }); };
  const r = await call(plantid, { body: { images: [img], evil: 'drop-me', latitude: 14.6 }, deps: { fetchImpl } });
  assert.equal(r.status, 200);
  assert.equal(seen.headers['Api-Key'], KEYS.PLANT_ID_API_KEY);
  assert.ok(!seen.url.includes(KEYS.PLANT_ID_API_KEY));
  assert.equal(seen.body.evil, undefined);
  assert.equal(seen.body.latitude, 14.6);
  assert.equal(seen.body.health, 'all');
});

test('plant.id proxy: an identical request right after is served once (no double credit use)', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return new Response('{"result":{}}', { status: 200 }); };
  await call(plantid, { body: { images: [img] }, deps: { fetchImpl } });
  await call(plantid, { body: { images: [img] }, deps: { fetchImpl } });
  assert.equal(calls, 1);
});

test('plant.id proxy: provider errors (e.g. no credits) pass through so the client can explain them', async () => {
  const fetchImpl = async () => new Response('{"error":"credits"}', { status: 429 });
  const r = await call(plantid, { body: { images: [img] }, deps: { fetchImpl } });
  assert.equal(r.status, 429);
});

test('weather proxy: allow-listed kinds only, coordinates validated, cached, honest fetched-at header', async () => {
  assert.equal(buildUpstream('nope', {}), null);
  assert.equal(buildUpstream('current', { lat: '999', lon: '1' }), null);
  assert.equal(buildUpstream('current', { lat: 'abc', lon: '1' }), null);
  assert.equal(buildUpstream('direct', { q: '' }), null);
  assert.ok(buildUpstream('forecast', { lat: '14.6', lon: '120.98' }).path.includes('/data/2.5/forecast'));

  assert.equal((await call(weather, { method: 'GET', url: '/api/weather?kind=admin', token: null })).status, 401);
  assert.equal((await call(weather, { method: 'GET', url: '/api/weather?kind=admin' })).status, 400);

  let calls = 0;
  let upstreamUrl;
  const fetchImpl = async (url) => { calls += 1; upstreamUrl = String(url); return new Response('{"main":{"temp":30}}', { status: 200 }); };
  const url = '/api/weather?kind=current&lat=14.61&lon=120.99';
  const r1 = await call(weather, { method: 'GET', url, deps: { fetchImpl } });
  const r2 = await call(weather, { method: 'GET', url, deps: { fetchImpl } });
  assert.equal(r1.status, 200);
  assert.equal(r2.headers['x-plantaid-cache'], 'hit');
  assert.equal(calls, 1);
  assert.ok(Number(r1.headers['x-plantaid-fetched-at']) > 1_700_000_000_000);
  assert.ok(upstreamUrl.includes('appid=')); // sent to the provider only
  assert.ok(!r1.text.includes(KEYS.WEATHER_API_KEY));
});

test('weather proxy: provider failure is not cached and reports a clean error', async () => {
  const fetchImpl = async () => new Response('{"cod":401}', { status: 401 });
  const r = await call(weather, { method: 'GET', url: '/api/weather?kind=forecast&lat=10&lon=120', deps: { fetchImpl } });
  assert.equal(r.status, 401);
  let n = 0;
  const ok = async () => { n += 1; return new Response('{"list":[]}', { status: 200 }); };
  await call(weather, { method: 'GET', url: '/api/weather?kind=forecast&lat=10&lon=120', deps: { fetchImpl: ok } });
  assert.equal(n, 1);
});

// ── push endpoint ────────────────────────────────────────────

const TOKEN = 'https://fcm.googleapis.com/fcm/send/' + 'f'.repeat(30) + ':' + 'A'.repeat(120);
const SUB = (endpoint) => ({ endpoint, keys: { p256dh: 'B' + 'x'.repeat(86), auth: 'a'.repeat(22) } });
const TOKEN_B = 'https://updates.push.services.mozilla.com/wpush/v2/' + 'e'.repeat(30) + 'B'.repeat(120);

test('push: registering a token is bound to the verified user; bad tokens and bad actions are rejected', async () => {
  const store = createFakeStore();
  const registered = [];
  store.registerDevice = async (uid, token) => { registered.push({ uid, token }); return 'dev1'; };
  const r = await call(push, { body: { action: 'register', subscription: SUB(TOKEN), platform: 'web' }, deps: { store } });
  assert.equal(r.status, 200);
  assert.deepEqual(registered, [{ uid: 'uid-1', token: TOKEN }]); // uid comes from the verified ID token, never from the body
  assert.equal((await call(push, { body: { action: 'register', subscription: { endpoint: 'http://evil.example/x', keys: {} } }, deps: { store } })).status, 400);
  assert.equal((await call(push, { body: { action: 'register', subscription: SUB(TOKEN), uid: 'someone-else' }, deps: { store } })).status, 200);
  assert.equal(registered[1].uid, 'uid-1');
  assert.equal((await call(push, { body: { action: 'hack' }, deps: { store } })).status, 400);
  assert.equal((await call(push, { token: null, body: { action: 'register', subscription: SUB(TOKEN) }, deps: { store } })).status, 401);
});

test('push: immediate test goes only to the caller own registered device and reports what really happened; notify only for plants the user owns', async () => {
  const store = createFakeStore({ users: [{ uid: 'uid-1', settings: {} }], devices: { 'uid-1': [{ id: 'd1', token: TOKEN }, { id: 'd2', token: TOKEN_B }] }, plants: [{ id: 'mine', userId: 'uid-1', nickname: 'Rose' }, { id: 'theirs', userId: 'other', nickname: 'Fern' }] });
  store.getPlantOwner = async (id) => store.state.plants.find((p) => p.id === id) || null;
  const fake = createFakePush();
  const t = await call(push, { body: { action: 'test', token: TOKEN }, deps: { store, push: fake } });
  assert.equal(t.status, 200);
  assert.equal(t.json().ok, true);
  assert.equal(t.json().test.status, 'accepted_by_push_service');
  assert.equal(fake.sent.length, 1);
  assert.deepEqual(fake.sent[0].tokens, [TOKEN]); // never the account's other devices
  assert.equal(fake.sent[0].message.title, 'PlantAid Test Notification'); // server-controlled copy
  assert.ok(!JSON.stringify(t.json()).includes(TOKEN), 'no FCM token in the response');
  const cool = await call(push, { body: { action: 'test', token: TOKEN }, deps: { store, push: fake } });
  assert.equal(cool.status, 429); // cooldown stops spam
  assert.equal(fake.sent.length, 1);

  const fresh = createFakeStore({ users: [{ uid: 'uid-1', settings: {} }], devices: { 'uid-1': [{ id: 'd1', token: TOKEN }] } });
  const other = await call(push, { body: { action: 'test', token: TOKEN_B }, deps: { store: fresh, push: fake } }); // someone else's / unknown token
  assert.equal(other.status, 409);
  assert.equal(fake.sent.length, 1);
  const noToken = await call(push, { body: { action: 'test' }, deps: { store: fresh, push: fake } });
  assert.equal(noToken.status, 400);

  const n1 = await call(push, { body: { action: 'notify', kind: 'plant_health', plantId: 'theirs', symptom: 'yellowing' }, deps: { store, push: fake } });
  assert.equal(n1.status, 403);
  const n2 = await call(push, { body: { action: 'notify', kind: 'plant_health', plantId: 'mine', symptom: 'yellowing', scanId: 's1' }, deps: { store, push: fake } });
  assert.equal(n2.json().created, true);
  const n3 = await call(push, { body: { action: 'notify', kind: 'plant_health', plantId: 'mine', symptom: 'yellowing', scanId: 's1' }, deps: { store, push: fake } });
  assert.equal(n3.json().created, false); // same scan never notifies twice
  assert.equal((await call(push, { body: { action: 'notify', kind: 'rain_detected', plantId: 'mine' }, deps: { store, push: fake } })).status, 400);
});
