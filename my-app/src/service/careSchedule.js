// ============================================================
// careSchedule.js
// Connects the care guide to the task scheduler:
//   1. createCareSchedule()   – the system creates the watering and
//      fertilizing tasks from the plant's care guide when the plant
//      is added to the garden (the user no longer types them in).
//   2. markReminderDone()     – one completion path for every screen;
//      completing a recurring care task schedules the next one.
//   3. postponeWateringForRain() – moves today's watering tasks to
//      tomorrow when rain is expected.
// All writes go through the offline store, so they also work offline.
// ============================================================

import { collection, query, where, getDocs, getDoc, doc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import {
  createDocOnlineFirst,
  updateDocOnlineFirst,
  deleteDocOnlineFirst,
  remoteThenLocal,
  remoteThenLocalDoc,
  getActiveUserId,
} from '../offline/offlineStore';
import { completeCareGuide } from './careGuideAI';
import {
  buildCareTasks,
  plantsNeedingSchedule,
  plantsNeedingFollowUpPhoto,
  problemFollowUpNeeded,
  needsCareGuide,
  nextOccurrenceDate,
  wateringTasksToPostpone,
  isReminderDone,
  addDays,
  toDate,
} from './careLogic';

const ts = (date) => Timestamp.fromDate(date);

async function fetchUserReminders(userId) {
  return remoteThenLocal(userId, 'reminders', async () => {
    const q = query(collection(db, 'reminders'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
}

function toPayload(task) {
  return {
    userId: task.userId,
    userPlantId: task.userPlantId ?? '',
    title: task.title,
    type: task.type,
    reminderDate: ts(task.reminderDate),
    completed: false,
    status: 'PENDING',
    auto: true,
    source: 'CARE_GUIDE',
    recurrenceDays: task.recurrenceDays ?? null,
    note: task.note ?? '',
    createdAt: Timestamp.now(),
  };
}

/**
 * Create the first watering/fertilizing tasks for a plant from its care guide.
 * Never throws: adding the plant must still succeed if scheduling fails.
 * @returns {Promise<number>} number of tasks created
 */
export async function createCareSchedule({
  userId,
  userPlantId,
  plantName,
  wateringFrequency,
  fertilizerFrequency,
  pests,
  healthStatus,
  anomalies,
}) {
  if (!userId || !userPlantId) return 0;
  try {
    const tasks = buildCareTasks({
      userId, userPlantId, plantName, wateringFrequency, fertilizerFrequency, pests, healthStatus, anomalies,
      followUpPhoto: true,
    });
    for (const task of tasks) {
      await createDocOnlineFirst(userId, 'reminders', toPayload(task));
    }
    // Remember that the system already scheduled this plant.
    await updateDocOnlineFirst(userId, 'userPlants', userPlantId, { careScheduleCreated: true });
    return tasks.length;
  } catch (err) {
    console.warn('[careSchedule] could not create care schedule:', err?.message ?? err);
    return 0;
  }
}

/** Remove the pending auto-generated tasks of a plant that left the garden. */
export async function removeCareSchedule(userPlantId, userId = getActiveUserId()) {
  if (!userId || !userPlantId) return;
  try {
    const all = await fetchUserReminders(userId);
    const mine = all.filter((r) => r.userPlantId === userPlantId && r.auto && !isReminderDone(r));
    for (const r of mine) await deleteDocOnlineFirst(userId, 'reminders', r.id);
  } catch (err) {
    console.warn('[careSchedule] could not remove care schedule:', err?.message ?? err);
  }
}

async function scheduleNextOccurrence(userId, reminderId) {
  const reminder = await remoteThenLocalDoc(userId, 'reminders', reminderId, async () => {
    const snap = await getDoc(doc(db, 'reminders', reminderId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  });
  if (!reminder || !reminder.recurrenceDays || reminder.nextScheduled) return;

  const nextDate = nextOccurrenceDate(reminder, new Date());
  if (!nextDate) return;

  await createDocOnlineFirst(userId, 'reminders', toPayload({
    userId,
    userPlantId: reminder.userPlantId,
    title: reminder.title,
    type: reminder.type,
    reminderDate: nextDate,
    recurrenceDays: reminder.recurrenceDays,
    note: reminder.note,
  }));
  await updateDocOnlineFirst(userId, 'reminders', reminderId, { nextScheduled: true });
}

/**
 * Single way to complete / un-complete a reminder from any screen.
 * Writes both `completed` and `status` so every screen agrees.
 */
export async function markReminderDone(reminderId, done = true) {
  const userId = getActiveUserId();
  await updateDocOnlineFirst(userId, 'reminders', reminderId, {
    completed: done,
    status: done ? 'COMPLETED' : 'PENDING',
    completedAt: done ? Timestamp.now() : null,
  });
  if (done) {
    try {
      await scheduleNextOccurrence(userId, reminderId);
    } catch (err) {
      console.warn('[careSchedule] could not schedule next occurrence:', err?.message ?? err);
    }
  }
}

/**
 * Move today's pending watering tasks to tomorrow because of rain.
 * Safe to call on every Today page load (each task moves once per day).
 * @returns {Promise<Array>} the tasks that were moved
 */
export async function postponeWateringForRain(userId, now = new Date()) {
  if (!userId) return [];
  const all = await fetchUserReminders(userId);
  const toMove = wateringTasksToPostpone(all, now);
  for (const r of toMove) {
    const original = toDate(r.reminderDate) ?? now;
    await updateDocOnlineFirst(userId, 'reminders', r.id, {
      reminderDate: ts(addDays(original, 1)),
      rainPostponedOn: now.toDateString(),
      note: 'Moved to tomorrow because it will rain today.',
    });
  }
  return toMove;
}

/**
 * Give every garden plant a care schedule automatically, including plants
 * added before this feature existed. Runs when the Today page opens, so the
 * user never has to create watering/fertilizing tasks by hand.
 * @returns {Promise<number>} number of plants that got a new schedule
 */
export async function ensureCareSchedules(userId) {
  if (!userId) return 0;
  try {
    const plants = await remoteThenLocal(userId, 'userPlants', async () => {
      const q = query(collection(db, 'userPlants'), where('userId', '==', userId));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
    const reminders = await fetchUserReminders(userId);
    const todo = plantsNeedingSchedule(plants, reminders);
    let count = 0;
    for (const up of todo) {
      const catalog = up.plantId
        ? await remoteThenLocalDoc(userId, 'plants', up.plantId, async () => {
            const snap = await getDoc(doc(db, 'plants', up.plantId));
            return snap.exists() ? { id: snap.id, ...snap.data() } : null;
          })
        : null;
      let guide = catalog;
      if (catalog?.id && needsCareGuide(catalog)) {
        const filled = await completeCareGuide(userId, { ...catalog, name: catalog.name || up.commonName });
        if (filled) guide = { ...catalog, ...filled };
      }
      const made = await createCareSchedule({
        userId,
        userPlantId:         up.id,
        plantName:           up.nickname || guide?.name || up.commonName,
        wateringFrequency:   guide?.wateringFrequency,
        fertilizerFrequency: guide?.fertilizerFrequency,
        pests:               guide?.pests,
      });
      if (made > 0) count += 1;
    }
    await ensureFollowUpPhotoTasks(userId, plants, reminders, todo.map((p) => p.id));
    return count;
  } catch (err) {
    console.warn('[careSchedule] ensureCareSchedules failed:', err?.message ?? err);
    return 0;
  }
}

/**
 * Plants added before the follow-up photo reminder existed get it once.
 * Safe to run on every Today page load: see plantsNeedingFollowUpPhoto.
 * @returns {Promise<number>} number of reminders created
 */
export async function ensureFollowUpPhotoTasks(userId, plants, reminders, excludeIds = []) {
  let made = 0;
  try {
    for (const up of plantsNeedingFollowUpPhoto(plants, reminders, excludeIds)) {
      const name = up.nickname || up.commonName || 'your plant';
      const tasks = buildCareTasks({ userId, userPlantId: up.id, plantName: name, wateringFrequency: 1, followUpPhoto: true });
      const follow = tasks.find((t) => /follow-up photo/i.test(t.title));
      if (!follow) continue;
      await createDocOnlineFirst(userId, 'reminders', toPayload(follow));
      await updateDocOnlineFirst(userId, 'userPlants', up.id, { followUpPhotoScheduled: true });
      made += 1;
    }
  } catch (err) {
    console.warn('[careSchedule] follow-up photo reminders failed:', err?.message ?? err);
  }
  return made;
}

/**
 * A follow-up scan found visible problems: add the treatment + re-scan tasks,
 * once. Nothing is added when the plant already has them pending, so repeated
 * scans or reloads cannot stack duplicates.
 * @returns {Promise<number>} tasks created
 */
export async function scheduleProblemFollowUp({ userId, userPlantId, plantName, anomalies }) {
  if (!userId || !userPlantId || !anomalies || anomalies === 'None') return 0;
  try {
    const all = await fetchUserReminders(userId);
    if (!problemFollowUpNeeded(all, userPlantId)) return 0;
    const tasks = buildCareTasks({ userId, userPlantId, plantName, anomalies });
    for (const t of tasks) await createDocOnlineFirst(userId, 'reminders', toPayload(t));
    return tasks.length;
  } catch (err) {
    console.warn('[careSchedule] problem follow-up failed:', err?.message ?? err);
    return 0;
  }
}

/**
 * From a plant tip: the system adds a "check again" task for a plant in
 * the user's garden, so the user does not have to remember or type it.
 * @returns {Promise<boolean>} true if a task was created
 */
export async function createFollowUpTask({ userId, userPlantId, plantName, problemTitle, firstStep, days = 3 }) {
  if (!userId || !userPlantId) return false;
  const when = new Date();
  when.setDate(when.getDate() + days);
  when.setHours(8, 0, 0, 0);
  await createDocOnlineFirst(userId, 'reminders', {
    userId,
    userPlantId,
    title: `Check ${plantName}: ${problemTitle}`,
    type: 'CUSTOM',
    reminderDate: ts(when),
    completed: false,
    status: 'PENDING',
    auto: true,
    source: 'PLANT_TIP',
    recurrenceDays: null,
    note: firstStep ? `Tip: ${firstStep}` : 'See Plant Tips for what to do.',
    createdAt: Timestamp.now(),
  });
  return true;
}

/** The user's garden plants (for linking tips to their own plants). */
export async function fetchGardenPlants(userId) {
  if (!userId) return [];
  return remoteThenLocal(userId, 'userPlants', async () => {
    const q = query(collection(db, 'userPlants'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
}
