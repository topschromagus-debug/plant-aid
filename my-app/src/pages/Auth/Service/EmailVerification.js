// ============================================================
// EmailVerification.js
// Sends a 6-digit verification code by email (through our own
// /api/email function, which talks to Brevo server-side) and
// checks what the user typed.
//
// The code only lives in memory of the page that asked for it —
// nothing is stored in Firestore and no Firebase account is
// created until the code is confirmed.
//
// Server env (see .env.example): BREVO_API_KEY, BREVO_SENDER_EMAIL
// ============================================================

import { sendOtpEmail } from '../../../service/emailClient';

export const CODE_TTL_MINUTES = 10;
export const RESEND_COOLDOWN_SECONDS = 30;
export const MAX_ATTEMPTS = 5;

/** Random 6-digit code (uses the browser's secure random source). */
function generateCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

/**
 * Email a fresh code to the user.
 * @returns {Promise<{ code: string, expiresAt: number }>}
 */
export async function sendVerificationCode(email, name = '') {
  const code = generateCode();
  await sendOtpEmail({
    to: email,
    name,
    code,
    purpose: 'verify',
    expiresInMinutes: CODE_TTL_MINUTES,
  });
  return { code, expiresAt: Date.now() + CODE_TTL_MINUTES * 60 * 1000 };
}
