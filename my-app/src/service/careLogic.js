// ============================================================
// careLogic.js
// Pure helpers (no Firebase imports) shared by the care schedule,
// the rain adjustment, and the plant progress view. Kept pure so
// they can be unit-tested with `npm test`.
// ============================================================

export const CARE_HOUR = 8; // care tasks are scheduled at 8:00 AM

export const toDate = (ts) => {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  return new Date(ts);
};

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function atCareHour(date) {
  const d = new Date(date);
  d.setHours(CARE_HOUR, 0, 0, 0);
  return d;
}

/**
 * First watering time for a newly added plant: today at 8:00 AM if it is
 * still early, otherwise the next full hour today, or tomorrow 8:00 AM
 * when it is already evening. Avoids creating a task that is overdue.
 */
export function firstCareTime(now = new Date()) {
  const h = now.getHours();
  if (h < CARE_HOUR) return atCareHour(now);
  if (h < 19) {
    const d = new Date(now);
    d.setHours(h + 1, 0, 0, 0);
    return d;
  }
  return atCareHour(addDays(now, 1));
}

export function sameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** A reminder counts as done whichever screen completed it. */
export function isReminderDone(r) {
  return r?.completed === true || r?.status === 'COMPLETED';
}

/** A task the system stopped because its plant left the garden. Not done, and never to be shown or announced. */
export const isReminderCancelled = (r) => r?.status === 'CANCELLED' || r?.status === 'ARCHIVED';

const validDays = (n) => Number.isFinite(Number(n)) && Number(n) > 0 && Number(n) <= 365;

/**
 * Turn a plant's care guide into the first care tasks.
 * - Watering starts today (so the new plant appears in Daily Care),
 *   or tomorrow morning if the plant is added in the evening.
 * - Fertilizing starts one full interval from today.
 * - Pest check every 14 days when the guide lists common pests.
 * - Treatment + follow-up re-scan when the scan found a health problem.
 * Recurring tasks store `recurrenceDays`, so completing one schedules the next.
 */
export const PEST_CHECK_DAYS = 14; // routine leaf/pest inspection
export const FOLLOW_UP_PHOTO_TASK_DAYS = 7; // weekly "take a follow-up photo" reminder (healthy plants)

export function buildCareTasks({
  userId,
  userPlantId,
  plantName,
  wateringFrequency,
  fertilizerFrequency,
  pests,
  anomalies, // problems found by the scan's health check ('None' if healthy)
  followUpPhoto = false, // add the weekly follow-up photo reminder (only for plants with no known problem)
  now = new Date(),
}) {
  const name = plantName || 'your plant';
  const tasks = [];

  if (validDays(wateringFrequency)) {
    const every = Math.round(Number(wateringFrequency));
    tasks.push({
      userId,
      userPlantId,
      title: `Water ${name}`,
      type: 'WATER',
      reminderDate: firstCareTime(now),
      recurrenceDays: every,
      note: `From care guide: water every ${every} day${every === 1 ? '' : 's'}`,
    });
  }

  if (validDays(fertilizerFrequency)) {
    const every = Math.round(Number(fertilizerFrequency));
    tasks.push({
      userId,
      userPlantId,
      title: `Fertilize ${name}`,
      type: 'FERTILIZE',
      reminderDate: atCareHour(addDays(now, every)),
      recurrenceDays: every,
      note: `From care guide: fertilize every ${every} day${every === 1 ? '' : 's'}`,
    });
  }

  // Pest check: the care guide lists the pests to look for.
  const pestList = Array.isArray(pests) ? pests.map((p) => String(p).trim()).filter(Boolean) : [];
  if (pestList.length) {
    tasks.push({
      userId,
      userPlantId,
      title: `Check ${name} for pests`,
      type: 'CUSTOM',
      reminderDate: atCareHour(addDays(now, 7)),
      recurrenceDays: PEST_CHECK_DAYS,
      note: `Look under the leaves for bugs like: ${pestList.slice(0, 4).join(', ')}`,
    });
  }

  // Health check from the scan: if the plant needs attention, the system
  // adds a treatment task now and a follow-up re-scan after one week.
  const problem = anomalies && anomalies !== 'None'
    ? String(anomalies).split(',').map((x) => x.trim()).filter(Boolean).slice(0, 2).join(', ')
    : '';
  // Only when the scan named a problem, so an unchecked health result
  // (e.g. the identification-only fallback) does not create noise.
  if (problem) {
    tasks.push({
      userId,
      userPlantId,
      title: `Treat ${name}: ${problem}`,
      type: 'CUSTOM',
      reminderDate: firstCareTime(now),
      recurrenceDays: null,
      note: 'Your scan found a problem. Open Problems & Tips or Ask PlantAid to see what to do.',
    });
    tasks.push({
      userId,
      userPlantId,
      title: `Re-scan ${name} to check recovery`,
      type: 'CUSTOM',
      reminderDate: atCareHour(addDays(now, 7)),
      recurrenceDays: null,
      note: 'Scan your plant again to see if it is getting better.',
    });
  }

  // Healthy / no-problem plants: one weekly reminder to take a follow-up photo.
  // Plants with a problem already get a one-time "Re-scan" task above. Only added
  // next to real care tasks, so a plant with no care guide still gets no noise.
  if (followUpPhoto && !problem && tasks.length > 0) {
    tasks.push({
      userId,
      userPlantId,
      title: `Take a follow-up photo of ${name}`,
      type: 'CUSTOM',
      reminderDate: atCareHour(addDays(now, FOLLOW_UP_PHOTO_TASK_DAYS)),
      recurrenceDays: FOLLOW_UP_PHOTO_TASK_DAYS,
      note: 'Scan your plant again to check that it is still healthy.',
    });
  }

  return tasks;
}

/** Date of the next occurrence after a recurring task is completed. */
export function nextOccurrenceDate(reminder, completedAt = new Date()) {
  const every = Number(reminder?.recurrenceDays);
  if (!validDays(every)) return null;
  return atCareHour(addDays(completedAt, Math.round(every)));
}

/**
 * Is rain expected today? Uses the current weather and today's
 * forecast bucket (both already computed by DashboardServices).
 */
export function isRainToday(current, daily = [], now = new Date()) {
  if (current?.isRainy) return true;
  const today = (daily || []).find((d) => d?.key === now.toDateString());
  return Boolean(today?.isRainy);
}

/**
 * Which pending watering tasks for today should be moved because of rain.
 * Tasks already moved once for rain today are skipped (idempotent).
 */
export function wateringTasksToPostpone(reminders = [], now = new Date()) {
  return reminders.filter((r) => {
    if (r?.type !== 'WATER' || isReminderDone(r) || isReminderCancelled(r)) return false;
    const d = toDate(r.reminderDate);
    if (!d || !sameDay(d, now)) return false;
    return r.rainPostponedOn !== now.toDateString();
  });
}

/** Parse Gemini maturity text ("2-3 months", "1 year") into days. */
export function parseDurationDays(text = '') {
  if (!text || typeof text !== 'string') return null;
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const n = parseFloat(match[1]);
  if (/year/i.test(text)) return Math.round(n * 365);
  if (/month/i.test(text)) return Math.round(n * 30);
  if (/week/i.test(text)) return Math.round(n * 7);
  return Math.round(n);
}

/** Render a list field (array or string) as readable text. */
export function listText(value) {
  if (Array.isArray(value)) {
    const items = value.map((v) => String(v).trim()).filter(Boolean);
    return items.length ? items.join(', ') : '—';
  }
  return value ? String(value) : '—';
}

/**
 * Real care activity per month for the last `months` months:
 * completed care tasks + journal entries for this plant.
 */
export function monthlyCareActivity(reminders = [], journals = [], now = new Date(), months = 6) {
  const buckets = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      month: d.toLocaleDateString('en-US', { month: 'short' }),
      care: 0,
      logs: 0,
      active: i === 0,
    });
  }
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}`;

  for (const r of reminders) {
    if (!isReminderDone(r)) continue;
    const d = toDate(r.completedAt) || toDate(r.reminderDate);
    if (!d) continue;
    const i = index.get(keyOf(d));
    if (i !== undefined) buckets[i].care += 1;
  }
  for (const j of journals) {
    const d = toDate(j.createdAt) || toDate(j.date);
    if (!d) continue;
    const i = index.get(keyOf(d));
    if (i !== undefined) buckets[i].logs += 1;
  }
  return buckets.map((b) => ({ ...b, total: b.care + b.logs }));
}

/** Last completed and next pending date for one care type. */
export function careLog(reminders = [], type) {
  const ofType = reminders.filter((r) => r?.type === type);
  const done = ofType
    .filter(isReminderDone)
    .map((r) => toDate(r.completedAt) || toDate(r.reminderDate))
    .filter(Boolean)
    .sort((a, b) => b - a);
  const pending = ofType
    .filter((r) => !isReminderDone(r) && !isReminderCancelled(r))
    .map((r) => toDate(r.reminderDate))
    .filter(Boolean)
    .sort((a, b) => a - b);
  return { last: done[0] ?? null, next: pending[0] ?? null, count: done.length };
}

/**
 * Plant care advice for one forecast day (shown when a day is clicked).
 * `day` is one entry from fetchForecast().
 */
export function dayCareAdvice(day) {
  if (!day) return '';
  if (day.isRainy) {
    return day.pop >= 70
      ? 'Rain is likely. No need to water plants outside. PlantAid moves that day\'s watering to the next day. Make sure pots are not filling up with water.'
      : 'It may rain. Feel the soil before watering, and keep pots where extra water can flow out.';
  }
  if (day.max >= 32) {
    return 'Hot day. Water early in the morning and move delicate plants away from the strong afternoon sun.';
  }
  if (day.humidity >= 80) {
    return 'The air is very humid. Water less, and watch the leaves for spots or mold.';
  }
  if (day.wind >= 10) {
    return 'Windy day. Move small pots to a safe spot so they do not fall over.';
  }
  return 'Good weather for your plants. Just follow your usual watering tasks.';
}

const FOLLOW_UP_PHOTO_RE = /follow-up photo/i;
const PROBLEM_TASK_RE = /^(Treat|Re-scan) /i;

/**
 * Existing garden plants that should get the weekly follow-up photo reminder.
 * Strictly idempotent: a plant is skipped if it already has (or ever had) one,
 * was flagged, has no real care tasks, or currently has a problem (it already
 * has a "Re-scan" task). `excludeIds` = plants that were scheduled in this same run.
 */
export function plantsNeedingFollowUpPhoto(userPlants = [], reminders = [], excludeIds = []) {
  const skip = new Set(excludeIds);
  return userPlants.filter((p) => {
    if (!p?.id || skip.has(p.id) || p.followUpPhotoScheduled) return false;
    if (p.latestHealth?.state === 'VISIBLE_SYMPTOMS') return false;
    const mine = reminders.filter((r) => r?.userPlantId === p.id);
    if (mine.some((r) => FOLLOW_UP_PHOTO_RE.test(r.title || ''))) return false;
    if (mine.some((r) => PROBLEM_TASK_RE.test(r.title || '') && !isReminderDone(r))) return false;
    // only next to real, active care tasks (a plant with no care guide gets no noise)
    return mine.some((r) => r.auto && !isReminderDone(r) && (r.type === 'WATER' || r.type === 'FERTILIZE'));
  });
}

/** Treat + Re-scan tasks a follow-up scan still needs (none if the plant already has them pending). */
export function problemFollowUpNeeded(reminders = [], userPlantId) {
  return !reminders.some((r) => r?.userPlantId === userPlantId && PROBLEM_TASK_RE.test(r.title || '') && !isReminderDone(r));
}

/** Garden plants that still have no system-made care schedule. */
export function plantsNeedingSchedule(userPlants = [], reminders = []) {
  const withAuto = new Set(reminders.filter((r) => r?.auto).map((r) => r.userPlantId));
  // Archived plants (or plants being deleted) are never given a schedule.
  const inactive = (p) => p?.archived === true || p?.status === 'ARCHIVED' || Boolean(p?.deletionState);
  return userPlants.filter((p) => p?.id && !inactive(p) && !p.careScheduleCreated && !withAuto.has(p.id));
}

/**
 * Turn a care-frequency phrase into days. Handles numbers ("Every 7-10 days",
 * "every 2 weeks") and common words ("once a week", "daily", "monthly").
 */
export function parseFrequencyDays(text = '') {
  if (!text || typeof text !== 'string') return null;
  const t = text.toLowerCase();
  const num = t.match(/(\d+(?:\.\d+)?)/);
  if (num) {
    const n = parseFloat(num[1]);
    if (/year/.test(t)) return Math.round(n * 365);
    if (/month/.test(t)) return Math.round(n * 30);
    if (/week/.test(t)) return Math.round(n * 7);
    return Math.round(n);
  }
  if (/twice (a|per) day|every day|daily/.test(t)) return 1;
  if (/every other day|alternate day/.test(t)) return 2;
  if (/twice (a|per) week/.test(t)) return 3;
  if (/every two weeks|every other week|biweekly|fortnight/.test(t)) return 14;
  if (/once (a|per) week|weekly|every week/.test(t)) return 7;
  if (/twice (a|per) month/.test(t)) return 15;
  if (/once (a|per) month|monthly|every month/.test(t)) return 30;
  if (/every (two|2) months|bimonthly/.test(t)) return 60;
  return null;
}

/** Clean an AI care-guide answer into catalog fields (drops invalid values). */
export function sanitizeCareGuide(raw = {}) {
  const sun = String(raw.sunlight || '').toLowerCase();
  const sunlight = ['direct', 'partial', 'indirect', 'low', 'shade'].find((k) => sun.includes(k)) || '';
  const days = (v, max) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0 && n <= max ? n : undefined;
  };
  const list = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : undefined);
  const out = {
    sunlight: sunlight || undefined,
    wateringFrequency: days(raw.wateringDays, 60),
    fertilizerFrequency: days(raw.fertilizerDays, 365),
    growthDays: days(raw.growthDays, 3650),
    pests: list(raw.pests),
    diseases: list(raw.diseases),
    description: typeof raw.description === 'string' && raw.description.trim() ? raw.description.trim().slice(0, 400) : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)));
}

/** True when a catalog plant has no usable care guide yet. */
export function needsCareGuide(plant) {
  return !plant || (!Number(plant.wateringFrequency) && !Number(plant.fertilizerFrequency) && !plant.sunlight);
}
