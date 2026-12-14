// ============================================================
// healthRecord.js — remember the LATEST photo assessment on the plant.
// One field on the existing userPlants document (overwritten, never a new
// document), so reopening Problems & Tips needs no new scan and nothing is
// duplicated. History stays in the scan records. A scan that could not be
// assessed never replaces the last real assessment.
// ============================================================

import { Timestamp } from 'firebase/firestore';
import { updateDocOnlineFirst } from '../offline/offlineStore';
import { getHealthState, HEALTH_STATES } from './plantProblems';

/** The compact record to store, or null when there is nothing worth storing. */
export function latestHealthRecord(condition, scanId = null) {
  const state = getHealthState(condition);
  if (state === HEALTH_STATES.NOT_ASSESSED) return null;
  return {
    state,
    scanId: scanId ?? null,
    problemIds: state === HEALTH_STATES.VISIBLE_SYMPTOMS ? (condition.problemIds ?? []).slice(0, 8) : [],
    at: Timestamp.now(),
  };
}

/** Never throws: the scan is already saved, this is only a convenience. */
export async function recordLatestHealth({ userId, userPlantId, condition, scanId }) {
  const record = latestHealthRecord(condition, scanId);
  if (!userId || !userPlantId || !record) return false;
  try {
    await updateDocOnlineFirst(userId, 'userPlants', userPlantId, { latestHealth: record });
    return true;
  } catch (err) {
    console.warn('[healthRecord] could not save the latest assessment:', err?.message ?? err);
    return false;
  }
}
