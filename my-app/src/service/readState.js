// Persistent "read" marks for in-app reminders. Pure and storage-injectable (see tests/readState.test.js).
// A mark is keyed by id + due time: a task that gets rescheduled (e.g. moved by rain) is unread again.

const KEY = (uid) => `plantaid_reminders_read_${uid}`;
const MAX = 500;

const dueMs = (r) => {
  const d = r?.reminderDate?.toDate?.() ?? (r?.reminderDate ? new Date(r.reminderDate) : null);
  const t = d?.getTime?.();
  return Number.isFinite(t) ? t : 0;
};

export const readKey = (r) => `${r.id}:${dueMs(r)}`;
export const readStorageKey = KEY;

export function loadRead(uid, storage = globalThis.localStorage) {
  try { return new Set(JSON.parse(storage.getItem(KEY(uid)) || '[]')); } catch { return new Set(); }
}

/** @returns {boolean} true when something new was recorded */
export function saveRead(uid, reminders, storage = globalThis.localStorage) {
  if (!uid || !reminders?.length) return false;
  const set = loadRead(uid, storage);
  const before = set.size;
  reminders.forEach((r) => { if (r?.id) set.add(readKey(r)); });
  try { storage.setItem(KEY(uid), JSON.stringify([...set].slice(-MAX))); } catch { /* blocked: read for this session only */ }
  return set.size !== before;
}

export const isUnread = (r, due, now, readSet) => (due ? due <= now && !readSet.has(readKey(r)) : false);
