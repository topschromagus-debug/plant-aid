import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import email from '../api/email.js';
import { resetRateForTests } from '../api/_lib/rateLimit.js';
import { esc, oneLine, isValidEmail, parseSender } from '../api/_lib/mailer.js';
import { verifyFirebaseToken, verifyFirebaseUser } from '../api/_lib/auth.js';

const KEYS = {
  RESEND_API_KEY: 're_SECRET_KEY_123456',
  EMAIL_FROM: 'PlantAid <noreply@plantaid.test>',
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

function call({ method = 'POST', body, token, ip = '203.0.113.7', resend } = {}) {
  const raw = body === undefined ? '' : JSON.stringify(body);
  const headers = { 'user-agent': 'test', 'x-forwarded-for': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const req = Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), { method, url: '/api/email', headers });
  const res = {
    statusCode: 200, headers: {}, body: '',
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(t) { this.body = t ?? ''; },
  };
  return email(req, res, { resend }).then(() => ({ status: res.statusCode, text: res.body, json: () => JSON.parse(res.body || 'null') }));
}

/** A Resend SDK stand-in ({ emails.send }) that records what it was sent. */
const OK = { data: { id: 'em_1' }, error: null };
const fail = (statusCode, name, message = 'x') => ({ data: null, error: { name, message, statusCode } });
function resendFake(result = OK) {
  const sent = [];
  const client = { emails: { send: async (payload) => { sent.push(payload); if (result instanceof Error) throw result; return result; } } };
  return { sent, client };
}

const otp = { type: 'otp', to: 'new.user@example.com', code: '123456', purpose: 'verify', name: 'Ana', expiresInMinutes: 10 };

test('email: POST only; 503 until RESEND_API_KEY and EMAIL_FROM are configured', async () => {
  assert.equal((await call({ method: 'GET' })).status, 405);
  delete process.env.RESEND_API_KEY;
  assert.equal((await call({ body: otp })).status, 503);
  process.env.RESEND_API_KEY = KEYS.RESEND_API_KEY;
  process.env.EMAIL_FROM = 'not-an-email';
  assert.equal((await call({ body: otp })).status, 503);
  delete process.env.EMAIL_FROM;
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
  const r0 = resendFake();
  const r = await call({ body: otp, resend: r0.client });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json(), { ok: true });
  assert.equal(r0.sent.length, 1);
  const m = r0.sent[0];
  assert.equal(m.from, KEYS.EMAIL_FROM);
  assert.deepEqual(m.to, ['Ana <new.user@example.com>']);
  assert.match(m.html, /123456/);
  assert.match(m.text, /123456/);
  assert.match(m.text, /10 minutes/);
  assert.ok(!JSON.stringify(m).includes(KEYS.RESEND_API_KEY));
  assert.ok(!r.text.includes(KEYS.RESEND_API_KEY));
});

test('otp: no name -> plain address; reset purpose uses the reset wording', async () => {
  const r0 = resendFake();
  await call({ body: { ...otp, name: '', purpose: 'reset', expiresInMinutes: undefined }, resend: r0.client });
  assert.deepEqual(r0.sent[0].to, ['new.user@example.com']);
  assert.match(r0.sent[0].subject, /password reset/i);
});

test('otp: rate-limited per recipient and per IP so it cannot be used as a spam relay', async () => {
  const r0 = resendFake();
  for (let i = 0; i < 6; i++) assert.equal((await call({ body: otp, resend: r0.client })).status, 200);
  assert.equal((await call({ body: otp, resend: r0.client })).status, 429);
  assert.equal(r0.sent.length, 6);

  resetRateForTests();
  for (let i = 0; i < 20; i++) {
    assert.equal((await call({ body: { ...otp, to: `u${i}@example.com` }, resend: r0.client })).status, 200);
  }
  assert.equal((await call({ body: { ...otp, to: 'one-more@example.com' }, resend: r0.client })).status, 429);
  // a different IP is unaffected
  assert.equal((await call({ body: { ...otp, to: 'other@example.com' }, ip: '198.51.100.9', resend: r0.client })).status, 200);
});

test('otp: a name cannot inject HTML or headers', async () => {
  const r0 = resendFake();
  await call({ body: { ...otp, name: 'Ana\r\nBcc: x@y.com <script>alert(1)</script>' }, resend: r0.client });
  const m = r0.sent[0];
  assert.ok(!m.html.includes('<script>'));
  assert.ok(!/[\r\n<>@:]/.test(m.to[0].replace(/ <new\.user@example\.com>$/, '')));
  assert.ok(!/[\r\n]/.test(m.to[0]));
});

test('reminder: requires sign-in and always goes to the verified account email', async () => {
  const body = { type: 'reminder', to: 'victim@example.com', toEmail: 'victim@example.com', name: 'Ana', plantName: 'Fern', taskTitle: 'Water', taskType: 'watering', dueDate: 'Mon', dueTime: '9:00 AM', overdueLabel: '2 hours overdue' };
  assert.equal((await call({ body })).status, 401);

  const r0 = resendFake();
  const r = await call({ body, token: 'good-token-123', resend: r0.client });
  assert.equal(r.status, 200);
  assert.deepEqual(r0.sent[0].to, ['Ana <grower@example.com>']);
  assert.ok(!JSON.stringify(r0.sent[0]).includes('victim@example.com'));
  assert.match(r0.sent[0].subject, /Water.*Fern/);
  assert.match(r0.sent[0].html, /2 hours overdue/);
});

test('reminder: user-supplied text is escaped and a title is required', async () => {
  const r0 = resendFake();
  await call({ body: { type: 'reminder', taskTitle: '<img src=x onerror=1>', plantName: 'A&B' }, token: 't', resend: r0.client });
  assert.ok(!r0.sent[0].html.includes('<img'));
  assert.match(r0.sent[0].html, /A&amp;B/);
  assert.equal((await call({ body: { type: 'reminder', taskTitle: '  ' }, token: 't', resend: r0.client })).status, 400);
});

test('reminder: an account with no email (e.g. some GitHub sign-ins) is a clean 400, not a send', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ users: [{ localId: 'uid-2' }] }), { status: 200 });
  const r0 = resendFake();
  const r = await call({ body: { type: 'reminder', taskTitle: 'Water' }, token: 'no-email-token', resend: r0.client });
  assert.equal(r.status, 400);
  assert.equal(r0.sent.length, 0);
});

test('feedback: requires sign-in, goes to FEEDBACK_TO_EMAIL with the user as reply-to', async () => {
  const body = { type: 'feedback', category: 'bug', rating: 4, message: 'The scanner froze.' };
  assert.equal((await call({ body })).status, 401);

  const r0 = resendFake();
  const r = await call({ body, token: 'good-token-123', resend: r0.client });
  assert.equal(r.status, 200);
  const m = r0.sent[0];
  assert.deepEqual(m.to, ['owner@plantaid.test']);
  assert.equal(m.replyTo, 'grower@example.com');
  assert.match(m.text, /4\/5/);
  assert.match(m.text, /scanner froze/);
  assert.match(m.subject, /bug/);
});

test('feedback: falls back to the EMAIL_FROM address, normalises odd input, and rejects empty text', async () => {
  delete process.env.FEEDBACK_TO_EMAIL;
  const r0 = resendFake();
  await call({ body: { type: 'feedback', category: 'hax', rating: 99, message: 'hi' }, token: 't', resend: r0.client });
  const m = r0.sent[0];
  assert.deepEqual(m.to, ['noreply@plantaid.test']);
  assert.match(m.text, /Category: general/);
  assert.match(m.text, /Rating: Not rated/);
  assert.equal((await call({ body: { type: 'feedback', message: '   ' }, token: 't', resend: r0.client })).status, 400);
  assert.equal((await call({ body: { type: 'feedback', message: 'x'.repeat(5001) }, token: 't', resend: r0.client })).status, 400);
});

test('provider errors map to the statuses the app already handles, and never leak the key', async () => {
  const run = async (result) => { resetRateForTests(); return call({ body: otp, resend: resendFake(result).client }); };

  let r = await run(fail(429, 'rate_limit_exceeded'));
  assert.equal(r.status, 429); assert.deepEqual(r.json(), { error: 'quota' });
  assert.equal((await run(fail(429, 'daily_quota_exceeded'))).status, 429);
  assert.equal((await run(fail(429, 'monthly_quota_exceeded'))).status, 429);

  r = await run(fail(401, 'invalid_api_key', `bad key ${KEYS.RESEND_API_KEY}`));
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'provider_auth' });
  assert.ok(!r.text.includes(KEYS.RESEND_API_KEY));

  // sandbox sender / unverified domain is a server config problem, not "your address is wrong"
  r = await run(fail(403, 'validation_error', 'You can only send testing emails to your own email address'));
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'provider_auth' });
  assert.equal((await run(fail(422, 'invalid_from_address', 'Invalid `from` field'))).status, 502);

  r = await run(fail(422, 'validation_error', 'Invalid `to` field. The email address needs to be valid.'));
  assert.equal(r.status, 422); assert.deepEqual(r.json(), { error: 'invalid_recipient' });

  r = await run(fail(500, 'internal_server_error'));
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'send_failed' });

  r = await run(new Error('network down'));
  assert.equal(r.status, 502); assert.deepEqual(r.json(), { error: 'send_failed' });
});

test('helpers: escaping, single-line values, email validation, sender parsing', () => {
  assert.equal(esc(`<a href="x">&'</a>`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(oneLine('a\r\nb\tc  '), 'a b c');
  assert.equal(isValidEmail('a@b.co'), true);
  for (const bad of ['', 'a@b', 'a b@c.com', 'a@b.com\n', '<a@b.com>', 'a\\b@c.com', null, undefined, 5]) assert.equal(isValidEmail(bad), false);

  assert.deepEqual(parseSender('My App <noreply@mydomain.com>'), { from: 'My App <noreply@mydomain.com>', address: 'noreply@mydomain.com' });
  assert.deepEqual(parseSender('"My App" <noreply@mydomain.com>'), { from: 'My App <noreply@mydomain.com>', address: 'noreply@mydomain.com' });
  assert.deepEqual(parseSender('<onboarding@resend.dev>'), { from: 'onboarding@resend.dev', address: 'onboarding@resend.dev' });
  assert.deepEqual(parseSender('onboarding@resend.dev'), { from: 'onboarding@resend.dev', address: 'onboarding@resend.dev' });
  for (const bad of ['', 'My App', 'My App <nope>', undefined, 'A <a@b.com> <c@d.com>']) assert.equal(parseSender(bad), null);
});

test('auth: verifyFirebaseUser returns the email and verifyFirebaseToken still returns just the uid', async () => {
  const f = async () => new Response(JSON.stringify({ users: [{ localId: 'u9', email: 'x@y.com' }] }), { status: 200 });
  assert.deepEqual(await verifyFirebaseUser('Bearer email-tok-1', { fetchImpl: f, now: 0 }), { uid: 'u9', email: 'x@y.com' });
  assert.equal(await verifyFirebaseToken('Bearer email-tok-1', { fetchImpl: f, now: 1000 }), 'u9');
  assert.equal(await verifyFirebaseUser('Bearer email-tok-bad', { fetchImpl: async () => new Response('{}', { status: 400 }) }), null);
});
