import test from 'node:test';
import assert from 'node:assert/strict';
import { dueRemindersToNotify, reminderNotificationText, phoneNotifyPermission } from '../src/service/phoneNotify.js';

const now = new Date('2026-12-11T09:00:00');
const at = (h) => new Date(`2026-12-11T${h}:00`);

test('only due, not done, not yet announced tasks are notified', () => {
  const list = [
    { id: 'a', title: 'Water Oregano', type: 'WATER', reminderDate: at('08:00'), completed: false },
    { id: 'b', title: 'Fertilize Rose', type: 'FERTILIZE', reminderDate: at('10:00'), completed: false },
    { id: 'c', title: 'Water Mint', type: 'WATER', reminderDate: at('07:00'), completed: true },
    { id: 'd', title: 'Check pests', type: 'CUSTOM', reminderDate: { toDate: () => at('08:30') }, completed: false },
    { id: 'e', title: 'Water Basil', type: 'WATER', reminderDate: at('06:00'), status: 'COMPLETED' },
  ];
  assert.deepEqual(dueRemindersToNotify(list, new Set(), now).map((r) => r.id), ['a', 'd']);
  assert.deepEqual(dueRemindersToNotify(list, new Set(['a']), now).map((r) => r.id), ['d']);
});

test('notification text', () => {
  const t = reminderNotificationText({ title: 'Water Oregano', type: 'WATER' });
  assert.equal(t.title, 'PlantAid: Water Oregano');
  assert.match(t.body, /Time to water/);
});

test('unsupported outside the browser', () => {
  assert.equal(phoneNotifyPermission(), 'unsupported');
});
