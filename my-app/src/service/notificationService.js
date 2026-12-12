// ============================================================
// NotificationService.js
// Real-time notifications from reminders collection.
// ============================================================

import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { readKey, loadRead, saveRead, isUnread, readStorageKey } from './readState';

const REMINDERS_COLLECTION = 'reminders';

// ─────────────────────────────────────────────────────────────
// 1. REAL-TIME LISTENER — all incomplete reminders for user
// Returns unsubscribe function — call on component unmount
// ─────────────────────────────────────────────────────────────
// ── Read state (see readState.js) ────────────────────────────
export { readKey };

// One Firestore listener per user, shared by every consumer (page headers, the sound controller).
// Pages mounting/unmounting a header no longer open and close their own listener.
const shared = new Map(); // uid -> { consumers:Set<fn>, compute():[], emit(), stop(), ready:boolean }

/** Persist "read" for these reminders and refresh every bell/panel listening (this tab; other tabs via storage). */
export function markRemindersRead(userId, reminders) {
  if (saveRead(userId, reminders)) shared.get(userId)?.emit();
}

function startShared(userId) {
  const q = query(
    collection(db, REMINDERS_COLLECTION),
    where('userId',    '==', userId),
    where('completed', '==', false),
    orderBy('reminderDate', 'desc'),
  );

  const entry = { consumers: new Set(), docs: [], ready: false };

  // unread/overdue are derived from the clock and the saved read marks, so they are recomputed on every
  // Firestore update, when something is marked read, and once a minute (a task that becomes due while the
  // app is open lights the bell and can sound).
  entry.compute = () => {
    const now = new Date();
    const read = loadRead(userId);
    return entry.docs.map((d) => {
      const item = d.data();
      const due  = item.reminderDate?.toDate?.();
      const r = { id: d.id, reminderDate: item.reminderDate };
      return {
        id:           d.id,
        title:        item.title       || 'Reminder',
        type:         item.type        || 'CUSTOM',
        reminderDate: item.reminderDate,
        userPlantId:  item.userPlantId || null,
        completed:    item.completed,
        unread:       isUnread(r, due, now, read),
        overdue:      due ? due <  now : false,
      };
    });
  };
  entry.emit = () => {
    const data = entry.compute();
    entry.consumers.forEach((fn) => { try { fn(data); } catch (e) { console.error('Notification consumer error:', e); } });
  };

  const onStorage = (e) => { if (e.key === readStorageKey(userId)) entry.emit(); };
  window.addEventListener('storage', onStorage);
  const tick = setInterval(entry.emit, 60_000);
  const unsubSnap = onSnapshot(q, (snap) => {
    entry.docs = snap.docs;
    entry.ready = true;
    entry.emit();
  }, (err) => {
    console.error('Notification listener error:', err);
    // If index error, log the link from err.message
  });

  entry.stop = () => { unsubSnap(); clearInterval(tick); window.removeEventListener('storage', onStorage); };
  return entry;
}

/** Real-time incomplete reminders for the user. Returns an unsubscribe function. */
export function subscribeNotifications(userId, onChange) {
  if (!userId) {
    onChange([]);
    return () => {};
  }
  let entry = shared.get(userId);
  if (!entry) { entry = startShared(userId); shared.set(userId, entry); }
  entry.consumers.add(onChange);
  if (entry.ready) onChange(entry.compute()); // late joiner gets the current list immediately
  return () => {
    entry.consumers.delete(onChange);
    if (entry.consumers.size === 0) { entry.stop(); if (shared.get(userId) === entry) shared.delete(userId); }
  };
}

// ─────────────────────────────────────────────────────────────
// 2. MARK REMINDER AS COMPLETED (dismiss)
// ─────────────────────────────────────────────────────────────
export async function markReminderCompleted(reminderId) {
  const ref = doc(db, REMINDERS_COLLECTION, reminderId);
  await updateDoc(ref, { completed: true });
}

// ─────────────────────────────────────────────────────────────
// 3. EMAIL ALERT FOR OVERDUE REMINDERS
// ─────────────────────────────────────────────────────────────
import emailjs from '@emailjs/browser';
import { getDoc } from 'firebase/firestore';

const EMAILJS_SERVICE_ID  = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_REMINDER_TEMPLATE_ID 
const EMAILJS_PUBLIC_KEY  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

const NOTIFIED_KEY = 'plantaid_overdue_notified';

function getNotifiedSet(userId) {
  try {
    const raw = localStorage.getItem(`${NOTIFIED_KEY}_${userId}`);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveNotifiedSet(userId, set) {
  try {
    localStorage.setItem(`${NOTIFIED_KEY}_${userId}`, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

function formatReminderDateTime(ts) {
  if (!ts) return { date: '—', time: '—' };
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  return {
    date: date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    time: date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
  };
}

function getOverdueLabel(ts) {
  if (!ts) return '';
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  const diffMs = Date.now() - date.getTime();
  if (diffMs <= 0) return '';

  const diffMins  = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays  = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays >= 1)  return `${diffDays} day${diffDays > 1 ? 's' : ''} overdue`;
  if (diffHours >= 1) return `${diffHours} hour${diffHours > 1 ? 's' : ''} overdue`;
  if (diffMins >= 1)  return `${diffMins} min${diffMins > 1 ? 's' : ''} overdue`;
  return 'Overdue';
}

/**
 * Checks the given reminders list for overdue items and sends an
 * email alert (once per reminder, tracked in localStorage) to the user.
 *
 * @param {Array} reminders - list from subscribeNotifications callback
 * @param {{ userId: string, toEmail: string, toName?: string }} user
 * @returns {Promise<Array>} overdue reminders
 */
// ── Failure handling for the email provider ─────────────────────────────
// A failed send used to be retried for every reminder on every refresh. When
// the provider's quota is used up (426/402/429) that meant a burst of failing
// requests each time. Now: quota/rate errors pause ALL sending for a while,
// and any single reminder is given up on after a few failed attempts.
const EMAIL_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 h after a quota / rate-limit error
const EMAIL_MAX_ATTEMPTS = 3;
const QUOTA_STATUSES = new Set([402, 426, 429]);
let emailRunning = false;

const cooldownKey = (uid) => `plantaid.overdueEmail.pausedUntil.${uid}`;
const attemptsKey = (uid) => `plantaid.overdueEmail.attempts.${uid}`;

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

export async function checkAndNotifyOverdueReminders(reminders, { userId, toEmail, toName }) {
  if (!userId || !toEmail) return [];

  const overdue = (reminders || []).filter((r) => r.overdue && !r.completed);
  if (overdue.length === 0) return [];

  // Paused after a quota error, or another check is still running: do nothing.
  if (emailRunning || Date.now() < Number(readJson(cooldownKey(userId), 0))) return overdue;
  emailRunning = true;

  try {
    const notified = getNotifiedSet(userId);
    const attempts = readJson(attemptsKey(userId), {});
    const newlyOverdue = overdue.filter((r) => !notified.has(r.id) && (attempts[r.id] || 0) < EMAIL_MAX_ATTEMPTS);

    for (const reminder of newlyOverdue) {
      try {
        let plantName = reminder.customPlantName || null;
        if (!plantName && reminder.userPlantId) {
          const snap = await getDoc(doc(db, 'userPlants', reminder.userPlantId));
          plantName = snap.exists() ? snap.data()?.nickname : null;
        }

        const { date, time } = formatReminderDateTime(reminder.reminderDate);

        await emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_TEMPLATE_ID,
          {
            to_email:      toEmail,
            to_name:       toName || 'there',
            plant_name:    plantName || 'your plant',
            task_title:    reminder.title,
            task_type:     reminder.type,
            due_date:      date,
            due_time:      time,
            overdue_label: getOverdueLabel(reminder.reminderDate),
          },
          EMAILJS_PUBLIC_KEY,
        );

        notified.add(reminder.id);
      } catch (err) {
        if (QUOTA_STATUSES.has(err?.status)) {
          // Provider quota / rate limit: stop now, try again much later.
          writeJson(cooldownKey(userId), Date.now() + EMAIL_COOLDOWN_MS);
          console.warn(`Email provider limit reached (${err.status}). Overdue emails paused for 6 hours.`);
          break;
        }
        attempts[reminder.id] = (attempts[reminder.id] || 0) + 1;
        console.warn('Overdue email failed for reminder', reminder.id, `(attempt ${attempts[reminder.id]}/${EMAIL_MAX_ATTEMPTS})`, err?.text || err?.message || err);
      }
    }

    writeJson(attemptsKey(userId), attempts);
    saveNotifiedSet(userId, notified);
  } finally {
    emailRunning = false;
  }

  return overdue;
}
