// ============================================================
// plantLifecycle.js — pure rules for a garden plant's lifecycle.
//
//   ACTIVE    the plant is managed by PlantAid (tasks, weather, push, follow-ups)
//   ARCHIVED  the user stopped caring for it: history and photos are kept, but
//             nothing is scheduled or announced for it any more
//
// Backward compatible: a plant saved before this feature has neither `status`
// nor `archived`, and is ACTIVE. Archived is NOT "dead" or "sick": it is only
// the user's decision to stop managing the plant (healthStatus is separate).
//
// No Firebase imports: shared by the browser, the scheduler (api/_lib) and the tests.
// ============================================================

import {
  buildCareTasks, atCareHour, addDays, toDate, isReminderDone, firstCareTime,
} from '../service/careLogic.js';

export const PLANT_STATUS = Object.freeze({ ACTIVE: 'ACTIVE', ARCHIVED: 'ARCHIVED' });
export const TASK_STATUS_CANCELLED = 'CANCELLED';
export const CANCEL_REASON_ARCHIVED = 'PLANT_ARCHIVED';

/** An archived plant is also one whose permanent deletion has started (it must never be scheduled again). */
export function isPlantArchived(plant) {
  return plant?.archived === true || plant?.status === PLANT_STATUS.ARCHIVED || Boolean(plant?.deletionState);
}

/** ACTIVE = exists and is not archived / being deleted. Missing fields mean active (old records). */
export function isPlantActive(plant) {
  return Boolean(plant) && !isPlantArchived(plant);
}

export const activePlants = (plants = []) => plants.filter(isPlantActive);
export const archivedPlants = (plants = []) => plants.filter((p) => p && isPlantArchived(p));

/** A task the system stopped because its plant left the garden (not the same as done). */
export function isTaskCancelled(task) {
  return task?.status === TASK_STATUS_CANCELLED || task?.status === 'ARCHIVED';
}

/** A task that still needs doing: not completed, not cancelled. */
export function isTaskOpen(task) {
  return Boolean(task) && !isReminderDone(task) && !isTaskCancelled(task);
}

/**
 * Tasks to show in active management views: drops cancelled tasks, and tasks of plants that are
 * known to be inactive. Tasks with no plant (user notes) are kept.
 * @param {Array} tasks
 * @param {Array} [plants] the user's plants (all of them, any status). When given, tasks of an
 *   archived plant are hidden; tasks of an unknown plant id are kept (the plant list may be partial).
 */
export function visibleTasks(tasks = [], plants = null) {
  const inactive = new Set((plants || []).filter((p) => p && isPlantArchived(p)).map((p) => p.id));
  return tasks.filter((t) => !isTaskCancelled(t) && !(t?.userPlantId && inactive.has(t.userPlantId)));
}

/** Fields written on the plant when the user stops caring for it. */
export function archivePatch(now) {
  return { status: PLANT_STATUS.ARCHIVED, archived: true, archivedAt: now };
}

/** Fields written when the plant is restored. The last archive time is kept for the history. */
export function restorePatch(now, previousArchivedAt = null) {
  return {
    status: PLANT_STATUS.ACTIVE,
    archived: false,
    restoredAt: now,
    archivedAt: null,
    lastArchivedAt: previousArchivedAt ?? null,
    deletionState: null,
  };
}

/** Fields written on a task that is cancelled because its plant was archived. */
export function cancelPatch(now) {
  return { status: TASK_STATUS_CANCELLED, cancelledAt: now, cancelReason: CANCEL_REASON_ARCHIVED };
}

/** Open tasks that belong to the plant (what archiving must cancel). */
export function tasksToCancel(tasks = [], plantId) {
  return tasks.filter((t) => t?.id && t.userPlantId === plantId && isTaskOpen(t));
}

/** Days between two dates (whole days, never negative). */
function daysBetween(a, b) {
  return Math.max(0, Math.floor((b - a) / 86_400_000));
}

/** Most recent completion time of a plant's finished tasks of one type, or null. */
function lastDone(tasks, plantId, type) {
  let best = null;
  for (const t of tasks) {
    if (t?.userPlantId !== plantId || t.type !== type || !isReminderDone(t)) continue;
    const when = toDate(t.completedAt) || toDate(t.reminderDate);
    if (when && (!best || when > best)) best = when;
  }
  return best;
}

/** Plants archived longer than this have an uncertain condition: ask for a fresh look. */
export const RESTORE_CHECK_AFTER_DAYS = 14;

/**
 * The care tasks to create when a plant is restored. One current schedule, never a backlog:
 *  - nothing is created if the plant already has an open system task (restoring twice is safe);
 *  - watering: today (or when the last real watering + interval says), a single task;
 *  - fertilizing: one interval after the last real fertilizing, or in 3 days if that has already passed;
 *  - if it was archived for a while, one "check the soil and take a new photo" task.
 * Old cancelled / overdue tasks are never brought back.
 * @returns {{tasks: Array, skipped: string|null, needsCheck: boolean}}
 */
export function planRestore({ plant, allTasks = [], guide = {}, plantName, archivedAt, now = new Date() }) {
  if (!plant?.id) return { tasks: [], skipped: 'no_plant', needsCheck: false };
  const hasOpenAuto = allTasks.some((t) => t?.userPlantId === plant.id && t.auto && isTaskOpen(t));
  if (hasOpenAuto) return { tasks: [], skipped: 'already_scheduled', needsCheck: false };

  const name = plantName || plant.nickname || plant.commonName || 'your plant';
  const base = buildCareTasks({
    userId: plant.userId,
    userPlantId: plant.id,
    plantName: name,
    wateringFrequency: guide.wateringFrequency,
    fertilizerFrequency: guide.fertilizerFrequency,
    pests: guide.pests,
    now,
  });

  const away = archivedAt ? daysBetween(toDate(archivedAt), now) : 0;
  const needsCheck = away >= RESTORE_CHECK_AFTER_DAYS;
  const lastWater = lastDone(allTasks, plant.id, 'WATER');
  const lastFert = lastDone(allTasks, plant.id, 'FERTILIZE');

  const tasks = base.map((t) => {
    if (t.type === 'WATER') {
      // A long break: water/inspect now. Otherwise respect the last real watering.
      if (!needsCheck && lastWater) {
        const due = atCareHour(addDays(lastWater, t.recurrenceDays));
        if (due > now) return { ...t, reminderDate: due };
      }
      return { ...t, reminderDate: firstCareTime(now) };
    }
    if (t.type === 'FERTILIZE') {
      if (lastFert) {
        const due = atCareHour(addDays(lastFert, t.recurrenceDays));
        return { ...t, reminderDate: due > now ? due : atCareHour(addDays(now, 3)) };
      }
      return t;
    }
    return t;
  });

  if (needsCheck) {
    tasks.push({
      userId: plant.userId,
      userPlantId: plant.id,
      title: `Check ${name}: look at the soil and take a new photo`,
      type: 'CUSTOM',
      reminderDate: atCareHour(addDays(now, 1)),
      recurrenceDays: null,
      note: `You stopped caring for ${name} ${away} days ago. Check the soil and take a new photo so PlantAid can see how it is doing.`,
      source: 'RESTORE',
    });
  }

  return { tasks, skipped: null, needsCheck };
}
