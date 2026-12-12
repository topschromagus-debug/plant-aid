// Native Web Push transport: subscription validation (SSRF guard), the sender, the config endpoint, and the service worker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPushEndpoint, validateSubscription } from '../api/_lib/subscription.js';
import { createPushSender, vapidProblems } from '../api/_lib/store.js';
import { classifyFcmError } from '../src/algorithms/notificationPolicy.js';

const EP = 'https://fcm.googleapis.com/fcm/send/' + 'x'.repeat(60);
const KEYS = { p256dh: 'B' + 'x'.repeat(86), auth: 'a'.repeat(22) };

test('only real browser push services are accepted as endpoints (the server will POST to them)', () => {
  assert.equal(isPushEndpoint(EP), true);
  assert.equal(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/' + 'a'.repeat(60)), true);
  assert.equal(isPushEndpoint('https://web.push.apple.com/' + 'a'.repeat(60)), true);
  for (const bad of ['http://fcm.googleapis.com/fcm/send/' + 'x'.repeat(60), 'https://evil.example.com/' + 'x'.repeat(60), 'https://169.254.169.254/latest/meta-data/' + 'x'.repeat(30), 'https://fcm.googleapis.com.evil.com/' + 'x'.repeat(60), 'https://user:pw@fcm.googleapis.com/' + 'x'.repeat(60), 'https://localhost:8080/' + 'x'.repeat(60), 'javascript:alert(1)', '', null, 42]) {
    assert.equal(isPushEndpoint(bad), false, String(bad));
  }
});

test('subscriptions need well-formed encryption keys', () => {
  assert.deepEqual(validateSubscription({ endpoint: EP, keys: KEYS, extra: 'ignored' }), { endpoint: EP, keys: KEYS });
  assert.equal(validateSubscription({ endpoint: EP }), null);
  assert.equal(validateSubscription({ endpoint: EP, keys: { p256dh: 'short', auth: KEYS.auth } }), null);
  assert.equal(validateSubscription({ endpoint: EP, keys: { p256dh: KEYS.p256dh, auth: '<script>' } }), null);
  assert.equal(validateSubscription(null), null);
});

test('sender: needs VAPID keys, sends an encrypted payload per device and reports each result honestly', async () => {
  assert.throws(() => createPushSender({ env: {} }), /VAPID/);
  const calls = [];
  const lib = {
    async sendNotification(sub, payload, opts) {
      calls.push({ sub, payload: JSON.parse(payload), opts });
      if (sub.endpoint.endsWith('gone')) { const e = new Error('gone'); e.statusCode = 410; throw e; }
      if (sub.endpoint.endsWith('down')) throw new Error('socket hang up');
    },
  };
  const sender = createPushSender({ env: { VAPID_PUBLIC_KEY: 'B' + 'x'.repeat(86), VAPID_PRIVATE_KEY: 'y'.repeat(43), VAPID_SUBJECT: 'https://example.com' }, lib });
  assert.equal(sender.publicKey, 'B' + 'x'.repeat(86));
  const ok = EP; const gone = EP + 'gone'; const down = EP + 'down'; const legacy = 'old-fcm-token';
  const devices = [{ token: ok, keys: KEYS }, { token: gone, keys: KEYS }, { token: down, keys: KEYS }, { token: legacy }];
  const res = await sender.send([ok, gone, down, legacy], { title: 'T', body: 'B', url: '/plants/1', notificationId: 'n1', silent: true }, devices);
  assert.deepEqual(res.map((r) => [r.ok, r.code]), [[true, undefined], [false, 'push/410'], [false, 'push/network'], [false, 'push/legacy']]);
  assert.equal(calls.length, 3, 'the legacy record is never sent');
  assert.equal(calls[0].payload.title, 'T');
  assert.equal(calls[0].payload.silent, '1');
  assert.equal(calls[0].opts.vapidDetails.privateKey, 'y'.repeat(43)); // used server-side only
  assert.deepEqual(res.map((r) => classifyFcmError(r.code)).slice(1), ['remove', 'retry', 'remove']);
  assert.equal(classifyFcmError('push/400'), 'fail');
  assert.equal(classifyFcmError('push/503'), 'retry');
});

test('service worker: validates payloads and only opens PlantAid pages', () => {
  const src = readFileSync(new URL('../public/notification-sw.js', import.meta.url), 'utf8');
  assert.match(src, /self\.addEventListener\('push'/);
  assert.match(src, /self\.addEventListener\('notificationclick'/);
  assert.match(src, /event\.waitUntil/);
  assert.match(src, /origin !== self\.location\.origin/); // no external redirects
  assert.match(src, /catch/); // malformed payloads cannot crash it
  assert.doesNotMatch(src, /firebase/i);
});

test('no Firebase Messaging remains in the app or server', () => {
  for (const f of ['../src/service/pushClient.js', '../api/_lib/firebaseAdmin.js', '../api/_lib/store.js', '../api/push.js']) {
    assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), 'utf8'), /firebase\/messaging|firebase-admin\/messaging|getMessaging|sendEachForMulticast/, f);
  }
});

test('VAPID configuration problems are named precisely, and common paste slips are tolerated', () => {
  const pub = 'B' + 'x'.repeat(86); // 65 bytes
  const priv = 'y'.repeat(43); // 32 bytes
  assert.deepEqual(vapidProblems({}), ['VAPID_PUBLIC_KEY is missing', 'VAPID_PRIVATE_KEY is missing']);
  assert.deepEqual(vapidProblems({ VAPID_PUBLIC_KEY: pub }), ['VAPID_PRIVATE_KEY is missing']);
  assert.match(vapidProblems({ VAPID_PUBLIC_KEY: 'nope!', VAPID_PRIVATE_KEY: priv })[0], /not a valid key/);
  assert.deepEqual(vapidProblems({ VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv }), []);
  // pasted with quotes, spaces or the "NAME=" prefix
  assert.deepEqual(vapidProblems({ VAPID_PUBLIC_KEY: ` "VAPID_PUBLIC_KEY=${pub}" `, VAPID_PRIVATE_KEY: `VAPID_PRIVATE_KEY=${priv}` }), []);
  const s = createPushSender({ env: { VAPID_PUBLIC_KEY: `VAPID_PUBLIC_KEY=${pub}`, VAPID_PRIVATE_KEY: `"${priv}"` }, lib: { sendNotification: async () => {} } });
  assert.equal(s.publicKey, pub);
  assert.ok(!JSON.stringify(vapidProblems({ VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: 'bad' })).includes('bad'), 'values are never echoed');
});
