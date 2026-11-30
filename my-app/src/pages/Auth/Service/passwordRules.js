// Shared password policy — used by Register and Reset Password.

export const PASSWORD_RULES = [
  { id: 'length',  label: 'At least 8 characters',         test: (p) => p.length >= 8 },
  { id: 'upper',   label: 'One uppercase letter (A-Z)',    test: (p) => /[A-Z]/.test(p) },
  { id: 'lower',   label: 'One lowercase letter (a-z)',    test: (p) => /[a-z]/.test(p) },
  { id: 'number',  label: 'One number (0-9)',              test: (p) => /\d/.test(p) },
  { id: 'special', label: 'One special character (!@#$…)', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
  { id: 'nospace', label: 'No spaces',                     test: (p) => !/\s/.test(p) },
];

export function checkPassword(password) {
  const results = PASSWORD_RULES.map((r) => ({ ...r, passed: r.test(password) }));
  const passedCount = results.filter((r) => r.passed).length;
  return { results, passedCount, isValid: passedCount === PASSWORD_RULES.length };
}

export function getStrength(password) {
  if (!password) return { label: '', level: 0 };
  const { passedCount, isValid } = checkPassword(password);
  if (isValid && password.length >= 12) return { label: 'Strong', level: 3 };
  if (isValid) return { label: 'Good', level: 2 };
  if (passedCount >= 4) return { label: 'Fair', level: 1 };
  return { label: 'Weak', level: 0 };
}

export const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character, with no spaces.';
