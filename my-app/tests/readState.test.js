import test from 'node:test';
import assert from 'node:assert/strict';
import { readKey, loadRead, saveRead, isUnread } from '../src/service/readState.js';

const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const task = (id, ms) => ({ id, reminderDate: new Date(ms) });

test('mark all read: due tasks stop being unread and it persists across reloads', () => {
  const st = mem(); const now = 5000;
  const tasks = [task('a', 1000), task('b', 2000)];
  assert.ok(tasks.every((t) => isUnread(t, t.reminderDate.getTime(), now, loadRead('u1', st))));
  assert.equal(saveRead('u1', tasks, st), true);
  const after = loadRead('u1', st); // simulates a fresh page load
  assert.ok(tasks.every((t) => !isUnread(t, t.reminderDate.getTime(), now, after)));
});

test('a rescheduled task (new due time) is unread again', () => {
  const st = mem();
  saveRead('u1', [task('a', 1000)], st);
  const moved = task('a', 9000);
  assert.notEqual(readKey(task('a', 1000)), readKey(moved));
  assert.equal(isUnread(moved, 9000, 10_000, loadRead('u1', st)), true);
});

test('read state is per account and future tasks are never unread', () => {
  const st = mem();
  saveRead('u1', [task('a', 1000)], st);
  assert.equal(isUnread(task('a', 1000), 1000, 5000, loadRead('u2', st)), true);
  assert.equal(isUnread(task('f', 9000), 9000, 5000, loadRead('u2', st)), false);
});

test('re-marking changes nothing; empty input is a no-op; broken storage never throws', () => {
  const st = mem();
  assert.equal(saveRead('u1', [task('a', 1)], st), true);
  assert.equal(saveRead('u1', [task('a', 1)], st), false);
  assert.equal(saveRead('u1', [], st), false);
  assert.doesNotThrow(() => saveRead('u1', [task('x', 1)], { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }));
});
