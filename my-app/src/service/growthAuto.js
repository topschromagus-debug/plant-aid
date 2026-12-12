// ============================================================
// growthAuto.js
// Applies an EVIDENCE-BASED growth stage after a scan.
//
// The stage only changes when the scan photo visibly shows it (flowers,
// fruit, a seedling, ...) with enough confidence, per the rules in
// src/algorithms/growthAssessment.js. It never advances because time passed
// or because tasks were completed. When the evidence is not good enough the
// previous stage is kept and the plant records why and when to look again.
// ============================================================

import { collection, doc, getDoc, getDocs, query, where, orderBy, limit, updateDoc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { assessGrowthStage } from '../algorithms/growthAssessment';
import { addDetailedStageLog } from '../pages/GrowthJourney/services/GrowthJourneyService';

/** Newest-first accepted/pending observations for a plant (for the two-photo confirmation rule). */
async function loadHistory(userId, userPlantId) {
  try {
    const snap = await getDocs(query(
      collection(db, 'stageObservations'),
      where('userId', '==', userId),
      where('userPlantId', '==', userPlantId),
      orderBy('observedAt', 'desc'),
      limit(3),
    ));
    return snap.docs.map((d) => d.data());
  } catch (err) {
    console.warn('[growthAuto] history not available:', err?.message ?? err);
    return [];
  }
}

/**
 * @param {object} a
 * @param {string} a.userId
 * @param {string} a.userPlantId
 * @param {string} a.scanId
 * @param {object|null} a.observation  validated growth observation from the scan (findings.growth)
 * @param {object|null} a.quality      image-quality summary of the scan photo
 * @returns {Promise<object|null>} the assessment, or null when nothing could be recorded
 */
export async function applyScanGrowthObservation({ userId, userPlantId, scanId, observation, quality }) {
  if (!userId || !userPlantId || !scanId) return null;
  try {
    const plantRef = doc(db, 'userPlants', userPlantId);
    const snap = await getDoc(plantRef);
    if (!snap.exists() || snap.data().userId !== userId) return null;
    const plant = snap.data();

    // Idempotent: one assessment per scan.
    if (plant.lastGrowthScanId === scanId) return null;

    const history = await loadHistory(userId, userPlantId);
    const result = assessGrowthStage({
      current: { stage: plant.currentStage, observedStage: plant.observedStage },
      history,
      observation,
      quality,
    });

    const nextCheck = Timestamp.fromMillis(Date.now() + (result.followUpInDays ?? 30) * 86400000);
    await updateDoc(plantRef, {
      currentStage: result.stage,
      ...(result.observedStage ? { observedStage: result.observedStage } : {}),
      stageConfidence: result.confidence ?? null,
      stageAssessedAt: Timestamp.now(),
      stageReason: result.reason,
      stageNeedsFollowUp: !!result.needsFollowUp,
      stageNextCheckAt: nextCheck,
      lastGrowthScanId: scanId,
      growthRulesVersion: result.algorithmVersion,
    });

    // Observation record (also feeds the two-photo confirmation next time).
    await setDoc(doc(db, 'stageObservations', `so_${scanId}`), {
      userId,
      userPlantId,
      scanId,
      observedStage: observation?.stage ?? null,
      confidence: observation?.confidence ?? null,
      accepted: result.changed || (!result.retained && !!result.observedStage),
      pending: result.pending ?? null,
      observedAt: Timestamp.now(),
    });

    // Visible history entry only when the stage actually changed.
    if (result.changed) {
      await addDetailedStageLog({
        userId,
        userPlantId,
        stage: result.stage,
        observedStage: result.observedStage,
        confidence: result.confidence,
        evidence: result.evidence ?? [],
        note: `Scan: ${result.reason}`,
        scanId,
      });
    }
    return result;
  } catch (err) {
    console.warn('[growthAuto] could not record growth assessment:', err?.message ?? err);
    return null;
  }
}
