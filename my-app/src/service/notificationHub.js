// ============================================================
// notificationHub.js — one gate for every "a notification just arrived" event.
//
// Event sources (all go through hub.handle):
//   - Firestore `notifications` listener  (server + client weather adapter)
//   - service-worker foreground push relay (same notification id)
//   - local due-task timer                  (devices without server push)
//
// The hub answers: is this event NEW (not a duplicate from another channel,
// another tab or an earlier session), is its category allowed, and should it
// make a sound right now. Sound is a presentation detail: a notification that
// is accepted but silent (sound off, throttled, blocked) is still delivered.
//
// Dedupe memory is persisted per account (shared by all tabs through
// localStorage), so refresh / sign-in / reconnect never replay old sounds.
// ============================================================

import { KIND_PREF } from '../algorithms/notificationPolicy.js';
import { notificationSound } from './notificationSound.js';

const SEEN_TTL_MS = 24 * 60 * 60 * 1000;
const SEEN_MAX = 300;
export const BURST_GAP_MS = 2500; // at most one sound per burst of notifications

const seenKey = (uid) => `plantaid.sound.seen.${uid}`;
const playKey = 'plantaid.sound.lastplay';

/** Stable key shared by the local timer and the server so one due task never sounds twice. */
export function groupKeyFor({ kind, taskId } = {}) {
  if (!taskId) return null;
  if (kind === 'task_due' || kind === 'fertilize_due' || kind === 'due') return `task:${taskId}:due`;
  if (kind === 'task_overdue') return `task:${taskId}:overdue`;
  return null;
}

/** Category switch (settings) for a kind; unknown/new kinds are allowed. Master push switch is NOT consulted:
 *  in-app notifications and device push are independent. */
export function categoryAllows(settings, kind) {
  const key = KIND_PREF[kind];
  if (!key) return true;
  return (settings || {})[key] !== false;
}

const toMs = (v) => {
  if (!v) return null;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.toDate === 'function') return v.toDate().getTime();
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
};

/**
 * Pure: reminders that crossed their due time while the app was open.
 * Tasks already due when the session started (or loaded late) are NOT candidates: existing items stay silent.
 */
export function newlyDueReminders(reminders = [], { now = Date.now(), sessionStart = now, windowMs = 150_000 } = {}) {
  return reminders.filter((r) => {
    if (!r?.id || r.completed === true || r.status === 'COMPLETED') return false;
    const due = toMs(r.reminderDate);
    return due != null && due <= now && due > now - windowMs && due >= sessionStart;
  });
}

/**
 * Pure: is a document that just appeared in the notifications listener a NEW event?
 *  'live'    -> announce it (sound + toast)
 *  'history' -> remember it silently (initial load, cached replay, reconnect re-delivery, older than this session)
 *  'skip'    -> history-only record (grouped into a summary notification)
 */
export function classifyNotificationDoc({ data = {}, hasPendingWrites = false, initial = false, sessionStart = 0, staleMs = 5000 } = {}) {
  if (data.pushStatus === 'grouped') return 'skip';
  if (hasPendingWrites) return 'live'; // written by this very app moments ago (e.g. weather schedule change)
  if (initial) return 'history';
  const created = toMs(data.createdAt);
  if (created != null && created < sessionStart - staleMs) return 'history';
  return 'live';
}

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export function createNotificationHub({
  sound = notificationSound,
  storage = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : memoryStorage(); } catch { return memoryStorage(); } })(),
  now = () => Date.now(),
} = {}) {
  let uid = null;
  let soundEnabled = true;
  let settings = {};
  const sessionStart = now();

  const read = (k) => { try { return JSON.parse(storage.getItem(k) || 'null'); } catch { return null; } };
  const write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); } catch { /* storage full/blocked: memory fallback below */ } };

  // In-memory mirror protects against blocked storage (private mode): worst case = per-tab dedupe.
  const memorySeen = new Map();

  function loadSeen() {
    const t = now();
    const stored = (uid && read(seenKey(uid))) || {};
    const merged = { ...stored };
    memorySeen.forEach((ts, k) => { merged[k] = ts; });
    return Object.fromEntries(Object.entries(merged).filter(([, ts]) => t - ts < SEEN_TTL_MS));
  }
  function saveSeen(map) {
    const entries = Object.entries(map).sort((a, b) => a[1] - b[1]).slice(-SEEN_MAX);
    write(seenKey(uid), Object.fromEntries(entries));
  }

  /** Remember ids without making any sound (initial snapshots, history, stale docs). */
  function markSeen(...ids) {
    if (!uid) return;
    const map = loadSeen();
    const t = now();
    ids.filter(Boolean).forEach((id) => { map[id] = t; memorySeen.set(id, t); });
    saveSeen(map);
  }

  /**
   * @param {{id?:string, groupKey?:string|null, kind?:string, source?:string}} evt
   * @returns {Promise<{accepted:boolean, reason:string, sound:string|null}>}
   *   accepted = genuinely new + category allowed (show it); sound = what the sound service did, if asked.
   */
  async function handle(evt = {}) {
    if (!uid) return { accepted: false, reason: 'no_user', sound: null };
    const keys = [evt.id, evt.groupKey].filter(Boolean);
    if (keys.length === 0) return { accepted: false, reason: 'no_id', sound: null };

    const seen = loadSeen();
    if (keys.some((k) => seen[k])) return { accepted: false, reason: 'duplicate', sound: null };
    markSeen(...keys); // claim first: other channels/tabs now see it as handled

    if (!categoryAllows(settings, evt.kind)) return { accepted: false, reason: 'category_off', sound: null };
    if (!soundEnabled) return { accepted: true, reason: 'sound_off', sound: null };

    // One sound per burst, across tabs too.
    const last = Number(read(playKey)) || 0;
    if (now() - last < BURST_GAP_MS) return { accepted: true, reason: 'throttled', sound: null };
    write(playKey, now());

    const result = await sound.play();
    return { accepted: true, reason: result === 'played' ? 'played' : result, sound: result };
  }

  /** Local timer path: announce reminders that became due while the app is open. */
  async function handleDueReminders(reminders) {
    const out = [];
    for (const r of newlyDueReminders(reminders, { now: now(), sessionStart })) {
      out.push(await handle({ id: `reminder:${r.id}`, groupKey: groupKeyFor({ kind: 'task_due', taskId: r.id }), kind: 'task_due', source: 'reminder' }));
    }
    return out;
  }

  return {
    setUser(next) { if (next !== uid) { uid = next || null; memorySeen.clear(); } },
    setPrefs({ soundEnabled: s, settings: st } = {}) {
      if (s !== undefined) soundEnabled = s !== false;
      if (st) settings = st;
    },
    handle,
    handleDueReminders,
    markSeen,
    get sessionStart() { return sessionStart; },
  };
}

/** Shared app-wide hub. */
export const notificationHub = createNotificationHub();
