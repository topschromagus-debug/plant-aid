// GardenService.js
// Data layer for the Garden Dashboard screen.
// Follows the same pattern as DashboardService.js
//
// CHANGED: saveScanToGarden() now accepts the Gemini `analysis` object
// and maps it onto the catalog `plants` doc (sunlight, watering,
// fertilizing, growthDays, description, pests). Also now stamps
// plantedDate on the new userPlants doc so day-count / progress
// tracking works immediately after a scan.
// ============================================================

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  runTransaction,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebase';
import { findPlantByName, buildCatalogDoc } from '../../PlantDirectory/services/PlantService';
import {
  catalogIdForSpecies,
  userPlantIdForScan,
  toHealthStatus,
  mapAnalysisToCatalogFields,
  missingCatalogFields,
} from '../utils/scanToGarden';
import {
  remoteThenLocal,
  remoteThenLocalDoc,
  createDocOnlineFirst,
  updateDocOnlineFirst,
  getActiveUserId,
  isOnline,
  readAll,
  upsertServerDocs,
  dropFromCache,
} from '../../../offline/offlineStore';

// ─────────────────────────────────────────────────────────────
// 1. USER PLANTS
// ─────────────────────────────────────────────────────────────

const sortByCreatedDesc = (docs) =>
  [...docs].sort((a, b) => {
    const da = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
    const db_ = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
    return db_ - da;
  });

export async function fetchUserPlants(userId) {
  const docs = await remoteThenLocal(userId, 'userPlants', async () => {
    const q = query(
      collection(db, 'userPlants'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
  return sortByCreatedDesc(docs);
}

/**
 * Live view of the user's plants. Calls onData(plants) immediately with the current
 * server state and again whenever a plant is added, changed or removed (from this
 * device or any other), so pages update without a manual refresh.
 * Also keeps the offline cache in step, including removals.
 * Returns an unsubscribe function.
 */
export function subscribeUserPlants(userId, onData, onError) {
  if (!userId) return () => {};
  const q = query(
    collection(db, 'userPlants'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snap) => {
      // 'estimate' gives just-saved docs a usable createdAt before the server confirms it
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
      const liveIds = new Set(docs.map((d) => d.id));
      const stale = readAll(userId, 'userPlants').map((d) => d.id).filter((id) => !liveIds.has(id) && !id.startsWith('local_'));
      dropFromCache(userId, 'userPlants', stale);
      upsertServerDocs(userId, 'userPlants', docs);
      onData(sortByCreatedDesc(docs));
    },
    (err) => onError?.(err),
  );
}

export async function fetchUserPlantById(userPlantId) {
  const userId = getActiveUserId();
  return remoteThenLocalDoc(userId, 'userPlants', userPlantId, async () => {
    const snap = await getDoc(doc(db, 'userPlants', userPlantId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  });
}


export async function fetchFeaturedPlant(userId) {
  const docs = await remoteThenLocal(userId, 'userPlants', async () => {
    const q = query(
      collection(db, 'userPlants'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(1),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
  const sorted = sortByCreatedDesc(docs);
  return sorted[0] ?? null;
}

export async function updatePlantHealth(userPlantId, healthStatus) {
  const userId = getActiveUserId();
  await updateDocOnlineFirst(userId, 'userPlants', userPlantId, { healthStatus });
}


/**
 * Save an identified plant to the signed-in user's garden.
 *
 * Atomic + idempotent:
 *  - One transaction writes the userPlants doc, the catalog (`plants`) doc if
 *    it doesn't exist yet, and links the scan to the new plant.
 *  - The userPlants id is derived from the scan id, so repeated calls (double
 *    click, retry after a timeout, two tabs) can never create a duplicate.
 *    Scanning the same species again is a *new* scan → a new individual plant.
 *  - If the scan history doc is missing (its own save failed earlier) it is
 *    re-created inside the same transaction, so retry always recovers.
 *
 * @returns {Promise<{ userPlantId: string, plantId: string, created: boolean }>}
 */
export async function saveScanToGarden(userId, plantData, { analysis = null, scanId, scanRecord } = {}) {
  if (!userId) throw new Error('Please sign in to save plants to your garden.');
  if (!scanId) throw new Error('This scan is not ready to be saved yet. Please scan again.');
  if (!isOnline()) throw new Error('You appear to be offline. Reconnect and tap Retry.');

  const plantName = plantData?.commonName || 'Unknown Plant';

  // Reuse an existing catalog entry for this species when there is one.
  const catalogMatch = await findPlantByName(plantName);
  const plantId = catalogMatch?.id ?? catalogIdForSpecies(plantData?.scientificName, plantName);

  const userPlantId = userPlantIdForScan(scanId);
  const userPlantRef = doc(db, 'userPlants', userPlantId);
  const scanRef = doc(db, 'identificationHistory', scanId);
  const catalogRef = doc(db, 'plants', plantId);

  return runTransaction(db, async (tx) => {
    // — reads (all reads must come before any write) —
    const [userPlantSnap, scanSnap, catalogSnap] = await Promise.all([
      tx.get(userPlantRef), tx.get(scanRef), tx.get(catalogRef),
    ]);

    if (userPlantSnap.exists()) {
      if (userPlantSnap.data().userId !== userId) {
        throw new Error('This scan belongs to another account.');
      }
      return { userPlantId, plantId: userPlantSnap.data().plantId ?? plantId, created: false };
    }
    if (scanSnap.exists() && scanSnap.data().userId !== userId) {
      throw new Error('This scan belongs to another account.');
    }

    // — writes —
    if (!catalogSnap.exists()) {
      tx.set(catalogRef, buildCatalogDoc({
        name: plantName,
        scientificName: plantData?.scientificName,
        imageUrl: plantData?.imageUrl,
        ...mapAnalysisToCatalogFields(analysis),
      }));
    } else {
      const missing = missingCatalogFields(catalogSnap.data(), analysis);
      if (Object.keys(missing).length) tx.update(catalogRef, missing);
    }

    tx.set(userPlantRef, {
      userId,
      scanId,
      plantId,

      nickname:       plantName,
      commonName:     plantName,
      scientificName: plantData?.scientificName || '',
      imageUrl:       plantData?.imageUrl || '',

      healthStatus: toHealthStatus(plantData),
      currentStage: 'Early Growth',
      plantedDate:  serverTimestamp(),
      createdAt:    serverTimestamp(),
    });

    if (scanSnap.exists()) {
      tx.update(scanRef, { userPlantId });
    } else if (scanRecord) {
      tx.set(scanRef, { ...scanRecord, userId, userPlantId, scannedAt: serverTimestamp() });
    }

    return { userPlantId, plantId, created: true };
  });
}

/**
 * Fill in catalog fields the AI analysis produced AFTER the plant was already
 * saved (analysis runs in the background). Only adds fields that are still
 * empty; never overwrites. Best-effort — failure is non-fatal.
 */
export async function enrichCatalogFromAnalysis(plantId, analysis) {
  if (!plantId || !analysis) return;
  const ref = doc(db, 'plants', plantId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const missing = missingCatalogFields(snap.data(), analysis);
  if (Object.keys(missing).length) await updateDoc(ref, missing);
}

/** Remove one plant (and its reminders / growth logs / journals) from the garden. */
export { removeUserPlantCascade as removeUserPlant } from './removeUserPlant';


// ─────────────────────────────────────────────────────────────
// 2. REMINDERS  (used as Care Schedule)
// ─────────────────────────────────────────────────────────────


export async function fetchTodayReminders(userId) {
  const docs = await remoteThenLocal(userId, 'reminders', async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const q = query(
      collection(db, 'reminders'),
      where('userId',       '==', userId),
      where('reminderDate', '>=', Timestamp.fromDate(start)),
      where('reminderDate', '<=', Timestamp.fromDate(end)),
      orderBy('reminderDate', 'asc'),
    );

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  return docs
    .filter((r) => {
      const d = r.reminderDate?.toDate ? r.reminderDate.toDate() : new Date(r.reminderDate);
      return d >= start && d <= end;
    })
    .sort((a, b) => {
      const da = a.reminderDate?.toDate ? a.reminderDate.toDate() : new Date(a.reminderDate);
      const db_ = b.reminderDate?.toDate ? b.reminderDate.toDate() : new Date(b.reminderDate);
      return da - db_;
    });
}


export async function completeReminder(reminderId) {
  const userId = getActiveUserId();
  await updateDocOnlineFirst(userId, 'reminders', reminderId, { status: 'COMPLETED' });
}

export async function uncompleteReminder(reminderId) {
  const userId = getActiveUserId();
  await updateDocOnlineFirst(userId, 'reminders', reminderId, { status: 'PENDING' });
}

export async function createReminder(data) {
  const payload = {
    ...data,
    reminderDate: data.reminderDate instanceof Date
      ? Timestamp.fromDate(data.reminderDate)
      : data.reminderDate,
    status:    'PENDING',
    completed: false,
    createdAt: Timestamp.now(),
  };
  const created = await createDocOnlineFirst(data.userId, 'reminders', payload);
  return created.id;
}


// ─────────────────────────────────────────────────────────────
// 3. HEALTH STATS  (derived from userPlants)
// ─────────────────────────────────────────────────────────────

export function computeGardenStats(userPlants) {
  const total   = userPlants.length;
  const healthy = userPlants.filter(p => p.healthStatus === 'HEALTHY').length;
  const warning = userPlants.filter(p => p.healthStatus === 'WARNING').length;
  const sick    = userPlants.filter(p => p.healthStatus === 'SICK').length;

  const score = total === 0 ? 100 : Math.round((healthy / total) * 100);

  return {
    totalPlants:    total,
    healthyCount:   healthy,
    warningCount:   warning,
    sickCount:      sick,
    healthScorePct: score,
  };
}


// ─────────────────────────────────────────────────────────────
// 4. PLANT CATALOG  (master plants collection)
// ─────────────────────────────────────────────────────────────


export async function fetchPlantCatalog() {
  const userId = getActiveUserId();
  return remoteThenLocal(userId, 'plants', async () => {
    const snap = await getDocs(collection(db, 'plants'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
}


export async function fetchPlantById(plantId) {
  const userId = getActiveUserId();
  return remoteThenLocalDoc(userId, 'plants', plantId, async () => {
    const snap = await getDoc(doc(db, 'plants', plantId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  });
}


// ─────────────────────────────────────────────────────────────
// 5. AGGREGATE  – single call that loads everything the garden
//    dashboard needs
// ─────────────────────────────────────────────────────────────


export async function loadGardenDashboard(userId) {
  const [userPlants, todayReminders] = await Promise.all([
    fetchUserPlants(userId),
    fetchTodayReminders(userId),
  ]);

  const featuredPlant = userPlants[0] ?? null;
  const stats         = computeGardenStats(userPlants);

  return { userPlants, featuredPlant, todayReminders, stats };
}