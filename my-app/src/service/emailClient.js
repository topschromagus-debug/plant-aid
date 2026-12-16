// Client for PlantAid's /api/email function (Resend runs server-side; the key
// never ships to the browser).
//
// Errors are thrown as EmailSendError with the same `.status` / `.text` shape
// the old email provider used, so existing handling keeps working:
//   422 invalid_recipient   -> the address was rejected
//   429 quota/rate_limited  -> provider quota or too many requests
//   503 not_configured      -> server has no Resend key / sender yet
//   401                     -> signed-out (reminder / feedback only)

import { apiFetch } from './apiClient';

const ENDPOINT = '/api/email';
const TIMEOUT_MS = 20_000;

export class EmailSendError extends Error {
  constructor(status, text) {
    super(`Email send failed (${status}${text ? `: ${text}` : ''})`);
    this.name = 'EmailSendError';
    this.status = status;
    this.text = text || '';
  }
}

async function readError(res) {
  let code = '';
  try { code = (await res.json())?.error || ''; } catch { /* non-JSON body */ }
  return new EmailSendError(res.status, code);
}

/** Public: used before an account exists (sign-up code, forgot-password code). */
async function postPublic(json) {
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(json),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new EmailSendError(0, 'network');
  }
  if (!res.ok) throw await readError(res);
}

/** Signed-in: attaches the Firebase ID token (apiFetch throws a 401 error if signed out). */
async function postAuthed(json) {
  let res;
  try {
    res = await apiFetch(ENDPOINT, { method: 'POST', json, timeoutMs: TIMEOUT_MS });
  } catch (err) {
    if (err?.status === 401) throw new EmailSendError(401, 'unauthorized');
    throw new EmailSendError(0, 'network');
  }
  if (!res.ok) throw await readError(res);
}

/** Emails a 6-digit code. purpose: 'verify' (sign-up) | 'reset' (forgot password). */
export function sendOtpEmail({ to, code, purpose, name, expiresInMinutes }) {
  return postPublic({ type: 'otp', to, code, purpose, name, expiresInMinutes });
}

/** Overdue-task alert. Always delivered to the signed-in user's own email by the server. */
export function sendReminderEmail({ name, plantName, taskTitle, taskType, dueDate, dueTime, overdueLabel }) {
  return postAuthed({ type: 'reminder', name, plantName, taskTitle, taskType, dueDate, dueTime, overdueLabel });
}

/** In-app feedback, delivered to the app owner by the server. */
export function sendFeedbackEmail({ category, rating, message }) {
  return postAuthed({ type: 'feedback', category, rating, message });
}
