// ============================================================
// EmailVerification.js
// Sends a 6-digit verification code through EmailJS (same setup
// as the Forgot Password flow) and checks what the user typed.
//
// The code only lives in memory of the page that asked for it —
// nothing is stored in Firestore and no Firebase account is
// created until the code is confirmed.
//
// .env:
//   VITE_EMAILJS_SERVICE_ID
//   VITE_EMAILJS_PUBLIC_KEY
//   VITE_EMAILJS_VERIFY_TEMPLATE_ID   <- template for this email
//     (falls back to VITE_EMAILJS_TEMPLATE_ID if not set)
//
// The EmailJS template can use these variables:
//   {{to_email}}  {{to_name}}  {{otp_code}}  {{expires_in}}
// ============================================================

import emailjs from '@emailjs/browser';

const SERVICE_ID  = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const TEMPLATE_ID =
  import.meta.env.VITE_EMAILJS_VERIFY_TEMPLATE_ID ||
  import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
const PUBLIC_KEY  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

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
  await emailjs.send(
    SERVICE_ID,
    TEMPLATE_ID,
    {
      to_email: email,
      to_name: name || 'there',
      otp_code: code,
      expires_in: `${CODE_TTL_MINUTES} minutes`,
    },
    PUBLIC_KEY,
  );
  return { code, expiresAt: Date.now() + CODE_TTL_MINUTES * 60 * 1000 };
}
