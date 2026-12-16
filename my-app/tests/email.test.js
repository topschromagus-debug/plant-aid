import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import email from '../api/email.js';
import { resetRateForTests } from '../api/_lib/rateLimit.js';
import { esc, oneLine, safeName, isValidEmail, classifyBrevo } from '../api/_lib/mailer.js';
import { verifyFirebaseToken, verifyFirebaseUser } from '../api/_lib/auth.js';

const KEYS = {
  BREVO_API_KEY: 'xkeysib-SECRET-KEY-123456',
  BREVO_SENDER_EMAIL: 'noreply@plantaid.test',
  BREVO_SENDER_NAME: 'PlantAid',
  FEEDBACK_TO_EMAIL: 'owner@plantaid.test',
  FIREBASE_API_KEY: 'fb-public-key',
};
const realFetch = globalThis.fetch;
const realError = console.error;
const saved = {};

beforeEach(() => {
  for (const [k, v] of Object.entries(KEYS)) { saved[k] = process.env[k]; process.env[k] = v; }
  resetRateForTests();
  console.error = () => {}; // the handler logs provider failures server-side; keep test output clean
  // Firebase ID-token verification (Google identity lookup) is stubbed
  globalThis.fetch = async (url) => {
    if (String(url).includes('identitytoolkit')) {
      return new Response(JSON.stringify({ users: [{ localId: 'uid-1', email: 'grower@example.com' }] }), { status: 200 });
    }
    throw new Error(`unexpected network call to ${url}`);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
  for (const k of Object.keys(KEYS)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

function call({ method = 'POST', body, token, ip = '203.0.113.7', fetchImpl } = {}) {
  const raw = body === undefined ? '' : JSON.stringify(body);
  const headers = { 'user-agent': 'test', 'x-forwarded-for': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const req = Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), { method, url: '/api/email', headers });
  const res = {
    statusCode: 200, headers: {}, body: '',
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(t) { this.body = t ?? ''; },
  };
  return email(req, res, { fetchImpl }).then(() => ({ status: res.statusCode, text: res.body, json: () => JSON.parse(res.body || 'null') }));
}

/** A Brevo stand-in that records what it was sent. */
function brevo(status = 201, replyBody = '{"messageId":"<1@x>"}') {
  const sent = [];
  const fetchImpl = async (url, init) => {
    sent.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    return new Response(replyBody, { status });
  };
  return { sent, fetchImpl };
}

const otp = { type: 'otp', to: 'new.user@example.com', code: '123456', purpose: 'verify', name: 'Ana', expiresInMinutes: 10 };

test('email: POST only; 503 until Brevo key and a valid sender are configured', async () => {
  assert.equal((await call({ method: 'GET' })).status, 405);
  delete process.env.BREVO_API_KEY;
  assert.equal((await call({ body: otp })).status, 503);
  process.env.BREVO_API_KEY = KEYS.BREVO_API_KEY;
  process.env.BREVO_SENDER_EMAIL = 'not-an-email';
  assert.equal((await call({ body: otp })).status, 503);
  delete process.env.BREVO_SENDER_EMAIL;
  assert.equal((await call({ body: otp })).status, 503);
});

test('email: rejects malformed bodies and unknown types', async () => {
  assert.equal((await call({ body: { type: 'spam' } })).status, 400);
  assert.equal((await call({ body: [] })).status, 400);
  assert.equal((await call({ body: { ...otp, code: '12' } })).status, 400);
  assert.equal((await call({ body: { ...otp, code: '12345a' } })).status, 400);
  assert.equal((await call({ body: { ...otp, purpose: 'admin' } })).status, 400);
  assert.equal((await call({ body: { ...otp, to: 'nope' } })).status, 422);
  assert.equal((await call({ body: { ...otp, to: 'a@b.com\nbcc: x@y.com' } })).status, 422);
});

test('otp: works signed-out, sends the code to the recipient, and the key stays server-side', async () => {
  const b = brevo();
  const r = await call({ body: otp, fetchImpl: b.fetchImpl });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json(), { ok: true });
  assert.equal(b.sent.length, 1);
  const m = b.sent[0];
  assert.equal(m.url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(m.headers['api-key'], KEYS.BREVO_API_KEY);
  assert.deepEqual(m.body.sender, { email: 'noreply@plantaid.test', name: 'PlantAid' });
  assert.deepEqual(m.body.to, [{ email: 'new.user@example.com', name: 'Ana' }]);
  assert.match(m.body.htmlContent, /123456/);
  assert.match(m.body.textContent, /123456/);
  assert.match(m.body.textContent, /10 minutes/);
  assert.ok(!JSON.stringify(m.body).includes(KEYS.BREVO_API_KEY));
  assert.ok(!r.text.includes(KEYS.BREVO_API_KEY));
});

test('otp: no name -> bare recipient; reset purpose uses the reset wording; sender name defaults to PlantAid', async () => {
  delete process.env.BREVO_SENDER_NAME;
  const b = brevo();
  await call({ body: { ...otp, name: '', purpose: 'reset', expiresInMinutes: undefined }, fetchImpl: b.fetchImpl });
  assert.deepEqual(b.sent[0].body.to, [{ email: 'new.user@example.com' }]);
  assert.match(b.sent[0].body.subject, /password reset/i);
  assert.equal(b.sent[0].body.sender.name, 'PlantAid');
});

test('otp: rate-limited per recipient and per IP so it cannot be used as a spam relay', async () => {
  const b = brevo();
  for (let i = 0; i < 6; i++) assert.equal((await call({ body: otp, fetchImpl: b.fetchImpl })).status, 200);
  assert.equal((await call({ body: otp, fetchImpl: b.fetchImpl })).status, 429);
  assert.equal(b.sent.length, 6);

  resetRateForTests();
  for (let i = 0; i < 20; i++) {
    assert.equal((await call({ body: { ...otp, to: `u${i}@example.com` }, fetchImpl: b.fetchImpl })).status, 200);
  }
  assert.equal((await call({ body: { ...otp, to: 'one-more@example.com' }, fetchImpl: b.fetchImpl })).status, 429);
  // a different IP is unaffected
  assert.equal((await call({ body: { ...otp, to: 'other@example.com' }, ip: '198.51.100.9', fetchImpl: b.fetchImpl })).status, 200);
});

test('otp: a name cannot inject HTML or headers', async () => {
  const b = brevo();
  await call({ body: { ...otp, name: 'Ana\r\nBcc: x@y.com <script>alert(1)</script>' }, fetchImpl: b.fetchImpl });
  const m = b.sent[0].body;
  assert.ok(!m.htmlContent.includes('<script>'));
  assert.doesNotMatch(m.to[0].name, /[\r\n<>@:]/);
});

test('reminder: requires sign-in and always goes to the verified account email', async () => {
  const body = { type: 'reminder', to: 'victim@example.com', toEmail: 'victim@example.com', name: 'Ana', plantName: 'Fern', taskTitle: 'Water', taskType: 'watering', dueDate: 'Mon', dueTime: '9:00 AM', overdueLabel: '2 hours overdue' };
  assert.equal((await call({ body })).status, 401);

  const b = brevo();
  const r = await call({ body, token: 'good-token-123', fetchImpl: b.fetchImpl });
  assert.equal(r.status, 200);
  assert.equal(b.sent[0].body.to[0].email, 'grower@example.com');
  assert.ok(!JSON.stringify(b.sent[0].body).includes('victim@example.com'));
  assert.match(b.sent[0].body.subject, /Water.*Fern/);
  assert.match(b.sent[0].body.htmlContent, /2 hours overdue/);
});

test('reminder: user-supplied text is escaped and a title is required', async () => {
  const b = brevo();
  await call({ body: { type: 'reminder', taskTitle: '<img src=x onerror=1>', plantName: 'A&B' }, token: 't', fetchImpl: b.fetchImpl });
  assert.ok(!b.sent[0].body.htmlContent.includes('<img'));
  assert.match(b.sent[0].body.htmlContent, /A&amp;B/);
  assert.equal((await call({ body: { type: 'reminder', taskTitle: '  ' }, token: 't', fetchImpl: b.fetchImpl })).status, 400);
});

test('reminder: an account with no email (e.g. some GitHub sign-ins) is a clean 400, not a send', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ users: [{ localId: 'uid-2' }] }), { status: 200 });
  const b = brevo();
  const r = await call({ body: { type: 'reminder', taskTitle: 'Water' }, token: 'no-email-token', fetchImpl: b.fetchImpl });
  assert.equal(r.status, 400);
  assert.equal(b.sent.length, 0);
});

test('feedback: requires sign-in, goes to FEEDBACK_TO_EMAIL with the user as reply-to', async () => {
  const body = { type: 'feedback', category: 'bug', rating: 4, message: 'The scanner froze.' };
  assert.equal((await call({ body })).status, 401);

  const b = brevo();
  const r = await call({ body, token: 'good-token-123', fetchImpl: b.fetchImpl });
  assert.equal(r.status, 200);
  const m = b.sent[0].body;
  assert.equal(m.to[0].email, 'owner@plantaid.test');
  assert.equal(m.replyTo.email, 'grower@example.com');
  assert.match(m.textContent, /4\/5/);
  assert.match(m.textContent, /scanner froze/);
  assert.match(m.subject, /bug/);
});

test('feedback: falls back to the sender address, normalises odd input, and rejects empty text', async () => {
  delete process.env.FEEDBACK_TO_EMAIL;
  const b = brevo();
  await call({ body: { type: 'feedback', category: 'hax', rating: 99, message: 'hi' }, token: 't', fetchImpl: b.fetchImpl });
  const m = b.sent[0].body;
  assert.equal(m.to[0].email, KEYS.BREVO_SENDER_EMAIL);
  assert.match(m.textContent, /Category: general/);
  assert.match(m.textContent, /Rating: Not rated/);
  assert.equal((await call({ body: { type: 'feedback', message: '   ' }, token: 't', fetchImpl: b.fetchImpl })).status, 400);
  assert.equal((await call({ body: { type: 'feedback', message: 'x'.repeat(5001) }, token: 't', fetchImpl: b.fetchImpl })).status, 400);
});

test('provider errors map to the statuses the app already handles, and never leak the key', async () => {
  const run = async (status, body = '{}') => { resetRateForTests(); return call({ body: otp, fetchImpl: brevo(status, body).fetchImpl }); };
  const leaky = JSON.stringify({ message: `bad key ${KEYS.BREVO_API_KEY}` });

  let r = await run(429, leaky);
  assert.equal(r.status, 429); assert.deepEqual(r.json(), { error: 'quota' });
  assert.equal((await run(402, leaky)).status, 429);

  r = await run(401, leaky);
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'provider_auth' });
  assert.ok(!r.text.includes(KEYS.BREVO_API_KEY));

  // account not activated yet / unverified sender are server-config problems, not "your address is wrong"
  r = await run(403, '{"code":"permission_denied","message":"Your account is not yet activated."}');
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'provider_auth' });
  r = await run(400, '{"code":"invalid_parameter","message":"Sender is invalid / inactive. Valid sender email required"}');
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'provider_auth' });

  r = await run(400, '{"code":"invalid_parameter","message":"valid email address is required in to"}');
  assert.equal(r.status, 422); assert.deepEqual(r.json(), { error: 'invalid_recipient' });

  r = await run(500, 'boom');
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'send_failed' });

  resetRateForTests();
  r = await call({ body: otp, fetchImpl: async () => { throw new Error('network down'); } });
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'send_failed' });
});

test('helpers: escaping, single-line values, safe names, email validation, error classification', () => {
  assert.equal(esc(`<a href="x">&'</a>`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(oneLine('a\r\nb\tc  '), 'a b c');
  assert.equal(safeName('José <evil@x.com>\r\n'), 'José evilx.com');
  assert.equal(isValidEmail('a@b.co'), true);
  for (const bad of ['', 'a@b', 'a b@c.com', 'a@b.com\n', '<a@b.com>', 'a\\b@c.com', null, undefined, 5]) assert.equal(isValidEmail(bad), false);
  assert.equal(classifyBrevo(400, 'something unrelated'), 'unavailable');
  assert.equal(classifyBrevo(404, ''), 'unavailable');
});

test('auth: verifyFirebaseUser returns the email and verifyFirebaseToken still returns just the uid', async () => {
  const f = async () => new Response(JSON.stringify({ users: [{ localId: 'u9', email: 'x@y.com' }] }), { status: 200 });
  assert.deepEqual(await verifyFirebaseUser('Bearer email-tok-1', { fetchImpl: f, now: 0 }), { uid: 'u9', email: 'x@y.com' });
  assert.equal(await verifyFirebaseToken('Bearer email-tok-1', { fetchImpl: f, now: 1000 }), 'u9');
  assert.equal(await verifyFirebaseUser('Bearer email-tok-bad', { fetchImpl: async () => new Response('{}', { status: 400 }) }), null);
});
