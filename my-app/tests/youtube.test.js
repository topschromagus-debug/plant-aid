import test from 'node:test';
import assert from 'node:assert/strict';

import { parseRequest, buildQuery, cacheKey, normalizeText, isValidVideoId } from '../api/_lib/queryBuilder.js';
import { getCached, setCached, dedupe, consumeSearchBudget, tripQuotaBreaker, resetForTests } from '../api/_lib/cache.js';
import { checkRate, resetRateForTests } from '../api/_lib/rateLimit.js';
import { parseDuration, shapeVideos, findVideos, YouTubeError } from '../api/_lib/youtubeClient.js';
import { verifyFirebaseToken } from '../api/_lib/auth.js';
import handler from '../api/youtube.js';

// ── query builder / validation ──────────────────────────────
test('rejects unknown type, topic and language', () => {
  assert.equal(parseRequest({ type: 'x' }).ok, false);
  assert.equal(parseRequest({ type: 'topic', topic: 'hack' }).ok, false);
  assert.equal(parseRequest({ type: 'topic', topic: 'soil', lang: 'fr' }).ok, false);
  assert.equal(parseRequest({ type: 'topic' }).ok, false);
});

test('plant and disease types require their fields', () => {
  assert.equal(parseRequest({ type: 'plant' }).ok, false);
  assert.equal(parseRequest({ type: 'disease', plant: 'Tomato' }).ok, false);
  const ok = parseRequest({ type: 'disease', plant: 'Tomato', condition: 'early blight' });
  assert.equal(ok.ok, true);
});

test('free text is sanitized and length-capped', () => {
  const v = parseRequest({ type: 'plant', plant: '<script>alert(1)</script>Basil' + 'x'.repeat(200), topic: 'watering' });
  assert.equal(v.ok, true);
  assert.ok(!/[<>()]/.test(v.value.plant));
  assert.ok(v.value.plant.length <= 60);
  assert.equal(normalizeText(123), '');
});

test('builds contextual queries in English and Filipino', () => {
  const en = buildQuery(parseRequest({ type: 'plant', plant: 'Basil', sci: 'Ocimum basilicum', topic: 'watering' }).value);
  assert.match(en, /Basil Ocimum basilicum watering guide tropical/);
  const fil = buildQuery(parseRequest({ type: 'plant', plant: 'Basil', topic: 'watering', lang: 'fil' }).value);
  assert.match(fil, /pagdidilig Philippines/);
  const dis = buildQuery(parseRequest({ type: 'disease', plant: 'Tomato', condition: 'early blight' }).value);
  assert.match(dis, /Tomato early blight/);
  assert.ok(buildQuery(parseRequest({ type: 'topic', topic: 'composting' }).value).length <= 150);
});

test('cache keys are normalized', () => {
  const a = parseRequest({ type: 'plant', plant: 'BASIL', topic: 'care' }).value;
  const b = parseRequest({ type: 'plant', plant: 'basil', topic: 'care' }).value;
  assert.equal(cacheKey(a), cacheKey(b));
});

test('video id validation', () => {
  assert.equal(isValidVideoId('dQw4w9WgXcQ'), true);
  assert.equal(isValidVideoId('abc'), false);
  assert.equal(isValidVideoId('dQw4w9WgXc"'), false);
});

// ── cache / budget / rate limit ─────────────────────────────
test('cache expires after TTL', () => {
  resetForTests();
  setCached('k', { a: 1 }, 1000, 0);
  assert.deepEqual(getCached('k', 500), { a: 1 });
  assert.equal(getCached('k', 1500), null);
});

test('concurrent identical searches are de-duplicated', async () => {
  resetForTests();
  let calls = 0;
  const fn = async () => { calls += 1; await new Promise((r) => setTimeout(r, 10)); return 'v'; };
  const [a, b] = await Promise.all([dedupe('x', fn), dedupe('x', fn)]);
  assert.equal(a, 'v');
  assert.equal(b, 'v');
  assert.equal(calls, 1);
});

test('daily budget and quota breaker stop upstream calls', () => {
  resetForTests();
  assert.equal(consumeSearchBudget(2, 1000), true);
  assert.equal(consumeSearchBudget(2, 1000), true);
  assert.equal(consumeSearchBudget(2, 1000), false);
  resetForTests();
  tripQuotaBreaker(5000, 0);
  assert.equal(consumeSearchBudget(10, 1000), false);
  assert.equal(consumeSearchBudget(10, 6000), true);
});

test('rate limiter blocks after the limit and recovers', () => {
  resetRateForTests();
  for (let i = 0; i < 3; i += 1) assert.equal(checkRate('u', { limit: 3, windowMs: 1000, now: 0 }), true);
  assert.equal(checkRate('u', { limit: 3, windowMs: 1000, now: 10 }), false);
  assert.equal(checkRate('u', { limit: 3, windowMs: 1000, now: 2000 }), true);
});

// ── youtube client (mocked upstream) ────────────────────────
const item = (id, over = {}) => ({
  id,
  snippet: { title: `Title ${id}`, channelTitle: 'Chan', publishedAt: '2024-01-01T00:00:00Z', liveBroadcastContent: 'none' },
  contentDetails: { duration: 'PT5M30S' },
  status: { embeddable: true, privacyStatus: 'public', madeForKids: false },
  ...over,
});

test('parses ISO durations', () => {
  assert.equal(parseDuration('PT5M30S'), 330);
  assert.equal(parseDuration('PT1H2M3S'), 3723);
  assert.equal(parseDuration('garbage'), 0);
});

test('filters unplayable, live, too short and duplicate videos', () => {
  const items = [
    item('aaaaaaaaaaa'),
    item('bbbbbbbbbbb', { status: { embeddable: false, privacyStatus: 'public' } }),
    item('ccccccccccc', { snippet: { title: 'Live', channelTitle: 'c', liveBroadcastContent: 'live' } }),
    item('ddddddddddd', { contentDetails: { duration: 'PT20S' } }),
    item('eeeeeeeeeee', { snippet: { title: 'Title aaaaaaaaaaa', channelTitle: 'c', liveBroadcastContent: 'none' } }),
    item('fffffffffff', { contentDetails: { duration: 'PT4M', regionRestriction: { blocked: ['PH'] } } }),
    item('bad id!'),
  ];
  const out = shapeVideos(items, ['aaaaaaaaaaa']);
  assert.deepEqual(out.map((v) => v.id), ['aaaaaaaaaaa']);
  assert.equal(out[0].watchUrl, 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
});

function mockFetch(routes) {
  const calls = [];
  const f = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const route = routes.shift();
    return route;
  };
  f.calls = calls;
  return f;
}
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

test('findVideos does one search + one batched videos.list and never puts the key in the URL', async () => {
  const f = mockFetch([
    json({ items: [{ id: { videoId: 'aaaaaaaaaaa' } }, { id: { videoId: 'bbbbbbbbbbb' } }] }),
    json({ items: [item('aaaaaaaaaaa'), item('bbbbbbbbbbb')] }),
  ]);
  const videos = await findVideos('q', 'en', 'SECRET', f);
  assert.equal(videos.length, 2);
  assert.equal(f.calls.length, 2);
  assert.match(f.calls[0].url, /\/search\?/);
  assert.match(f.calls[1].url, /\/videos\?/);
  assert.match(f.calls[1].url, /id=aaaaaaaaaaa%2Cbbbbbbbbbbb/);
  for (const c of f.calls) {
    assert.ok(!c.url.includes('SECRET'));
    assert.equal(c.opts.headers['x-goog-api-key'], 'SECRET');
  }
});

test('quota errors are not retried', async () => {
  const f = mockFetch([json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403), json({})]);
  await assert.rejects(findVideos('q', 'en', 'k', f), (e) => e instanceof YouTubeError && e.code === 'quota');
  assert.equal(f.calls.length, 1);
});

test('5xx is retried once then reported as unavailable', async () => {
  const f = mockFetch([json({}, 503), json({}, 503), json({})]);
  await assert.rejects(findVideos('q', 'en', 'k', f), (e) => e.code === 'unavailable');
  assert.equal(f.calls.length, 2);
});

test('network failure is mapped to unavailable', async () => {
  const f = async () => { throw new Error('boom'); };
  await assert.rejects(findVideos('q', 'en', 'k', f), (e) => e.code === 'unavailable');
});

test('empty search returns no videos without calling videos.list', async () => {
  const f = mockFetch([json({ items: [] })]);
  assert.deepEqual(await findVideos('q', 'en', 'k', f), []);
  assert.equal(f.calls.length, 1);
});

// ── auth ────────────────────────────────────────────────────
test('rejects missing / malformed auth header', async () => {
  assert.equal(await verifyFirebaseToken(undefined), null);
  assert.equal(await verifyFirebaseToken('Basic abc'), null);
});

test('accepts a token Google confirms and caches it', async () => {
  process.env.FIREBASE_API_KEY = 'fb';
  const f = mockFetch([json({ users: [{ localId: 'uid-1' }] })]);
  assert.equal(await verifyFirebaseToken('Bearer tok-1', { fetchImpl: f, now: 0 }), 'uid-1');
  assert.equal(await verifyFirebaseToken('Bearer tok-1', { fetchImpl: f, now: 1000 }), 'uid-1');
  assert.equal(f.calls.length, 1);
  const bad = mockFetch([json({ error: {} }, 400)]);
  assert.equal(await verifyFirebaseToken('Bearer tok-2', { fetchImpl: bad, now: 0 }), null);
});

// ── handler (end to end, no network) ────────────────────────
function fakeRes() {
  return { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } };
}

test('handler: missing YOUTUBE_API_KEY degrades gracefully', async () => {
  delete process.env.YOUTUBE_API_KEY;
  const res = fakeRes();
  await handler({ method: 'GET', url: '/api/youtube?type=topic&topic=soil', headers: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.status, 'not_configured');
});

test('handler: unauthenticated and non-GET requests are rejected', async () => {
  process.env.YOUTUBE_API_KEY = 'k';
  let res = fakeRes();
  await handler({ method: 'GET', url: '/api/youtube?type=topic&topic=soil', headers: {} }, res);
  assert.equal(res.statusCode, 401);
  res = fakeRes();
  await handler({ method: 'POST', url: '/api/youtube', headers: {} }, res);
  assert.equal(res.statusCode, 405);
  delete process.env.YOUTUBE_API_KEY;
});
