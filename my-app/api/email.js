// POST /api/email — server-side transactional email through Brevo.
// The credentials never reach the browser. Request bodies are { type, ... }:
//
//   { type: 'otp',      to, code, purpose: 'verify'|'reset', name?, expiresInMinutes? }
//       No sign-in (used before an account exists / while locked out), so it is
//       rate-limited per IP and per recipient and only ever sends the fixed
//       code template.
//   { type: 'reminder', name?, plantName?, taskTitle, taskType?, dueDate?, dueTime?, overdueLabel? }
//       Signed-in only. Always goes to the verified account email; a recipient
//       sent by the client is ignored.
//   { type: 'feedback', category, rating, message }
//       Signed-in only. Goes to FEEDBACK_TO_EMAIL (falls back to the sender).
//
// Responses: 200 { ok: true } or { error }:
//   400 invalid_request | 401 unauthorized | 422 invalid_recipient | 429 rate_limited / quota
//   502 send_failed / provider_auth | 503 not_configured

import { requireUserInfo, readJson, send, methodGuard, secret, clientIp, redact } from './_lib/http.js';
import { checkRate } from './_lib/rateLimit.js';
import { EmailError, isValidEmail, oneLine, safeName, sendEmail, otpEmail, reminderEmail, feedbackEmail } from './_lib/mailer.js';

const MAX_BODY = 20_000;
const OTP_WINDOW = 10 * 60_000;
const CATEGORIES = new Set(['general', 'bug', 'feature', 'ux']);

const bad = (res) => send(res, 400, { error: 'invalid_request' });

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['POST'])) return;

  const apiKey = secret('BREVO_API_KEY');
  const senderEmail = secret('BREVO_SENDER_EMAIL'); // must be a verified sender in Brevo
  if (!apiKey || !isValidEmail(senderEmail)) {
    console.error('[email] Not configured: set BREVO_API_KEY and BREVO_SENDER_EMAIL.');
    return send(res, 503, { error: 'not_configured' });
  }
  const sender = { email: senderEmail, name: safeName(secret('BREVO_SENDER_NAME'), 60) || 'PlantAid' };

  let body;
  try {
    body = await readJson(req, MAX_BODY);
  } catch (err) {
    return send(res, err?.code === 'too_large' ? 413 : 400, { error: err?.code === 'too_large' ? 'payload_too_large' : 'invalid_json' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad(res);

  let message; // { to, toName?, replyTo?, subject, html, text }

  if (body.type === 'otp') {
    const to = typeof body.to === 'string' ? body.to.trim() : '';
    if (!isValidEmail(to)) return send(res, 422, { error: 'invalid_recipient' });
    if (!/^\d{6}$/.test(String(body.code ?? ''))) return bad(res);
    if (body.purpose !== 'verify' && body.purpose !== 'reset') return bad(res);
    const mins = Number(body.expiresInMinutes);
    const expiresInMinutes = Number.isInteger(mins) && mins >= 1 && mins <= 60 ? mins : undefined;

    if (!checkRate(`email-otp-ip:${clientIp(req)}`, { limit: 20, windowMs: OTP_WINDOW })
      || !checkRate(`email-otp-to:${to.toLowerCase()}`, { limit: 6, windowMs: OTP_WINDOW })) {
      return send(res, 429, { error: 'rate_limited' });
    }
    const name = oneLine(body.name, 80);
    message = { to, toName: name, ...otpEmail({ code: String(body.code), name, purpose: body.purpose, expiresInMinutes }) };
  } else if (body.type === 'reminder') {
    const user = await requireUserInfo(req, res, { limit: 30, bucket: 'email-reminder' });
    if (!user) return;
    if (!isValidEmail(user.email)) return send(res, 400, { error: 'no_account_email' });
    const title = oneLine(body.taskTitle, 120);
    if (!title) return bad(res);
    const name = oneLine(body.name, 80);
    message = {
      to: user.email,
      toName: name,
      ...reminderEmail({
        name,
        plantName: oneLine(body.plantName, 80),
        taskTitle: title,
        taskType: oneLine(body.taskType, 40),
        dueDate: oneLine(body.dueDate, 40),
        dueTime: oneLine(body.dueTime, 20),
        overdueLabel: oneLine(body.overdueLabel, 40),
      }),
    };
  } else if (body.type === 'feedback') {
    const user = await requireUserInfo(req, res, { limit: 5, bucket: 'email-feedback' });
    if (!user) return;
    const text = typeof body.message === 'string' ? body.message.trim() : '';
    if (!text || text.length > 5000) return bad(res);
    const category = CATEGORIES.has(body.category) ? body.category : 'general';
    const stars = Number(body.rating);
    const rating = Number.isInteger(stars) && stars >= 1 && stars <= 5 ? `${stars}/5` : 'Not rated';
    const owner = secret('FEEDBACK_TO_EMAIL') || senderEmail;
    message = {
      to: isValidEmail(owner) ? owner : senderEmail,
      replyTo: isValidEmail(user.email) ? user.email : undefined,
      ...feedbackEmail({ fromEmail: user.email || 'Anonymous', category, rating, message: text }),
    };
  } else {
    return bad(res);
  }

  try {
    await sendEmail({ apiKey, sender, ...message }, { fetchImpl: deps.fetchImpl });
    return send(res, 200, { ok: true });
  } catch (err) {
    if (!(err instanceof EmailError)) return send(res, 502, { error: 'send_failed' });
    // Provider detail is logged server-side only (never the key, never returned to the browser).
    console.error('[email] Brevo error:', err.kind, err.status, redact(String(err.detail).slice(0, 300), [apiKey]));
    if (err.kind === 'invalid_recipient') return send(res, 422, { error: 'invalid_recipient' });
    if (err.kind === 'quota') return send(res, 429, { error: 'quota' });
    if (err.kind === 'provider_auth') return send(res, 502, { error: 'provider_auth' });
    return send(res, 502, { error: 'send_failed' });
  }
}
