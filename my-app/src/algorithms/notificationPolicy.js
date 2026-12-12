// ============================================================
// notificationPolicy.js — PlantAid Notification Scheduling & Dispatch Logic
//
// Pure rules shared by the scheduled Vercel function and the browser:
//   * which tasks are due / overdue and have NOT been announced yet
//   * whether the user's preferences allow a kind of notification
//   * stable ids, so the same event can never notify twice
//   * message text (specific, actionable, from a real event)
//   * how to treat an FCM send error (remove token / retry / give up)
// ============================================================

import { toJsDate, dayKey } from './weatherScheduling.js';

export const NOTIFY_RULES_VERSION = 'notify-1.0.0';

export const NOTIFY_LIMITS = {
  overdueAfterHours: 24,
  maxIndividualPerRun: 3, // more than this per user in one run are grouped into one summary
  maxTokensPerUser: 10,
};

/** preference key (in users/{uid}.settings) that gates each kind. */
export const KIND_PREF = {
  task_due: 'wateringReminders',
  fertilize_due: 'wateringReminders',
  task_overdue: 'overdueReminders',
  rain_expected: 'weatherAdjustments',
  rain_detected: 'weatherAdjustments',
  schedule_changed: 'weatherAdjustments',
  weather_alert: 'weatherAlerts',
  weather_heat: 'heatAlerts', // heat, hot-and-dry, strong sun
  weather_humidity: 'humidityAlerts',
  weather_summary: 'dailyWeatherSummary', // opt-in: only sent when explicitly switched ON
  plant_health: 'diseaseAlerts',
  progress_scan: 'progressReminders',
  test: null, // always allowed once push is enabled
};

export const DEFAULT_PUSH_SETTINGS = {
  pushNotifications: true,
  wateringReminders: true,
  weatherAdjustments: true,
  weatherAlerts: true,
  diseaseAlerts: true,
  progressReminders: true,
  overdueReminders: true,
};

/** Preferences that are OFF until the user switches them on. */
export const OPT_IN_PREFS = new Set(['dailyWeatherSummary']);

/** Unset keys default to ON (except opt-in ones), and an explicit `false` always wins. */
export function prefAllows(settings, kind) {
  const s = settings || {};
  if (s.pushNotifications === false) return false;
  const key = KIND_PREF[kind];
  if (key === undefined) return false; // unknown kinds are never sent
  if (key === null) return true;
  if (OPT_IN_PREFS.has(key)) return s[key] === true;
  return s[key] !== false;
}

const clean = (v) => String(v ?? '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);

/** Stable notification id: same event + same slot => same id => no duplicate. */
export function notificationId({ kind, ref, slot }) {
  return `${clean(kind)}__${clean(ref)}__${clean(slot)}`;
}

const isDone = (t) => t?.completed === true || ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(t?.status);

/**
 * Tasks that need a "due" push now. A task is announced once per scheduled
 * time: moving the task (rain) changes `reminderDate`, which makes it
 * eligible again at its NEW time and never at the old one.
 * @returns {Array<{task, slot:string}>}
 */
export function dueTasksToNotify({ tasks = [], now = new Date(), archivedPlantIds = new Set() }) {
  const out = [];
  for (const t of tasks) {
    if (!t?.id || isDone(t) || archivedPlantIds.has(t.userPlantId)) continue;
    const due = toJsDate(t.reminderDate);
    if (!due || due > now) continue;
    if (now - due > NOTIFY_LIMITS.overdueAfterHours * 3600000) continue; // handled by overdue
    const slot = String(due.getTime());
    if (String(t.reminderSentFor ?? '') === slot) continue;
    out.push({ task: t, slot });
  }
  return out;
}

/** Tasks that are overdue and have not had an overdue push for this schedule. */
export function overdueTasksToNotify({ tasks = [], now = new Date(), archivedPlantIds = new Set() }) {
  const out = [];
  for (const t of tasks) {
    if (!t?.id || isDone(t) || archivedPlantIds.has(t.userPlantId)) continue;
    const due = toJsDate(t.reminderDate);
    if (!due) continue;
    if (now - due < NOTIFY_LIMITS.overdueAfterHours * 3600000) continue;
    const slot = String(due.getTime());
    if (String(t.overdueSentFor ?? '') === slot) continue;
    out.push({ task: t, slot });
  }
  return out;
}

const taskKind = (t) => (t.type === 'FERTILIZE' ? 'fertilize_due' : 'task_due');

/** Notification content for a due task. Text follows the product spec. */
export function messageForTask(task, plantName, { overdue = false } = {}) {
  const name = plantName || 'your plant';
  const url = task.userPlantId ? `/plants/${task.userPlantId}` : '/reminders';
  if (overdue) {
    return { kind: 'task_overdue', title: 'Plant care is overdue', body: `${task.title || 'A care task'} for ${name} is overdue. Open PlantAid to finish it or move it.`, url };
  }
  if (task.type === 'WATER') {
    return { kind: 'task_due', title: 'Time to check your plant', body: `Your scheduled soil moisture inspection for ${name} is due. Check the soil before watering.`, url };
  }
  if (task.type === 'FERTILIZE') {
    return { kind: 'fertilize_due', title: 'Time to fertilize', body: `${name} is due for fertilizing. Follow the amount on the fertilizer label.`, url };
  }
  if (task.subtype === 'PROGRESS_SCAN') {
    return { kind: 'progress_scan', title: 'Progress scan reminder', body: 'Capture an updated photo of your plant to monitor its condition and growth stage.', url: task.userPlantId ? `/diagnostic-scan?plant=${task.userPlantId}` : '/diagnostic-scan' };
  }
  return { kind: 'task_due', title: 'Plant care task due', body: `${task.title || 'A care task'} is due.`, url };
}
export { taskKind };

export function messageForHealth({ plantName, symptom, userPlantId }) {
  const sym = symptom ? `${symptom[0].toUpperCase()}${symptom.slice(1)} was detected` : 'A problem was detected';
  return {
    kind: 'plant_health',
    title: 'Plant health needs attention',
    body: `${sym} during your latest scan${plantName ? ` of ${plantName}` : ''}. Review the affected leaves and recommended care actions.`,
    url: userPlantId ? `/plants/${userPlantId}` : '/collection',
  };
}

export function messageForGroup(count) {
  return { kind: 'task_due', title: 'Plant care tasks due', body: `${count} plant care tasks are due. Open PlantAid to see them.`, url: '/reminders' };
}

/** Group a burst of notifications so a phone is never spammed. */
export function limitBurst(items) {
  if (items.length <= NOTIFY_LIMITS.maxIndividualPerRun) return { individual: items, summary: null };
  return { individual: [], summary: messageForGroup(items.length) };
}

/**
 * How to react to an FCM error code.
 *  'remove' -> the token is dead: delete it
 *  'retry'  -> transient: try again on the next run
 *  'fail'   -> our request was wrong: do not retry
 */
export function classifyFcmError(code) { // name kept; also classifies Web Push status codes
  const c = String(code || '');
  // Native Web Push (HTTP status from the browser's push service)
  if (/^push\/(404|410|403|legacy)$/.test(c)) return 'remove'; // gone/expired, VAPID key mismatch, or an old FCM-era record
  if (/^push\/(400|401|413)$/.test(c)) return 'fail';
  if (/^push\/(429|5\d\d|network)$/.test(c)) return 'retry';
  if (/registration-token-not-registered|invalid-registration-token|UNREGISTERED/i.test(c)) return 'remove';
  if (/internal-error|server-unavailable|unavailable|quota-exceeded|message-rate-exceeded|too-many-requests|timeout/i.test(c)) return 'retry';
  if (/invalid-argument|payload-size/i.test(c)) return 'fail';
  return 'retry';
}

/**
 * One push for several plants affected by the SAME weather event. Every plant keeps its own adjustment
 * record and in-app notification; only the phone alert is combined.
 */
export function groupedWeatherMessage(kind, count) {
  const n = Number(count) || 0;
  if (kind === 'rain_expected') return { title: 'Rain expected today', body: `Watering schedules for ${n} outdoor plants have been adjusted. Review your updated care tasks.`, url: '/dashboard' };
  if (kind === 'rain_detected') return { title: 'Rain reported in your area', body: `Your outdoor plants may have received rainwater. Watering for ${n} plants has been adjusted. Check the soil before watering again.`, url: '/dashboard' };
  return { title: 'Watering schedules adjusted', body: `${n} watering tasks were adjusted. Review your updated care tasks.`, url: '/dashboard' };
}

/** Is it worth telling the user about this weather event today? (one per kind/day) */
export function weatherNoticeId({ userId, ruleId, now, tz }) {
  return notificationId({ kind: 'weather', ref: `${userId}_${ruleId}`, slot: dayKey(now, tz) });
}

/** Progress-scan reminder: due when the last scan is older than `everyDays`. */
export function progressScanDue({ lastScanAt, now = new Date(), everyDays = 14 }) {
  const last = toJsDate(lastScanAt);
  if (!last) return true;
  return now - last >= everyDays * 86400000;
}
