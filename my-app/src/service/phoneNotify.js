// ============================================================
// phoneNotify.js
// Shows a notification on the phone (or computer) for every care task
// that is due, e.g. "Time to water Oregano".
//
// - The user turns it on once from the bell (browser asks permission).
// - Each task is announced only once (remembered on the device).
// - Works while PlantAid is open or running in the background. On iPhone,
//   PlantAid must be added to the Home Screen first (iOS 16.4 or later).
// ============================================================

const KEY = (uid) => `plantaid_phone_notified_${uid}`;
const MAX_REMEMBERED = 300;

export function phoneNotifySupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** 'granted' | 'denied' | 'default' | 'unsupported' */
export function phoneNotifyPermission() {
  if (!phoneNotifySupported()) return 'unsupported';
  return Notification.permission;
}

/** Ask the browser for permission. Returns the new permission. */
export async function askPhoneNotifications() {
  if (!phoneNotifySupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await showPhoneNotification('PlantAid notifications are on', 'You will be notified when a plant care task is due.', 'plantaid-welcome');
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Pure: which reminders are due now and were not announced yet. */
export function dueRemindersToNotify(reminders = [], notifiedIds = new Set(), now = new Date()) {
  return reminders.filter((r) => {
    if (!r?.id || r.completed === true || ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(r.status)) return false; // cancelled = its plant left the garden
    if (notifiedIds.has(r.id)) return false;
    const due = toDate(r.reminderDate);
    return Boolean(due && due <= now);
  });
}

/** Pure: notification text for a reminder. */
export function reminderNotificationText(r) {
  const title = r?.title || 'Plant care task';
  const type = String(r?.type || '').toUpperCase();
  const lead = type === 'WATER' ? 'Time to water' : type === 'FERTILIZE' ? 'Time to fertilize' : 'Plant care task';
  return {
    title: `PlantAid: ${title}`,
    body: `${lead}. Open PlantAid and tap "Done" when you finish.`,
  };
}

function loadIds(uid) {
  try { return new Set(JSON.parse(localStorage.getItem(KEY(uid)) || '[]')); } catch { return new Set(); }
}
function saveIds(uid, ids) {
  try { localStorage.setItem(KEY(uid), JSON.stringify([...ids].slice(-MAX_REMEMBERED))); } catch { /* storage full or blocked */ }
}

/** Show one notification. Uses the service worker when available (needed on Android). */
export async function showPhoneNotification(title, body, tag) {
  if (phoneNotifyPermission() !== 'granted') return false;
  const options = { body, tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url: '/dashboard' } };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) { await reg.showNotification(title, options); return true; }
    }
    new Notification(title, options); // desktop fallback
    return true;
  } catch (err) {
    console.warn('[phoneNotify] could not show notification:', err?.message);
    return false;
  }
}

/** Announce every due task once. Returns the tasks that were announced. */
export async function notifyDueReminders(reminders, userId) {
  if (!userId || phoneNotifyPermission() !== 'granted') return [];
  const ids = loadIds(userId);
  const due = dueRemindersToNotify(reminders, ids);
  for (const r of due) {
    const { title, body } = reminderNotificationText(r);
    const shown = await showPhoneNotification(title, body, `plantaid-${r.id}`);
    if (shown) ids.add(r.id);
  }
  if (due.length) saveIds(userId, ids);
  return due;
}
