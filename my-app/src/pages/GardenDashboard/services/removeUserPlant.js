// Removes one plant from the user's garden together with everything that only
// makes sense for that plant (reminders, growth-stage logs, journal entries),
// so no orphaned records are left behind. Scan history is intentionally kept.
//
// Kept in its own file (Firebase imports only) so both GardenService and
// PlantService can use it without a circular import.

import {
  collection, query, where, getDocs, getDoc, doc, writeBatch,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebase';
import { dropFromCache } from '../../../offline/offlineStore';

const CHILD_COLLECTIONS = ['reminders', 'stageLogs', 'journals'];
const BATCH_LIMIT = 400; // Firestore hard limit is 500 writes per batch

export async function removeUserPlantCascade(userId, userPlantId) {
  if (!userId || !userPlantId) throw new Error('Missing plant to remove.');

  const plantRef = doc(db, 'userPlants', userPlantId);
  const plantSnap = await getDoc(plantRef);
  if (!plantSnap.exists()) return { removed: false };
  // Ownership check (server-side rules are the real guard; this fails fast).
  if (plantSnap.data().userId !== userId) {
    throw new Error('You do not have permission to remove this plant.');
  }

  const refsByCol = {};
  for (const col of CHILD_COLLECTIONS) {
    const snap = await getDocs(query(
      collection(db, col),
      where('userId', '==', userId),
      where('userPlantId', '==', userPlantId),
    ));
    refsByCol[col] = snap.docs.map((d) => d.ref);
  }

  // Children first, the plant itself last: if we're interrupted the plant is
  // still visible and the user can simply retry the removal.
  const all = CHILD_COLLECTIONS.flatMap((col) => refsByCol[col]);
  for (let i = 0; i < all.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    all.slice(i, i + BATCH_LIMIT).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  await writeBatch(db).delete(plantRef).commit();

  dropFromCache(userId, 'userPlants', [userPlantId]);
  for (const col of CHILD_COLLECTIONS) {
    dropFromCache(userId, col, refsByCol[col].map((r) => r.id));
  }
  return { removed: true };
}
