// ============================================================
// plantLifecycle.js (client) — stop caring for a plant, restore it,
// or delete it for good.
//
//   archivePlant()          ACTIVE -> ARCHIVED. The plant document and its
//                           open care tasks change in ONE batched write, so a
//                           half-archived plant cannot exist. History, photos
//                           and journals are untouched.
//   restorePlant()          ARCHIVED -> ACTIVE (transaction, so two tabs can not
//                           both restore) and a fresh, current care schedule.
//   deletePlantPermanently()  server side (/api/plant): the browser cannot delete
//                           create-only records and cannot retry safely, the
//                           server can. Ownership is checked from the ID token.
//
// These need a connection on purpose: a half-applied change that is replayed
// later could resurrect tasks for a plant the user already archived.
// The rules in firestore.rules enforce ownership; the checks here only fail fast.
// ============================================================

import {
  collection, query, where, getDocs, getDoc, doc, writeBatch, runTransaction, Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { apiFetch } from './apiClient';
import { upsertServerDocs, dropFromCache, readAll, isOnline } from '../offline/offlineStore';
import {
  isPlantArchived, isTaskOpen, archivePatch, restorePatch, cancelPatch,
} from '../algorithms/plantLifecycle';
import { createRestoreSchedule } from './careSchedule';

/** What the user sees when anything goes wrong. Never an internal error. */
export const GARDEN_UPDATE_ERROR = "We couldn't update your garden. Please try again.";

const BATCH_LIMIT = 400; // Firestore allows 500 writes per batch

export class LifecycleError extends Error {
  /** @param {'offline'|'not_found'|'forbidden'|'deleting'|'failed'} code */
  constructor(code, cause) {
    super(GARDEN_UPDATE_ERROR);
    this.name = 'LifecycleError';
    this.code = code;
    this.cause = cause;
  }
}

/** Plain-language message for the toast / modal (the same for every failure). */
export const lifecycleMessage = () => GARDEN_UPDATE_ERROR;

export const plantDisplayName = (p) => p?.nickname || p?.commonName || 'Your plant';

async function loadOwnedPlant(userId, userPlantId) {
  if (!userId || !userPlantId) throw new LifecycleError('not_found');
  if (!isOnline()) throw new LifecycleError('offline');
  let snap;
  try {
    snap = await getDoc(doc(db, 'userPlants', userPlantId));
  } catch (err) {
    throw new LifecycleError(err?.code === 'permission-denied' ? 'forbidden' : 'failed', err);
  }
  if (!snap.exists()) throw new LifecycleError('not_found');
  const plant = { id: snap.id, ...snap.data() };
  if (plant.userId !== userId) throw new LifecycleError('forbidden');
  return plant;
}

async function loadPlantTasks(userId, userPlantId) {
  const snap = await getDocs(query(
    collection(db, 'reminders'),
    where('userId', '==', userId),
    where('userPlantId', '==', userPlantId),
  ));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Stop caring for a plant. Safe to retry: an already archived plant keeps its original archive
 * time, and any task still open is cancelled.
 * @returns {Promise<{plant:object, cancelled:number, alreadyArchived:boolean}>}
 */
export async function archivePlant(userId, userPlantId) {
  const plant = await loadOwnedPlant(userId, userPlantId);
  try {
    const now = Timestamp.now();
    const open = (await loadPlantTasks(userId, userPlantId)).filter(isTaskOpen);
    const alreadyArchived = isPlantArchived(plant);
    const plantPatch = alreadyArchived ? null : archivePatch(now);

    // The plant goes first, in the same batch as the first tasks: from that moment the scheduler,
    // the weather rules and the push dispatcher all see an inactive plant.
    const chunks = [];
    for (let i = 0; i < open.length; i += BATCH_LIMIT) chunks.push(open.slice(i, i + BATCH_LIMIT));
    if (!chunks.length) chunks.push([]);
    for (let i = 0; i < chunks.length; i += 1) {
      const batch = writeBatch(db);
      if (i === 0 && plantPatch) batch.update(doc(db, 'userPlants', userPlantId), plantPatch);
      for (const t of chunks[i]) batch.update(doc(db, 'reminders', t.id), cancelPatch(now));
      await batch.commit();
    }

    const archived = { ...plant, ...(plantPatch || {}) };
    upsertServerDocs(userId, 'userPlants', [archived]);
    upsertServerDocs(userId, 'reminders', open.map((t) => ({ ...t, ...cancelPatch(now) })));
    return { plant: archived, cancelled: open.length, alreadyArchived };
  } catch (err) {
    if (err instanceof LifecycleError) throw err;
    throw new LifecycleError(err?.code === 'permission-denied' ? 'forbidden' : 'failed', err);
  }
}

/**
 * Bring an archived plant back. Creates ONE current schedule from the care guide and the plant's
 * own history; cancelled and overdue tasks are not revived (see planRestore).
 * @returns {Promise<{plant:object, alreadyActive:boolean, created:number, needsCheck:boolean, scheduleFailed:boolean, weatherChecked:boolean}>}
 */
export async function restorePlant(userId, userPlantId) {
  await loadOwnedPlant(userId, userPlantId);
  const ref = doc(db, 'userPlants', userPlantId);
  let plant;
  let archivedAt;
  let alreadyActive;
  try {
    const now = Timestamp.now();
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new LifecycleError('not_found');
      const data = { id: snap.id, ...snap.data() };
      if (data.userId !== userId) throw new LifecycleError('forbidden');
      if (data.deletionState) throw new LifecycleError('deleting'); // being deleted: finish that instead
      if (!isPlantArchived(data)) return { data, active: true };
      tx.update(ref, restorePatch(now, data.archivedAt));
      return { data, active: false };
    });
    alreadyActive = result.active;
    archivedAt = result.data.archivedAt ?? null;
    plant = alreadyActive ? result.data : { ...result.data, ...restorePatch(now, result.data.archivedAt) };
  } catch (err) {
    if (err instanceof LifecycleError) throw err;
    throw new LifecycleError(err?.code === 'permission-denied' ? 'forbidden' : 'failed', err);
  }
  upsertServerDocs(userId, 'userPlants', [plant]);
  if (alreadyActive) return { plant, alreadyActive, created: 0, needsCheck: false, scheduleFailed: false, weatherChecked: false };

  // The plant is back even if the schedule step fails (Today also repairs a plant with no tasks).
  let created = 0;
  let needsCheck = false;
  let scheduleFailed = false;
  try {
    const made = await createRestoreSchedule({ userId, plant, archivedAt });
    created = made.created;
    needsCheck = made.needsCheck;
  } catch (err) {
    scheduleFailed = true;
    console.warn('[plantLifecycle] restored, but the care schedule could not be created:', err?.message ?? err);
  }

  // Current weather, where we know the user's location: lets the rain rules look at the new watering task now.
  let weatherChecked = false;
  try {
    const [{ getHomeLocation }, { adaptScheduleToWeather }] = await Promise.all([
      import('../pages/DashboardToday/services/DashboardServices'),
      import('./weatherAdapt'),
    ]);
    const home = getHomeLocation();
    if (home) {
      const res = await adaptScheduleToWeather(userId, { lat: home.lat, lon: home.lon });
      weatherChecked = !res.disclosure;
    }
  } catch { /* weather is optional here; the scheduler evaluates the plant on its next run */ }

  return { plant, alreadyActive, created, needsCheck, scheduleFailed, weatherChecked };
}

/**
 * Delete a plant and everything that belongs only to it (server side). Resolves only when the
 * server reports the cleanup complete; otherwise throws, and the plant stays in the Archived list
 * marked as "deleting" so the user can retry. Repeating the call is safe.
 */
export async function deletePlantPermanently(userId, userPlantId) {
  if (!userId || !userPlantId) throw new LifecycleError('not_found');
  if (!isOnline()) throw new LifecycleError('offline');
  let res;
  try {
    res = await apiFetch('/api/plant', { method: 'POST', json: { action: 'delete', plantId: userPlantId }, timeoutMs: 55_000 });
  } catch (err) {
    throw new LifecycleError('failed', err);
  }
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  if (res.status === 403) throw new LifecycleError('forbidden');
  if (!res.ok || !body?.complete) throw new LifecycleError('failed', new Error(`delete ${res.status}`));
  dropFromCache(userId, 'userPlants', [userPlantId]);
  for (const col of ['reminders', 'journals', 'stageLogs', 'identificationHistory', 'notifications']) {
    dropByPlantFromCache(userId, col, userPlantId);
  }
  return { deleted: true, removed: body.removed || {} };
}

// Remove this plant's records from the offline cache so no screen shows them again.
function dropByPlantFromCache(userId, col, userPlantId) {
  try {
    const ids = readAll(userId, col)
      .filter((d) => d.userPlantId === userPlantId || d.plantId === userPlantId)
      .map((d) => d.id);
    if (ids.length) dropFromCache(userId, col, ids);
  } catch { /* cache is best effort */ }
}
