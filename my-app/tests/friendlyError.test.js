import test from 'node:test';
import assert from 'node:assert/strict';
import { friendlyError } from '../src/utils/friendlyError.js';

test('maps known Firebase codes to plain language', () => {
  assert.match(friendlyError({ code: 'auth/invalid-credential' }), /incorrect/i);
  assert.match(friendlyError({ code: 'auth/network-request-failed' }), /network/i);
});

test('never leaks technical text', () => {
  const fallback = 'Failed.';
  assert.equal(friendlyError(new Error('Firebase: Error (auth/some-new-code).'), fallback), fallback);
  assert.equal(friendlyError(new Error('Request failed with status 500 at https://api.x.com'), fallback), fallback);
  assert.equal(friendlyError(new Error('Missing VITE_GEMINI_API_KEY'), fallback), fallback);
});

test('keeps short human-written messages and handles empty input', () => {
  assert.equal(friendlyError(new Error('That plant name is already used.')), 'That plant name is already used.');
  assert.equal(friendlyError(null, 'x'), 'x');
  assert.equal(friendlyError(new Error('a'.repeat(300)), 'x'), 'x');
});
