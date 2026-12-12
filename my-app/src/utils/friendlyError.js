// Turns any thrown value into a short, plain-language message that is safe to show to users.
// Raw provider text (Firebase codes, HTTP bodies, stack traces, env var names) is never passed through.

const BY_CODE = {
  'auth/invalid-credential': 'The email or password is incorrect.',
  'auth/wrong-password': 'The password is incorrect.',
  'auth/user-not-found': 'We could not find an account with that email.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Choose a stronger password (at least 6 characters).',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network problem. Check your connection and try again.',
  'auth/requires-recent-login': 'For security, please sign in again and retry.',
  'auth/expired-action-code': 'This link has expired. Please request a new one.',
  'auth/invalid-action-code': 'This link is no longer valid. Please request a new one.',
  'permission-denied': 'You do not have permission to do that.',
  unavailable: 'The service is temporarily unavailable. Please try again shortly.',
  'deadline-exceeded': 'That took too long. Please try again.',
};

// Messages we wrote ourselves are short sentences; anything that looks technical is replaced by the fallback.
const TECHNICAL = /firebase|auth\/|https?:\/\/|api[_ -]?key|VITE_|\bat\s+\S+\s*\(|Error:|undefined|\bJSON\b|status\s*\d{3}|\b[45]\d\d\b/i;

export function friendlyError(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  if (typeof err.code === 'string' && BY_CODE[err.code]) return BY_CODE[err.code];
  const msg = typeof err === 'string' ? err : err.message;
  if (typeof msg === 'string' && msg.length > 0 && msg.length <= 140 && !TECHNICAL.test(msg)) return msg;
  return fallback;
}
