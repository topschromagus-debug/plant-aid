// Automatic "save scan to My Collection".
//
// Rules
//  - ON by default. A user who switched it off (settings.autoSaveScans === false)
//    keeps the manual "Save" button.
//  - Idempotent: the plant id is derived from the scan id, so retries, double
//    taps and re-renders can never create a duplicate plant.
//  - A follow-up scan of an existing plant (followUpPlantId) adds a photo and
//    updates that plant. It never creates a new one.
//  - The user's real photo is stored (compressed, in `plantPhotos`); the plant
//    document only holds a tiny thumbnail.
//  - The caller shows "saved" only AFTER this resolves with status saved/exists/followup.

import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { saveScanToGarden } from '../pages/GardenDashboard/services/GardenService';
import { savePlantPhoto } from './scanPhotos';

export async function isAutoSaveEnabled(userId) {
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    return snap.data()?.settings?.autoSaveScans !== false;
  } catch {
    return true; // default ON when the preference cannot be read
  }
}

export const plantDocIdForScan = (scanId) => `sp_${scanId}`;

/**
 * @param {object} a
 * @param {string} a.userId
 * @param {string} a.scanId            identificationHistory id (required)
 * @param {object} a.plantData         { commonName, scientificName, healthStatus, anomalies, imageSrc }
 * @param {object|null} a.analysis     Gemini care analysis (optional)
 * @param {File[]} a.files             the scanned photos
 * @param {string|null} a.followUpPlantId
 * @param {boolean} [a.force]          manual save: ignore the auto-save preference
 * @returns {Promise<{status:'saved'|'exists'|'followup'|'skipped'|'failed', userPlantId:string|null, photoFailed?:boolean, error?:string}>}
 */
export async function saveScanToCollection({ userId, scanId, plantData, analysis = null, files = [], followUpPlantId = null, force = false }) {
  if (!userId || !scanId) return { status: 'skipped', userPlantId: null };
  if (!force && !(await isAutoSaveEnabled(userId))) return { status: 'skipped', userPlantId: null };

  try {
    // ── follow-up scan: update the existing plant ────────────
    if (followUpPlantId) {
      const plantRef = doc(db, 'userPlants', followUpPlantId);
      const plantSnap = await getDoc(plantRef);
      if (!plantSnap.exists() || plantSnap.data().userId !== userId) {
        return { status: 'failed', userPlantId: null, error: 'That plant was not found in your collection.' };
      }
      let photo = null;
      let photoFailed = false;
      try {
        photo = files[0] ? await savePlantPhoto({ userId, userPlantId: followUpPlantId, scanId, file: files[0] }) : null;
      } catch (e) {
        console.warn('[autoSave] photo not saved:', e?.message);
        photoFailed = true;
      }
      await updateDoc(plantRef, {
        lastScanId: scanId,
        lastScanAt: serverTimestamp(),
        ...(plantData?.healthStatus ? { healthStatus: String(plantData.healthStatus).toUpperCase().includes('HEALTHY') && !(plantData.anomalies && plantData.anomalies !== 'None') ? 'HEALTHY' : 'WARNING' } : {}),
        ...(photo?.thumb ? { imageUrl: photo.thumb, photoId: photo.photoId, photoSource: 'user' } : {}),
      });
      await linkScan(scanId, followUpPlantId, photo?.photoId);
      return { status: 'followup', userPlantId: followUpPlantId, photoFailed };
    }

    // ── new plant ────────────────────────────────────────────
    const userPlantId = plantDocIdForScan(scanId);
    const already = await getDoc(doc(db, 'userPlants', userPlantId));
    if (already.exists()) return { status: 'exists', userPlantId };

    let photo = null;
    let photoFailed = false;
    if (files[0]) {
      try {
        photo = await savePlantPhoto({ userId, userPlantId, scanId, file: files[0] });
      } catch (e) {
        console.warn('[autoSave] photo not saved:', e?.message);
        photoFailed = true; // the plant is still saved, with the reference image
      }
    }
    await saveScanToGarden(userId, plantData, analysis, scanId, {
      docId: userPlantId,
      thumb: photo?.thumb,
      photoId: photo?.photoId,
    });
    await linkScan(scanId, userPlantId, photo?.photoId);
    return { status: 'saved', userPlantId, photoFailed };
  } catch (err) {
    console.error('[autoSave] failed:', err);
    return { status: 'failed', userPlantId: null, error: err?.message || 'Could not save to your collection.' };
  }
}

async function linkScan(scanId, userPlantId, photoId) {
  try {
    await updateDoc(doc(db, 'identificationHistory', scanId), { userPlantId, photoId: photoId ?? null });
  } catch (e) {
    console.warn('[autoSave] scan link not written:', e?.message);
  }
}
