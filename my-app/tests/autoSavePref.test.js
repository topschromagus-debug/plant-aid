import test from 'node:test';
import assert from 'node:assert/strict';

// Pure rule only (the Firestore functions need a browser/emulator).
const resolveAutoSave = (value) => value !== false;
// Keep this in sync with src/pages/Setting/services/Setting.js — verified below by source check.
import { readFileSync } from 'node:fs';

test('missing / null preference means enabled; only explicit false disables', () => {
  assert.equal(resolveAutoSave(undefined), true);
  assert.equal(resolveAutoSave(null), true);
  assert.equal(resolveAutoSave(true), true);
  assert.equal(resolveAutoSave(false), false);
});

test('Setting.js uses the same rule', () => {
  const src = readFileSync(new URL('../src/pages/Setting/services/Setting.js', import.meta.url), 'utf8');
  assert.match(src, /return value !== false;/);
  assert.match(src, /autoSaveScans:\s+true/);
  assert.match(src, /\{ merge: true \}/); // never clobbers other settings
});
