// Transactional email via Brevo (REST API) + the app's email templates.
// Server-only: BREVO_API_KEY must never reach the browser. Templates are plain
// code (no Brevo dashboard templates), so only the API key and a verified
// sender address need configuring.

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const SEND_TIMEOUT_MS = 15_000;

export class EmailError extends Error {
  /** @param {'invalid_recipient'|'quota'|'provider_auth'|'unavailable'} kind */
  constructor(kind, status, detail = '') {
    super(`Email ${kind} (${status})`);
    this.name = 'EmailError';
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
export function isValidEmail(value) {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value);
}

/** Escape text before it goes into HTML (all user-supplied values pass through this). */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Strip CR/LF so a value can never inject extra headers into a subject line. */
export function oneLine(value, max = 200) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

/** Display names go through here before they reach a header: letters, digits and basic punctuation only. */
export function safeName(value, max = 80) {
  return oneLine(value, max).replace(/[^\p{L}\p{N} .'’-]/gu, '').trim();
}

/** Map a Brevo error response to the kinds the app already handles. */
export function classifyBrevo(status, detail) {
  if (status === 402 || status === 429) return 'quota';
  // 401 bad key, 403 account not activated / IP blocked
  if (status === 401 || status === 403) return 'provider_auth';
  if (status === 400) {
    if (/sender/i.test(detail)) return 'provider_auth'; // unverified / invalid sender is a server config problem
    if (/\bto\b|recipient|email/i.test(detail)) return 'invalid_recipient';
  }
  return 'unavailable';
}

/**
 * Send one transactional email through Brevo. Awaited; resolves on success.
 * @param {{ apiKey: string, sender: {email: string, name: string}, to: string, toName?: string,
 *           subject: string, html: string, text: string, replyTo?: string }} mail
 * @param {{ fetchImpl?: typeof fetch }} [deps] injected for tests
 * @throws {EmailError} with a normalised kind (the raw provider text is kept in .detail, server-side only)
 */
export async function sendEmail({ apiKey, sender, to, toName, subject, html, text, replyTo }, deps = {}) {
  const name = toName ? safeName(toName) : '';
  const payload = {
    sender,
    to: [name ? { email: to, name } : { email: to }],
    subject: oneLine(subject, 200),
    htmlContent: html,
    textContent: text,
    ...(replyTo ? { replyTo: { email: replyTo } } : {}),
  };

  let res;
  try {
    res = await (deps.fetchImpl || fetch)(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
  } catch {
    throw new EmailError('unavailable', 0);
  }
  if (res.ok) return;

  let detail = '';
  try { detail = await res.text(); } catch { /* ignore */ }
  throw new EmailError(classifyBrevo(res.status, detail), res.status, detail);
}

// ── Templates ───────────────────────────────────────────────────────────────

function layout(title, bodyHtml) {
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f4f7f5;font-family:Arial,Helvetica,sans-serif;color:#1a1b22;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;padding:32px;">
      <tr><td style="font-size:24px;font-weight:800;color:#1b6b51;padding-bottom:4px;">PlantAid</td></tr>
      <tr><td style="font-size:18px;font-weight:700;padding:16px 0 8px;">${esc(title)}</td></tr>
      <tr><td style="font-size:15px;line-height:1.6;">${bodyHtml}</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

/** 6-digit code email. purpose: 'verify' (sign-up) | 'reset' (forgot password). */
export function otpEmail({ code, name, purpose, expiresInMinutes }) {
  const reset = purpose === 'reset';
  const subject = reset ? 'Your PlantAid password reset code' : 'Your PlantAid verification code';
  const intro = reset ? 'Use this code to reset your PlantAid password.' : 'Use this code to verify your email and finish creating your PlantAid account.';
  const expiry = expiresInMinutes ? `It expires in ${expiresInMinutes} minutes.` : '';
  const hello = name ? `Hi ${esc(name)},` : 'Hi there,';
  const html = layout(subject, `
    <p style="margin:0 0 16px;">${hello}</p>
    <p style="margin:0 0 16px;">${esc(intro)}</p>
    <p style="margin:0 0 16px;font-size:32px;font-weight:800;letter-spacing:8px;color:#1b6b51;">${esc(code)}</p>
    <p style="margin:0 0 8px;">${esc(expiry)}</p>
    <p style="margin:0;color:#6b7280;font-size:13px;">If you didn't request this, you can safely ignore this email.</p>`);
  const text = `${name ? `Hi ${name},` : 'Hi there,'}\n\n${intro}\n\nYour code: ${code}\n${expiry}\n\nIf you didn't request this, ignore this email.`;
  return { subject, html, text };
}

/** Overdue care-task reminder. */
export function reminderEmail({ name, plantName, taskTitle, taskType, dueDate, dueTime, overdueLabel }) {
  const subject = `Reminder: ${oneLine(taskTitle, 80) || 'care task'} for ${oneLine(plantName, 60) || 'your plant'}`;
  const hello = name ? `Hi ${esc(name)},` : 'Hi there,';
  const rows = [
    ['Plant', plantName],
    ['Task', taskTitle],
    ['Type', taskType],
    ['Due', [dueDate, dueTime].filter((v) => v && v !== '—').join(' at ')],
  ].filter(([, v]) => v);
  const html = layout('A care task needs your attention', `
    <p style="margin:0 0 16px;">${hello}</p>
    <p style="margin:0 0 16px;">One of your plant care tasks is overdue${overdueLabel ? ` (${esc(overdueLabel)})` : ''}.</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
      ${rows.map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#6b7280;">${esc(k)}</td><td style="padding:2px 0;font-weight:600;">${esc(v)}</td></tr>`).join('')}
    </table>
    <p style="margin:0;color:#6b7280;font-size:13px;">Open PlantAid to mark it as done.</p>`);
  const text = `${name ? `Hi ${name},` : 'Hi there,'}\n\nA plant care task is overdue${overdueLabel ? ` (${overdueLabel})` : ''}.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nOpen PlantAid to mark it as done.`;
  return { subject, html, text };
}

/** Feedback message sent to the app owner. */
export function feedbackEmail({ fromEmail, category, rating, message }) {
  const subject = `PlantAid feedback: ${oneLine(category, 40)}`;
  const html = layout(subject, `
    <p style="margin:0 0 4px;"><strong>From:</strong> ${esc(fromEmail)}</p>
    <p style="margin:0 0 4px;"><strong>Category:</strong> ${esc(category)}</p>
    <p style="margin:0 0 16px;"><strong>Rating:</strong> ${esc(rating)}</p>
    <p style="margin:0;white-space:pre-wrap;">${esc(message)}</p>`);
  const text = `From: ${fromEmail}\nCategory: ${category}\nRating: ${rating}\n\n${message}`;
  return { subject, html, text };
}
