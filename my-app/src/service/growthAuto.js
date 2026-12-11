// ============================================================
// growthAuto.js
// Applies the automatic growth stage (growthLogic.js) and records it
// in the Stage History, marked "Auto: …".
// ============================================================

import { collection, query, where, getDocs, getDoc, doc } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { remoteThenLocal, remoteThenLocalDoc } from '../offline/offlineStore';
import { updatePlantStage } from '../pages/GrowthJourney/services/GrowthJourneyService';
import { autoStageFor } from './growthLogic';

/** Update one plant's stage if the events say it moved forward. */
export async function applyAutoStage({ userPlant, plant, journals = [], reminders = [] }) {
  if (!userPlant?.id) return null;
  const change = autoStageFor({ plant: plant ?? {}, userPlant, journals, reminders });
  if (!change) return null;
  try {
    await updatePlantStage(userPlant.id, change.stage, change.note);
    return change;
  } catch (err) {
    console.warn('[growthAuto] could not update stage:', err?.message ?? err);
    return null;
  }
}

/**
 * Check every garden plant (Today page). Uses time + completed tasks;
 * journal-based changes are applied when the plant or Growth page opens.
 * @returns {Promise<Array<{name: string, stage: string}>>}
 */
export async function updateAllGrowthStages(userId) {
  if (!userId) return [];
  try {
    const plants = await remoteThenLocal(userId, 'userPlants', async () => {
      const snap = await getDocs(query(collection(db, 'userPlants'), where('userId', '==', userId)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
    const reminders = await remoteThenLocal(userId, 'reminders', async () => {
      const snap = await getDocs(query(collection(db, 'reminders'), where('userId', '==', userId)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
    const changed = [];
    for (const up of plants) {
      const catalog = up.plantId
        ? await remoteThenLocalDoc(userId, 'plants', up.plantId, async () => {
            const snap = await getDoc(doc(db, 'plants', up.plantId));
            return snap.exists() ? { id: snap.id, ...snap.data() } : null;
          })
        : null;
      const res = await applyAutoStage({
        userPlant: up,
        plant: catalog,
        reminders: reminders.filter((r) => r.userPlantId === up.id),
      });
      if (res) changed.push({ name: up.nickname || catalog?.name || 'Plant', stage: res.stage });
    }
    return changed;
  } catch (err) {
    console.warn('[growthAuto] updateAllGrowthStages failed:', err?.message ?? err);
    return [];
  }
}
